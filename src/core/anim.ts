/**
 * Animated values: everything keyframable (spec principle 3).
 *
 * The model, in a normalised form:
 * - A key holds a value at an integer frame (layer time).
 * - Each side of a key has an interpolation: linear, bezier or hold. A bezier side has an
 *   `influence` (0..1, fraction of the segment) and a normalised `slope` (speed × duration ÷
 *   change; 0 = eased to a stop, 1 = linear speed). Every dimension of a value moves with the same
 *   progress curve. Optional vector spatial handles curve the trajectory independently of timing.
 * - The four friendly easings (Linear, Ease in, Ease out, Ease in-out) and Hold are presets over
 *   this one model, and the numbers map directly to Blender F-curve handles.
 */

export type Vec2 = [number, number];
export type Value = number | Vec2;

export type Interp = 'linear' | 'bezier' | 'hold';

export interface Side {
  interp: Interp;
  /** Normalised speed at the key (bezier only). 0 = stopped, 1 = the linear speed. */
  slope: number;
  /** How far the handle reaches into the segment, 0.01..1 (bezier only). */
  influence: number;
}

export interface SpatialHandles { in: Vec2; out: Vec2 }
export interface Key<T extends Value = Value> {
  /** Vector offsets from this key’s value; absent = a straight path. */
  spatial?: SpatialHandles;
  /** Frame in layer time (integer). */
  f: number;
  v: T;
  /** Coming into this key (end of the previous segment). */
  in: Side;
  /** Leaving this key (start of the next segment). */
  out: Side;
}

export interface Prop<T extends Value = Value> {
  /** The value when there are no keys. */
  value: T;
  /** Sorted by frame, one key per frame at most. */
  keys: Key<T>[];
  /**
   * Even speed (2D paths): travel along the whole path from the first key to the last at a steady
   * speed, eased only by the first key's out and the last key's in. The keys between shape the path
   * but no longer set its timing.
   */
  even?: boolean;
  /**
   * Separate dimensions (2D values only): X and Y are animated as two number tracks, each with its
   * own keys and easing. While set, `keys` is empty and `value` holds the still [x, y]; every
   * reader goes through valueAt, which combines the two. Format 21.
   */
  split?: [Prop<number>, Prop<number>];
}

export const LINEAR: Side = { interp: 'linear', slope: 1, influence: 1 / 3 };
export const EASED: Side = { interp: 'bezier', slope: 0, influence: 1 / 3 };
export const HOLD: Side = { interp: 'hold', slope: 0, influence: 1 / 3 };

/** The easings the UI offers between two keys. */
export type Easing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'hold';
export const EASINGS: { id: Easing; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease in' },
  { id: 'easeOut', label: 'Ease out' },
  { id: 'easeInOut', label: 'Ease in and out' },
  { id: 'hold', label: 'Hold' },
];

/**
 * The sides a segment gets for an easing. "Ease in" = slow start (more steps
 * near the first key), "ease out" = slow end.
 */
export function easingSides(e: Easing): { out: Side; in: Side } {
  switch (e) {
    case 'linear':
      return { out: LINEAR, in: LINEAR };
    case 'easeIn':
      return { out: EASED, in: LINEAR };
    case 'easeOut':
      return { out: LINEAR, in: EASED };
    case 'easeInOut':
      return { out: EASED, in: EASED };
    case 'hold':
      return { out: HOLD, in: LINEAR };
  }
}

/**
 * Named curves:
 * `[influence %, speed]` for the leaving side of the first key and the arriving side of the
 * next. Speed is a multiple of the segment's average speed, which is exactly `Side.slope`.
 */
