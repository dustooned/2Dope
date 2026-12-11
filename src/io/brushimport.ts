/**
 * Brush files from other apps: Procreate (.brushset, .brush) and Photoshop (.abr).
 *
 * What comes across is each brush's name, its tip and grain pictures, plus the settings whose
 * meaning is clear: size, opacity, spacing, scatter, pressure and speed dynamics with their response
 * curves, tapers, StreamLine and stabilisation, jitter, and the grain's depth, blend (multiply and
 * height), movement, scale and rotation. The rest of Procreate's and Photoshop's engines (advanced
 * wet rendering and material maps) is not fully reproduced. Tilt and combined brushes are mapped
 * below, and wet pull is a colour-pickup approximation; imported brushes are close, not identical.
 * Each Procreate brush carries a `report` of what was mapped and what was not.
 * Everything is parsed locally; malformed or oversized files are refused with a message.
 *
 * Formats, as published and implemented elsewhere:
 * - .brushset / .brush: a zip; each brush is a folder with Brush.archive (an NSKeyedArchiver binary
 *   property list) and Shape.png (white paints, black does not).
 * - .abr v1/v2: a list of brushes; sampled ones carry an 8-bit tip image (raw or PackBits).
 * - .abr v6+: 8BIM sections; "samp" holds the sampled tips.
 */

import { BlobReader, Uint8ArrayReader, Uint8ArrayWriter, ZipReader, type FileEntry } from '@zip.js/zip.js';
import { safeName } from './zip';
import { readCurvePoints } from '../core/brush';

/** A tip as alpha (0..255, 255 paints) or as a PNG to decode. */
export type ImportedTip = { kind: 'alpha'; w: number; h: number; alpha: Uint8Array } | { kind: 'png'; bytes: Uint8Array };

export interface ImportedBrush {
  name: string;
  /** The tip picture; null = the round tip (Procreate brushes that use its own round shape). */
  tip: ImportedTip | null;
  /**
   * A grain (texture) picture: white lets paint through, black holds it back. `mode` 'height' is
   * Procreate's grain blend 27 or 28; `depthMin` the depth minimum; `movement` 1 = fixed to the paper,
   * 0 = rolls with the stroke; `rotation` in degrees; `followSize` 0..1 how far the grain follows size.
   */
  grain?: {
    bytes: Uint8Array; scale?: number; depth?: number; invert?: boolean; mode?: 'height';
    depthMin?: number; movement?: number; rotation?: number; followSize?: number; brightness?: number; contrast?: number;
  };
  /** The pressure response curves (input, output) for size and opacity; missing = straight. */
  sizeCurve?: [number, number][];
  opacityCurve?: [number, number][];
  /** Negative pressure dynamics: a firmer press makes the dab smaller / lighter. */
  pressureSizeInvert?: boolean;
  pressureOpacityInvert?: boolean;
  /** -1..1: how much speed changes the size / opacity (negative = the other way), when pressure does not. */
  speedSize?: number;
  speedOpacity?: number;
  /** Stabilisation (moving average), 0..1. */
  stabilize?: number;
  /** Taper size (how thin the ends get), opacity and tip sharpness, 0..1 each. */
  taperSize?: number;
  taperOpacity?: number;
  taperShape?: number;
  /** Every key in the brush's archive: used, not supported (with why), or not known at all. */
  report?: BrushImportReport;
  /** Procreate's Invert shape: black paints instead of white. */
  tipInvert?: boolean;
  /** An equivalent round tip for a standard Procreate shape referenced by name. */
  tipHardness?: number;
  /** Rotate the tip with the stroke. */
  follow?: boolean;
  /** Random size / opacity per dab (0..1). */
  sizeJitter?: number;
  opacityJitter?: number;
  /** 0..1: how much pen pressure changes the opacity. */
  pressureOpacity?: number;
  /** Taper at the start / end, as a fraction of a long stroke (0..1). */
  taperStart?: number;
  taperEnd?: number;
  /** StreamLine (0..1). */
  smoothing?: number;
  /** Colour dynamics and wet mix (0..1). */
  hueJitter?: number;
  satJitter?: number;
  brightJitter?: number;
  strokeColor?: boolean;
  wetPull?: number;
  roundness?: number;
  /** Dab spacing as a fraction of the diameter. */
  spacing?: number;
  /** Diameter in pixels. */
  size?: number;
  opacity?: number;
  scatter?: number;
  /** 0..1: how much pen pressure changes the size. */
  pressureSize?: number;
  /** Apple Pencil tilt: size and opacity change as the pen leans past `start` degrees; azimuth turns the tip. */
  tilt?: { size: number; opacity: number; start: number; azimuth?: boolean };
  /** Procreate combined brush: the second brush (its Sub01 folder), painted along the same stroke. */
  dual?: ImportedBrush;
}

export interface BrushImportReport {
  mapped: string[];
  unsupported: { key: string; why: string }[];
  unknown: string[];
}

export class BrushImportError extends Error {}

const MAX_BRUSHES = 300;
const MAX_TIP = 4096;
const MAX_BRUSH_MEMBER = 32 * 1024 * 1024;
const MAX_BRUSH_MEMBERS = 50_000;

// ---------------------------------------------------------------------------------------------
// Property lists

/** A keyed-archive reference. */
export interface Uid {
  uid: number;
}

const isUid = (v: unknown): v is Uid => typeof v === 'object' && v !== null && 'uid' in v && Object.keys(v).length === 1;
/** XML archives write references as { CF$UID: n }. */
const asUid = (v: unknown): Uid | null => (isUid(v) ? v : typeof v === 'object' && v !== null && 'CF$UID' in v && Object.keys(v).length === 1 ? { uid: Number((v as Record<string, unknown>)['CF$UID']) } : null);

