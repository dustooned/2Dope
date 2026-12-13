import type { TitleSpec } from './title';
import type { CaptionSpec } from '../lettering/spec';
import type { VideoSpec } from './video';
import { effectsKey, temporalSamples, type EffectStyleOrigin, type LayerEffect } from './effects';
import { easingSides, mapAxes, mapVec, progress, staticProp, travelAngle, valueAt, type Prop, type Vec2 } from './anim';
import { drawingAt, locate, totalFrames, type Exposure } from './timeline';
import { soundStart, type SoundClip } from './audio';
import { parallaxOffset, type ParallaxControl } from './parallax';
import { masksKey, type ShapeMask } from './shapemask';

/**
 * Comps and layers. One project holds several comps: the shot and any
 * precomps. A comp is a stack of layers, top first. Every view (flipbook strip, X-sheet, layers)
 * reads and edits this one tree.
 *
 * Time: integer frames at the comp's fps. A layer's own time starts at `start`; its keyframes and
 * its drawings are in layer time, so moving a layer moves its animation with it.
 */

export type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten' | 'add';
export const BLEND_MODES: BlendMode[] = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'add'];

/** Layer transform: position of the anchor point, scale %, rotation °, opacity %. */
export interface Transform {
  anchor: Prop<Vec2>;
  position: Prop<Vec2>;
  scale: Prop<Vec2>;
  rotation: Prop<number>;
  opacity: Prop<number>;
  /** Orient along path: the layer also turns to face the way its position is travelling (0° = facing right). */
  orient?: boolean;
}

/** Rotation in degrees at a layer frame, including Orient along path. */
/** What a caption shows at a layer frame (its data and keyed values), for frame keys and caches. */
/** Which letter outlines have loaded (set by the caption renderer): Write on draws differently once they have. */
let glyphStamp: () => string = () => '';
export function setGlyphStamp(f: () => string): void { glyphStamp = f; }

export function captionSignature(c: CaptionSpec, f: number): string {
  const { keys, ...rest } = c;
  const now = keys ? Object.entries(keys).map(([k, t]) => `${k}=${t && t.keys.length ? valueAt(t as unknown as Prop<number>, f).toFixed(3) : ''}`).join(',') : '';
  // moving letters (Shake, Wave, Jitter) look different every frame, even with still settings
  const moving = (['shake', 'wave', 'jitter'] as const).some(k => { const t = keys?.[k]; return (t && t.keys.length ? valueAt(t as unknown as Prop<number>, f) : c.values?.[k] ?? 0) > 0; });
  const writing = (keys?.writeOn?.keys.length ? valueAt(keys.writeOn as unknown as Prop<number>, f) : c.values?.writeOn ?? 100) < 100;
  return `#${JSON.stringify(rest)}|${now}${moving ? `@${f}` : ''}${writing ? `~${glyphStamp()}` : ''}`;
}

export function rotationAt(t: Transform, f: number): number {
  return valueAt(t.rotation, f) + (t.orient ? travelAngle(t.position, f) : 0);
}

interface LayerBase {
  /** The user chose this pivot; do not automatically recenter it on the first transform. */
  anchorFixed?: boolean;
  /** Scale's Keep proportions lock is off (X and Y change separately). Absent: the lock is on. */
  scaleFree?: boolean;
  id: string;
  name: string;
  /** Comp frame where the layer's frame 0 sits. */
  start: number;
  /** First comp frame the layer is visible. */
  in: number;
  /** Comp frame after the last visible one; null = until its content ends (or forever for cameras/nulls). */
  out: number | null;
  /** Parent layer id (in the same comp): this layer moves with it. */
  parent: string | null;
  visible: boolean;
  locked: boolean;
  /** Timeline label colour index (0 = none). */
  label: number;
  blend: BlendMode;
  transform: Transform;
  /**
   * A guide layer (the storyboard / animatic, references): shown in every view, left out of
   * exports unless `guideExport` is on.
   */
  guide?: boolean;
  guideExport?: boolean;
  /**
   * A notes layer (a guide): a teacher's or classmate's draw-over corrections. It shows at full
   * strength while you work (even with Others hidden) and is never exported.
   */
  notes?: boolean;
  /** Linked art layers: drawings layers sharing a `cel` group keep the same cels and timing. */
  cel?: string;
  /**
   * Painted track: every member of this cel group is one paint layer of each frame. The rail shows
   * the group as one track; Draw's Layers panel lists the frame's layers. Older builds read it as
   * plain linked art layers (they render the same).
   */
  painted?: boolean;
  /** A still layer (background, object): one drawing held for the whole shot. */
  still?: boolean;
  /** Clipping mask: shows only where the first unclipped layer below has paint. */
  clip?: boolean;
  /** Alpha Lock: brushes change only pixels that already have paint. */
  alphaLock?: boolean;
  /**
   * Adjustment layer: its own drawing is not shown; its effects work on everything
   * below it in the comp, mixed in by the layer's opacity. Older builds draw it as an ordinary layer.
   */
  adjust?: boolean;
  /** Reference: Fill and ColorDrop on any layer use this layer's lines as edges. */
  reference?: boolean;
  /** Layer mask: a drawing whose paint hides this layer (on every frame); erasing it reveals again. */
  mask?: string;
  /** Shape masks: keyed Bezier outlines that cut this layer, top to bottom (core/shapemask.ts). Format 19. */
  shapeMasks?: ShapeMask[];
  /** Effects (line boil...), in order; see core/effects.ts. */
  effects?: LayerEffect[];
  styleOrigin?: EffectStyleOrigin;
  /**
   * How far back this artwork sits under the comp's Parallax control, 0 (the reference plane) to 2;
   * absent = not in Parallax (core/parallax.ts). Format 18.
   */
  depth?: number;
}

