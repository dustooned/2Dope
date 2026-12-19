/**
 * Motion paths whose Position X and Y are separate tracks (Prop.split). The path is what the two
 * tracks trace together, so its shape comes from each track's speed at its keys:
 * - Smooth gives every track a key at every path point and a continuous speed through it (the path
 *   curves through the points; a track that turns back or stops there passes it at zero speed, so
 *   nothing overshoots a point);
 * - Straight gives both tracks keys at every path point with the same timing, so the layer goes in
 *   straight lines between points;
 * - a handle shows the direction and speed of travel at a point (a third of the way to the next
 *   point, as on a joined path); dragging it sets each track's speed there.
 * Pure: every function returns a new Prop.
 */
import { keyFrames, LINEAR, valueAt, type Key, type Prop, type Side, type Vec2 } from './anim';

/** Speeds beyond this many times a segment's average speed are clamped (keeps curves sane). */
const MAX_SLOPE = 20;
const clampSlope = (s: number) => Math.max(-MAX_SLOPE, Math.min(MAX_SLOPE, s));
const bezier = (slope: number): Side => ({ interp: 'bezier', slope: clampSlope(slope), influence: 1 / 3 });

const withSplit = (p: Prop<Vec2>, x: Prop<number>, y: Prop<number>): Prop<Vec2> => ({ ...p, value: [x.value, y.value], keys: [], split: [x, y] });

/** A track with a key at every frame in `frames` (the value it already had there), sides kept. */
function keyedAt(q: Prop<number>, frames: number[]): Prop<number> {
  const keys: Key<number>[] = frames.map((f) => {
    const k = q.keys.find((x) => x.f === f);
    return k ? { ...k, in: { ...k.in }, out: { ...k.out } } : { f, v: valueAt(q, f), in: { ...LINEAR }, out: { ...LINEAR } };
  });
  return { value: keys[0]?.v ?? q.value, keys };
}

/** Both tracks keyed at every path point. */
export function alignSplit(p: Prop<Vec2>): Prop<Vec2> {
  if (!p.split) return p;
  const frames = keyFrames(p);
  return withSplit(p, keyedAt(p.split[0], frames), keyedAt(p.split[1], frames));
}

/**
 * Curve the path through its points: each track gets a key at every point and passes through it at
 * a continuous speed (the average of the speeds either side). The first key's leaving side and the
 * last key's arriving side are kept, so an ease in or out stays.
 */
export function smoothSplit(p: Prop<Vec2>): Prop<Vec2> {
  if (!p.split) return p;
  const a = alignSplit(p);
  const one = (q: Prop<number>): Prop<number> => {
    const k = q.keys, n = k.length;
    if (n < 3) return q;
    const speed = (i: number) => (k[i + 1]!.v - k[i]!.v) / (k[i + 1]!.f - k[i]!.f);
    const keys = k.map((key, i) => {
      if (i === 0 || i === n - 1) return key;
      const sIn = speed(i - 1), sOut = speed(i);
      // no overshoot: a track that turns back or stops at this point passes it at zero speed (the
      // path still curves smoothly, the other track carries the travel); otherwise the average
      // speed either side, limited so the track never goes past the next value
      const v = sIn * sOut <= 0 ? 0 : Math.sign(sIn) * Math.min(Math.abs((k[i + 1]!.v - k[i - 1]!.v) / (k[i + 1]!.f - k[i - 1]!.f)), 3 * Math.abs(sIn), 3 * Math.abs(sOut));
      return { ...key, in: Math.abs(sIn) < 1e-9 ? bezier(0) : bezier(v / sIn), out: Math.abs(sOut) < 1e-9 ? bezier(0) : bezier(v / sOut) };
    });
    return { value: keys[0]!.v, keys };
  };
  return withSplit(a, one(a.split![0]), one(a.split![1]));
}

/**
 * Straight lines between the points: both tracks get keys at every point and Y takes X's timing on
 * each segment (so both move together and the layer goes straight). Linear where X had no key.
 */
export function straightSplit(p: Prop<Vec2>): Prop<Vec2> {
  if (!p.split) return p;
  const orig = p.split[0].keys;
  const a = alignSplit(p);
  const xs = a.split![0].keys.map((k) => (orig.some((o) => o.f === k.f) ? k : { ...k, in: { ...LINEAR }, out: { ...LINEAR } }));
  const ys = a.split![1].keys.map((k, i) => ({ ...k, in: { ...xs[i]!.in }, out: { ...xs[i]!.out } }));
  return withSplit(a, { value: xs[0]?.v ?? a.split![0].value, keys: xs }, { value: ys[0]?.v ?? a.split![1].value, keys: ys });
}

const EPS = 1e-5;

/**
 * The handle at path point `index` (pathPoints order) on one side: the direction and speed of
 * travel there, scaled to a third of the frames to the neighbouring point. [0, 0] at the ends.
 */
export function splitHandle(p: Prop<Vec2>, index: number, side: 'in' | 'out'): Vec2 {
  const frames = keyFrames(p), f = frames[index], g = frames[index + (side === 'out' ? 1 : -1)];
  if (f === undefined || g === undefined) return [0, 0];
  const at = (t: number): Vec2 => [valueAt(p.split![0], t), valueAt(p.split![1], t)];
  const here = at(f), near = at(side === 'out' ? f + EPS : f - EPS), scale = Math.abs(g - f) / 3 / EPS;
  return [(near[0] - here[0]) * scale, (near[1] - here[1]) * scale];
}

/**
 * Set the handle at path point `index`: each track gets keys at this point and the neighbouring
 * one, and its speed at this point (on that side; on both when `linked`) is set so the travel
 * matches the handle. A track that does not move between the two points cannot take a speed there
 * and keeps its own.
 */
export function setSplitHandle(p: Prop<Vec2>, index: number, side: 'in' | 'out', handle: Vec2, linked: boolean): Prop<Vec2> {
  if (!p.split) return p;
  const frames = keyFrames(p), f = frames[index], g = frames[index + (side === 'out' ? 1 : -1)];
  if (f === undefined || g === undefined) return p;
  const other = frames[index + (side === 'out' ? -1 : 1)];
  const need = [f, g, ...(linked && other !== undefined ? [other] : [])];
  const one = (q: Prop<number>, h: number): Prop<number> => {
    const t = keyedAt(q, [...new Set([...q.keys.map((k) => k.f), ...need])].sort((a, b) => a - b));
    const keys = t.keys.map((k) => ({ ...k, in: { ...k.in }, out: { ...k.out } }));
    const i = keys.findIndex((k) => k.f === f);
    const key = keys[i]!;
    // travel per frame the handle asks for (out: towards g; in: arriving from g)
    const velocity = (h * 3) / Math.abs(g - f) * (side === 'out' ? 1 : -1);
    const setSide = (which: 'in' | 'out') => {
      const nb = keys[i + (which === 'out' ? 1 : -1)];
      if (!nb) return;
      const segSpeed = which === 'out' ? (nb.v - key.v) / (nb.f - key.f) : (key.v - nb.v) / (key.f - nb.f);
      if (Math.abs(segSpeed) < 1e-9) return;
      key[which] = bezier(velocity / segSpeed);
    };
    setSide(side);
    if (linked) setSide(side === 'out' ? 'in' : 'out');
    return { value: keys[0]!.v, keys };
  };
  return withSplit(p, one(p.split[0], handle[0]), one(p.split[1], handle[1]));
}
