import { describe, expect, it } from 'vitest';
import { joinProp, keyFrames, pathPoints, setKey, splitProp, travelAngle, valueAt, type Prop, type Vec2 } from './anim';
import { setSplitHandle, smoothSplit, splitHandle, straightSplit } from './splitpath';

/** A split path: X keyed at 0, 10, 20; Y keyed at 0 and 20 only (so its middle point is X's). */
function zigzag(): Prop<Vec2> {
  const x: Prop<number> = setKey(setKey(setKey({ value: 0, keys: [] }, 0, 0), 10, 100), 20, 100);
  const y: Prop<number> = setKey(setKey({ value: 0, keys: [] }, 0, 0), 20, 100);
  return { value: [0, 0], keys: [], split: [x, y] };
}
const near = (a: Vec2, b: Vec2, tol = 1e-6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
/** Distance of point q from the line a–b. */
const offLine = (q: Vec2, a: Vec2, b: Vec2) => Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);

describe('split motion paths', () => {
  it('Straight: the layer goes in straight lines between the points it already had', () => {
    const p = zigzag(), before = pathPoints(p), s = straightSplit(p);
    expect(pathPoints(s)).toEqual(before);
    expect(keyFrames(s.split![0])).toEqual([0, 10, 20]);
    expect(keyFrames(s.split![1])).toEqual([0, 10, 20]);
    for (const f of [2.5, 5, 7.5]) expect(offLine(valueAt(s, f), before[0]!.v, before[1]!.v)).toBeLessThan(1e-6);
    for (const f of [12.5, 15, 17.5]) expect(offLine(valueAt(s, f), before[1]!.v, before[2]!.v)).toBeLessThan(1e-6);
  });

  it('Smooth: the path passes through the same points without a corner', () => {
    const p = straightSplit(zigzag()), s = smoothSplit(p);
    expect(pathPoints(s)).toEqual(pathPoints(p));
    // the travel just before and just after the middle point goes the same way at the same speed
    const a = valueAt(s, 10 - 1e-3), m = valueAt(s, 10), b = valueAt(s, 10 + 1e-3);
    const e = 1e-3, vin: Vec2 = [(m[0] - a[0]) / e, (m[1] - a[1]) / e], vout: Vec2 = [(b[0] - m[0]) / e, (b[1] - m[1]) / e];
    expect(near(vin, vout, 0.05)).toBe(true);
    expect(Math.hypot(...vout)).toBeGreaterThan(1);
    // and it is curved: halfway to the middle point is off the straight line
    expect(offLine(valueAt(s, 5), pathPoints(s)[0]!.v, m)).toBeGreaterThan(1);
  });

  it('a handle shows the travel, and dragging it sets that travel', () => {
    const p = straightSplit(zigzag());
    // straight segments: the out handle is a third of the way to the next point
    expect(near(splitHandle(p, 0, 'out'), [100 / 3, 50 / 3], 1e-2)).toBe(true);
    expect(splitHandle(p, 2, 'out')).toEqual([0, 0]);
    const moved = setSplitHandle(p, 1, 'out', [20, 30], false);
    expect(near(splitHandle(moved, 1, 'out'), [0, 30], 1e-2)).toBe(true); // X does not move from 10 to 20: it keeps its speed (0)
    expect(pathPoints(moved)).toEqual(pathPoints(p));
    // linked: the other side follows (the path does not kink)
    const linked = setSplitHandle(p, 1, 'in', [-20, -15], true);
    expect(near(splitHandle(linked, 1, 'in'), [-20, -15], 1e-2)).toBe(true);
    const o = splitHandle(linked, 1, 'out');
    expect(Math.abs(o[1] - 15)).toBeLessThan(1e-2);
  });

  it('Even speed: steady travel along the path the two tracks trace', () => {
    // a short leg then a long one, each in 10 frames
    const x: Prop<number> = setKey(setKey(setKey({ value: 0, keys: [] }, 0, 0), 10, 10), 20, 100);
    const y: Prop<number> = setKey(setKey({ value: 0, keys: [] }, 0, 0), 20, 0);
    const p: Prop<Vec2> = { value: [0, 0], keys: [], split: [x, y], even: true };
    const steps = [0, 4, 8, 12, 16, 20].map((f) => valueAt(p, f)[0]);
    const d = steps.slice(1).map((v, i) => v - steps[i]!);
    for (const s of d) expect(Math.abs(s - 20)).toBeLessThan(0.5);
    expect(valueAt(p, 0)).toEqual([0, 0]);
    expect(valueAt(p, 25)).toEqual([100, 0]);
  });

  it('Even speed stays on through split and join', () => {
    const j: Prop<Vec2> = { ...setKey(setKey({ value: [0, 0], keys: [] }, 0, [0, 0]), 10, [100, 0]), even: true };
    expect(splitProp(j).even).toBe(true);
    expect(joinProp(splitProp(j)).even).toBe(true);
  });

  it('Turn along path follows a split path', () => {
    const p = straightSplit(zigzag());
    expect(travelAngle(p, 5)).toBeCloseTo((Math.atan2(50, 100) * 180) / Math.PI, 3);
  });
});
