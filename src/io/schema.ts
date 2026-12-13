import { readVideo, VIDEO_MAX_SECONDS, VIDEO_PATH, type VideoSpec } from '../core/video';
import { readProjectInterface, type ProjectInterface } from '../core/projectinterface';
import { readCharacterGuides } from '../core/characterguides';
import { readSavedSelection } from '../core/savedselection';
import { readAssignment } from '../core/assignment';
import { readPurpose, type ProjectPurpose } from '../core/projectstarter';
import { migrateStoryComp } from '../core/story';
import { MAX_MARKERS, markerName } from '../core/markers';
import { readAnimationRanges, type AnimationRange } from '../core/animationranges';
import { FORMAT10_EFFECTS, FORMAT12_EFFECTS, FORMAT14_EFFECTS, FORMAT15_EFFECTS, FORMAT16_EFFECTS, isPaperFinish, readEffectStyleOrigin, temporalEffect, type EffectStyleOrigin } from '../core/effects';
import { readTitle, type TitleSpec } from '../core/title';
import { readCaption, type CaptionSpec } from '../lettering/spec';
import { MAX_PROJECT_FONTS } from '../lettering/fonts';
import { isDepth, PARALLAX_PRESETS } from '../core/parallax';
import { readEffects, type LayerEffect } from '../core/effects';
import type { Interp, Key, Prop, Side, Value, Vec2 } from '../core/anim';
import { PRESETS, sanitizeBrushExtras, type BrushSettings } from '../core/brush';
import {
  BLEND_MODES,
  compLength,
  defaultPart,
  isDefaultPart,
  PART_NAMES,
  PIN_PROPS,
  PLAY_MODES,
  wouldCycle,
  readWindow,
  MAX_WINDOW,
  type PlayMode,
  type BinFolder,
  type BlendMode,
  type Comp,
  type DrawingsLayer,
  type Layer,
  type PartName,
  type PinProp,
  type Transform,
} from '../core/comp';
import { CAPTION_FIELDS, TWEEN_EASES, type TweenEase } from '../core/timeline';
import type { SoundClip } from '../core/audio';
import type { StrokePoint, StrokeRecord, Tool } from '../core/stroke';
import { readVectorShape } from '../core/vectorshape';
import { readShapeMasks, type ShapeMask } from '../core/shapemask';
import { readVectorStyle, readVectorClips, readVectorControls, MAX_STAMPS, MAX_STYLE_POINTS, vectorResourceCost, VECTOR_RESOURCE_BUDGET } from '../core/vectorstyle';

/**
 * The 2Dope project file. A `.2dope` is a ZIP holding `project.json` plus `assets/*.png`
 * (content-addressed: the file name is a hash of the bytes, so identical drawings share one file).
 * `project.json` is plain, versioned JSON so scripts, diffs and other tools can read it.
 *
 * Rules for changing this file:
 * - Additive changes (new optional fields) keep `schema` as is.
 * - Anything else bumps SCHEMA and adds a step to `migrate`, which upgrades older files on open.
 * - Files from a NEWER schema are refused with a clear message, never half-read.
 */
export const SCHEMA = 22;
export const FORMAT = '2dope';

export interface ExposureFile {
  panelId?: string;
  shotId?: string;
  shotName?: string;
  drawing: string;
  length: number;
  /** Optional exposure-sheet note (added without a schema bump). */
  note?: string;
  /** Storyboard captions (added without a schema bump). */
  dialogue?: string;
  action?: string;
  slug?: string;
  /** Storyboard shot info (added without a schema bump). */
  shot?: string;
  camera?: string;
  /** Vector tween easing out of this pose (format 9). */
  ease?: TweenEase;
}

/** A keyframe side (see core/anim.ts). `slope` and `influence` only matter for bezier. */
export interface SideFile {
  interp: Interp;
  slope?: number;
  influence?: number;
}

export interface KeyFile<T extends Value = Value> {
  spatial?: { in: Vec2; out: Vec2 };
  f: number;
  v: T;
  in: SideFile;
  out: SideFile;
}

/** An animatable value: `value` when still, `keys` (frame-sorted, layer time) when animated. */
export interface PropFile<T extends Value = Value> {
  value: T;
  keys?: KeyFile<T>[];
  /** Even speed along a 2D path (format 9). */
  even?: boolean;
  /** Separate X / Y (format 21): X and Y as two number tracks; `keys` is then absent. */
  split?: [PropFile<number>, PropFile<number>];
}

export interface TransformFile {
  anchor: PropFile<Vec2>;
  position: PropFile<Vec2>;
  scale: PropFile<Vec2>;
  rotation: PropFile<number>;
  opacity: PropFile<number>;
  /** Orient along path (format 9). */
  orient?: boolean;
}

export interface PartFile {
  visible?: boolean;
  opacity?: PropFile<number>;
  /** "#rrggbb" */
  tint?: string;
  offset?: PropFile<Vec2>;
  /** With a tint: a gradient to a second colour. */
  grad?: { kind: 'linear' | 'radial'; color2: string; angle: number };
}

export interface LayerFile {
  anchorFixed?: boolean;
  /** Scale's Keep proportions lock is off. Optional: older files and builds keep proportions. */
  scaleFree?: boolean;
  title?: TitleSpec;
  /** A live caption (format 10). */
  caption?: CaptionSpec;
  /** A movie the layer plays (format 11). */
  video?: VideoSpec;
  id: string;
  name: string;
  kind: 'drawings' | 'comp' | 'camera' | 'null';
  start: number;
  in: number;
  out: number | null;
  parent: string | null;
  visible: boolean;
  locked: boolean;
  label: number;
  blend: BlendMode;
  transform: TransformFile;
  /** drawings: run-length exposures in layer time. */
  exposures?: ExposureFile[];
  /** drawings / comp: how the content plays (older files: `loop: true` = "loop"). */
  play?: PlayMode;
  /** drawings / comp: playback rate, default 1. */
  speed?: number;
  /** drawings / comp: the frame "single" shows (0-based). */
  single?: number;
  /** drawings / comp: which content frame to show, keyed (0-based); overrides play and speed. */
  timeRemap?: PropFile<number>;
  /** A guide layer (storyboard / reference): left out of exports unless guideExport. */
  guide?: boolean;
  guideExport?: boolean;
  /** A notes layer (draw-over corrections; added without a schema bump). */
  notes?: boolean;
  cel?: string;
  /** A painted track's paint layers (added without a schema bump: older builds see linked art layers). */
  painted?: boolean;
  still?: boolean;
  clip?: boolean;
  alphaLock?: boolean;
  adjust?: boolean;
  tweenVectors?: boolean;
  reference?: boolean;
  mask?: string;
  /** drawings / comp: shape masks (format 19; only files using them need 19). */
  shapeMasks?: ShapeMask[];
  effects?: LayerEffect[];
  styleOrigin?: EffectStyleOrigin;
  /** Written by early schema-2 files; read as play "loop". */
  loop?: boolean;
  /** drawings: Line / Fill part settings that differ from the defaults (additive, no version bump). */
  parts?: Partial<Record<PartName, PartFile>>;
  /** comp: the nested comp's id. */
  comp?: string;
  /** drawings / comp: depth under the Parallax control, 0 to 2 (format 18). */
  depth?: number;
  /** null: this layer is the Parallax control (format 17; panY since 18). */
  parallax?: { panX: PropFile<number>; panY: PropFile<number>; strength: PropFile<number> };
  /** camera: 100 = the comp as is. */
  zoom?: PropFile<number>;
  /** camera: camera box window and delivery size in comp pixels, integers 1..8192 (format 22). */
  win?: { w: number; h: number };
  /** comp: this instance's values for the comp's pinned properties, by "layerId:prop". */
  overrides?: Record<string, PropFile>;
}

