/**
 * Shape masks: closed Bezier outlines that cut a layer (drawings or precomp), in the layer's own
 * page space, so they follow its position, scale, rotation and parent. Several masks combine top
 * to bottom (Add, Subtract, Intersect), each with Invert, Feather, Grow/shrink and Opacity. The
 * outline can be keyed: every key has the same number of points, so outlines blend point by point.
 * Pure data and geometry; the compositor draws them (view/composite.ts). Format 19.
 */
import { easingSides, LINEAR, progress, setKey, type Easing, type Interp, type Prop, type Side, type Vec2 } from './anim';

export type MaskMode = 'add' | 'subtract' | 'intersect';
export const MASK_MODES: MaskMode[] = ['add', 'subtract', 'intersect'];
export const MASK_MODE_LABEL: Record<MaskMode, string> = { add: 'Add', subtract: 'Subtract', intersect: 'Intersect' };

/** A closed outline: points with handles relative to their point (zero handles = a corner). */
export interface MaskPath {
  points: Vec2[];
  inH: Vec2[];
  outH: Vec2[];
}

export interface PathKey {
  /** Frame in layer time (integer). */
  f: number;
  v: MaskPath;
  in: Side;
  out: Side;
}

/** A keyed outline. Every key has as many points as `value`. */
export interface PathProp {
  value: MaskPath;
  keys: PathKey[];
}

export interface ShapeMask {
  id: string;
  name: string;
  mode: MaskMode;
  inverted: boolean;
  /** Off = ignored (kept, not deleted). */
  visible: boolean;
  path: PathProp;
  /** Softness across the edge in px (half inside, half outside), ≥ 0. */
  feather: Prop<number>;
  /** Grow (+) or shrink (−) the outline, px. */
  expansion: Prop<number>;
  /** 0..100. */
  opacity: Prop<number>;
}

export const MAX_MASKS = 8;
export const MAX_MASK_POINTS = 256;
export const MIN_MASK_POINTS = 3;
const MAX_KEYS = 2000;
const LIMIT = 1e6;
export const MAX_FEATHER = 500;
export const MAX_EXPANSION = 1000;
/** Ellipse handle length per radius (four cubic arcs). */
const KAPPA = 0.5522847498;

const still = (value: number): Prop<number> => ({ value, keys: [] });
const v2 = (x: number, y: number): Vec2 => [x, y];
const copy = (p: MaskPath): MaskPath => ({ points: p.points.map(q => v2(q[0], q[1])), inH: p.inH.map(q => v2(q[0], q[1])), outH: p.outH.map(q => v2(q[0], q[1])) });

// ---------------------------------------------------------------------------------------------
// Presets

/** A rectangle (four corners, clockwise from top-left). */
export function rectPath(x: number, y: number, w: number, h: number): MaskPath {
  const points: Vec2[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  return { points, inH: points.map(() => v2(0, 0)), outH: points.map(() => v2(0, 0)) };
}

/** An ellipse (four smooth points, clockwise from the top). */
export function ellipsePath(cx: number, cy: number, rx: number, ry: number): MaskPath {
  const kx = rx * KAPPA, ky = ry * KAPPA;
  return {
    points: [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]],
    inH: [[-kx, 0], [0, -ky], [kx, 0], [0, ky]],
    outH: [[kx, 0], [0, ky], [-kx, 0], [0, -ky]],
  };
}

