import { describe, expect, it } from 'vitest';
import { nearestEdge } from './maskedit';
import { ellipsePath, rectPath, segmentAt } from './core/shapemask';

describe('mask edge picking', () => {
  it('finds the segment and place nearest a point', () => {
    const r = rectPath(0, 0, 100, 50);
    const e = nearestEdge(r, (v) => v, [40, -3]);
    expect(e.seg).toBe(0);
    expect(e.t).toBeCloseTo(0.4, 1);
    expect(e.d).toBeCloseTo(3, 0);
    const b = nearestEdge(r, (v) => v, [103, 30]);
    expect(b.seg).toBe(1);
  });
  it('measures in the mapped (stage) space', () => {
    const c = ellipsePath(0, 0, 10, 10);
    const e = nearestEdge(c, (v) => [v[0] * 4, v[1] * 4], [0, 44]);
    const q = segmentAt(c, e.seg, e.t);
    expect(Math.hypot(q[0] * 4 - 0, q[1] * 4 - 44)).toBeCloseTo(e.d, 6);
    expect(e.d).toBeLessThan(5);
  });
});