export interface CompFile {
  animationRanges?: AnimationRange[];
  /** Optional preview loop, 0-based [start, end). */
  playbackRange?: { start: number; end: number };
  /** Named frames, in order (added without a schema bump). */
  markers?: { frame: number; name: string }[];
  asset?: boolean;
  audio?: SoundClip[];
  name: string;
  width: number;
  height: number;
  fps: number;
  duration: number | null;
  background: string | null;
  folder: string | null;
  /** Top of the stack first. */
  layers: LayerFile[];
  /** Properties shown as controls on every instance of this comp. */
  pins?: { layer: string; prop: PinProp }[];
}

export interface DrawingFile {
  /** Cel number shown in the UI. */
  num: number;
  /** Asset paths (assets/<hash>.png) or null for an empty plane. */
  line: string | null;
  fill: string | null;
  vectors: StrokeRecord[];
  /** Optional (added without a schema bump): key / breakdown / inbetween. Unknown values are ignored. */
  role?: 'key' | 'breakdown' | 'inbetween' | null;
}

/** Keep ordinary archives readable by older builds; imported path paint requires format 5. */
export function minimumDrawingSchema(drawings: Record<string, DrawingFile>, comps?: Record<string, CompFile>): number {
  // A camera box: older builds would drop the window and export the whole page instead
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.win))) return 22;
  // Separate X / Y: older builds would read the still value and lose the animation
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.transform.position.split || l.transform.scale.split || Object.values((l as { overrides?: Record<string, PropFile> }).overrides ?? {}).some(o => o.split)))) return 21;
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.exposures?.some(e => e.panelId || e.shotId)) || c.audio?.some(a => a.link?.panelId))) return 20;
  const uses = (test: (effect: LayerEffect) => boolean) => !!comps && Object.values(comps).some(c => c.layers.some(l => l.effects?.some(test) || l.styleOrigin?.effects.some(test)));
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.shapeMasks?.length))) return 19;
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.parallax || l.depth !== undefined))) return 18;
  if (uses((e) => FORMAT16_EFFECTS.includes(e.type))) return 16;
  if (uses((e) => FORMAT15_EFFECTS.includes(e.type))) return 15;
  if (uses((e) => FORMAT14_EFFECTS.includes(e.type))) return 14;
  if (uses((e) => e.type === 'texture' && isPaperFinish(e.style))) return 13;
  if (uses((e) => FORMAT12_EFFECTS.includes(e.type))) return 12;
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.video))) return 11;
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.caption))) return 10;
  if (uses((e) => FORMAT10_EFFECTS.includes(e.type))) return 10;
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.transform.orient || l.transform.position.even || ('exposures' in l && l.exposures?.some(e => e.ease))))) return 9;
  if (comps && Object.values(comps).some(c => c.layers.some(l =>
    l.tweenVectors || l.effects?.some(e => temporalEffect(e.type)) || l.styleOrigin?.effects.some(e => temporalEffect(e.type))))) return 8;
  const spatial = (v: unknown): boolean => !!v && typeof v === 'object' && (Array.isArray(v) ? v.some(spatial) : Object.entries(v).some(([key, value]) => key === 'spatial' && value !== undefined || spatial(value)));
  if (comps && spatial(comps)) return 7;
  if (comps && Object.values(comps).some(c => c.layers.some(l => l.title))) return 6;
  const vectors = Object.values(drawings).flatMap((d) => d.vectors);
  return vectors.some((v) => v.shape) ? 5 : vectors.some((v) => v.style || v.brush.vectorStyle || v.clips || v.controls) ? 4 : 3;
}

export interface ProjectFile {
  assignment?: import('../core/assignment').Assignment;
  characterGuides?: import('../core/characterguides').CharacterGuides;
  /** Optional starting category; older readers may omit these export suggestions. */
  projectInterface?: ProjectInterface;
  /** Save selection's outline and feather (optional; older readers ignore it). */
  savedSelection?: import('../core/savedselection').SavedSelection;
  purpose?: ProjectPurpose;
  sounds?: Record<string, { name: string; path: string; duration: number }>;
  /** Fonts embedded for captions (format 10). */
  fonts?: Record<string, { name: string; path: string }>;
  /** Movie files movie layers play (format 11). */
  videos?: Record<string, { name: string; path: string; duration: number; width: number; height: number; fps: number }>;
  format: typeof FORMAT;
  schema: number;
  /** The app version that wrote the file. */
  savedBy: string;
  name: string;
  created: string;
  modified: string;
  /** Pixel size of every drawing's page. */
  canvas: { width: number; height: number };
  /** The main comp's frame rate (repeated here for simple readers). */
  fps: number;
  /** The comp that is "the shot". */
  main: string;
  comps: Record<string, CompFile>;
  /** Project bin folders. */
  folders: Record<string, { name: string; parent: string | null }>;
  drawings: Record<string, DrawingFile>;
}

export class SchemaError extends Error {}

const MAX_DIM = 8192;
export const MAX_DRAWINGS = 20_000;
export const MAX_FRAMES = 1_000_000;
export const MAX_VECTORS = 50_000;
const MAX_POINTS = 200_000;
export const MAX_COMPS = 500;
export const MAX_LAYERS = 1000;
const MAX_KEYS = 100_000;
export const ASSET_PATH = /^assets\/[A-Za-z0-9_.-]{1,120}\.png$/;
export const SOUND_PATH = /^assets\/[A-Za-z0-9_.-]{1,120}\.wav$/;
export const FONT_PATH = /^assets\/[A-Za-z0-9_.-]{1,120}\.(ttf|otf|woff2?)$/;
const TOOLS: Tool[] = ['brush', 'eraser', 'pen', 'fill'];

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, what: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new SchemaError(`${what} must be a number from ${min} to ${max}`);
  return v;
}

function int(v: unknown, what: string, min: number, max: number): number {
  const n = num(v, what, min, max);
  if (!Number.isInteger(n)) throw new SchemaError(`${what} must be a whole number`);
  return n;
}

function str(v: unknown, what: string, max = 200): string {
  if (typeof v !== 'string' || v.length > max) throw new SchemaError(`${what} must be text (up to ${max} characters)`);
  return v;
}

function point(v: unknown): StrokePoint {
  if (!isObj(v)) throw new SchemaError('a stroke point is not an object');
  const out: StrokePoint = {
    x: num(v.x, 'point x', -1e6, 1e6),
    y: num(v.y, 'point y', -1e6, 1e6),
    pressure: num(v.pressure, 'point pressure', 0, 1),
    tiltX: num(v.tiltX ?? 0, 'point tiltX', -90, 90),
    tiltY: num(v.tiltY ?? 0, 'point tiltY', -90, 90),
    t: num(v.t ?? 0, 'point time', 0, 1e9),
  };
  // per-point width from point editing (optional; older files have none)
  if (v.w !== undefined) out.w = num(v.w, 'point width', 0.05, 20);
  if (v.u !== undefined) out.u = num(v.u, 'material distance', 0, 1e9);
  if (v.speed !== undefined) out.speed = num(v.speed, 'recorded speed', 0, 1);
  return out;
}

/** Brush settings from a file: unknown or missing fields fall back to the default brush. */
function brush(v: unknown): BrushSettings {
  if (!isObj(v)) throw new SchemaError('a stroke has no brush settings');
  const base = structuredClone(PRESETS[0]!);
  const merged = { ...base, ...v } as BrushSettings;
  merged.tiltShade = { ...base.tiltShade, ...(isObj(v.tiltShade) ? v.tiltShade : {}) };
  for (const k of ['sizeDyn', 'opacityDyn', 'flowDyn'] as const) merged[k] = { ...base[k], ...(isObj(v[k]) ? (v[k] as object) : {}) };
  for (const k of ['size', 'hardness', 'spacing', 'opacity', 'flow', 'roundness', 'angle', 'scatter', 'grain', 'grainScale', 'taperStart', 'taperEnd', 'smoothing'] as const) {
    if (typeof merged[k] !== 'number' || !Number.isFinite(merged[k])) throw new SchemaError(`brush ${k} must be a number`);
  }
  if(v.vectorStyle !== undefined) merged.vectorStyle = readVectorStyle(v.vectorStyle);
  return sanitizeBrushExtras(merged);
}