/** Is this layer left out of a final render? */
export function skippedInExport(l: { guide?: boolean; guideExport?: boolean }): boolean {
  return l.guide === true && l.guideExport !== true;
}

/**
 * How a layer with its own timeline (drawings, precomp) plays it:
 * - once: play it through; past the end it disappears, or holds the last frame if the layer's
 *   out point is set later (so a one-shot can rest on its final pose)
 * - loop: repeat (a walk cycle placed once)
 * - pingpong: forwards, then backwards, and again
 * - single: always show one frame (`single`): a precomp used as a library of poses or mouths
 */
export type PlayMode = 'once' | 'loop' | 'pingpong' | 'single';
export const PLAY_MODES: PlayMode[] = ['once', 'loop', 'pingpong', 'single'];

interface Timed {
  play: PlayMode;
  /** Playback rate (1 = as drawn; 0.5 = half speed). */
  speed: number;
  /** The frame `single` shows (0-based, in the content's own frames). */
  single: number;
  /**
   * Which content frame to show, keyed over time (0-based content frames). With keys it overrides
   * play mode and speed: hold keys swap frames (lip sync, poses), linear keys ramp, reverse or freeze.
   */
  timeRemap: Prop<number> | null;
}

/** Frame-by-frame drawings, timed by exposures (what the strip and X-sheet edit). */
export interface DrawingsLayer extends LayerBase, Timed {
  title?: TitleSpec;
  /** A live caption (balloon and lettering), drawn instead of the drawing's pixels. Format 10. */
  caption?: CaptionSpec;
  /** A movie this layer plays (its picture under the drawing's paint, and its sound). Format 11. */
  video?: VideoSpec;
  kind: 'drawings';
  exposures: Exposure[];
  /** Interpolate matching authored vectors over the hold before the next drawing. */
  tweenVectors?: boolean;
  /**
   * Settings for the Line and Fill parts of every drawing this layer shows (missing = defaults).
   * They let lines and colour be shown, faded, recoloured or shifted separately across the shot.
   */
  parts?: Partial<Record<PartName, Part>>;
}

/** The two parts of every drawing: linework (line plane + vector strokes) and flat colour. */
export type PartName = 'line' | 'fill';
/** Draw order, bottom first. */
export const PART_NAMES: PartName[] = ['fill', 'line'];
/** What the parts are called on screen ("Fill" is also the Bucket tool, so the colour part is Colour). */
export const PART_LABEL: Record<PartName, string> = { line: 'Ink', fill: 'Colour' };

export interface Part {
  visible: boolean;
  /** 0..100, multiplies the layer's opacity. Keys in layer time. */
  opacity: Prop<number>;
  /** Recolour: every painted pixel of this part takes this colour (its alpha kept). null = own colours. */
  tint: string | null;
  /** Shift relative to the layer, in layer pixels. Keys in layer time. */
  offset: Prop<Vec2>;
  /** With a recolour: a gradient from the tint to a second colour (like the Fill tool's gradients). */
  grad?: PartGrad | null;
}

export interface PartGrad {
  kind: 'linear' | 'radial';
  /** The colour the gradient goes to ("#rrggbb"). */
  color2: string;
  /** Linear: the direction it runs, in degrees (0 = left to right, 90 = top to bottom). */
  angle: number;
}

/** A part's look at a layer frame, for frame keys (two frames that look the same share one key). */
export function partsKey(l: DrawingsLayer, lf: number): string {
  if (!partsActive(l)) return '';
  return PART_NAMES.map((n) => {
    const p = partOf(l, n);
    const o = valueAt(p.offset, lf);
    const g = p.grad ? `${p.grad.kind}${p.grad.color2}${p.grad.angle}` : '';
    return `${p.visible ? 1 : 0}${valueAt(p.opacity, lf).toFixed(2)}${p.tint ?? ''}${g}${o[0].toFixed(2)},${o[1].toFixed(2)}`;
  }).join('/');
}

export function defaultPart(): Part {
  return { visible: true, opacity: staticProp(100), tint: null, offset: staticProp<Vec2>([0, 0]) };
}

/** A drawings layer's settings for one part (defaults when it has none). */
export function partOf(l: DrawingsLayer, name: PartName): Part {
  return l.parts?.[name] ?? defaultPart();
}