/** Parse a binary property list (bplist00). */
export function parseBplist(b: Uint8Array): unknown {
  if (b.length < 40 || String.fromCharCode(...b.subarray(0, 8)) !== 'bplist00') throw new BrushImportError('not a binary property list');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const t = b.length - 32;
  const offSize = b[t + 6]!;
  const refSize = b[t + 7]!;
  const count = Number(v.getBigUint64(t + 8));
  const top = Number(v.getBigUint64(t + 16));
  const tableAt = Number(v.getBigUint64(t + 24));
  if (count > 1_000_000 || tableAt + count * offSize > t || top >= count) throw new BrushImportError('corrupt property list');
  const uint = (at: number, n: number) => {
    let x = 0;
    for (let i = 0; i < n; i++) x = x * 256 + b[at + i]!;
    return x;
  };
  const offsets = Array.from({ length: count }, (_, i) => uint(tableAt + i * offSize, offSize));
  const cache = new Map<number, unknown>();
  const read = (ref: number, depth: number): unknown => {
    if (depth > 64) throw new BrushImportError('property list nests too deeply');
    if (cache.has(ref)) return cache.get(ref);
    const at = offsets[ref];
    if (at === undefined || at >= t) throw new BrushImportError('corrupt property list');
    const marker = b[at]!;
    const type = marker >> 4;
    let info = marker & 15;
    let p = at + 1;
    const length = () => {
      if (info !== 15) return info;
      const m = b[p]!;
      const n = 1 << (m & 15);
      const len = uint(p + 1, n);
      p += 1 + n;
      return len;
    };
    let out: unknown;
    switch (type) {
      case 0x0:
        out = info === 8 ? false : info === 9 ? true : null;
        break;
      case 0x1: {
        const n = 1 << info;
        out = n === 8 ? Number(v.getBigInt64(p)) : uint(p, n);
        break;
      }
      case 0x2:
        out = info === 2 ? v.getFloat32(p) : v.getFloat64(p);
        break;
      case 0x3:
        out = v.getFloat64(p);
        break;
      case 0x4: {
        const n = length();
        out = b.slice(p, p + n);
        break;
      }
      case 0x5: {
        const n = length();
        out = String.fromCharCode(...b.subarray(p, p + n));
        break;
      }
      case 0x6: {
        const n = length();
        let s = '';
        for (let i = 0; i < n; i++) s += String.fromCharCode(v.getUint16(p + i * 2));
        out = s;
        break;
      }
      case 0x8:
        out = { uid: uint(p, info + 1) };
        break;
      case 0xa: {
        const n = length();
        const arr: unknown[] = [];
        cache.set(ref, arr);
        for (let i = 0; i < n; i++) arr.push(read(uint(p + i * refSize, refSize), depth + 1));
        return arr;
      }
      case 0xd: {
        const n = length();
        const obj: Record<string, unknown> = {};
        cache.set(ref, obj);
        for (let i = 0; i < n; i++) {
          const k = read(uint(p + i * refSize, refSize), depth + 1);
          obj[String(k)] = read(uint(p + (n + i) * refSize, refSize), depth + 1);
        }
        return obj;
      }
      default:
        out = null;
    }
    cache.set(ref, out);
    return out;
  };
  return read(top, 0);
}

/** Parse an XML property list (the subset brush files use). */
export function parseXmlPlist(text: string): unknown {
  const tokens = text.replace(/<\?[^>]*\?>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/g, '').match(/<[^>]+>|[^<]+/g) ?? [];
  let i = 0;
  const unescape = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const next = () => {
    while (i < tokens.length && !tokens[i]!.trim()) i++;
    return tokens[i++];
  };
  const text_ = (tag: string) => {
    let s = '';
    while (i < tokens.length && tokens[i] !== `</${tag}>`) s += tokens[i++];
    i++;
    return unescape(s.trim());
  };
  const value = (depth: number): unknown => {
    if (depth > 64) throw new BrushImportError('property list nests too deeply');
    const tag = next();
    if (!tag) throw new BrushImportError('property list ends early');
    if (tag === '<plist>' || tag.startsWith('<plist ')) return value(depth);
    if (tag === '<dict/>') return {};
    if (tag === '<array/>') return [];
    if (tag === '<true/>') return true;
    if (tag === '<false/>') return false;
    if (tag === '<string/>') return '';
    if (tag === '<dict>') {
      const obj: Record<string, unknown> = {};
      for (;;) {
        const k = next();
        if (k === '</dict>') return obj;
        if (k !== '<key>') throw new BrushImportError('bad property list');
        const key = text_('key');
        obj[key] = value(depth + 1);
      }
    }
    if (tag === '<array>') {
      const arr: unknown[] = [];
      for (;;) {
        while (i < tokens.length && !tokens[i]!.trim()) i++;
        if (tokens[i] === '</array>') {
          i++;
          return arr;
        }
        arr.push(value(depth + 1));
      }
    }
    const m = /^<(string|integer|real|date|data)>$/.exec(tag);
    if (m) {
      const s = text_(m[1]!);
      if (m[1] === 'integer' || m[1] === 'real') return Number(s);
      return s;
    }
    throw new BrushImportError(`unexpected ${tag} in property list`);
  };
  return value(0);
}

export function parsePlist(b: Uint8Array): unknown {
  if (b.length >= 8 && String.fromCharCode(...b.subarray(0, 6)) === 'bplist') return parseBplist(b);
  return parseXmlPlist(new TextDecoder().decode(b));
}