export type Curve = 'linear' | 'smooth' | 'softInOut' | 'inOut' | 'strongInOut' | 'accelerate' | 'accelerateStrong' | 'decelerate' | 'decelerateStrong' | 'expoInOut' | 'expoAccelerate' | 'expoDecelerate';
export const CURVES: { id: Curve; label: string; out: [number, number]; in: [number, number] }[] = [
  { id: 'linear', label: 'Linear', out: [33.33, 1], in: [33.33, 1] },
  { id: 'smooth', label: 'Smooth', out: [40, 0.25], in: [40, 0.25] },
  { id: 'softInOut', label: 'Ease in-out soft', out: [25, 0], in: [25, 0] },
  { id: 'inOut', label: 'Ease in-out', out: [50, 0], in: [50, 0] },
  { id: 'strongInOut', label: 'Ease in-out strong', out: [75, 0], in: [75, 0] },
  { id: 'accelerate', label: 'Accelerate', out: [50, 0], in: [20, 1.5] },
  { id: 'accelerateStrong', label: 'Accelerate strong', out: [80, 0], in: [15, 2.5] },
  { id: 'decelerate', label: 'Decelerate', out: [20, 1.5], in: [50, 0] },
  { id: 'decelerateStrong', label: 'Decelerate strong', out: [15, 2.5], in: [80, 0] },
  { id: 'expoInOut', label: 'Expo in-out', out: [88, 0], in: [88, 0] },
  { id: 'expoAccelerate', label: 'Expo accelerate', out: [75, 0], in: [12, 7] },
  { id: 'expoDecelerate', label: 'Expo decelerate', out: [12, 7], in: [75, 0] },
];

/** The sides a segment gets for a named curve (Linear is the plain linear sides). */
export function curveSides(id: Curve): { out: Side; in: Side } {
  const c = CURVES.find((x) => x.id === id) ?? CURVES[0]!;
  if (c.id === 'linear') return { out: LINEAR, in: LINEAR };
  const side = ([inf, speed]: [number, number]): Side => ({ interp: 'bezier', slope: speed, influence: inf / 100 });
  return { out: side(c.out), in: side(c.in) };
}

/** Which named curve a segment matches, or null. */
export function curveOf(out: Side, inn: Side): Curve | null {
  const near = (a: Side, b: Side) => a.interp === b.interp && (a.interp !== 'bezier' || (Math.abs(a.slope - b.slope) < 1e-3 && Math.abs(a.influence - b.influence) < 1e-3));
  for (const c of CURVES) {
    const s = curveSides(c.id);
    if (near(out, s.out) && near(inn, s.in)) return c.id;
  }
  return null;
}

/** Which preset a segment matches, or null for a custom curve. */
export function easingOf(out: Side, inn: Side): Easing | null {
  if (out.interp === 'hold') return 'hold';
  const lin = (s: Side) => s.interp === 'linear';
  const ease = (s: Side) => s.interp === 'bezier' && Math.abs(s.slope) < 1e-6 && Math.abs(s.influence - 1 / 3) < 1e-3;
  if (lin(out) && lin(inn)) return 'linear';
  if (ease(out) && lin(inn)) return 'easeIn';
  if (lin(out) && ease(inn)) return 'easeOut';
  if (ease(out) && ease(inn)) return 'easeInOut';
  return null;
}

// ---------------------------------------------------------------------------------------------
// Curve math

function bez(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const v = 1 - u;
  return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
}