/** Does this part look exactly like no settings at all? */
export function isDefaultPart(p: Part): boolean {
  return p.visible && p.tint === null && !p.grad && !p.opacity.keys.length && p.opacity.value === 100 && !p.offset.keys.length && p.offset.value[0] === 0 && p.offset.value[1] === 0;
}

/** Does any part of the layer change how its drawings look? */
export function partsActive(l: DrawingsLayer): boolean {
  return PART_NAMES.some((n) => !!l.parts?.[n] && !isDefaultPart(l.parts[n]!));
}

/** A precomp: another comp placed as one layer. Instances of the same comp share its content. */
export interface CompLayer extends LayerBase, Timed {
  kind: 'comp';
  comp: string;
  /**
   * This instance's own values for the comp's pinned properties, by pin key ("layerId:prop").
   * Keys are in the nested layer's time, like the property they replace.
   */
  overrides: Record<string, Prop>;
}

/** A property of a layer inside a comp, shown as a control on every instance of that comp. */
export interface Pin {
  layer: string;
  prop: PinProp;
}

export type PinProp = 'position' | 'scale' | 'rotation' | 'opacity' | 'anchor' | 'zoom';
export const PIN_PROPS: PinProp[] = ['position', 'scale', 'rotation', 'opacity', 'anchor', 'zoom'];

export const pinKey = (p: Pin) => `${p.layer}:${p.prop}`;

/** A 2D camera. The topmost visible camera frames the comp; `zoom` 100 % shows the comp as is. */
export interface CameraLayer extends LayerBase {
  kind: 'camera';
  zoom: Prop<number>;
  /**
   * Camera box: the window this camera frames, in comp pixels, and the size it delivers. Absent:
   * the page. Static (not keyed): a changing window would change the export size mid-shot.
   */
  win?: CameraWindow;
}

export interface CameraWindow { w: number; h: number }
/** Largest window side: the biggest image the exporters write. */
export const MAX_WINDOW = 8192;

/** A valid window (integers 1..MAX_WINDOW), or null. */
export function readWindow(v: unknown): CameraWindow | null {
  if (!v || typeof v !== 'object') return null;
  const { w, h } = v as Record<string, unknown>;
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_WINDOW;
  return ok(w) && ok(h) ? { w, h } : null;
}

/** An invisible handle to parent other layers to. */
export interface NullLayer extends LayerBase {
  kind: 'null';
  /** Set on the comp's Parallax control: the shared pan and strength. Format 17; Pan Y, 18. */
  parallax?: ParallaxControl;
}

export type Layer = DrawingsLayer | CompLayer | CameraLayer | NullLayer;

export interface Comp {
  /** Saved export/preview intervals, fixed on this comp clock. Additive metadata. */
  animationRanges?: import('./animationranges').AnimationRange[];
  /** Preview loop only; does not change duration, nested playback or exports. */
  playbackRange?: import('./playback').PlaybackRange;
  /** Named frames for the animator; never drawn or exported. */
  markers?: import('./markers').Marker[];
  /** Reusable local artwork; instances reference this comp instead of flattening its layers. */
  asset?: boolean;
  /** Audio clips use this comp's clock; independent of drawing-layer visibility. */
  audio?: SoundClip[];
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  /** Frames; null = as long as its content. */
  duration: number | null;
  /** Solid background colour (#rrggbb), or null for transparent. */
  background: string | null;
  /** Project bin folder, or null for the top level. */
  folder: string | null;
  /** Top of the stack first. */
  layers: Layer[];
  /** Properties exposed to instances. */
  pins: Pin[];
}

/** A folder in the project bin (comps, later images and audio). */
export interface BinFolder {
  id: string;
  name: string;
  parent: string | null;
}

// ---------------------------------------------------------------------------------------------
// Construction

export function newTransform(width: number, height: number, at: Vec2 = [width / 2, height / 2]): Transform {
  return {
    anchor: staticProp<Vec2>([width / 2, height / 2]),
    position: staticProp<Vec2>([at[0], at[1]]),
    scale: staticProp<Vec2>([100, 100]),
    rotation: staticProp(0),
    opacity: staticProp(100),
  };
}

function base(id: string, name: string, width: number, height: number, compW: number, compH: number): LayerBase {
  return {
    id,
    name,
    start: 0,
    in: 0,
    out: null,
    parent: null,
    visible: true,
    locked: false,
    label: 0,
    blend: 'normal',
    transform: { ...newTransform(width, height, [compW / 2, compH / 2]) },
  };
}

/** The default timing of a new drawings or precomp layer: play once at normal speed. */
export const ONCE: Timed = { play: 'once', speed: 1, single: 0, timeRemap: null };

/** A drawings layer whose page is `w`×`h`, centred in a `compW`×`compH` comp. */
export function drawingsLayer(id: string, name: string, exposures: Exposure[], w: number, h: number, compW = w, compH = h): DrawingsLayer {
  return { ...base(id, name, w, h, compW, compH), kind: 'drawings', exposures, ...ONCE };
}

export function compLayer(id: string, name: string, nested: Comp, parent: Comp): CompLayer {
  return { ...base(id, name, nested.width, nested.height, parent.width, parent.height), kind: 'comp', comp: nested.id, ...ONCE, overrides: {} };
}