let counter = 0;
export function newMaskId(): string {
  return `m${Date.now().toString(36)}${(counter++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function newShapeMask(path: MaskPath, name: string, mode: MaskMode = 'add'): ShapeMask {
  return { id: newMaskId(), name, mode, inverted: false, visible: true, path: { value: copy(path), keys: [] }, feather: still(0), expansion: still(0), opacity: still(100) };
}

/** "Mask 1", "Mask 2"… the first name not used yet. */
export function nextMaskName(masks: readonly ShapeMask[] | undefined): string {
  const used = new Set((masks ?? []).map(m => m.name));
  for (let i = 1; ; i++) if (!used.has(`Mask ${i}`)) return `Mask ${i}`;
}

// ---------------------------------------------------------------------------------------------
// Keys

function lerpPath(a: MaskPath, b: MaskPath, t: number): MaskPath {
  const mix = (p: Vec2[], q: Vec2[]) => p.map((v, i) => v2(v[0] + (q[i]![0] - v[0]) * t, v[1] + (q[i]![1] - v[1]) * t));
  return { points: mix(a.points, b.points), inH: mix(a.inH, b.inH), outH: mix(a.outH, b.outH) };
}

/** The outline at a (possibly fractional) layer frame. Holds before the first key and after the last. */
export function pathAt(p: PathProp, f: number): MaskPath {
  const k = p.keys;
  if (!k.length) return p.value;
  if (f <= k[0]!.f) return k[0]!.v;
  const last = k[k.length - 1]!;
  if (f >= last.f) return last.v;
  let lo = 0, hi = k.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (k[mid]!.f <= f) lo = mid; else hi = mid; }
  const a = k[lo]!, b = k[hi]!;
  if (a.v.points.length !== b.v.points.length) return a.v;
  return lerpPath(a.v, b.v, progress(a.out, b.in, (f - a.f) / (b.f - a.f)));
}

/**
 * Write the outline at layer frame `f`: a key there when the outline is already keyed or `autoKey`
 * is on (the first key also keeps the old outline at `start`, like Motion's other keys); otherwise
 * the still outline changes. The point count must match.
 */
export function setPathAt(p: PathProp, f: number, v: MaskPath, autoKey: boolean, ease: Easing = 'linear', start?: number): PathProp {
  if (v.points.length !== p.value.points.length) throw new Error('A mask key must keep the same points.');
  if (!p.keys.length && !autoKey) return { value: copy(v), keys: [] };
  const frame = Math.round(f);
  const sides = easingSides(ease);
  const keys = p.keys.map(k => ({ ...k, v: copy(k.v) }));
  if (!keys.length && start !== undefined && Math.round(start) !== frame) keys.push({ f: Math.round(start), v: copy(p.value), in: sides.in, out: sides.out });
  const i = keys.findIndex(k => k.f === frame);
  if (i >= 0) keys[i] = { ...keys[i]!, v: copy(v) };
  else keys.push({ f: frame, v: copy(v), in: sides.in, out: sides.out });
  keys.sort((a, b) => a.f - b.f);
  return { value: copy(keys[0]!.v), keys };
}

/** Key the outline as it is at `f` (the ◆ button). */
export function keyPathAt(p: PathProp, f: number, ease: Easing = 'linear'): PathProp {
  return setPathAt(p, f, pathAt(p, f), true, ease);
}

/** Remove the key at `f`; removing the last key keeps the outline it had. */
export function removePathKey(p: PathProp, f: number): PathProp {
  const keys = p.keys.filter(k => k.f !== Math.round(f)).map(k => ({ ...k, v: copy(k.v) }));
  return { value: copy(keys.length ? keys[0]!.v : p.keys.find(k => k.f === Math.round(f))?.v ?? p.value), keys };
}

/** A number setting written at `f` the same way (keyed when animated or auto-key). */
export function setNumberAt(p: Prop<number>, f: number, v: number, autoKey: boolean, ease: Easing = 'linear', start?: number): Prop<number> {
  return p.keys.length || autoKey ? setKey(p, f, v, ease, !p.keys.length ? start : undefined) : { value: v, keys: [] };
}

// ---------------------------------------------------------------------------------------------
// Point editing (each returns a new outline)

export function translatePath(p: MaskPath, dx: number, dy: number): MaskPath {
  const out = copy(p);
  out.points = out.points.map(q => v2(q[0] + dx, q[1] + dy));
  return out;
}

export function movePoint(p: MaskPath, i: number, to: Vec2): MaskPath {
  const out = copy(p);
  out.points[i] = v2(to[0], to[1]);
  return out;
}

/** Set one handle (relative to its point). `mirror` keeps the other handle opposite (a smooth point). */
export function moveHandle(p: MaskPath, i: number, side: 'in' | 'out', rel: Vec2, mirror: boolean): MaskPath {
  const out = copy(p);
  (side === 'in' ? out.inH : out.outH)[i] = v2(rel[0], rel[1]);
  if (mirror) {
    const other = side === 'in' ? out.outH : out.inH;
    const len = Math.hypot(other[i]![0], other[i]![1]) || Math.hypot(rel[0], rel[1]);
    const l = Math.hypot(rel[0], rel[1]);
    other[i] = l > 1e-9 ? v2((-rel[0] / l) * len, (-rel[1] / l) * len) : v2(0, 0);
  }
  return out;
}

export function isCorner(p: MaskPath, i: number): boolean {
  return Math.hypot(...p.inH[i]!) < 1e-6 && Math.hypot(...p.outH[i]!) < 1e-6;
}

/** Corner ↔ smooth: a smooth point gets handles along its neighbours (a third of the way to each). */
export function toggleSmooth(p: MaskPath, i: number): MaskPath {
  const out = copy(p);
  if (!isCorner(p, i)) { out.inH[i] = v2(0, 0); out.outH[i] = v2(0, 0); return out; }
  const n = p.points.length, prev = p.points[(i - 1 + n) % n]!, next = p.points[(i + 1) % n]!, at = p.points[i]!;
  let dx = next[0] - prev[0], dy = next[1] - prev[1];
  const d = Math.hypot(dx, dy);
  if (d < 1e-9) return out;
  dx /= d; dy /= d;
  const before = Math.hypot(at[0] - prev[0], at[1] - prev[1]) / 3, after = Math.hypot(next[0] - at[0], next[1] - at[1]) / 3;
  out.inH[i] = v2(-dx * before, -dy * before);
  out.outH[i] = v2(dx * after, dy * after);
  return out;
}

/** Split segment `seg` (point seg → seg+1) at `t`, keeping the curve's shape. */
export function splitSegment(p: MaskPath, seg: number, t: number): MaskPath {
  const n = p.points.length, j = (seg + 1) % n;
  const a = p.points[seg]!, b = p.points[j]!;
  const c1 = v2(a[0] + p.outH[seg]![0], a[1] + p.outH[seg]![1]), c2 = v2(b[0] + p.inH[j]![0], b[1] + p.inH[j]![1]);
  const l = (u: Vec2, w: Vec2) => v2(u[0] + (w[0] - u[0]) * t, u[1] + (w[1] - u[1]) * t);
  const ab = l(a, c1), bc = l(c1, c2), cd = l(c2, b), abc = l(ab, bc), bcd = l(bc, cd), m = l(abc, bcd);
  const out = copy(p);
  out.outH[seg] = v2(ab[0] - a[0], ab[1] - a[1]);
  out.inH[j] = v2(cd[0] - b[0], cd[1] - b[1]);
  out.points.splice(seg + 1, 0, m);
  out.inH.splice(seg + 1, 0, v2(abc[0] - m[0], abc[1] - m[1]));
  out.outH.splice(seg + 1, 0, v2(bcd[0] - m[0], bcd[1] - m[1]));
  return out;
}

/** Add a point on segment `seg` at `t` in the outline and in every key (so the counts stay equal). */
export function insertPoint(p: PathProp, seg: number, t: number): PathProp {
  if (p.value.points.length >= MAX_MASK_POINTS) return p;
  return { value: splitSegment(p.value, seg, t), keys: p.keys.map(k => ({ ...k, v: splitSegment(k.v, seg, t) })) };
}

/** Remove point `i` from the outline and every key (at least three points stay). */
export function deletePoint(p: PathProp, i: number): PathProp {
  if (p.value.points.length <= MIN_MASK_POINTS) return p;
  const drop = (q: MaskPath): MaskPath => { const o = copy(q); o.points.splice(i, 1); o.inH.splice(i, 1); o.outH.splice(i, 1); return o; };
  return { value: drop(p.value), keys: p.keys.map(k => ({ ...k, v: drop(k.v) })) };
}

/** A point on segment `seg` at `t` (for hit tests and drawing). */
export function segmentAt(p: MaskPath, seg: number, t: number): Vec2 {
  const n = p.points.length, j = (seg + 1) % n, a = p.points[seg]!, b = p.points[j]!;
  const c1 = [a[0] + p.outH[seg]![0], a[1] + p.outH[seg]![1]], c2 = [b[0] + p.inH[j]![0], b[1] + p.inH[j]![1]], s = 1 - t;
  return [s * s * s * a[0] + 3 * s * s * t * c1[0]! + 3 * s * t * t * c2[0]! + t * t * t * b[0], s * s * s * a[1] + 3 * s * s * t * c1[1]! + 3 * s * t * t * c2[1]! + t * t * t * b[1]];
}

/** Sample the closed outline (`steps` per segment), mapped through `map`. */
export function outline(p: MaskPath, steps = 16, map: (v: Vec2) => Vec2 = (v) => v): Vec2[] {
  const out: Vec2[] = [];
  for (let s = 0; s < p.points.length; s++) for (let k = 0; k < steps; k++) out.push(map(segmentAt(p, s, k / steps)));
  return out;
}

/** Is `pt` inside the outline (even-odd on a sampled polygon)? */
export function insidePath(p: MaskPath, pt: Vec2): boolean {
  const poly = outline(p, 12);
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Trace the outline on a canvas path (caller begins and fills). */
export function tracePath(g: CanvasRenderingContext2D | Path2D, p: MaskPath): void {
  const n = p.points.length;
  if (n < 2) return;
  g.moveTo(p.points[0]![0], p.points[0]![1]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = p.points[i]!, b = p.points[j]!;
    g.bezierCurveTo(a[0] + p.outH[i]![0], a[1] + p.outH[i]![1], b[0] + p.inH[j]![0], b[1] + p.inH[j]![1], b[0], b[1]);
  }
  g.closePath();
}

// ---------------------------------------------------------------------------------------------
// Values at a frame

const num = (p: Prop<number>, f: number) => {
  const k = p.keys;
  if (!k.length) return p.value;
  if (f <= k[0]!.f) return k[0]!.v;
  if (f >= k[k.length - 1]!.f) return k[k.length - 1]!.v;
  let lo = 0, hi = k.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (k[mid]!.f <= f) lo = mid; else hi = mid; }
  const a = k[lo]!, b = k[hi]!;
  return a.v + (b.v - a.v) * progress(a.out, b.in, (f - a.f) / (b.f - a.f));
};

export interface MaskNow {
  mode: MaskMode;
  inverted: boolean;
  path: MaskPath;
  feather: number;
  expansion: number;
  opacity: number;
}

/** The masks that take part, with their values at layer frame `lf` (empty = the layer is not cut). */
export function masksAt(masks: readonly ShapeMask[] | undefined, lf: number): MaskNow[] {
  if (!masks?.length) return [];
  return masks.filter(m => m.visible).map(m => ({
    mode: m.mode,
    inverted: m.inverted,
    path: pathAt(m.path, lf),
    feather: Math.max(0, Math.min(MAX_FEATHER, num(m.feather, lf))),
    expansion: Math.max(-MAX_EXPANSION, Math.min(MAX_EXPANSION, num(m.expansion, lf))),
    opacity: Math.max(0, Math.min(100, num(m.opacity, lf))),
  }));
}

/** A short text of what the masks look like at a frame, for frame caches ('' when none). */
export function masksKey(masks: readonly ShapeMask[] | undefined, lf: number): string {
  const now = masksAt(masks, lf);
  if (!now.length) return '';
  const r = (v: number) => Math.round(v * 100) / 100;
  return now.map(m => `${m.mode[0]}${m.inverted ? 'i' : ''}${r(m.feather)},${r(m.expansion)},${r(m.opacity)}:${[...m.path.points, ...m.path.inH, ...m.path.outH].map(v => `${r(v[0])} ${r(v[1])}`).join(' ')}`).join('|');
}

/** Are any masks keyed (does the layer look different from frame to frame)? */
export function masksAnimated(masks: readonly ShapeMask[] | undefined): boolean {
  return !!masks?.some(m => m.visible && (m.path.keys.length > 1 || m.feather.keys.length > 1 || m.expansion.keys.length > 1 || m.opacity.keys.length > 1));
}

// ---------------------------------------------------------------------------------------------
// Reading (files, paste): strict, throws on anything malformed

const INTERPS: Interp[] = ['linear', 'bezier', 'hold'];
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const fin = (v: unknown, what: string, min = -LIMIT, max = LIMIT): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`${what} is not a valid number`);
  return v;
};
const vec = (v: unknown, what: string): Vec2 => {
  if (!Array.isArray(v) || v.length !== 2) throw new Error(`${what} must be [x, y]`);
  return [fin(v[0], what), fin(v[1], what)];
};
function readSide(v: unknown, what: string): Side {
  if (!isObj(v) || !INTERPS.includes(v.interp as Interp)) throw new Error(`${what} has an unknown interpolation`);
  if (v.interp !== 'bezier') return { ...LINEAR, interp: v.interp as Interp, slope: v.interp === 'hold' ? 0 : 1 };
  return { interp: 'bezier', slope: fin(v.slope ?? 0, `${what} slope`, -1e3, 1e3), influence: fin(v.influence ?? 1 / 3, `${what} influence`, 0.01, 1) };
}
function readPath(v: unknown, what: string): MaskPath {
  if (!isObj(v) || !Array.isArray(v.points) || !Array.isArray(v.inH) || !Array.isArray(v.outH)) throw new Error(`${what} is not an outline`);
  const n = v.points.length;
  if (n < MIN_MASK_POINTS || n > MAX_MASK_POINTS || v.inH.length !== n || v.outH.length !== n) throw new Error(`${what} needs ${MIN_MASK_POINTS}–${MAX_MASK_POINTS} points with handles`);
  return { points: v.points.map((p: unknown) => vec(p, what)), inH: v.inH.map((p: unknown) => vec(p, what)), outH: v.outH.map((p: unknown) => vec(p, what)) };
}
function readKeys<T>(v: unknown, what: string, value: (x: unknown) => T): { f: number; v: T; in: Side; out: Side }[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > MAX_KEYS) throw new Error(`${what} has too many keys`);
  const keys = v.map((k: unknown) => {
    if (!isObj(k)) throw new Error(`${what} key is not an object`);
    const f = fin(k.f, `${what} key frame`, -1e7, 1e7);
    if (!Number.isInteger(f)) throw new Error(`${what} key frame must be whole`);
    return { f, v: value(k.v), in: readSide(k.in, `${what} key`), out: readSide(k.out, `${what} key`) };
  }).sort((a, b) => a.f - b.f);
  for (let i = 1; i < keys.length; i++) if (keys[i]!.f === keys[i - 1]!.f) throw new Error(`${what} has two keys on one frame`);
  return keys;
}
function readNumber(v: unknown, what: string, min: number, max: number): Prop<number> {
  if (!isObj(v)) throw new Error(`${what} is not a setting`);
  const value = fin(v.value, what, min, max);
  const keys = readKeys(v.keys, what, (x) => fin(x, what, min, max));
  return { value: keys.length ? keys[0]!.v : value, keys };
}
const NAME = /^[^\u0000-\u001f]{1,80}$/;
const MASK_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Read a layer's shape masks (validated, copied). Undefined when there are none. */
export function readShapeMasks(v: unknown): ShapeMask[] | undefined {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > MAX_MASKS) throw new Error(`a layer may have at most ${MAX_MASKS} shape masks`);
  const ids = new Set<string>();
  const out = v.map((m: unknown, i: number): ShapeMask => {
    const what = `shape mask ${i + 1}`;
    if (!isObj(m)) throw new Error(`${what} is not an object`);
    if (typeof m.id !== 'string' || !MASK_ID.test(m.id) || ids.has(m.id)) throw new Error(`${what} has a bad id`);
    ids.add(m.id);
    if (typeof m.name !== 'string' || !NAME.test(m.name)) throw new Error(`${what} has a bad name`);
    if (!MASK_MODES.includes(m.mode as MaskMode)) throw new Error(`${what} has an unknown mode`);
    if (!isObj(m.path)) throw new Error(`${what} has no outline`);
    const value = readPath(m.path.value, `${what} outline`);
    const keys = readKeys(m.path.keys, `${what} outline`, (x) => readPath(x, `${what} outline key`));
    if (keys.some(k => k.v.points.length !== value.points.length)) throw new Error(`${what}: every key needs the same number of points`);
    return {
      id: m.id,
      name: m.name,
      mode: m.mode as MaskMode,
      inverted: m.inverted === true,
      visible: m.visible !== false,
      path: { value: keys.length ? copy(keys[0]!.v) : value, keys },
      feather: readNumber(m.feather ?? still(0), `${what} feather`, 0, MAX_FEATHER),
      expansion: readNumber(m.expansion ?? still(0), `${what} grow`, -MAX_EXPANSION, MAX_EXPANSION),
      opacity: readNumber(m.opacity ?? still(100), `${what} opacity`, 0, 100),
    };
  });
  return out.length ? out : undefined;
}

/** Copies with fresh ids (duplicate or paste a layer). */
export function copyShapeMasks(masks: readonly ShapeMask[]): ShapeMask[] {
  return masks.map(m => ({ ...structuredClone(m), id: newMaskId() }));
}