/** Find u with bez(x…, u) = x by bisection (the x curve is monotonic for handles inside the segment). */
function solveU(x1: number, x2: number, x: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (bez(0, x1, x2, 1, mid) < x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Progress 0..1 through a segment at time fraction `x` (0..1), given the leaving side of the
 * first key and the arriving side of the second. Linear sides act as bezier handles at linear
 * speed, so mixing linear and eased sides gives a smooth half-ease.
 */
export function progress(out: Side, inn: Side, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (out.interp === 'hold') return 0;
  if (out.interp === 'linear' && inn.interp !== 'bezier') return x;
  const s0 = out.interp === 'bezier' ? out.slope : 1;
  const s1 = inn.interp === 'bezier' ? inn.slope : 1;
  const i0 = Math.min(1, Math.max(0.01, out.interp === 'bezier' ? out.influence : 1 / 3));
  const i1 = Math.min(1, Math.max(0.01, inn.interp === 'bezier' ? inn.influence : 1 / 3));
  // time handles; keep them from crossing so the curve stays a function of time
  let t1 = i0;
  let t2 = 1 - i1;
  if (t1 > t2) {
    const k = 1 / (i0 + i1);
    t1 = i0 * k;
    t2 = 1 - i1 * k;
  }
  const u = solveU(t1, t2, x);
  return bez(0, s0 * t1, 1 - s1 * (1 - t2), 1, u);
}

function mix(a: Value, b: Value, t: number): Value {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  const av = a as Vec2;
  const bv = b as Vec2;
  return [av[0] + (bv[0] - av[0]) * t, av[1] + (bv[1] - av[1]) * t];
}

/** The value of a property at a (possibly fractional) frame. Before the first key / after the last it holds. */
export function valueAt<T extends Value>(p: Prop<T>, f: number): T {
  if (p.split) {
    const even = p.even ? splitEvenAt(p as Prop<Vec2>, f) : null;
    return (even ?? [valueAt(p.split[0], f), valueAt(p.split[1], f)]) as T;
  }
  const k = p.keys;
  if (!k.length) return p.value;
  const first = k[0]!;
  if (f <= first.f) return first.v;
  const last = k[k.length - 1]!;
  if (f >= last.f) return last.v;
  // binary search for the segment
  let lo = 0;
  let hi = k.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (k[mid]!.f <= f) lo = mid;
    else hi = mid;
  }
  if (p.even && k.length > 1 && Array.isArray(first.v)) return evenAt(k as Key<Vec2>[], f) as T;
  const a = k[lo]!;
  const b = k[hi]!;
  const x = (f - a.f) / (b.f - a.f);
  const t = progress(a.out, b.in, x);
  if (Array.isArray(a.v) && Array.isArray(b.v) && (a.spatial || b.spatial)) {
    const av = a.v as Vec2, bv = b.v as Vec2, out = a.spatial?.out ?? [(bv[0] - av[0]) / 3, (bv[1] - av[1]) / 3], inn = b.spatial?.in ?? [(av[0] - bv[0]) / 3, (av[1] - bv[1]) / 3];
    return [bez(av[0], av[0] + out[0], bv[0] + inn[0], bv[0], t), bez(av[1], av[1] + out[1], bv[1] + inn[1], bv[1], t)] as T;
  }
  return mix(a.v, b.v, t) as T;
}

/** A point on the path between keys a and b, `u` 0..1 along the curve (the same geometry valueAt draws). */
export function segmentPoint(a: Key<Vec2>, b: Key<Vec2>, u: number): Vec2 {
  const av = a.v, bv = b.v;
  if (!a.spatial && !b.spatial) return [av[0] + (bv[0] - av[0]) * u, av[1] + (bv[1] - av[1]) * u];
  const out = a.spatial?.out ?? [(bv[0] - av[0]) / 3, (bv[1] - av[1]) / 3], inn = b.spatial?.in ?? [(av[0] - bv[0]) / 3, (av[1] - bv[1]) / 3];
  return [bez(av[0], av[0] + out[0], bv[0] + inn[0], bv[0], u), bez(av[1], av[1] + out[1], bv[1] + inn[1], bv[1], u)];
}

const EVEN_STEPS = 48;

/** Where an even-speed path is at frame f (between its first and last key). */
function evenAt(k: Key<Vec2>[], f: number): Vec2 {
  const first = k[0]!, last = k[k.length - 1]!;
  // arc length, sampled along each segment
  const pts: Vec2[] = [first.v];
  const dist: number[] = [0];
  for (let i = 0; i + 1 < k.length; i++)
    for (let s = 1; s <= EVEN_STEPS; s++) {
      const q = segmentPoint(k[i]!, k[i + 1]!, s / EVEN_STEPS), prev = pts[pts.length - 1]!;
      dist.push(dist[dist.length - 1]! + Math.hypot(q[0] - prev[0], q[1] - prev[1]));
      pts.push(q);
    }
  const total = dist[dist.length - 1]!;
  if (total <= 0) return first.v;
  const target = progress(first.out, last.in, (f - first.f) / (last.f - first.f)) * total;
  let lo = 0, hi = dist.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (dist[mid]! <= target) lo = mid; else hi = mid; }
  const span = dist[hi]! - dist[lo]!, t = span > 0 ? (target - dist[lo]!) / span : 0;
  const a = pts[lo]!, b = pts[hi]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * Even speed on a split path: the path is what the X and Y tracks trace between the first and the
 * last key frame of either; travel along it at a steady speed, eased only by the first key's
 * leaving side and the last key's arriving side. Null outside that span.
 */
function splitEvenAt(p: Prop<Vec2>, f: number): Vec2 | null {
  const [x, y] = p.split!, frames = keyFrames(p);
  if (frames.length < 2) return null;
  const F0 = frames[0]!, F1 = frames[frames.length - 1]!;
  if (f <= F0 || f >= F1) return null;
  const raw = (t: number): Vec2 => [valueAt(x, t), valueAt(y, t)];
  const pts: Vec2[] = [raw(F0)], dist: number[] = [0];
  for (let i = 0; i + 1 < frames.length; i++) {
    const a = frames[i]!, b = frames[i + 1]!;
    for (let s = 1; s <= EVEN_STEPS; s++) {
      const q = raw(a + ((b - a) * s) / EVEN_STEPS), prev = pts[pts.length - 1]!;
      dist.push(dist[dist.length - 1]! + Math.hypot(q[0] - prev[0], q[1] - prev[1]));
      pts.push(q);
    }
  }
  const total = dist[dist.length - 1]!;
  if (total <= 0) return pts[0]!;
  const keyAt = (fr: number) => x.keys.find((k) => k.f === fr) ?? y.keys.find((k) => k.f === fr);
  const target = progress(keyAt(F0)?.out ?? LINEAR, keyAt(F1)?.in ?? LINEAR, (f - F0) / (F1 - F0)) * total;
  let lo = 0, hi = dist.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (dist[mid]! <= target) lo = mid; else hi = mid; }
  const span = dist[hi]! - dist[lo]!, t = span > 0 ? (target - dist[lo]!) / span : 0;
  const a = pts[lo]!, b = pts[hi]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * The direction of travel (degrees, 0 = to the right, clockwise on screen) of a 2D path at frame f,
 * for Orient along path. Where the layer stands still it keeps the direction it last had.
 */
export function travelAngle(p: Prop<Vec2>, f: number): number {
  // a split path (X and Y on their own tracks) travels between the key frames of either
  const k = keyFrames(p);
  if (k.length < 2) return 0;
  const lo = k[0]!, hi = k[k.length - 1]!;
  const h = 0.25;
  // look a little either side; at the ends (and in holds) look back or ahead for movement
  for (const reach of [h, 1, 4, 16]) {
    const a = valueAt(p, Math.max(lo, Math.min(hi, f) - reach)), b = valueAt(p, Math.min(hi, Math.max(lo, f) + reach));
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6) return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  }
  return 0;
}