export function cameraLayer(id: string, comp: Comp): CameraLayer {
  return { ...base(id, 'Camera', comp.width, comp.height, comp.width, comp.height), kind: 'camera', zoom: staticProp(100) };
}

export function nullLayer(id: string, name: string, comp: Comp): NullLayer {
  return { ...base(id, name, 0, 0, comp.width, comp.height), kind: 'null' };
}

export function newComp(id: string, name: string, width: number, height: number, fps: number): Comp {
  return { id, name, width, height, fps, duration: null, background: null, folder: null, layers: [], pins: [] };
}

/**
 * The comp as one instance shows it: pinned properties take this instance's overrides. Without
 * overrides it is the comp itself (no copy).
 */
export function instanceComp(nested: Comp, l: CompLayer): Comp {
  const keys = Object.keys(l.overrides ?? {});
  if (!keys.length) return nested;
  const live = new Set(nested.pins.map(pinKey));
  let changed = false;
  const layers = nested.layers.map((x) => {
    let copy: Layer | null = null;
    for (const k of keys) {
      const [id, prop] = k.split(':') as [string, PinProp];
      if (id !== x.id || !live.has(k)) continue;
      copy ??= { ...x, transform: { ...x.transform } } as Layer;
      const p = l.overrides[k]!;
      if (prop === 'zoom') {
        if (copy.kind === 'camera') copy.zoom = p as Prop<number>;
      } else (copy.transform as unknown as Record<string, Prop>)[prop] = p;
      changed = true;
    }
    return copy ?? x;
  });
  return changed ? { ...nested, layers } : nested;
}

// ---------------------------------------------------------------------------------------------
// Time

/** Layer frame for a comp frame. */
export function layerFrame(l: Layer, compFrame: number): number {
  return compFrame - l.start;
}

/** How long a layer's own content is, in its frames (null = no natural end). */
export function contentLength(l: Layer, comps: ReadonlyMap<string, Comp>): number | null {
  if (l.kind === 'drawings') return totalFrames(l.exposures);
  if (l.kind === 'comp') {
    const c = comps.get(l.comp);
    return c ? compLength(c, comps) : 0;
  }
  return null;
}

/** Content frames per comp frame: the content's fps over the comp's, times speed. */
function rate(l: DrawingsLayer | CompLayer, comps: ReadonlyMap<string, Comp>, parentFps?: number): number {
  let r = Math.max(0.01, l.speed || 1);
  if (l.kind === 'comp' && parentFps) {
    const n = comps.get(l.comp);
    if (n) r *= n.fps / parentFps;
  }
  return r;
}

/** Does the layer's timing keep going past its content (loops, ping-pong, a held frame, remap)? */
export function playsOn(l: Layer): boolean {
  if (l.kind !== 'drawings' && l.kind !== 'comp') return true;
  return l.play !== 'once' || (l.timeRemap?.keys.length ?? 0) > 0;
}

/**
 * The comp frame after the layer's last visible frame. `parentFps` is the fps of the comp the
 * layer is in (needed when a precomp runs at another rate).
 */
export function layerEnd(l: Layer, comps: ReadonlyMap<string, Comp>, parentFps?: number): number {
  if (l.out !== null) return l.out;
  if (l.kind !== 'drawings' && l.kind !== 'comp') return Number.POSITIVE_INFINITY;
  if (playsOn(l)) return Number.POSITIVE_INFINITY;
  const len = contentLength(l, comps) ?? 0;
  return l.start + Math.ceil(len / rate(l, comps, parentFps) - 1e-9);
}

/** Is the layer showing at this comp frame? */
export function activeAt(l: Layer, compFrame: number, comps: ReadonlyMap<string, Comp>, parentFps?: number): boolean {
  return l.visible && compFrame >= l.in && compFrame < layerEnd(l, comps, parentFps);
}

/**
 * The layer to paint on while a caption layer is selected (paint on a caption's own layer would
 * move and scale with it): the first paintable drawing layer showing at this frame, looking below
 * the caption first, then above. Null when there is none.
 */