function stroke(v: unknown): StrokeRecord {
  if (!isObj(v)) throw new SchemaError('a vector stroke is not an object');
  const tool = v.tool;
  if (typeof tool !== 'string' || !TOOLS.includes(tool as Tool)) throw new SchemaError('a stroke has an unknown tool');
  if (!Array.isArray(v.points) || v.points.length > MAX_POINTS) throw new SchemaError('a stroke has too many points');
  const color = str(v.color, 'stroke color', 9);
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new SchemaError('a stroke color must look like #rrggbb');
  const out: StrokeRecord = {
    id: str(v.id, 'stroke id', 64),
    tool: tool as Tool,
    brush: brush(v.brush),
    color,
    seed: int(v.seed, 'stroke seed', 0, 0xffffffff),
    points: v.points.map(point),
  };
  if(v.style !== undefined) {
    if(out.points.length>MAX_STYLE_POINTS)throw new SchemaError('A styled vector has too many samples');
    out.style=readVectorStyle(v.style);
    num(out.brush.size,'vector size',.1,4096);num(out.brush.roundness,'vector aspect',.01,1);num(out.brush.scatter,'vector scatter',0,2);
    num(out.brush.opacity,'vector opacity',0,1);num(out.brush.flow,'vector flow',0,1);
    num(out.brush.spacing,'vector spacing',.02,10);num(out.brush.taperStart,'vector start taper',0,1e6);num(out.brush.taperEnd,'vector end taper',0,1e6);
    for(const key of ['sizeDyn','opacityDyn','flowDyn'] as const) {
      const dyn=out.brush[key];
      if(!['off','pressure','tilt','speed'].includes(dyn.control) || typeof dyn.invert!=='boolean')throw new SchemaError('Invalid vector dynamic control');
      num(dyn.min,'vector dynamic minimum',0,1);num(dyn.curve,'vector dynamic curve',.01,100);num(dyn.jitter,'vector dynamic jitter',0,1);
    }
    for(let i=0;i<out.points.length;i++) {
      const p=out.points[i]!;
      if(p.u===undefined || p.speed===undefined || (i && p.u<out.points[i-1]!.u!)) throw new SchemaError('A styled vector is missing ordered material channels');
    }
    if(!out.style.step || ((out.points.at(-1)?.u ?? 0)-(out.points[0]?.u ?? 0))/out.style.step>MAX_STAMPS) throw new SchemaError('Vector brush work limit exceeded');
  }
  if(v.clips !== undefined) out.clips=readVectorClips(v.clips);
  if(v.controls !== undefined) out.controls=readVectorControls(v.controls,out.points.length);
  if(v.shape !== undefined) out.shape=readVectorShape(v.shape);
  return out;
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** A still property as written in files. */
function still<T extends Value>(value: T): PropFile<T> {
  return { value };
}

function defaultTransformFile(w: number, h: number): TransformFile {
  return { anchor: still<Vec2>([w / 2, h / 2]), position: still<Vec2>([w / 2, h / 2]), scale: still<Vec2>([100, 100]), rotation: still(0), opacity: still(100) };
}

/**
 * Schema 1 had one list of drawing layers and no comps. It becomes one comp (the shot) holding
 * those layers, each placed exactly over the page as before.
 */
function from1to2(raw: Record<string, unknown>): Record<string, unknown> {
  const canvas = isObj(raw.canvas) ? raw.canvas : {};
  const w = typeof canvas.width === 'number' ? canvas.width : 1920;
  const h = typeof canvas.height === 'number' ? canvas.height : 1080;
  const layers = Array.isArray(raw.layers) ? raw.layers : [];
  const comp: CompFile = {
    name: 'Shot',
    width: w,
    height: h,
    fps: typeof raw.fps === 'number' ? raw.fps : 12,
    duration: null,
    background: null,
    folder: null,
    layers: layers.map((l: unknown, i: number) => {
      const o = isObj(l) ? l : {};
      return {
        id: typeof o.id === 'string' && ID.test(o.id) ? o.id : `layer${i + 1}`,
        name: typeof o.name === 'string' ? o.name : 'Drawing',
        kind: 'drawings',
        start: 0,
        in: 0,
        out: null,
        parent: null,
        visible: true,
        locked: false,
        label: 0,
        blend: 'normal',
        transform: defaultTransformFile(w, h),
        exposures: (o.exposures as ExposureFile[]) ?? [],
      } satisfies LayerFile;
    }),
  };
  const out: Record<string, unknown> = { ...raw, schema: 2, main: 'c1', comps: { c1: comp }, folders: {} };
  delete out.layers;
  return out;
}

const INTERPS: Interp[] = ['linear', 'bezier', 'hold'];

function side(v: unknown, what: string): SideFile {
  if (!isObj(v)) throw new SchemaError(`${what} is not an object`);
  if (!INTERPS.includes(v.interp as Interp)) throw new SchemaError(`${what} has an unknown interpolation`);
  const out: SideFile = { interp: v.interp as Interp };
  if (v.interp === 'bezier') {
    out.slope = num(v.slope ?? 0, `${what} slope`, -1e3, 1e3);
    out.influence = num(v.influence ?? 1 / 3, `${what} influence`, 0.01, 1);
  }
  return out;
}

function val(v: unknown, what: string, dims: 1 | 2): Value {
  if (dims === 1) return num(v, what, -1e9, 1e9);
  if (!Array.isArray(v) || v.length !== 2) throw new SchemaError(`${what} must be [x, y]`);
  return [num(v[0], `${what} x`, -1e9, 1e9), num(v[1], `${what} y`, -1e9, 1e9)];
}

function prop<T extends Value>(v: unknown, what: string, dims: 1 | 2): PropFile<T> {
  if (!isObj(v)) throw new SchemaError(`${what} is not an object`);
  const out: PropFile<T> = { value: val(v.value, `${what} value`, dims) as T };
  if (v.keys !== undefined) {
    if (!Array.isArray(v.keys) || v.keys.length > MAX_KEYS) throw new SchemaError(`${what} has too many keys`);
    const keys = v.keys.map((k: unknown, i: number) => {
      if (!isObj(k)) throw new SchemaError(`${what} key ${i + 1} is not an object`);
      const spatial = k.spatial;
      if (spatial !== undefined && (dims !== 2 || !isObj(spatial) || Object.keys(spatial).some(key => key !== 'in' && key !== 'out'))) throw new SchemaError(`${what}: invalid spatial handles`);
      return { f: int(k.f, `${what} key frame`, -MAX_FRAMES, MAX_FRAMES), v: val(k.v, `${what} key value`, dims) as T, in: side(k.in, `${what} key in`), out: side(k.out, `${what} key out`), ...(spatial !== undefined ? { spatial: { in: val((spatial as Record<string, unknown>).in, `${what} spatial in`, 2) as Vec2, out: val((spatial as Record<string, unknown>).out, `${what} spatial out`, 2) as Vec2 } } : {}) };
    });
    keys.sort((a: KeyFile<T>, b: KeyFile<T>) => a.f - b.f);
    for (let i = 1; i < keys.length; i++) if (keys[i]!.f === keys[i - 1]!.f) throw new SchemaError(`${what} has two keys on frame ${keys[i]!.f}`);
    if (keys.length) out.keys = keys;
  }
  if (v.even !== undefined) {
    if (typeof v.even !== 'boolean' || dims !== 2) throw new SchemaError(`${what}: invalid even speed`);
    if (v.even) out.even = true;
  }
  if (v.split !== undefined) {
    if (dims !== 2 || !Array.isArray(v.split) || v.split.length !== 2) throw new SchemaError(`${what}: invalid separate X / Y`);
    out.split = [prop<number>(v.split[0], `${what} X`, 1), prop<number>(v.split[1], `${what} Y`, 1)];
    delete out.keys;
  }
  return out;
}

function transform(v: unknown, what: string): TransformFile {
  if (!isObj(v)) throw new SchemaError(`${what} transform is missing`);
  return {
    anchor: prop<Vec2>(v.anchor, `${what} anchor`, 2),
    position: prop<Vec2>(v.position, `${what} position`, 2),
    scale: prop<Vec2>(v.scale, `${what} scale`, 2),
    rotation: prop<number>(v.rotation, `${what} rotation`, 1),
    opacity: prop<number>(v.opacity, `${what} opacity`, 1),
    ...(v.orient === true ? { orient: true } : {}),
  };
}

function exposureList(v: unknown, what: string, drawings: Record<string, DrawingFile>): ExposureFile[] {
  if (!Array.isArray(v)) throw new SchemaError(`${what} has no exposures`);
  let frames = 0;
  return v.map((e: unknown) => {
    if (!isObj(e)) throw new SchemaError('an exposure is not an object');
    const drawing = str(e.drawing, 'exposure drawing', 64);
    if (!drawings[drawing]) throw new SchemaError(`a frame refers to a missing drawing "${drawing}"`);
    const length = int(e.length, 'exposure length', 1, MAX_FRAMES);
    frames += length;
    if (frames > MAX_FRAMES) throw new SchemaError('the timeline is too long');
    const out: ExposureFile = { drawing, length };
    for (const key of ['panelId', 'shotId'] as const) {
      if (e[key] !== undefined) {
        if (typeof e[key] !== 'string' || e[key].length > 64 || !ID.test(e[key])) throw new SchemaError(`invalid story ${key}`);
        out[key] = e[key];
      }
    }
    if (out.shotId && typeof e.shotName === 'string' && e.shotName.trim()) out.shotName = e.shotName.trim().slice(0, 60);
    for (const f of CAPTION_FIELDS) {
      const t = e[f.key];
      if (typeof t === 'string' && t.trim()) out[f.key] = t.trim().slice(0, f.max);
    }
    if (e.ease !== undefined) {
      if (!TWEEN_EASES.includes(e.ease as TweenEase)) throw new SchemaError('an exposure has an unknown tween easing');
      out.ease = e.ease as TweenEase;
    }
    return out;
  });
}

const KINDS: LayerFile['kind'][] = ['drawings', 'comp', 'camera', 'null'];

/** Play mode, speed, held frame and time remap of a drawings or precomp layer (defaults left out). */
function timing(v: Record<string, unknown>, out: LayerFile, what: string): void {
  const play = PLAY_MODES.includes(v.play as PlayMode) ? (v.play as PlayMode) : v.loop === true ? 'loop' : 'once';
  if (play !== 'once') out.play = play;
  const speed = v.speed === undefined ? 1 : num(v.speed, `${what} speed`, 0.01, 100);
  if (speed !== 1) out.speed = speed;
  const single = v.single === undefined ? 0 : int(v.single, `${what} held frame`, 0, MAX_FRAMES);
  if (single) out.single = single;
  if (v.timeRemap !== undefined) {
    const r = prop<number>(v.timeRemap, `${what} time remap`, 1);
    if (r.keys?.length) out.timeRemap = r;
  }
}

function layer(v: unknown, what: string, drawings: Record<string, DrawingFile>, comps: Record<string, unknown>): LayerFile {
  if (!isObj(v)) throw new SchemaError(`${what} is not an object`);
  const kind = v.kind as LayerFile['kind'];
  if (!KINDS.includes(kind)) throw new SchemaError(`${what} has an unknown kind`);
  const id = str(v.id, `${what} id`, 64);
  if (!ID.test(id)) throw new SchemaError(`${what} id "${id}" is not allowed`);
  const out: LayerFile = {
    id,
    name: str(v.name ?? 'Layer', `${what} name`),
    kind,
    start: int(v.start ?? 0, `${what} start`, -MAX_FRAMES, MAX_FRAMES),
    in: int(v.in ?? 0, `${what} in`, -MAX_FRAMES, MAX_FRAMES),
    out: v.out === null || v.out === undefined ? null : int(v.out, `${what} out`, -MAX_FRAMES, MAX_FRAMES),
    parent: typeof v.parent === 'string' && ID.test(v.parent) ? v.parent : null,
    visible: v.visible !== false,
    locked: v.locked === true,
    label: typeof v.label === 'number' && Number.isInteger(v.label) && v.label >= 0 && v.label <= 16 ? v.label : 0,
    blend: BLEND_MODES.includes(v.blend as BlendMode) ? (v.blend as BlendMode) : 'normal',
    transform: transform(v.transform, what),
  };
  if (v.anchorFixed !== undefined && typeof v.anchorFixed !== 'boolean') throw new SchemaError(`${what}: invalid anchor choice`);
  if (v.anchorFixed === true) out.anchorFixed = true;
  if (v.scaleFree === true) out.scaleFree = true;
  if (v.guide === true) out.guide = true;
  if (v.guideExport === true) out.guideExport = true;
  if (v.notes === true) out.notes = true;
  if (typeof v.cel === 'string' && ID.test(v.cel)) out.cel = v.cel;
  if (v.painted === true && out.cel) out.painted = true;
  if (v.still === true) out.still = true;
  if (v.clip === true) out.clip = true;
  if (v.alphaLock === true) out.alphaLock = true;
  if (v.adjust === true) out.adjust = true;
  if (v.reference === true) out.reference = true;
  if (typeof v.mask === 'string' && Object.prototype.hasOwnProperty.call(drawings, v.mask)) out.mask = v.mask;
  if (v.shapeMasks !== undefined) {
    if (kind !== 'drawings' && kind !== 'comp') throw new SchemaError(`${what}: shape masks need artwork`);
    try { const m = readShapeMasks(v.shapeMasks); if (m) out.shapeMasks = m; } catch (e) { throw new SchemaError(`${what}: ${e instanceof Error ? e.message : String(e)}`); }
  }
  const fx = readEffects(v.effects);
  if (fx) out.effects = fx;
  if (v.styleOrigin !== undefined) {
    if (kind !== 'drawings' && kind !== 'comp') throw new SchemaError(`${what}: effect presets need artwork`);
    try { out.styleOrigin = readEffectStyleOrigin(v.styleOrigin); } catch (e) { throw new SchemaError(`${what}: ${String(e)}`); }
  }
  if (v.title !== undefined && kind !== 'drawings') throw new SchemaError(`${what}: titles must be drawing layers`);
  if (v.caption !== undefined && kind !== 'drawings') throw new SchemaError(`${what}: captions must be drawing layers`);
  if (v.video !== undefined && kind !== 'drawings') throw new SchemaError(`${what}: movies must be drawing layers`);
  if (kind === 'drawings') {
    if (v.tweenVectors === true && !out.adjust && !out.guide && !out.notes && !v.title) out.tweenVectors = true;
    out.exposures = exposureList(v.exposures, what, drawings);
    if (!out.exposures.length) throw new SchemaError(`${what} has no frames`);
    timing(v, out, what);
    if (v.caption !== undefined) {
      try { out.caption = readCaption(v.caption); } catch (e) { throw new SchemaError(`${what}: ${String(e)}`); }
    }
    if (v.video !== undefined) {
      try { out.video = readVideo(v.video); } catch (e) { throw new SchemaError(`${what}: ${String(e)}`); }
    }
    if (v.title !== undefined) {
      try { out.title = readTitle(v.title); } catch (e) { throw new SchemaError(`${what}: ${String(e)}`); }
      if (out.exposures.length !== 1 || !out.still || out.adjust || out.guide || out.cel) throw new SchemaError(`${what}: title must be an independent still drawing`);
    }
    if (isObj(v.parts)) {
      const parts: Partial<Record<PartName, PartFile>> = {};
      for (const n of PART_NAMES) {
        const pv = v.parts[n];
        if (!isObj(pv)) continue;
        const pf: PartFile = {};
        if (pv.visible === false) pf.visible = false;
        if (pv.opacity !== undefined) pf.opacity = prop<number>(pv.opacity, `${what} ${n} opacity`, 1);
        if (typeof pv.tint === 'string' && /^#[0-9a-fA-F]{6}$/.test(pv.tint)) pf.tint = pv.tint;
        const gv = pv.grad;
        if (pf.tint && isObj(gv) && (gv.kind === 'linear' || gv.kind === 'radial') && typeof gv.color2 === 'string' && /^#[0-9a-fA-F]{6}$/.test(gv.color2)) {
          const ang = typeof gv.angle === 'number' && Number.isFinite(gv.angle) ? ((Math.round(gv.angle) % 360) + 360) % 360 : 0;
          pf.grad = { kind: gv.kind, color2: gv.color2, angle: ang };
        }
        if (pv.offset !== undefined) pf.offset = prop<Vec2>(pv.offset, `${what} ${n} offset`, 2);
        parts[n] = pf;
      }
      if (Object.keys(parts).length) out.parts = parts;
    }
  } else if (kind === 'comp') {
    const c = str(v.comp, `${what} comp`, 64);
    if (!isObj(comps[c])) throw new SchemaError(`${what} refers to a missing comp "${c}"`);
    out.comp = c;
    timing(v, out, what);
    if (isObj(v.overrides)) {
      const o: Record<string, PropFile> = {};
      for (const [k, p] of Object.entries(v.overrides)) {
        const m = /^([A-Za-z0-9_-]{1,64}):(position|scale|rotation|opacity|anchor|zoom)$/.exec(k);
        if (!m) continue;
        o[k] = prop(p, `${what} override ${k}`, m[2] === 'position' || m[2] === 'scale' || m[2] === 'anchor' ? 2 : 1);
      }
      if (Object.keys(o).length) out.overrides = o;
    }
  } else if (kind === 'camera') {
    out.zoom = v.zoom === undefined ? still(100) : prop<number>(v.zoom, `${what} zoom`, 1);
    if (v.win !== undefined) {
      const win = readWindow(v.win);
      if (!win) throw new SchemaError(`${what}: invalid camera box (width and height are whole pixels, 1 to ${MAX_WINDOW})`);
      out.win = win;
    }
  }
  if (v.win !== undefined && kind !== 'camera') throw new SchemaError(`${what}: only a camera has a camera box`);
  // a format-17 name that migration could not read (it turns near / middle / far into numbers)
  if (v.parallaxDepth !== undefined) throw new SchemaError(`${what}: invalid parallax depth`);
  if (v.depth !== undefined) {
    if (!isDepth(v.depth) || (kind !== 'drawings' && kind !== 'comp')) throw new SchemaError(`${what}: invalid parallax depth`);
    out.depth = v.depth;
  }
  if (v.parallax !== undefined) {
    if (kind !== 'null' || !isObj(v.parallax)) throw new SchemaError(`${what}: invalid parallax control`);
    out.parallax = { panX: prop<number>(v.parallax.panX, `${what} parallax pan`, 1), panY: v.parallax.panY === undefined ? still(0) : prop<number>(v.parallax.panY, `${what} parallax pan Y`, 1), strength: prop<number>(v.parallax.strength, `${what} parallax strength`, 1) };
  }
  return out;
}

/** Schema 17 named a Parallax depth near, middle or far; 18 stores it as a number (same speeds). */
function from17to18(raw: Record<string, unknown>): Record<string, unknown> {
  if (!isObj(raw.comps)) return { ...raw, schema: 18 };
  const layerOf = (l: unknown): unknown => {
    const preset = isObj(l) ? PARALLAX_PRESETS.find((p) => p.id === l.parallaxDepth) : undefined;
    if (!isObj(l) || !preset) return l;
    const { parallaxDepth: _old, ...rest } = l;
    return { ...rest, depth: preset.depth };
  };
  const comps = Object.fromEntries(Object.entries(raw.comps).map(([id, c]) => [id, isObj(c) && Array.isArray(c.layers) ? { ...c, layers: c.layers.map(layerOf) } : c]));
  return { ...raw, comps, schema: 18 };
}

/** Upgrade older files to the current schema, step by step. Refuse newer ones. */
export function migrate(input: unknown): Record<string, unknown> {
  if (!isObj(input)) throw new SchemaError('this is not a 2Dope project');
  let raw: Record<string, unknown> = input;
  if (raw.format !== FORMAT) throw new SchemaError('this is not a 2Dope project (wrong format)');
  const schema = raw.schema;
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1) throw new SchemaError('the project has no valid schema version');
  if (schema > SCHEMA) throw new SchemaError(`this project was made by a newer version of 2Dope (file format ${schema}, this version reads up to ${SCHEMA}). Update 2Dope to open it.`);
  if (schema < 2) raw = from1to2(raw);
  if ((raw.schema as number) < 3) raw = { ...raw, schema: 3 };
  // Schema 4 introduces versioned marks; older sampled geometry needs no refitting.
  if ((raw.schema as number) < 4) raw = { ...raw, schema: 4 };
  // Imported path objects are additive to the runtime; only captures containing them need 5.
  if ((raw.schema as number) < 5) raw = { ...raw, schema: 5 };
  if ((raw.schema as number) < 6) raw = { ...raw, schema: 6 };
  if ((raw.schema as number) < 7) raw = { ...raw, schema: 7 };
  if ((raw.schema as number) < 8) raw = { ...raw, schema: 8 };
  if ((raw.schema as number) < 9) raw = { ...raw, schema: 9 };
  if ((raw.schema as number) < 10) raw = { ...raw, schema: 10 };
  // Movie layers are additive; only files containing them need 11.
  if ((raw.schema as number) < 11) raw = { ...raw, schema: 11 };
  // The Timecode effect is additive; only files using it need 12 (older readers would drop it).
  if ((raw.schema as number) < 12) raw = { ...raw, schema: 12 };
  // Older readers would silently substitute the original paper look for a new finish.
  if ((raw.schema as number) < 13) raw = { ...raw, schema: 13 };
  // Draw on and the simple motion effects are additive; only files using them need 14.
  if ((raw.schema as number) < 14) raw = { ...raw, schema: 14 };
  // Halftone, Starglow and Spot blur are additive; only files using them need 15.
  if ((raw.schema as number) < 15) raw = { ...raw, schema: 15 };
  // Gradient background is additive; only files using it need 16.
  if ((raw.schema as number) < 16) raw = { ...raw, schema: 16 };
  if ((raw.schema as number) < 17) raw = { ...raw, schema: 17 };
  if ((raw.schema as number) < 18) raw = from17to18(raw);
  // Shape masks are additive; only files using them need 19 (older readers would drop them).
  if ((raw.schema as number) < 19) raw = { ...raw, schema: 19 };
  if ((raw.schema as number) < 20) raw = { ...raw, schema: 20 };
  // Separate X / Y is additive; only files using it need 21.
  if ((raw.schema as number) < 21) raw = { ...raw, schema: 21 };
  // Camera boxes are additive; only files using them need 22.
  if ((raw.schema as number) < 22) raw = { ...raw, schema: 22 };
  return raw;
}

/** Check a parsed project.json and return it typed. Throws SchemaError with a readable reason. */
export function validateProjectFile(rawIn: unknown): ProjectFile {
  const raw = migrate(rawIn);
  if (!isObj(raw.canvas)) throw new SchemaError('the project has no canvas size');
  const width = int(raw.canvas.width, 'canvas width', 1, MAX_DIM);
  const height = int(raw.canvas.height, 'canvas height', 1, MAX_DIM);
  if (!isObj(raw.drawings)) throw new SchemaError('the project has no drawings');
  const ids = Object.keys(raw.drawings);
  if (ids.length > MAX_DRAWINGS) throw new SchemaError('the project has too many drawings');

  const drawings: Record<string, DrawingFile> = {};
  const sounds: NonNullable<ProjectFile['sounds']> = {};
  if (raw.sounds !== undefined) {
    if (!isObj(raw.sounds) || Object.keys(raw.sounds).length > 64) throw new SchemaError('the project has too many audio assets');
    for (const [id, sound] of Object.entries(raw.sounds)) {
      if (!ID.test(id) || !isObj(sound) || typeof sound.path !== 'string' || !SOUND_PATH.test(sound.path)) throw new SchemaError('an audio asset has an invalid path or id');
      sounds[id] = { name: str(sound.name, 'audio name'), path: sound.path, duration: num(sound.duration, 'audio duration', 0.001, 600) };
    }
  }
  const fonts: NonNullable<ProjectFile['fonts']> = {};
  if (raw.fonts !== undefined) {
    if (!isObj(raw.fonts) || Object.keys(raw.fonts).length > MAX_PROJECT_FONTS) throw new SchemaError('the project has too many fonts');
    for (const [id, font] of Object.entries(raw.fonts)) {
      if (!ID.test(id) || !isObj(font) || typeof font.path !== 'string' || !FONT_PATH.test(font.path)) throw new SchemaError('a font has an invalid path or id');
      fonts[id] = { name: str(font.name, 'font name'), path: font.path };
    }
  }
  const videos: NonNullable<ProjectFile['videos']> = {};
  if (raw.videos !== undefined) {
    if (!isObj(raw.videos) || Object.keys(raw.videos).length > 64) throw new SchemaError('the project has too many movies');
    for (const [id, video] of Object.entries(raw.videos)) {
      if (!ID.test(id) || !isObj(video) || typeof video.path !== 'string' || !VIDEO_PATH.test(video.path)) throw new SchemaError('a movie has an invalid path or id');
      videos[id] = { name: str(video.name, 'movie name'), path: video.path, duration: num(video.duration, 'movie duration', 0.001, VIDEO_MAX_SECONDS + 1), width: int(video.width, 'movie width', 1, 16384), height: int(video.height, 'movie height', 1, 16384), fps: num(video.fps, 'movie fps', 1, 240) };
    }
  }
  let vectorTotal = 0;
  let vectorResources = 0;
  for (const id of ids) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new SchemaError(`drawing id "${id}" is not allowed`);
    const d = (raw.drawings as Record<string, unknown>)[id];
    if (!isObj(d)) throw new SchemaError(`drawing ${id} is not an object`);
    const planes: Record<'line' | 'fill', string | null> = { line: null, fill: null };
    for (const k of ['line', 'fill'] as const) {
      const p = d[k] ?? null;
      if (p !== null && (typeof p !== 'string' || !ASSET_PATH.test(p))) throw new SchemaError(`drawing ${id} has a bad ${k} asset path`);
      planes[k] = p as string | null;
    }
    const vectors = Array.isArray(d.vectors) ? d.vectors : [];
    vectorTotal += vectors.length;
    if (vectorTotal > MAX_VECTORS) throw new SchemaError('the project has too many vector strokes');
    const role = d.role === 'key' || d.role === 'breakdown' || d.role === 'inbetween' ? d.role : null;
    drawings[id] = { num: int(d.num, `drawing ${id} number`, 1, 1e9), ...planes, vectors: vectors.map(stroke), ...(role ? { role } : {}) };
    for(const rec of drawings[id]!.vectors)vectorResources+=vectorResourceCost(rec);
    if(vectorResources>VECTOR_RESOURCE_BUDGET)throw new SchemaError('The project exceeds the 64 MB vector material/clip budget');
  }

  if (!isObj(raw.comps)) throw new SchemaError('the project has no comps');
  const compIds = Object.keys(raw.comps);
  if (compIds.length < 1 || compIds.length > MAX_COMPS) throw new SchemaError('the project has no comps, or too many');
  const folders: ProjectFile['folders'] = {};
  if (isObj(raw.folders)) {
    for (const [id, f] of Object.entries(raw.folders)) {
      if (!ID.test(id) || !isObj(f)) continue;
      folders[id] = { name: str(f.name ?? 'Folder', 'folder name'), parent: typeof f.parent === 'string' && f.parent !== id ? f.parent : null };
    }
    for (const f of Object.values(folders)) if (f.parent && !folders[f.parent]) f.parent = null;
  }
  let frames = 0;
  const comps: Record<string, CompFile> = {};
  for (const id of compIds) {
    if (!ID.test(id)) throw new SchemaError(`comp id "${id}" is not allowed`);
    const c = (raw.comps as Record<string, unknown>)[id];
    if (!isObj(c)) throw new SchemaError(`comp ${id} is not an object`);
    const cw = int(c.width, `comp ${id} width`, 1, MAX_DIM);
    const ch = int(c.height, `comp ${id} height`, 1, MAX_DIM);
    if (!Array.isArray(c.layers) || c.layers.length > MAX_LAYERS) throw new SchemaError(`comp ${id} has no layer list, or too many layers`);
    const layerIds = new Set<string>();
    const layers = c.layers.map((l: unknown, i: number) => {
      const ly = layer(l, `comp ${id} layer ${i + 1}`, drawings, raw.comps as Record<string, unknown>);
      if (layerIds.has(ly.id)) throw new SchemaError(`comp ${id} has two layers with id ${ly.id}`);
      layerIds.add(ly.id);
      if (ly.exposures) {
        for (const e of ly.exposures) frames += e.length;
        if (frames > MAX_FRAMES) throw new SchemaError('the timeline is too long');
      }
      return ly;
    });
    for (const ly of layers) if (ly.parent && (!layerIds.has(ly.parent) || ly.parent === ly.id)) ly.parent = null;
    const bg = c.background;
    let animationRanges: AnimationRange[] | undefined;
    if (c.animationRanges !== undefined) {
      try { animationRanges = readAnimationRanges(c.animationRanges); }
      catch (e) { throw new SchemaError(`comp ${id}: ${(e as Error).message}`); }
    }
    let playbackRange: CompFile['playbackRange'];
    if (c.playbackRange !== undefined) {
      if (!isObj(c.playbackRange)) throw new SchemaError(`comp ${id} playback range must be an interval`);
      const start = int(c.playbackRange.start, 'playback range start', 0, MAX_FRAMES - 1);
      const end = int(c.playbackRange.end, 'playback range end', 1, MAX_FRAMES);
      if (end <= start) throw new SchemaError('playback range end must follow its start');
      playbackRange = { start, end };
    }
    let markers: CompFile['markers'];
    if (c.markers !== undefined) {
      if (!Array.isArray(c.markers) || c.markers.length > MAX_MARKERS) throw new SchemaError(`comp ${id} markers must be a short list`);
      const seen = new Set<number>();
      markers = c.markers.map((m: unknown) => {
        if (!isObj(m) || typeof m.name !== 'string') throw new SchemaError(`comp ${id} has a marker without a name`);
        const frame = int(m.frame, 'marker frame', 0, MAX_FRAMES - 1);
        if (seen.has(frame)) throw new SchemaError(`comp ${id} has two markers on one frame`);
        seen.add(frame);
        return { frame, name: markerName(m.name) };
      }).sort((a, b) => a.frame - b.frame);
    }
    comps[id] = {
      ...(playbackRange ? { playbackRange } : {}),
      ...(animationRanges?.length ? { animationRanges } : {}),
      ...(markers?.length ? { markers } : {}),
      name: str(c.name ?? 'Comp', `comp ${id} name`),
      ...(c.asset === true ? { asset: true } : {}),
      width: cw,
      height: ch,
      fps: int(c.fps, `comp ${id} fps`, 1, 120),
      duration: c.duration === null || c.duration === undefined ? null : int(c.duration, `comp ${id} duration`, 1, MAX_FRAMES),
      background: typeof bg === 'string' && /^#[0-9a-fA-F]{6}$/.test(bg) ? bg : null,
      folder: typeof c.folder === 'string' && folders[c.folder] ? c.folder : null,
      layers,
    };
    if (c.audio !== undefined) {
      if (!Array.isArray(c.audio) || c.audio.length > 64) throw new SchemaError('too many audio clips');
      const clipIds = new Set<string>();
      comps[id]!.audio = c.audio.map((rawClip: unknown): SoundClip => {
        if (!isObj(rawClip) || typeof rawClip.id !== 'string' || !ID.test(rawClip.id) || clipIds.has(rawClip.id)) throw new SchemaError('invalid or duplicate audio clip id');
        clipIds.add(rawClip.id);
        const asset = typeof rawClip.asset === 'string' ? rawClip.asset : '';
        const sound = sounds[asset];
        if (!sound) throw new SchemaError('an audio clip references a missing asset');
        const trimIn = num(rawClip.trimIn, 'audio source in', 0, sound.duration);
        const trimOut = num(rawClip.trimOut, 'audio source out', 0.001, sound.duration + 0.0001);
        if (trimOut <= trimIn) throw new SchemaError('audio source out must follow source in');
        let link: SoundClip['link'] = null;
        if (rawClip.link !== null && rawClip.link !== undefined) {
          const a = rawClip.link;
          if (!isObj(a) || typeof a.layer !== 'string' || !ID.test(a.layer) || typeof a.drawing !== 'string' || !ID.test(a.drawing)) throw new SchemaError('invalid audio panel link');
          link = { layer: a.layer, drawing: a.drawing, occurrence: int(a.occurrence ?? 0, 'audio panel occurrence', 0, MAX_FRAMES), offset: int(a.offset, 'audio panel offset', -MAX_FRAMES, MAX_FRAMES) };
          if (a.panelId !== undefined) {
            if (typeof a.panelId !== 'string' || a.panelId.length > 64 || !ID.test(a.panelId)) throw new SchemaError('invalid audio panel identity');
            link.panelId = a.panelId;
          }
        }
        return { id: rawClip.id, asset, name: str(rawClip.name, 'clip name'), start: int(rawClip.start, 'audio start', 0, MAX_FRAMES), trimIn, trimOut, gain: num(rawClip.gain, 'audio volume', 0, 2), muted: rawClip.muted === true, link };
      });
    }
    if (Array.isArray(c.pins)) {
      const pins = c.pins
        .filter((p): p is { layer: string; prop: PinProp } => isObj(p) && typeof p.layer === 'string' && layerIds.has(p.layer) && PIN_PROPS.includes(p.prop as PinProp))
        .map((p) => ({ layer: p.layer, prop: p.prop }));
      if (pins.length) comps[id]!.pins = pins;
    }
  }
  const main = typeof raw.main === 'string' && comps[raw.main] ? raw.main : compIds[0]!;
  // a comp may not contain itself, directly or through other comps
  const model = compsFromFile({ comps } as ProjectFile);
  for (const c of model.values()) for (const l of c.layers) if (l.kind === 'comp' && wouldCycle(c.id, l.comp, model)) throw new SchemaError(`comp ${c.id} contains itself`);

  return {
    format: FORMAT,
    schema: raw.schema as number,
    savedBy: typeof raw.savedBy === 'string' ? raw.savedBy.slice(0, 80) : 'unknown',
    name: typeof raw.name === 'string' ? raw.name.slice(0, 120) : 'Untitled',
    ...(readProjectInterface(raw.projectInterface) ? { projectInterface: readProjectInterface(raw.projectInterface) } : {}),
    ...(readSavedSelection(raw.savedSelection, width, height) ? { savedSelection: readSavedSelection(raw.savedSelection, width, height) } : {}),
    ...(readPurpose(raw.purpose) ? { purpose: readPurpose(raw.purpose) } : {}),
    ...(readCharacterGuides(raw.characterGuides) ? { characterGuides: readCharacterGuides(raw.characterGuides) } : {}),
    ...(readAssignment(raw.assignment) ? { assignment: readAssignment(raw.assignment) } : {}),
    created: typeof raw.created === 'string' ? raw.created.slice(0, 40) : new Date(0).toISOString(),
    modified: typeof raw.modified === 'string' ? raw.modified.slice(0, 40) : new Date(0).toISOString(),
    canvas: { width, height },
    fps: comps[main]!.fps,
    main,
    comps,
    folders,
    drawings,
    ...(Object.keys(sounds).length ? { sounds } : {}),
    ...(Object.keys(fonts).length ? { fonts } : {}),
    ...(Object.keys(videos).length ? { videos } : {}),
  };
}