/** Is the property animated (has at least one key)? */
export function isAnimated(p: Prop): boolean {
  return p.keys.length > 0 || (!!p.split && (p.split[0].keys.length > 0 || p.split[1].keys.length > 0));
}

/** Every frame that has a key, in either dimension of a split property. */
export function keyFrames(p: Prop): number[] {
  if (!p.split) return p.keys.map((k) => k.f);
  return [...new Set([...p.split[0].keys, ...p.split[1].keys].map((k) => k.f))].sort((a, b) => a - b);
}

/**
 * Separate dimensions: a 2D property becomes an X track and a Y track. Each key keeps its frame and
 * easing (a curved motion path becomes straight segments per axis).
 */
export function splitProp(p: Prop<Vec2>): Prop<Vec2> {
  if (p.split) return p;
  const dim = (i: 0 | 1): Prop<number> => ({ value: p.value[i], keys: p.keys.map((k) => ({ f: k.f, v: k.v[i], in: { ...k.in }, out: { ...k.out } })) });
  return { value: valueAt(p, p.keys[0]?.f ?? 0), keys: [], split: [dim(0), dim(1)], ...(p.even ? { even: true } : {}) };
}

/**
 * Join X and Y back into one 2D property: a key on every frame either track had one, holding the
 * combined value there, with that frame's easing (X's when both have a key).
 */
/** The points a motion path shows: one per key frame (either track's, when X and Y are split). */
export function pathPoints(p: Prop<Vec2>): { f: number; v: Vec2 }[] {
  if (!p.split) return p.keys.map((k) => ({ f: k.f, v: k.v }));
  return keyFrames(p).map((f) => ({ f, v: valueAt(p, f) }));
}

/**
 * Move a split position's path point at frame `f` to `v`. A track that already has a key there
 * takes the new value; a track without one gets a key only if its value actually changes, so
 * dragging a point sideways leaves the other track's timing alone.
 */