export function paintLayerForCaption(c: Comp, captionId: string, compFrame: number, comps: ReadonlyMap<string, Comp>): DrawingsLayer | null {
  const at = c.layers.findIndex((l) => l.id === captionId);
  for (const l of [...c.layers.slice(at + 1), ...c.layers.slice(0, Math.max(0, at))]) {
    if (l.kind === 'drawings' && !l.caption && !l.title && !l.adjust && !l.guide && !l.notes && !l.locked && activeAt(l, compFrame, comps, c.fps)) return l;
  }
  return null;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * The single place that decides which frame of its content a drawings or precomp layer shows at
 * a comp frame (0-based content frame), or null when it shows nothing. Time remap wins, then
 * play mode, speed and fps.
 */
export function contentFrameAt(l: DrawingsLayer | CompLayer, compFrame: number, len: number, comps: ReadonlyMap<string, Comp>, parentFps?: number): number | null {
  if (!l.visible || compFrame < l.in || (l.out !== null && compFrame >= l.out)) return null;
  if (len <= 0) return null;
  const lf = layerFrame(l, compFrame);
  const last = len - 1;
  if (l.timeRemap && l.timeRemap.keys.length) return Math.max(0, Math.min(last, Math.round(valueAt(l.timeRemap, lf))));
  if (l.play === 'single') return Math.max(0, Math.min(last, Math.round(l.single)));
  if (lf < 0) return null;
  const f = Math.floor(lf * rate(l, comps, parentFps) + 1e-9);
  if (l.play === 'loop') return mod(f, len);
  if (l.play === 'pingpong') {
    if (len === 1) return 0;
    const r = mod(f, 2 * last);
    return r <= last ? r : 2 * last - r;
  }
  if (f <= last) return f;
  return l.out !== null ? last : null; // once: hold the last frame only if the layer was made longer
}

/**
 * The timeline an export renders: the whole shot (`main`), also while a group inside it is open,
 * unless the timeline open now is not part of the shot at all (an asset opened on its own): then
 * that timeline, so the export is what Motion shows.
 */
export function exportComp(p: { main: string; activeComp?: string; comps: ReadonlyMap<string, Comp> }): Comp | undefined {
  const main = p.comps.get(p.main);
  const open = p.activeComp === undefined ? undefined : p.comps.get(p.activeComp);
  if (!open || !main || open === main) return main ?? open;
  const seen = new Set<string>(), stack = [main.id];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const l of p.comps.get(id)?.layers ?? []) {
      if (l.kind !== 'comp') continue;
      if (l.comp === open.id) return main;
      stack.push(l.comp);
    }
  }
  return open;
}

/**
 * A comp's length in frames: its set duration, or the end of its last layer that ends (at least
 * 1). Guards against precomp cycles (the schema refuses them too).
 */
export function compLength(c: Comp, comps: ReadonlyMap<string, Comp>, seen: Set<string> = new Set()): number {
  if (c.duration !== null) return c.duration;
  if (seen.has(c.id)) return 1;
  seen.add(c.id);
  let end = 1;
  for (const clip of c.audio ?? []) {
    const start = soundStart(clip, c);
    if (start !== null) end = Math.max(end, Math.ceil(start + (clip.trimOut - clip.trimIn) * c.fps));
  }
  for (const l of c.layers) {
    if (l.out !== null) end = Math.max(end, l.out);
    else if (l.kind === 'drawings') {
      if (!playsOn(l)) end = Math.max(end, layerEnd(l, comps, c.fps));
      else end = Math.max(end, l.start + totalFrames(l.exposures));
    } else if (l.kind === 'comp') {
      const n = comps.get(l.comp);
      if (!n) continue;
      const len = compLength(n, comps, new Set(seen));
      end = Math.max(end, l.start + Math.ceil(len / rate(l, comps, c.fps) - 1e-9));
    }
  }
  return end;
}

/** Which drawing a drawings layer shows at a comp frame, or null (before/after it, or hidden). */
export function drawingOf(l: DrawingsLayer, compFrame: number): string | null {
  const f = contentFrameAt(l, compFrame, totalFrames(l.exposures), EMPTY);
  return f === null ? null : drawingAt(l.exposures, f);
}

export function vectorTweenAt(l: DrawingsLayer, frame: number): { next: string; t: number } | null {
  if (!l.tweenVectors) return null;
  const f = contentFrameAt(l, frame, totalFrames(l.exposures), EMPTY);
  const at = f === null ? null : locate(l.exposures, f);
  if (!at || at.offset <= 0) return null;
  const current = l.exposures[at.index]!, next = l.exposures[at.index + 1]?.drawing;
  if (!current.drawing || !next || next === current.drawing) return null;
  const x = at.offset / current.length;
  const e = current.ease && easingSides(current.ease);
  return { next, t: e ? progress(e.out, e.in, x) : x };
}

const EMPTY: ReadonlyMap<string, Comp> = new Map();

/** The nested comp frame a precomp layer shows at a parent comp frame (converting fps if they differ). */
export function nestedFrame(l: CompLayer, compFrame: number, parentFps: number, nested: Comp, comps: ReadonlyMap<string, Comp>): number | null {
  return contentFrameAt(l, compFrame, compLength(nested, comps), comps, parentFps);
}

// ---------------------------------------------------------------------------------------------
// Space: 2D affine matrices [a, b, c, d, e, f] (same order as DOMMatrix / canvas setTransform)

export type Mat = [number, number, number, number, number, number];
export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];

export function mul(m: Mat, n: Mat): Mat {
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}

export function invert(m: Mat): Mat {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-12) return [...IDENTITY];
  const a = m[3] / det;
  const b = -m[1] / det;
  const c = -m[2] / det;
  const d = m[0] / det;
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}

export function apply(m: Mat, p: Vec2): Vec2 {
  return [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
}

const translate = (x: number, y: number): Mat => [1, 0, 0, 1, x, y];
const scaling = (x: number, y: number): Mat => [x, 0, 0, y, 0, 0];
function rotating(deg: number): Mat {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, s, -s, c, 0, 0];
}