export function parseProjectFile(text: string): ProjectFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SchemaError('project.json is not valid JSON');
  }
  return validateProjectFile(raw);
}

/** Every asset path a project refers to. */
export function assetPaths(p: ProjectFile): Set<string> {
  const s = new Set<string>();
  for (const d of Object.values(p.drawings)) {
    if (d.line) s.add(d.line);
    if (d.fill) s.add(d.fill);
  }
  for (const sound of Object.values(p.sounds ?? {})) s.add(sound.path);
  for (const font of Object.values(p.fonts ?? {})) s.add(font.path);
  for (const video of Object.values(p.videos ?? {})) s.add(video.path);
  return s;
}

/**
 * Serialize with a safety check (as the Craft apps do): the text must read back and validate
 * before anything is written, so a bug can never save a file we cannot open.
 */
export function stringifyProjectFile(p: ProjectFile): string {
  const text = JSON.stringify(p, null, 1);
  parseProjectFile(text);
  return text;
}

// ---------------------------------------------------------------------------------------------
// File <-> model

function sideOf(f: SideFile): Side {
  return { interp: f.interp, slope: f.slope ?? (f.interp === 'linear' ? 1 : 0), influence: f.influence ?? 1 / 3 };
}

function propOf<T extends Value>(f: PropFile<T>): Prop<T> {
  return { value: f.value, keys: f.split ? [] : (f.keys ?? []).map((k): Key<T> => ({ f: k.f, v: k.v, in: sideOf(k.in), out: sideOf(k.out), ...(k.spatial ? { spatial: structuredClone(k.spatial) } : {}) })), ...(f.even ? { even: true } : {}), ...(f.split ? { split: [propOf(f.split[0]), propOf(f.split[1])] as [Prop<number>, Prop<number>] } : {}) };
}