export function movePathPoint(p: Prop<Vec2>, f: number, v: Vec2): Prop<Vec2> {
  if (!p.split) return setKey(p, f, v);
  const move = (q: Prop<number>, x: number): Prop<number> => q.keys.some((k) => k.f === f) || Math.abs(valueAt(q, f) - x) > 1e-6 ? setKey(q, f, x) : q;
  const split: [Prop<number>, Prop<number>] = [move(p.split[0], v[0]), move(p.split[1], v[1])];
  return { ...p, value: [split[0].value, split[1].value], keys: [], split };
}

export function joinProp(p: Prop<Vec2>): Prop<Vec2> {
  if (!p.split) return p;
  const [x, y] = p.split, frames = keyFrames(p);
  const keys = frames.map((f): Key<Vec2> => {
    const k = x.keys.find((q) => q.f === f) ?? y.keys.find((q) => q.f === f)!;
    return { f, v: [valueAt(x, f), valueAt(y, f)], in: { ...k.in }, out: { ...k.out } };
  });
  return { value: keys.length ? keys[0]!.v : [x.value, y.value], keys, ...(p.even ? { even: true } : {}) };
}

// ---------------------------------------------------------------------------------------------
// Editing (pure: every function returns a new Prop)

/**
 * Every value of a 2D property mapped axis by axis (moves and scales). Exact for split properties:
 * X and Y keep their own keys. Spatial handles scale with the axes.
 */
export function mapAxes(p: Prop<Vec2>, fx: (x: number) => number, fy: (y: number) => number): Prop<Vec2> {
  const v = (q: Vec2): Vec2 => [fx(q[0]), fy(q[1])];
  if (p.split) {
    const dim = (q: Prop<number>, fn: (n: number) => number): Prop<number> => ({ ...q, value: fn(q.value), keys: q.keys.map((k) => ({ ...k, v: fn(k.v) })) });
    return { ...p, value: v(p.value), split: [dim(p.split[0], fx), dim(p.split[1], fy)] };
  }
  const h = (q: Vec2): Vec2 => [fx(q[0]) - fx(0), fy(q[1]) - fy(0)];
  return { ...p, value: v(p.value), keys: p.keys.map((k) => ({ ...k, v: v(k.v), ...(k.spatial ? { spatial: { in: h(k.spatial.in), out: h(k.spatial.out) } } : {}) })) };
}

/**
 * Every value of a 2D property mapped by a function that mixes the axes (a turn). A split property is
 * joined, mapped and split again, so X and Y then share key frames.
 */
export function mapVec(p: Prop<Vec2>, fn: (v: Vec2) => Vec2): Prop<Vec2> {
  const q = joinProp(p), out: Prop<Vec2> = { ...q, value: fn(q.value), keys: q.keys.map((k) => ({ ...k, v: fn(k.v) })) };
  return p.split ? splitProp(out) : out;
}

/** Run a whole-property edit on each dimension of a split property (X and Y keep their own keys). */
function perDim<T extends Value>(p: Prop<T>, fn: (q: Prop<number>) => Prop<number>): Prop<T> {
  const split: [Prop<number>, Prop<number>] = [fn(p.split![0]), fn(p.split![1])];
  return { ...p, split };
}

export function staticProp(value: number): Prop<number>;
export function staticProp<T extends Value>(value: T): Prop<T>;
export function staticProp<T extends Value>(value: T): Prop<T> {
  return { value, keys: [] };
}

/**
 * Set a key at frame `f`. Replaces an existing key's value there (keeping its easing); a new key
 * takes the easing used last (`ease`, default linear) on both sides.
 * With `alsoAtStart` and no keys yet, a key holding the current
 * value is added at `start` too, so motion begins at once.
 */