/** A layer's own transform at a comp frame (keys are in layer time): T(position) R(rotation) S(scale) T(−anchor). */
export function localMatrix(l: Layer, compFrame: number): Mat {
  const f = layerFrame(l, compFrame);
  const t = l.transform;
  const [ax, ay] = valueAt(t.anchor, f);
  const [px, py] = valueAt(t.position, f);
  const [sx, sy] = valueAt(t.scale, f);
  const rot = rotationAt(t, f);
  return mul(mul(mul(translate(px, py), rotating(rot)), scaling(sx / 100, sy / 100)), translate(-ax, -ay));
}

/** Layer space → comp space, through its parents. Parent cycles are cut. */
/**
 * A caption as it shows at a comp frame: a tail that follows a layer points at its spot on that
 * layer (moving, turning and scaling with it), in the caption layer's own page units. A bend moves
 * with the tip by the same amount. Unchanged (the same object) when no tail follows anything.
 */
export function captionAtFrame(c: Comp, l: DrawingsLayer, compFrame: number): CaptionSpec | undefined {
  const cap = l.caption;
  if (!cap || !cap.tails.some(t => t.follow)) return cap;
  const mine = invert(worldMatrix(c, l, compFrame));
  if (!mine) return cap;
  return {
    ...cap,
    tails: cap.tails.map(t => {
      const target = t.follow ? c.layers.find(x => x.id === t.follow!.layer) : undefined;
      if (!t.follow || !target || target.id === l.id) return t;
      const [x, y] = apply(mine, apply(worldMatrix(c, target, compFrame), t.follow.at));
      const dx = x - t.x, dy = y - t.y;
      return { ...t, x, y, ...(t.bend ? { bend: [t.bend[0] + dx / 2, t.bend[1] + dy / 2] as [number, number] } : {}) };
    }),
  };
}

/**
 * Layer space → comp space as it shows: transform, parents, then the Parallax shift (added once,
 * for this layer alone). `parallax: false` gives the authored motion (compare view, re-parenting).
 */
export function worldMatrix(c: Comp, l: Layer, compFrame: number, parallax = true): Mat {
  let m = localMatrix(l, compFrame);
  const seen = new Set([l.id]);
  let p = l.parent;
  while (p && !seen.has(p)) {
    seen.add(p);
    const pl = c.layers.find((x) => x.id === p);
    if (!pl) break;
    m = mul(localMatrix(pl, compFrame), m);
    p = pl.parent;
  }
  return parallax ? shifted(c, l, compFrame, m) : m;
}

function shifted(c: Comp, l: Layer, compFrame: number, m: Mat): Mat {
  const [dx, dy] = parallaxOffset(c, l, compFrame);
  return dx || dy ? [m[0], m[1], m[2], m[3], m[4] + dx, m[5] + dy] : m;
}

/** The space a layer's Position is measured in, as it shows: its parent's, plus its own Parallax shift. */
export function positionSpace(c: Comp, l: Layer, compFrame: number, parallax = true): Mat {
  const parent = l.parent ? c.layers.find((x) => x.id === l.parent) : undefined;
  const m: Mat = parent ? worldMatrix(c, parent, compFrame, false) : [...IDENTITY];
  return parallax ? shifted(c, l, compFrame, m) : m;
}

/** Opacity 0..1 at a comp frame (not inherited from parents). */
export function opacityAt(l: Layer, compFrame: number): number {
  return Math.min(1, Math.max(0, valueAt(l.transform.opacity, layerFrame(l, compFrame)) / 100));
}

/** The camera that frames the comp at this frame: the topmost visible, active camera layer. */
export function activeCamera(c: Comp, compFrame: number, comps: ReadonlyMap<string, Comp>): CameraLayer | null {
  for (const l of c.layers) if (l.kind === 'camera' && activeAt(l, compFrame, comps)) return l;
  return null;
}

export function cameraPose(c: Comp, cam: CameraLayer, compFrame: number): { position: Vec2; rotation: number; zoom: number } {
  const f = layerFrame(cam, compFrame);
  const world = worldMatrix(c, cam, compFrame);
  return {
    position: apply(world, valueAt(cam.transform.anchor, f)),
    rotation: Math.atan2(world[1], world[0]) * (180 / Math.PI),
    zoom: Math.max(1, valueAt(cam.zoom, f)),
  };
}

/** The window a camera frames: its camera box, or the page. */
export function cameraWindow(c: Comp, cam: CameraLayer | null): CameraWindow {
  return cam?.win ?? { w: c.width, h: c.height };
}

/**
 * The size a final render of this comp delivers: the window of its topmost visible camera box,
 * or the page when it has none. Cameras below with another window are fitted into it.
 */
export function deliverySize(c: Comp): { width: number; height: number } {
  for (const l of c.layers) if (l.kind === 'camera' && l.visible && l.win) return { width: l.win.w, height: l.win.h };
  return { width: c.width, height: c.height };
}