function sideFile(s: Side): SideFile {
  return s.interp === 'bezier' ? { interp: 'bezier', slope: s.slope, influence: s.influence } : { interp: s.interp };
}

export function propFile<T extends Value>(p: Prop<T>): PropFile<T> {
  const out: PropFile<T> = { value: p.value };
  if (p.keys.length) out.keys = p.keys.map((k) => ({ f: k.f, v: k.v, in: sideFile(k.in), out: sideFile(k.out), ...(k.spatial ? { spatial: structuredClone(k.spatial) } : {}) }));
  if (p.even) out.even = true;
  if (p.split) { delete out.keys; out.split = [propFile(p.split[0]), propFile(p.split[1])]; }
  return out;
}

function transformOf(t: TransformFile): Transform {
  return { anchor: propOf(t.anchor), position: propOf(t.position), scale: propOf(t.scale), rotation: propOf(t.rotation), opacity: propOf(t.opacity), ...(t.orient ? { orient: true } : {}) };
}

function transformFile(t: Transform): TransformFile {
  return { anchor: propFile(t.anchor), position: propFile(t.position), scale: propFile(t.scale), rotation: propFile(t.rotation), opacity: propFile(t.opacity), ...(t.orient ? { orient: true } : {}) };
}

/** The comps of a (validated) file as model objects. */
export function compsFromFile(file: Pick<ProjectFile, 'comps'>): Map<string, Comp> {
  const out = new Map<string, Comp>();
  for (const [id, c] of Object.entries(file.comps)) {
    const layers: Layer[] = c.layers.map((l): Layer => {
      const base = {
        id: l.id,
        name: l.name,
        start: l.start,
        in: l.in,
        out: l.out,
        parent: l.parent,
        visible: l.visible,
        locked: l.locked,
        label: l.label,
        blend: l.blend,
        transform: transformOf(l.transform),
        ...(l.anchorFixed ? { anchorFixed: true } : {}),
        ...(l.scaleFree ? { scaleFree: true } : {}),
        ...(l.guide ? { guide: true } : {}),
        ...(l.guideExport ? { guideExport: true } : {}),
        ...(l.notes ? { notes: true } : {}),
        ...(l.cel ? { cel: l.cel } : {}),
        ...(l.painted && l.cel ? { painted: true } : {}),
        ...(l.still ? { still: true } : {}),
        ...(l.clip ? { clip: true } : {}),
        ...(l.alphaLock ? { alphaLock: true } : {}),
        ...(l.adjust ? { adjust: true } : {}),
        ...(l.tweenVectors ? { tweenVectors: true } : {}),
        ...(l.reference ? { reference: true } : {}),
        ...(l.mask ? { mask: l.mask } : {}),
        ...(l.shapeMasks?.length ? { shapeMasks: structuredClone(l.shapeMasks) } : {}),
        ...(l.effects?.length ? { effects: structuredClone(l.effects) } : {}),
        ...(l.styleOrigin ? { styleOrigin: structuredClone(l.styleOrigin) } : {}),
        ...(l.depth !== undefined ? { depth: l.depth } : {}),
      };
      const timed = { play: l.play ?? (l.loop ? 'loop' : 'once'), speed: l.speed ?? 1, single: l.single ?? 0, timeRemap: l.timeRemap ? propOf(l.timeRemap) : null } as const;
      if (l.kind === 'drawings') {
        const layer: DrawingsLayer = { ...base, ...(l.title ? { title: structuredClone(l.title) } : {}), ...(l.caption ? { caption: structuredClone(l.caption) } : {}), ...(l.video ? { video: structuredClone(l.video) } : {}), kind: 'drawings', exposures: (l.exposures ?? []).map((e) => ({ ...e })), ...timed };
        if (l.parts) {
          layer.parts = {};
          for (const n of PART_NAMES) {
            const f = l.parts[n];
            if (!f) continue;
            const d = defaultPart();
            layer.parts[n] = { visible: f.visible !== false, opacity: f.opacity ? propOf(f.opacity) : d.opacity, tint: f.tint ?? null, offset: f.offset ? propOf(f.offset) : d.offset };
            const g = f.grad;
            if (g && (g.kind === 'linear' || g.kind === 'radial') && typeof g.color2 === 'string' && /^#[0-9a-f]{6}$/i.test(g.color2)) {
              layer.parts[n]!.grad = { kind: g.kind, color2: g.color2, angle: Number.isFinite(g.angle) ? ((Math.round(g.angle) % 360) + 360) % 360 : 0 };
            }
          }
        }
        return layer;
      }
      if (l.kind === 'comp') return { ...base, kind: 'comp', comp: l.comp!, ...timed, overrides: Object.fromEntries(Object.entries(l.overrides ?? {}).map(([k, p]) => [k, propOf(p)])) };
      if (l.kind === 'camera') return { ...base, kind: 'camera', zoom: propOf(l.zoom ?? still(100)), ...(l.win ? { win: { ...l.win } } : {}) };
      return { ...base, kind: 'null', ...(l.parallax ? { parallax: { panX: propOf(l.parallax.panX), panY: propOf(l.parallax.panY ?? still(0)), strength: propOf(l.parallax.strength) } } : {}) };
    });
    out.set(id, {
      id,
      ...(c.playbackRange ? { playbackRange: { ...c.playbackRange } } : {}),
      ...(c.animationRanges?.length ? { animationRanges: c.animationRanges.map(r => ({ ...r })) } : {}),
      ...(c.markers?.length ? { markers: c.markers.map((m) => ({ ...m })) } : {}),
      name: c.name,
      ...(c.asset ? { asset: true } : {}),
      width: c.width,
      height: c.height,
      fps: c.fps,
      duration: c.duration,
      background: c.background,
      folder: c.folder,
      layers,
      pins: (c.pins ?? []).map((p) => ({ ...p })),
      ...(c.audio?.length ? { audio: structuredClone(c.audio) } : {}),
    });
  }
  for (const comp of out.values()) migrateStoryComp(comp);
  return out;
}