export function setKey<T extends Value>(p: Prop<T>, f: number, v: T, ease: Easing = 'linear', alsoAtStart?: number): Prop<T> {
  if (p.split && Array.isArray(v)) {
    const vv = v as Vec2, split: [Prop<number>, Prop<number>] = [setKey(p.split[0], f, vv[0], ease, alsoAtStart), setKey(p.split[1], f, vv[1], ease, alsoAtStart)];
    return { ...p, value: [split[0].value, split[1].value] as T, keys: [], split };
  }
  const frame = Math.round(f);
  const keys = p.keys.map((k) => ({ ...k }));
  const sides = easingSides(ease);
  const make = (at: number, value: T): Key<T> => ({ f: at, v: value, in: sides.in, out: sides.out });
  if (!keys.length && alsoAtStart !== undefined && Math.round(alsoAtStart) !== frame) keys.push(make(Math.round(alsoAtStart), p.value));
  const i = keys.findIndex((k) => k.f === frame);
  if (i >= 0) keys[i] = { ...keys[i]!, v };
  else keys.push(make(frame, v));
  keys.sort((a, b) => a.f - b.f);
  return { value: keys.length ? keys[0]!.v : v, keys };
}

/** Remove the key at frame `f`. Removing the last key leaves the value it had. */
export function removeKey<T extends Value>(p: Prop<T>, f: number): Prop<T> {
  if (p.split) {
    const split: [Prop<number>, Prop<number>] = [removeKey(p.split[0], f), removeKey(p.split[1], f)];
    return split[0] === p.split[0] && split[1] === p.split[1] ? p : { ...p, value: [valueAt(split[0], f), valueAt(split[1], f)] as T, split };
  }
  const keys = p.keys.filter((k) => k.f !== f);
  if (keys.length === p.keys.length) return p;
  return { value: keys.length ? p.value : valueAt(p, f), keys };
}

/** Move a key to another frame (it replaces a key already there). */
export function moveKey<T extends Value>(p: Prop<T>, from: number, to: number): Prop<T> {
  if (p.split) return perDim(p, (q) => moveKey(q, from, to));
  const k = p.keys.find((x) => x.f === from);
  const at = Math.round(to);
  if (!k || at === from) return p;
  const keys = p.keys.filter((x) => x.f !== from && x.f !== at).concat([{ ...k, f: at }]);
  keys.sort((a, b) => a.f - b.f);
  return { ...p, keys };
}

/**
 * Stretch or squeeze the timing of some keys (those on `frames`) around `pivot`: a key at f moves to
 * pivot + (f - pivot) × factor, rounded to whole frames. The moved keys keep their order and never
 * share a frame (and never go before frame 0); a moved key replaces an unselected key it lands on.
 */
export function scaleKeyTimes<T extends Value>(p: Prop<T>, frames: ReadonlySet<number>, pivot: number, factor: number): Prop<T> {
  if (p.split) return perDim(p, (q) => scaleKeyTimes(q, frames, pivot, factor));
  if (!Number.isFinite(factor) || factor <= 0) return p;
  const moving = p.keys.filter((k) => frames.has(k.f)).sort((a, b) => a.f - b.f);
  if (!moving.length) return p;
  const to: number[] = [];
  moving.forEach((k, i) => {
    const at = Math.max(0, Math.round(pivot + (k.f - pivot) * factor));
    to.push(i ? Math.max(at, to[i - 1]! + 1) : at);
  });
  const landed = new Set(to);
  const keys = p.keys.filter((k) => !frames.has(k.f) && !landed.has(k.f)).concat(moving.map((k, i) => ({ ...k, f: to[i]! })));
  keys.sort((a, b) => a.f - b.f);
  return { ...p, keys };
}

/** Set the easing of the segment that starts at the key on frame `f`. */
export function setSegmentEasing<T extends Value>(p: Prop<T>, f: number, e: Easing): Prop<T> {
  if (p.split) return perDim(p, (q) => setSegmentEasing(q, f, e));
  const i = p.keys.findIndex((k) => k.f === f);
  if (i < 0 || i >= p.keys.length - 1) return p;
  const s = easingSides(e);
  const keys = p.keys.map((k) => ({ ...k }));
  keys[i] = { ...keys[i]!, out: s.out };
  keys[i + 1] = { ...keys[i + 1]!, in: s.in };
  return { ...p, keys };
}

/**
 * Set one side of the segment that starts at the key on frame `f`, keeping the other side:
 * `'out'` is its start (leaving the key; eased = starts slow), `'in'` its end (arriving at the
 * next key; eased = slows down). Easy Ease Out / Easy Ease In on those keys.
 */