/** The root object of an NSKeyedArchiver plist, its references resolved (a few levels deep). */
export function unarchive(plist: unknown): Record<string, unknown> | null {
  if (!plist || typeof plist !== 'object') return null;
  const p = plist as { $objects?: unknown[]; $top?: Record<string, unknown> };
  if (!Array.isArray(p.$objects) || !p.$top) return plist as Record<string, unknown>;
  const objects = p.$objects;
  // nested objects (response curves: { points: { NS.objects: ['{0, 0}', …] } }) resolve too, a few levels deep
  const resolve = (x: unknown, depth: number): unknown => {
    if (depth > 8) return null;
    const u = asUid(x);
    if (u) return resolve(objects[u.uid], depth + 1);
    if (x === '$null') return null;
    if (Array.isArray(x)) return x.map((v) => resolve(v, depth + 1));
    if (x && typeof x === 'object' && !(x instanceof Uint8Array)) {
      const o: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(x)) if (k !== '$class') o[k] = resolve(v, depth + 1);
      return o;
    }
    return x;
  };
  const rootRef = p.$top.root ?? Object.values(p.$top)[0];
  const root = resolve(rootRef, 0);
  if (!root || typeof root !== 'object' || Array.isArray(root)) return null;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(root)) if (k !== '$class') out[k] = resolve(val, 0);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Procreate

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'boolean' ? (v ? 1 : 0) : undefined);
/** A string, or an archived NSString ({ NS.string } / { NS.bytes }). */
const str = (v: unknown): string | undefined => {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o['NS.string'] === 'string') return o['NS.string'] as string;
    if (o['NS.bytes'] instanceof Uint8Array) return new TextDecoder().decode(o['NS.bytes'] as Uint8Array);
  }
  return undefined;
};
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** A Procreate response curve ({ points: { NS.objects: ['{x, y}', …] } } or a list) as points, or null. */
export function curvePoints(v: unknown): [number, number][] | null {
  let list: unknown = v;
  if (list && typeof list === 'object' && !Array.isArray(list)) list = (list as Record<string, unknown>).points;
  if (list && typeof list === 'object' && !Array.isArray(list)) list = (list as Record<string, unknown>)['NS.objects'];
  if (!Array.isArray(list)) return null;
  const pts: [number, number][] = [];
  for (const p of list) {
    const m = /^\{\s*(-?[\d.eE+-]+)\s*,\s*(-?[\d.eE+-]+)\s*\}$/.exec(str(p)?.trim() ?? '');
    if (!m || !Number.isFinite(Number(m[1])) || !Number.isFinite(Number(m[2]))) return null;
    pts.push([clamp(Number(m[1]), 0, 1), clamp(Number(m[2]), 0, 1)]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  return readCurvePoints(pts);
}

/**
 * Why each Procreate setting 2Dope does not use is left out, by key pattern (first match wins).
 * Keys the importer read are reported as mapped; a key in neither is "unknown".
 */
const NOT_MAPPED: [RegExp, string][] = [
  [/^(authorName|creationDate|previewSize|version|taperVersion|plotSpacingVersion|importedFromABR|color|stamp|pencilTipAnimation)$/, 'about the brush, not the stroke'],
  [/^(minSize|maxSize|minOpacity|maxOpacity|paintPressure|maxPressureSizeClamped)$/, 'the size / opacity range sliders (2Dope uses one size and opacity)'],
  [/^(smudge|erase|clone)(Size|Opacity)$|^saved\w+$/, 'the smudge, erase and clone tool sizes'],
  [/^(blendMode|extendedBlend|blendGammaCorrect)$/, 'the brush blend mode (2Dope paints normally)'],
  [/^(dualBlendMode|secondaryBrush)$|Secondary/, 'dual brush and secondary colour'],
  [/^(height|metallic|roughness)\w*$|^bundled(Height|Metallic|Roughness)Path$/, 'paint material maps (height, metallic, roughness)'],
  [/^hover/, 'hover preview'],
  [/^dynamicsTilt(Size|Opacity)$/, 'zero or off in this brush'],
  [/[Tt]ilt/, 'tilt on a setting 2Dope does not vary with tilt (colour, bleed, gradation, roundness, count, grain)'],
  [/^dynamics(Wet\w*|Glaze\w*|Smudge\w*|Load|Mix|MixSoftening|Charge|Falloff|RenderType|PressureMix|PressureCharge|PressureBleed\w*|ColorVariation)$|^(wetEdges|burntEdges)\w*$|^rendering\w+$|^texturizedGrainFollowsCamera$/, 'wet mix, glaze and rendering modes'],
  [/^dynamics(Blur|BlurJitter|PressureBlurCurve)$/, 'blur'],
  [/^dynamicsPressure(Hue|Saturation|Brightness)(Curve)?$/, 'pressure colour'],
  [/^dynamicsPressure(Response|Smoothing|Speed|SizeSpeed|OpacitySpeed|OpacityTransfer)$/, 'pressure response smoothing'],
  [/^dynamicsPressure\w+Curve$|^dynamicsPressureShapeRoundness\w*$/, 'pressure on a setting 2Dope does not vary with pressure (roundness, grain, scatter, count)'],
  [/^plotFFT\w+$/, "motion filtering (FFT): the mapping to 2Dope's motion filter is not confirmed"],
  [/^shape(Count|CountJitter|FlipXJitter|FlipYJitter|Randomise|Azimuth|Angle|Filter|FilterMode|Orientation|Scatter)$|^oriented$/, 'tip variation (count, flips, randomise, scatter angle, filtering)'],
  [/^(grainDepthJitter|grainOrientation|textureOffsetJitter|textureFilter|textureFilterMode|textureApplication)$/, 'grain detail (jitter, filtering or application mode)'],
  [/^(taperPressure|pencilTaperPressure)$/, 'taper pressure (2Dope tapers do not simulate pressure)'],
  [/^(taper|pencilTaper)\w+$/, 'taper detail for a taper of length 0'],
  [/^dynamicsJitter\w+$|^dynamicsSpeed\w+$|^dynamicsPressure(Size|Opacity)$/, 'zero or off in this brush'],
  [/^(bundledShapePath|bundledGrainPath|name|shapeInverted|shapeRotation|shapeRoundness|plotSpacing|plotJitter|plotSmoothing|plotMovingAverageStabilization|paintSize|paintOpacity)$/, 'zero, empty or not used in this brush'],
];

function reportKeys(info: Record<string, unknown> | null, used: Set<string>, why: Map<string, string>): BrushImportReport {
  const out: BrushImportReport = { mapped: [], unsupported: [], unknown: [] };
  for (const key of Object.keys(info ?? {}).sort()) {
    if (key.startsWith('$')) continue;
    if (used.has(key)) out.mapped.push(key);
    else if (why.has(key)) out.unsupported.push({ key, why: why.get(key)! });
    else {
      const rule = NOT_MAPPED.find(([re]) => re.test(key));
      if (rule) out.unsupported.push({ key, why: rule[1] });
      else out.unknown.push(key);
    }
  }
  return out;
}

/** The brushes in a Procreate .brushset or .brush. Read only the entries each brush needs. */
export async function* readProcreateBrushes(input: Uint8Array | Blob, fileName: string): AsyncGenerator<ImportedBrush> {
  const reader = new ZipReader(input instanceof Blob ? new BlobReader(input) : new Uint8ArrayReader(input), { useWebWorkers: false });
  try {
    yield* readProcreateEntries(reader, fileName);
  } catch (e) {
    if (e instanceof BrushImportError) throw e;
    throw new BrushImportError(`${fileName} is not a Procreate brush file (${e instanceof Error ? e.message : 'unreadable'}).`);
  } finally {
    await reader.close();
  }
}

export async function readProcreate(bytes: Uint8Array, fileName: string): Promise<ImportedBrush[]> {
  const out: ImportedBrush[] = [];
  for await (const brush of readProcreateBrushes(bytes, fileName)) out.push(brush);
  return out;
}

async function* readProcreateEntries(reader: ZipReader<unknown>, fileName: string): AsyncGenerator<ImportedBrush> {
  const files = new Map<string, FileEntry>();
  let count = 0;
  for await (const entry of reader.getEntriesGenerator()) {
    if (++count > MAX_BRUSH_MEMBERS) throw new BrushImportError(`${fileName} has too many ZIP members.`);
    if (!entry.directory && !entry.encrypted && entry.uncompressedSize <= MAX_BRUSH_MEMBER && safeName(entry.filename) && !files.has(entry.filename)) {
      files.set(entry.filename, entry);
    }
  }
  const data = async (key: string | undefined): Promise<Uint8Array | undefined> => {
    const entry = key && files.get(key);
    if (entry) {
      try { return await entry.getData(new Uint8ArrayWriter()); }
      catch { /* A damaged member can be skipped without losing the rest of a set. */ }
    }
    return undefined;
  };
  const lower = new Map([...files.keys()].map((k) => [k.toLowerCase(), k]));
  // Procreate keeps a backup of each brush in Reset/: that is not a brush of its own
  const archives = [...files.keys()].filter((k) => /(^|\/)brush\.archive$/i.test(k) && !/(^|\/)(reset|__macosx)\//i.test(k));
  if (!archives.length) throw new BrushImportError(`${fileName} has no Procreate brushes in it.`);
  // the set's own order, when it lists one
  const setPlist = lower.get('brushset.plist');
  let order: string[] = [];
  if (setPlist) {
    try {
      const plist = await data(setPlist);
      const s = (plist ? parsePlist(plist) : null) as { brushes?: unknown } | null;
      if (Array.isArray(s?.brushes)) order = s.brushes.map((x) => str(x)).filter((x): x is string => !!x);
    } catch {
      // no order: zip order
    }
  }
  const dirOf = (k: string) => k.slice(0, k.length - 'brush.archive'.length);
  // a combined brush keeps its second brush in <brush>/Sub01/: it sorts right after its main brush
  const topOf = (k: string) => k.split('/')[0]!, first = new Map<string, number>();
  archives.forEach((k, i) => { if (!first.has(topOf(k))) first.set(topOf(k), i); });
  archives.sort((a, b) => {
    const ia = order.indexOf(topOf(a)), ib = order.indexOf(topOf(b));
    return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || first.get(topOf(a))! - first.get(topOf(b))! || a.length - b.length;
  });
  let pending: ImportedBrush | null = null, pendingDir = '';
  const base = fileName.replace(/\.[a-z]+$/i, '');
  const find = (dir: string, file: string) => lower.get(`${dir}${file}`.toLowerCase()) ?? lower.get(`${dir}reset/${file}`.toLowerCase());
  let imported = 0;
  let unreadable = 0;
  for (const arch of archives.slice(0, MAX_BRUSHES)) {
    const dir = dirOf(arch);
    let info: Record<string, unknown> | null = null;
    try {
      const plist = await data(arch);
      if (plist) info = unarchive(parsePlist(plist));
    } catch {
      info = null;
    }
    // a damaged settings file: leave that brush out rather than bring in a blank one
    if (!info) { unreadable++; continue; }
    const used = new Set<string>();
    const why = new Map<string, string>();
    /** The first of several possible setting names the brush has, remembered as mapped. */
    const get = (keys: string[]): number | undefined => {
      for (const k of keys) {
        const n = num(info?.[k]);
        if (n !== undefined) { used.add(k); return n; }
      }
      return undefined;
    };
    /** A picture the archive names (bundled…Path), when the brush folder has it; else the usual file. */
    const named = (pathKey: string, file: string): string | undefined => {
      const want = str(info?.[pathKey])?.trim();
      const hit = want ? find(dir, want.replace(/^.*[\\/]/, '')) : undefined;
      if (want && hit) used.add(pathKey);
      else if (want) why.set(pathKey, `${want} is one of Procreate's own pictures and is not in the file (the brush's own ${file}, or the built-in one, is used)`);
      return hit ?? find(dir, file);
    };
    const shape = await data(named('bundledShapePath', 'shape.png'));
    const grain = await data(named('bundledGrainPath', 'grain.png'));
    const brushName = str(info?.name)?.trim();
    if (brushName) used.add('name');
    const b: ImportedBrush = { name: (brushName || (archives.length === 1 ? base : `${base} ${imported + 1}`)).slice(0, 60), tip: shape ? { kind: 'png', bytes: shape } : null };
    const shapeInverted = (get(['shapeInverted', 'shapeInvert']) ?? 0) > 0;
    if (shapeInverted) b.tipInvert = true;
    if (!shape && !shapeInverted) {
      const name = str(info.bundledShapePath)?.trim().split(/[\\/]/).at(-1)?.toLowerCase();
      const round = /^brush-preset-(hard|soft|ultra-soft)\.(?:png|jpe?g)$/.exec(name ?? '');
      if (round) {
        const hardness = { hard: 1, soft: 0.25, 'ultra-soft': 0.02 };
        b.tipHardness = hardness[round[1] as keyof typeof hardness];
        why.set('bundledShapePath', 'uses an equivalent 2Dope round tip');
      }
    }
    if (grain) {
      const g: NonNullable<ImportedBrush['grain']> = { bytes: grain, scale: get(['textureScale', 'grainScale']), depth: get(['grainDepth', 'textureDepth']), invert: (get(['textureInverted', 'grainInverted', 'textureInvert']) ?? 0) > 0 };
      const mode = num(info?.grainBlendMode);
      // Procreate's grain blends: 1 multiplies (2Dope's grain); 27 and 28 (Procreate's two height blends,
      // seen on low-depth canvas textures) are read as a height map. Others are not mapped yet.
      if (mode === 1 || mode === 27 || mode === 28) used.add('grainBlendMode');
      else if (mode !== undefined) why.set('grainBlendMode', `blend ${mode} is not supported (multiply is used)`);
      if (mode === 27 || mode === 28) g.mode = 'height';
      const dmin = get(['grainDepthMinimum']);
      if (dmin !== undefined) g.depthMin = clamp(dmin, 0, 1);
      const mov = get(['textureMovement']);
      if (mov !== undefined) g.movement = clamp(mov, 0, 1);
      const rot = get(['textureRotation']);
      // kept as -1..1 of a half turn (assumed: no reference render to check it against)
      if (rot !== undefined) g.rotation = clamp(rot, -1, 1) * 180;
      const zoom = get(['textureZoom']);
      // The right endpoint is Cropped (fixed grain); the left endpoint follows brush size.
      if (zoom !== undefined) g.followSize = 1 - clamp(zoom, 0, 1);
      const brightness = get(['textureBrightness']);
      if (brightness !== undefined) g.brightness = clamp(brightness, -1, 1);
      const contrast = get(['textureContrast']);
      if (contrast !== undefined) g.contrast = clamp(contrast, -1, 1);
      const orient = num(info?.textureOrientation);
      if (orient === 1) used.add('textureOrientation');
      else if (orient !== undefined) why.set('textureOrientation', `orientation ${orient} is not supported (the grain stays on the canvas)`);
      b.grain = g;
    } else for (const k of ['grainBlendMode', 'grainDepth', 'grainDepthMinimum', 'textureScale', 'textureMovement', 'textureZoom', 'textureRotation', 'textureOrientation', 'textureInverted', 'textureBrightness', 'textureContrast']) if (k in (info ?? {})) why.set(k, 'no grain picture in the file');
    const size = get(['paintSize', 'maxSize']);
    if (size !== undefined) b.size = clamp(Math.round(size * 100), 2, 200);
    const op = get(['paintOpacity', 'maxOpacity']);
    if (op !== undefined) b.opacity = clamp(op, 0.05, 1);
    const sp = get(['plotSpacing']);
    if (sp !== undefined) b.spacing = clamp(sp, 0.02, 2);
    const jit = get(['plotJitter']);
    // the dab walker scatters by any multiple of the dab size; Procreate's own range reaches ~8
    if (jit !== undefined) b.scatter = clamp(jit, 0, 8);
    // pressure: a negative amount works the other way; the curve shapes the response
    const ps = get(['dynamicsPressureSize']);
    if (ps !== undefined) {
      b.pressureSize = clamp(Math.abs(ps), 0, 1);
      if (ps < 0) b.pressureSizeInvert = true;
    }
    const po = get(['dynamicsPressureOpacity']);
    if (po !== undefined) {
      b.pressureOpacity = clamp(Math.abs(po), 0, 1);
      if (po < 0) b.pressureOpacityInvert = true;
    }
    const curve = (key: string, active: boolean): [number, number][] | undefined => {
      if (!(key in (info ?? {}))) return undefined;
      const pts = curvePoints(info?.[key]);
      if (!active) { why.set(key, 'the dynamic it shapes is off'); return undefined; }
      if (!pts) { why.set(key, 'the curve could not be read'); return undefined; }
      used.add(key);
      const straight = pts.length === 2 && pts[0]![0] === 0 && pts[0]![1] === 0 && pts[1]![0] === 1 && pts[1]![1] === 1;
      return straight ? undefined : pts;
    };
    const sc = curve('dynamicsPressureSizeCurve', (b.pressureSize ?? 0) > 0);
    if (sc) b.sizeCurve = sc;
    const oc = curve('dynamicsPressureOpacityCurve', (b.pressureOpacity ?? 0) > 0);
    if (oc) b.opacityCurve = oc;
    // speed: one input per setting in 2Dope, so only when pressure does not drive it
    for (const [key, has, field] of [['dynamicsSpeedSize', (b.pressureSize ?? 0) > 0, 'speedSize'], ['dynamicsSpeedOpacity', (b.pressureOpacity ?? 0) > 0, 'speedOpacity']] as const) {
      const v = num(info?.[key]);
      if (v === undefined || v === 0) continue;
      if (has) why.set(key, 'pressure already drives it (one input per setting)');
      else { used.add(key); b[field] = clamp(v, -1, 1); }
    }
    const sj = get(['dynamicsJitterSize']);
    if (sj !== undefined) b.sizeJitter = clamp(sj, 0, 1);
    const oj = get(['dynamicsJitterOpacity']);
    if (oj !== undefined) b.opacityJitter = clamp(oj, 0, 1);
    const rot = get(['shapeRotation']);
    if (rot !== undefined) b.follow = rot > 0.5;
    const round = get(['shapeRoundness']);
    if (round !== undefined && round > 0) b.roundness = clamp(round, 0.05, 1);
    // tapers: the Apple Pencil taper when it has one, otherwise the touch taper
    const pencil = (num(info?.pencilTaperStartLength) ?? 0) + (num(info?.pencilTaperEndLength) ?? 0) > 0;
    const tp = pencil ? 'pencilTaper' : 'taper';
    const other = pencil ? 'taper' : 'pencilTaper';
    const t0 = get([`${tp}StartLength`]);
    if (t0 !== undefined) b.taperStart = clamp(t0, 0, 1);
    const t1 = get([`${tp}EndLength`]);
    if (t1 !== undefined) b.taperEnd = clamp(t1, 0, 1);
    if ((b.taperStart ?? 0) + (b.taperEnd ?? 0) > 0) {
      const ts = get([`${tp}Size`]);
      if (ts !== undefined) b.taperSize = clamp(ts, 0, 1);
      const to = get([`${tp}Opacity`]);
      if (to !== undefined && to > 0) b.taperOpacity = clamp(to, 0, 1);
      const tsh = get([`${tp}Shape`]);
      if (tsh !== undefined && tsh > 0) b.taperShape = clamp(tsh, 0, 1);
      // linked tip sizes: 2Dope has one taper size for both ends anyway
      get([`${tp}SizeLinked`]);
    }
    for (const k of ['StartLength', 'EndLength', 'Size', 'Opacity', 'Shape', 'SizeLinked', 'Pressure']) {
      const key = `${other}${k}`;
      if (key in (info ?? {}) && !why.has(key)) why.set(key, pencil ? 'touch taper (the Apple Pencil taper is used)' : 'the Apple Pencil taper is empty (the touch taper is used)');
    }
    const sm = get(['plotSmoothing', 'streamLine', 'streamline']);
    if (sm !== undefined) b.smoothing = clamp(sm, 0, 1);
    const st = get(['plotMovingAverageStabilization']);
    if (st !== undefined && st > 0) b.stabilize = clamp(st, 0, 1);
    // colour dynamics: stamp (per dab) first, stroke jitter otherwise
    const dh = get(['dynamicsJitterHue', 'dynamicsHueJitter', 'colorDynamicsHue', 'stampHueJitter', 'hueJitter']);
    const ds = get(['dynamicsJitterSaturation', 'dynamicsSaturationJitter', 'colorDynamicsSaturation', 'stampSaturationJitter', 'saturationJitter']);
    const dv = Math.max(get(['dynamicsJitterLightness', 'dynamicsBrightnessJitter', 'colorDynamicsBrightness', 'stampBrightnessJitter', 'brightnessJitter']) ?? 0, get(['dynamicsJitterDarkness', 'dynamicsDarknessJitter']) ?? 0);
    const sh = get(['dynamicsJitterStrokeHue', 'strokeHueJitter', 'colorDynamicsStrokeHue']);
    const ss = get(['dynamicsJitterStrokeSaturation', 'strokeSaturationJitter', 'colorDynamicsStrokeSaturation']);
    const sv = Math.max(get(['dynamicsJitterStrokeLightness', 'strokeBrightnessJitter', 'colorDynamicsStrokeBrightness']) ?? 0, get(['dynamicsJitterStrokeDarkness', 'strokeDarknessJitter']) ?? 0);
    if ((dh ?? 0) + (ds ?? 0) + dv > 0) Object.assign(b, { hueJitter: clamp(dh ?? 0, 0, 1), satJitter: clamp(ds ?? 0, 0, 1), brightJitter: clamp(dv, 0, 1) });
    else if ((sh ?? 0) + (ss ?? 0) + sv > 0) Object.assign(b, { hueJitter: clamp(sh ?? 0, 0, 1), satJitter: clamp(ss ?? 0, 0, 1), brightJitter: clamp(sv, 0, 1), strokeColor: true });
    // Apple Pencil tilt: size and opacity as the pen leans, from the tilt angle on; azimuth turns the tip
    const tSize = get(['dynamicsTiltSize']) ?? 0, tOpacity = get(['dynamicsTiltOpacity']) ?? 0, azimuth = info?.shapeAzimuth === true;
    if (tSize || tOpacity || azimuth) {
      if (azimuth) used.add('shapeAzimuth');
      // stored in radians from upright (0.17 is 10°)
      const ta = get(['dynamicsTiltAngle']);
      b.tilt = { size: clamp(tSize, -1, 1), opacity: clamp(tOpacity, 0, 1), start: clamp(((ta ?? 0) * 180) / Math.PI, 0, 80), ...(azimuth ? { azimuth: true } : {}) };
    }
    const pull = get(['wetMixPull', 'dynamicsPull', 'paintPull', 'pull']);
    if (pull !== undefined && pull > 0) b.wetPull = clamp(pull, 0, 1);
    b.report = reportKeys(info, used, why);
    const sub = /^(.*\/)sub\d+\/$/i.exec(dir);
    if (sub && pending && pendingDir === sub[1] && !pending.dual) {
      // the second brush of a combined brush: painted along the main brush's stroke
      pending.dual = b;
      const r = pending.report;
      if (r) {
        const i = r.unsupported.findIndex((u) => u.key === 'dualBlendMode');
        if (i >= 0) r.unsupported[i] = { key: 'dualBlendMode', why: 'combined brush: the second brush paints over the first (Normal; other combine modes are not reproduced)' };
      }
      continue;
    }
    if (pending) yield pending;
    pending = b; pendingDir = dir;
    imported++;
  }
  if (pending) yield pending;
  if (!imported) throw new BrushImportError(unreadable ? `${fileName}: the brush settings could not be read (the file may be damaged).` : `${fileName} has no Procreate brushes in it.`);
}

// ---------------------------------------------------------------------------------------------
// Photoshop ABR

class Reader {
  p = 0;
  readonly v: DataView;
  constructor(readonly b: Uint8Array) {
    this.v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  }
  need(n: number): void {
    if (n < 0 || this.p + n > this.b.length) throw new BrushImportError('the brush file ends early');
  }
  u8(): number { this.need(1); return this.b[this.p++]!; }
  u16(): number { this.need(2); const x = this.v.getUint16(this.p); this.p += 2; return x; }
  i16(): number { this.need(2); const x = this.v.getInt16(this.p); this.p += 2; return x; }
  u32(): number { this.need(4); const x = this.v.getUint32(this.p); this.p += 4; return x; }
  i32(): number { this.need(4); const x = this.v.getInt32(this.p); this.p += 4; return x; }
  str4(): string { this.need(4); const s = String.fromCharCode(...this.b.subarray(this.p, this.p + 4)); this.p += 4; return s; }
  skip(n: number): void { this.need(n); this.p += n; }
}

/** One sampled tip: bounds, depth, compression, then the pixels (8 or 16 bit grey, 255 paints). */
function readSample(r: Reader, top: number, left: number, bottom: number, right: number): { w: number; h: number; alpha: Uint8Array } {
  const depth = r.u16();
  const compressed = r.u8();
  const w = right - left, h = bottom - top;
  if (w <= 0 || h <= 0 || w > MAX_TIP || h > MAX_TIP) throw new BrushImportError('a brush tip has an impossible size');
  if (depth !== 8 && depth !== 16) throw new BrushImportError(`brush tips of ${depth}-bit depth are not supported`);
  const bpp = depth / 8;
  const raw = new Uint8Array(w * h * bpp);
  if (!compressed) {
    r.need(raw.length);
    raw.set(r.b.subarray(r.p, r.p + raw.length));
    r.p += raw.length;
  } else {
    // PackBits, row by row, after a table of row byte counts
    const rows = Array.from({ length: h }, () => r.u16());
    let o = 0;
    for (let y = 0; y < h; y++) {
      const end = r.p + rows[y]!;
      while (r.p < end) {
        let n = r.u8();
        if (n >= 128) n -= 256;
        if (n === -128) continue;
        if (n < 0) {
          const c = r.u8();
          for (let k = 0; k < 1 - n && o < raw.length; k++) raw[o++] = c;
        } else {
          r.need(n + 1);
          for (let k = 0; k < n + 1 && o < raw.length; k++) raw[o++] = r.b[r.p++]!;
          if (o >= raw.length) r.p = Math.max(r.p, end);
        }
      }
      r.p = end;
    }
  }
  const alpha = bpp === 1 ? raw : raw.filter((_, i) => i % 2 === 0); // 16 bit: the high byte
  return { w, h, alpha };
}

/** The sampled brushes in a Photoshop .abr. */
export function readAbr(bytes: Uint8Array, fileName: string): ImportedBrush[] {
  const r = new Reader(bytes);
  const base = fileName.replace(/\.[a-z]+$/i, '');
  const version = r.u16();
  const out: ImportedBrush[] = [];
  if (version === 1 || version === 2) {
    const count = r.u16();
    for (let i = 0; i < count && out.length < MAX_BRUSHES; i++) {
      const type = r.u16();
      const size = r.u32();
      const next = r.p + size;
      if (next > bytes.length) throw new BrushImportError('the brush file ends early');
      if (type === 2) {
        r.skip(4); // misc
        const spacing = r.u16();
        let name = '';
        if (version === 2) {
          const n = r.u32();
          if (n > 1024) throw new BrushImportError('a brush name is too long');
          for (let k = 0; k < n; k++) name += String.fromCharCode(r.u16());
          name = name.replace(/\0+$/, '').trim();
        }
        r.skip(9); // anti-alias, short bounds
        const top = r.i32(), left = r.i32(), bottom = r.i32(), right = r.i32();
        const tip = readSample(r, top, left, bottom, right);
        out.push({ name: (name || `${base} ${out.length + 1}`).slice(0, 60), tip: { kind: 'alpha', ...tip }, spacing: spacing > 0 ? clamp(spacing / 100, 0.02, 2) : undefined, size: clamp(Math.max(tip.w, tip.h), 2, 200) });
      }
      r.p = next;
    }
  } else if (version === 6 || version === 7 || version === 10) {
    const sub = r.u16();
    // the 8BIM sections: "samp" holds the tips, "desc" the presets (names, size, spacing)
    let end = -1;
    let sampAt = -1;
    let presets = new Map<string, AbrPreset>();
    while (r.p + 12 <= bytes.length) {
      const sig = r.str4();
      if (sig !== '8BIM' && sig !== '8B64') break;
      const key = r.str4();
      const len = r.u32();
      if (key === 'samp' && sampAt < 0) { sampAt = r.p; end = Math.min(bytes.length, r.p + len); }
      if (key === 'desc') presets = abrPresets(bytes.subarray(r.p, Math.min(bytes.length, r.p + len)));
      if (r.p + len > bytes.length) break;
      r.skip(len);
    }
    r.p = sampAt;
    if (end < 0) throw new BrushImportError(`${fileName} has no sampled brush tips (only computed round brushes?).`);
    while (r.p + 4 < end && out.length < MAX_BRUSHES) {
      let len = r.u32();
      while (len % 4) len++;
      const at = r.p;
      const next = at + len;
      if (next > bytes.length) break;
      // the sample's id (a Pascal string), which the presets refer to
      const idLen = bytes[at]!;
      const id = String.fromCharCode(...bytes.subarray(at + 1, at + 1 + idLen));
      // the header before the bounds is 47 bytes in older files and 301 in newer ones; try both
      let tip: { w: number; h: number; alpha: Uint8Array } | null = null;
      for (const skip of sub === 1 ? [47, 301] : [301, 47]) {
        r.p = at + skip;
        try {
          const top = r.i32(), left = r.i32(), bottom = r.i32(), right = r.i32();
          if (bottom - top <= 0 || right - left <= 0 || bottom - top > MAX_TIP || right - left > MAX_TIP) continue;
          tip = readSample(r, top, left, bottom, right);
          break;
        } catch {
          // try the other header length
        }
      }
      if (tip) {
        const pre = presets.get(id) ?? presets.get(id.replace(/^\$/, ''));
        out.push({
          name: (pre?.name || `${base} ${out.length + 1}`).slice(0, 60),
          tip: { kind: 'alpha', ...tip },
          size: clamp(Math.round(pre?.diameter ?? Math.max(tip.w, tip.h)), 2, 200),
          ...(pre?.spacing ? { spacing: clamp(pre.spacing / 100, 0.02, 2) } : {}),
        });
      }
      r.p = next;
    }
  } else throw new BrushImportError(`${fileName}: Photoshop brush version ${version} is not supported.`);
  if (!out.length) throw new BrushImportError(`${fileName} has no sampled brush tips (only computed round brushes?).`);
  return out;
}

interface AbrPreset {
  name: string;
  diameter?: number;
  spacing?: number;
}

/**
 * The presets in an ABR "desc" section, by the id of the sample they use. The descriptor is a
 * Photoshop action descriptor; rather than parse all of it, scan for the few keys that matter:
 * a preset's name (Nm), its tip's diameter (Dmtr) and spacing (Spcn), and its sample (sampledData).
 */
export function abrPresets(d: Uint8Array): Map<string, AbrPreset> {
  const out = new Map<string, AbrPreset>();
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const at = (i: number, s: string) => { for (let k = 0; k < s.length; k++) if (d[i + k] !== s.charCodeAt(k)) return false; return true; };
  const text = (i: number): string | null => {
    // TEXT: u32 count of UTF-16 code units, then the units (often ending in a 0)
    if (i + 4 > d.length) return null;
    const n = v.getUint32(i);
    if (n > 512 || i + 4 + n * 2 > d.length) return null;
    let s = '';
    for (let k = 0; k < n; k++) s += String.fromCharCode(v.getUint16(i + 4 + k * 2));
    return s.replace(/\0+$/, '');
  };
  const double = (i: number): number | null => (i + 8 <= d.length ? v.getFloat64(i) : null);
  let cur: AbrPreset = { name: '' };
  for (let i = 0; i + 12 < d.length; i++) {
    if (at(i, 'Nm  TEXT')) {
      const n = text(i + 8);
      if (n !== null) cur = { name: n.trim() };
    } else if (at(i, 'DmtrUntF')) {
      const x = double(i + 12);
      if (x !== null && x > 0 && x < 10000) cur.diameter = x;
    } else if (at(i, 'SpcnUntF')) {
      const x = double(i + 12);
      if (x !== null && x > 0 && x < 1000) cur.spacing = x;
    } else if (at(i, 'sampledDataTEXT')) {
      const id = text(i + 15);
      if (id) out.set(id, { ...cur });
    }
  }
  return out;
}

/** Read any supported brush file. */
export async function readBrushFile(bytes: Uint8Array, fileName: string): Promise<ImportedBrush[]> {
  if (/\.abr$/i.test(fileName)) return readAbr(bytes, fileName);
  if (/\.(brushset|brush|zip)$/i.test(fileName)) return readProcreate(bytes, fileName);
  // by content: zip or ABR
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readProcreate(bytes, fileName);
  return readAbr(bytes, fileName);
}