/** Camera boxes whose window differs from the delivery size (they get letterboxed in the export). */
export function mismatchedWindows(c: Comp): CameraLayer[] {
  const d = deliverySize(c);
  return c.layers.filter((l): l is CameraLayer => l.kind === 'camera' && l.visible && (l.win?.w ?? c.width) * d.height !== (l.win?.h ?? c.height) * d.width);
}

/** Uniform fit of a w×h rectangle, centred, into an out rectangle (letterbox, never stretch). */
export function fitMatrix(w: number, h: number, out: { width: number; height: number }): Mat {
  if (w === out.width && h === out.height) return [...IDENTITY];
  const s = Math.min(out.width / w, out.height / h);
  return [s, 0, 0, s, (out.width - w * s) / 2, (out.height - h * s) / 2];
}

/** Comp space → the camera's window (0..w, 0..h): what this camera shows, before fitting. */
export function cameraView(c: Comp, cam: CameraLayer, compFrame: number): Mat {
  const win = cameraWindow(c, cam);
  const { position: [px, py], rotation, zoom } = cameraPose(c, cam, compFrame);
  return mul(mul(mul(translate(win.w / 2, win.h / 2), scaling(zoom / 100, zoom / 100)), rotating(-rotation)), translate(-px, -py));
}

/** The camera's frame in comp space: the window's corners, clockwise from top left. */
export function cameraFrame(c: Comp, cam: CameraLayer, compFrame: number): Vec2[] {
  const inv = invert(cameraView(c, cam, compFrame));
  const { w, h } = cameraWindow(c, cam);
  return ([[0, 0], [w, 0], [w, h], [0, h]] as Vec2[]).map(p => apply(inv, p));
}

/**
 * Comp space → what the frame shows, in an `out` frame (default: the page). With no camera the page
 * is fitted into `out` (the identity when `out` is the page). A camera at the comp centre,
 * unrotated, at zoom 100 % with no box is also the identity; moving it right moves the picture
 * left. A camera box's window is fitted into `out`, letterboxed if the shapes differ. The camera's
 * own anchor and scale are ignored; zoom is its own property.
 */
export function viewMatrix(c: Comp, compFrame: number, comps: ReadonlyMap<string, Comp>, out: { width: number; height: number } = { width: c.width, height: c.height }): Mat {
  const cam = activeCamera(c, compFrame, comps);
  if (!cam) return fitMatrix(c.width, c.height, out);
  const win = cameraWindow(c, cam);
  return mul(fitMatrix(win.w, win.h, out), cameraView(c, cam, compFrame));
}

// ---------------------------------------------------------------------------------------------
// Structure checks

/** Would placing `child` inside `parent` make a comp contain itself? */
export function wouldCycle(parentId: string, childId: string, comps: ReadonlyMap<string, Comp>): boolean {
  const stack = [childId];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (id === parentId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const c = comps.get(id);
    if (!c) continue;
    for (const l of c.layers) if (l.kind === 'comp') stack.push(l.comp);
  }
  return false;
}

/** Is any layer of the comp animated or moved from where it was created? (decides if a plain flipbook export suffices) */
export function isPlainFlipbook(c: Comp): boolean {
  if (c.layers.length !== 1) return false;
  const l = c.layers[0]!;
  if (
    l.kind !== 'drawings' ||
    l.guide ||
    partsActive(l) ||
    l.play !== 'once' ||
    l.speed !== 1 ||
    l.timeRemap?.keys.length ||
    l.start !== 0 ||
    l.in !== 0 ||
    l.out !== null ||
    l.blend !== 'normal' ||
    !l.visible
  )
    return false;
  const t = l.transform;
  const still = (p: Prop) => p.keys.length === 0;
  if (![t.anchor, t.position, t.scale, t.rotation, t.opacity].every(still)) return false;
  const [ax, ay] = t.anchor.value;
  const [px, py] = t.position.value;
  return ax === px && ay === py && t.scale.value[0] === 100 && t.scale.value[1] === 100 && t.rotation.value === 0 && t.opacity.value === 100;
}

/**
 * Parent a layer (or unparent with null) without it jumping: its position,
 * rotation and scale are re-expressed in the new parent's space at `compFrame`. Animated values
 * are offset by the same amount at every key. Refuses parent loops (returns false).
 */
export function setParent(c: Comp, l: Layer, parentId: string | null, compFrame: number): boolean {
  if (parentId === l.id) return false;
  for (let p: string | null = parentId, n = 0; p && n < 1000; n++) {
    if (p === l.id) return false;
    p = c.layers.find((x) => x.id === p)?.parent ?? null;
  }
  const parentWorld = (id: string | null): Mat => {
    if (!id) return [...IDENTITY];
    const p = c.layers.find((x) => x.id === id);
    return p ? worldMatrix(c, p, compFrame, false) : [...IDENTITY];
  };
  const oldP = parentWorld(l.parent);
  const newP = parentWorld(parentId);
  // the change that maps old-parent space into new-parent space
  const delta = mul(invert(newP), oldP);
  const dRot = Math.atan2(delta[1], delta[0]) * (180 / Math.PI);
  const dScale = Math.hypot(delta[0], delta[1]);
  const t = l.transform;
  const mapPos = (v: Vec2): Vec2 => apply(delta, v);
  t.position = mapVec(t.position, mapPos);
  t.rotation = { value: t.rotation.value + dRot, keys: t.rotation.keys.map((k) => ({ ...k, v: k.v + dRot })) };
  t.scale = mapAxes(t.scale, (x) => x * dScale, (y) => y * dScale);
  l.parent = parentId;
  return true;
}