export function setSegmentSide<T extends Value>(p: Prop<T>, f: number, side: 'in' | 'out', s: Side): Prop<T> {
  if (p.split) return perDim(p, (q) => setSegmentSide(q, f, side, s));
  const i = p.keys.findIndex((k) => k.f === f);
  if (i < 0 || i >= p.keys.length - 1) return p;
  const keys = p.keys.map((k) => ({ ...k }));
  if (side === 'out') keys[i] = { ...keys[i]!, out: { ...s } };
  else keys[i + 1] = { ...keys[i + 1]!, in: { ...s } };
  return { ...p, keys };
}

/** Set the segment that starts at the key on frame `f` to a named curve. */
export function setSegmentCurve<T extends Value>(p: Prop<T>, f: number, id: Curve): Prop<T> {
  const s = curveSides(id);
  return setSegmentSide(setSegmentSide(p, f, 'out', s.out), f, 'in', s.in);
}

/** "Set all easings": every segment of the property. */
export function setAllEasings<T extends Value>(p: Prop<T>, e: Easing): Prop<T> {
  if (p.split) return perDim(p, (q) => setAllEasings(q, e));
  let q = p;
  for (const k of p.keys.slice(0, -1)) q = setSegmentEasing(q, k.f, e);
  return q;
}

/**
 * Mirror keys in time between frames `a` and `b` (inclusive), about their middle. Easing flips
 * with them (an ease-out becomes an ease-in), so the motion plays exactly backwards.
 */
export function reverseKeys<T extends Value>(p: Prop<T>, a: number, b: number): Prop<T> {
  if (p.split) return perDim(p, (q) => reverseKeys(q, a, b));
  const inside = p.keys.filter((k) => k.f >= a && k.f <= b);
  if (inside.length < 2) return p;
  const lo = inside[0]!.f;
  const hi = inside[inside.length - 1]!.f;
  const flipped = inside.map((k) => ({ ...k, f: lo + hi - k.f, in: k.out, out: k.in, ...(k.spatial ? { spatial: { in: [...k.spatial.out] as Vec2, out: [...k.spatial.in] as Vec2 } } : {}) }));
  const keys = p.keys.filter((k) => k.f < lo || k.f > hi).concat(flipped);
  keys.sort((x, y) => x.f - y.f);
  return { ...p, keys };
}

/** Shift all keys by `df` frames (moving a layer in time keeps its animation attached). */
export function shiftKeys<T extends Value>(p: Prop<T>, df: number): Prop<T> {
  if (p.split) return perDim(p, (q) => shiftKeys(q, df));
  if (!df || !p.keys.length) return p;
  return { ...p, keys: p.keys.map((k) => ({ ...k, f: k.f + df })) };
}

/**
 * Spacing ticks between two keys: for each frame strictly between them, how far along (0..1) the
 * value is. Evenly spread = linear; bunched at the start = eases out of the first key. This is the
 * visual that teaches easing.
 */
export function spacingTicks(p: Prop, f: number): number[] {
  const i = p.keys.findIndex((k) => k.f === f);
  const a = p.keys[i];
  const b = p.keys[i + 1];
  if (!a || !b) return [];
  const out: number[] = [];
  for (let t = a.f + 1; t < b.f; t++) out.push(progress(a.out, b.in, (t - a.f) / (b.f - a.f)));
  return out;
}

/**
 * Blender F-curve handles for one dimension of a segment (frame, value pairs), so the add-on can
 * reproduce the exact curve. Returns [right handle of key A, left handle of key B].
 */
export function blenderHandles(a: { f: number; v: number; out: Side }, b: { f: number; v: number; in: Side }): [[number, number], [number, number]] {
  const dt = b.f - a.f;
  const dv = b.v - a.v;
  const side = (s: Side) => (s.interp === 'bezier' ? { slope: s.slope, inf: s.influence } : { slope: 1, inf: 1 / 3 });
  const o = side(a.out);
  const i = side(b.in);
  if (o.inf + i.inf > 1) { const sum = o.inf + i.inf; o.inf /= sum; i.inf /= sum; }
  return [
    [a.f + o.inf * dt, a.v + o.slope * o.inf * dv],
    [b.f - i.inf * dt, b.v - i.slope * i.inf * dv],
  ];
}