/** A comp as written in files. */
export function compFile(c: Comp): CompFile {
  const out: CompFile = {
    ...(c.playbackRange ? { playbackRange: { ...c.playbackRange } } : {}),
    ...(c.animationRanges?.length ? { animationRanges: c.animationRanges.map(r => ({ ...r })) } : {}),
    ...(c.markers?.length ? { markers: c.markers.map((m) => ({ ...m })) } : {}),
    ...(c.asset ? { asset: true } : {}),
    name: c.name,
    width: c.width,
    height: c.height,
    fps: c.fps,
    duration: c.duration,
    background: c.background,
    folder: c.folder,
    layers: c.layers.map((l): LayerFile => {
      const base: LayerFile = {
        id: l.id,
        name: l.name,
        kind: l.kind,
        start: l.start,
        in: l.in,
        out: l.out,
        parent: l.parent,
        visible: l.visible,
        locked: l.locked,
        label: l.label,
        blend: l.blend,
        transform: transformFile(l.transform),
      };
      if (l.anchorFixed) base.anchorFixed = true;
      if (l.scaleFree) base.scaleFree = true;
      if (l.guide) base.guide = true;
      if (l.guideExport) base.guideExport = true;
      if (l.notes) base.notes = true;
      if (l.cel) base.cel = l.cel;
      if (l.painted && l.cel) base.painted = true;
      if (l.still) base.still = true;
      if (l.clip) base.clip = true;
      if (l.alphaLock) base.alphaLock = true;
      if (l.adjust) base.adjust = true;
      if (l.kind === 'drawings' && l.tweenVectors) base.tweenVectors = true;
      if (l.reference) base.reference = true;
      if (l.mask) base.mask = l.mask;
      if (l.shapeMasks?.length && (l.kind === 'drawings' || l.kind === 'comp')) base.shapeMasks = readShapeMasks(structuredClone(l.shapeMasks));
      if (l.effects?.length) base.effects = readEffects(l.effects);
      if (l.styleOrigin) base.styleOrigin = readEffectStyleOrigin(l.styleOrigin);
      if (l.depth !== undefined) base.depth = l.depth;
      if (l.kind === 'null' && l.parallax) base.parallax = { panX: propFile(l.parallax.panX), panY: propFile(l.parallax.panY), strength: propFile(l.parallax.strength) };
      const timed: Partial<LayerFile> = {};
      if (l.kind === 'drawings' || l.kind === 'comp') {
        if (l.play !== 'once') timed.play = l.play;
        if (l.speed !== 1) timed.speed = l.speed;
        if (l.single) timed.single = l.single;
        if (l.timeRemap?.keys.length) timed.timeRemap = propFile(l.timeRemap);
      }
      if (l.kind === 'drawings') {
        const out: LayerFile = { ...base, ...(l.title ? { title: readTitle(l.title) } : {}), ...(l.caption ? { caption: readCaption(l.caption) } : {}), ...(l.video ? { video: readVideo(l.video) } : {}), exposures: l.exposures.map((e) => ({ ...e })), ...timed };
        const parts: Partial<Record<PartName, PartFile>> = {};
        for (const n of PART_NAMES) {
          const pt = l.parts?.[n];
          if (!pt || isDefaultPart(pt)) continue;
          const f: PartFile = {};
          if (!pt.visible) f.visible = false;
          if (pt.opacity.keys.length || pt.opacity.value !== 100) f.opacity = propFile(pt.opacity);
          if (pt.tint) f.tint = pt.tint;
          if (pt.grad) f.grad = { ...pt.grad };
          if (pt.offset.keys.length || pt.offset.value[0] || pt.offset.value[1]) f.offset = propFile(pt.offset);
          parts[n] = f;
        }
        if (Object.keys(parts).length) out.parts = parts;
        return out;
      }
      if (l.kind === 'comp') {
        const o = Object.entries(l.overrides ?? {});
        return o.length ? { ...base, comp: l.comp, ...timed, overrides: Object.fromEntries(o.map(([k, p]) => [k, propFile(p)])) } : { ...base, comp: l.comp, ...timed };
      }
      if (l.kind === 'camera') return { ...base, zoom: propFile(l.zoom), ...(l.win ? { win: { w: l.win.w, h: l.win.h } } : {}) };
      return base;
    }),
  };
  if (c.pins.length) out.pins = c.pins.map((p) => ({ ...p }));
  if (c.audio?.length) out.audio = structuredClone(c.audio);
  return out;
}

export function foldersOf(file: Pick<ProjectFile, 'folders'>): BinFolder[] {
  return Object.entries(file.folders ?? {}).map(([id, f]) => ({ id, name: f.name, parent: f.parent }));
}

/** The shot's length in frames. */
export function mainLength(file: ProjectFile): number {
  const comps = compsFromFile(file);
  const c = comps.get(file.main);
  return c ? compLength(c, comps) : 0;
}