// ---------------------------------------------------------------------------------------------
// What a frame shows (for export de-duplication and memory pinning)

export interface FrameContent {
  /** Equal for two frames that render the same pixels (held drawings, no motion). */
  key: string;
  /** Every drawing the frame needs, through precomps. */
  drawings: Set<string>;
  /** Every movie frame the frame shows (asset and seconds into it), through precomps. */
  videos: { asset: string; time: number }[];
}

/** Is a movie frame decoded and ready to draw (set by the renderer)? A frame key changes when it becomes ready. */
let videoReady: (asset: string, time: number) => boolean = () => true;
export function setVideoReady(f: (asset: string, time: number) => boolean): void { videoReady = f; }

/** The movie time a movie layer shows at a comp frame (null when it shows none). */
export function videoAt(l: DrawingsLayer, compFrame: number, fps: number): number | null {
  if (!l.video) return null;
  const f = contentFrameAt(l, compFrame, totalFrames(l.exposures), EMPTY);
  return f === null ? null : Math.max(0, l.video.offset + f / fps);
}

const round = (m: Mat) => m.map((x) => Math.round(x * 1e4) / 1e4).join(',');

/** Describe a comp frame without drawing it. */
export function frameContent(comps: ReadonlyMap<string, Comp>, compId: string | Comp, frame: number, depth = 0, temporal = true): FrameContent {
  const c = typeof compId === 'string' ? comps.get(compId) : compId;
  const drawings = new Set<string>();
  const videos: { asset: string; time: number }[] = [];
  if (!c || depth > 8) return { key: '', drawings, videos };
  const parts: string[] = [c.background ?? '-', round(viewMatrix(c, frame, comps))];
  const describe = (l: DrawingsLayer | CompLayer, frame: number, childTemporal: boolean): string | null => {
    const look = `${round(worldMatrix(c, l, frame))}|${opacityAt(l, frame).toFixed(4)}|${l.blend}`;
    const fx = effectsKey(l, frame - l.start);
    const sm = masksKey(l.shapeMasks, layerFrame(l, frame));
    const smk = sm ? `[m${sm}]` : '';
    if (l.kind === 'drawings') {
      const id = drawingOf(l, frame);
      if (!id) return null;
      drawings.add(id);
      if (l.mask) drawings.add(l.mask);
      const tween = vectorTweenAt(l, frame);
      if (tween) drawings.add(tween.next);
      const pk = partsKey(l, frame - l.start);
// a caption draws live: its words, look and animated values at this frame are part of what shows
const cap = l.kind === 'drawings' && l.caption ? captionSignature(captionAtFrame(c, l, frame)!, frame - l.start) : '';
      // a movie shows a new picture every frame: its frame (and whether it is decoded yet) is part of the key
      const vt = l.video ? videoAt(l, frame, c.fps) : null;
      if (l.video && vt !== null) videos.push({ asset: l.video.asset, time: vt });
      const mv = l.video && vt !== null ? `~v${l.video.asset}@${Math.floor(vt * c.fps + 1e-6)}${videoReady(l.video.asset, vt) ? '' : '?'}` : '';
      return `${l.id}:${id}${cap}${mv}${tween ? `>${tween.next}:${tween.t}` : ''}${l.mask ? `~${l.mask}` : ''}${smk}${fx ? `{${fx}}` : ''}${pk ? `<${pk}>` : ''}@${look}`;
    }
    const n = comps.get(l.comp);
    const nf = n ? nestedFrame(l, frame, c.fps, n, comps) : null;
    if (!n || nf === null) return null;
    const inner = frameContent(comps, instanceComp(n, l), nf, depth + 1, childTemporal);
    for (const d of inner.drawings) drawings.add(d);
    videos.push(...inner.videos);
    return `${l.id}:[${inner.key}]${smk}${fx ? `{${fx}}` : ''}@${look}`;
  };
  for (const l of c.layers) {
    if (l.kind === 'camera' || l.kind === 'null' || !activeAt(l, frame, comps)) continue;
    const present = describe(l, frame, temporal);
    if (present) parts.push(present);
    if (!temporal || l.adjust) continue;
    const { echoes, poses, trails } = temporalSamples(l, frame);
    for (const sample of echoes) {
      const past = describe(l, sample.frame, false);
      if (past) parts.push(`echo:${sample.alpha}:${past}`);
    }
    for (const t of trails) {
      const past = describe(l, t.frame, false);
      if (past) parts.push(`trail:${t.index}:${t.alpha}:${past}`);
    }
    if (poses.length) parts.push(`shutter:${poses.map(f => round(worldMatrix(c, l, f))).join('/')}`);
  }
  return { key: parts.join(';'), drawings, videos };
}
