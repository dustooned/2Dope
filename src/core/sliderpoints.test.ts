import { describe, expect, it } from 'vitest';
import { MAX_POINTS, readPoints, snapTo, stepPoint, togglePoint } from './sliderpoints';

describe('saved slider points', () => {
  it('adds a point, keeps them sorted, and removes one held again', () => {
    let r = togglePoint([], 40, 2); expect(r).toEqual({ points: [40], change: 'added' });
    r = togglePoint(r.points, 8, 2); expect(r.points).toEqual([8, 40]);
    r = togglePoint(r.points, 41, 2); expect(r).toEqual({ points: [8], change: 'removed' });
  });
  it('keeps at most four', () => {
    const full = [1, 10, 20, 30];
    expect(full.length).toBe(MAX_POINTS);
    expect(togglePoint(full, 50, 2)).toEqual({ points: full, change: 'full' });
    expect(togglePoint(full, 20, 2).change).toBe('removed');
  });
  it('snaps to the closest point in range only', () => {
    expect(snapTo([10, 14], 12.4, 3)).toBe(14);
    expect(snapTo([10, 14], 11.9, 3)).toBe(10);
    expect(snapTo([10, 14], 30, 3)).toBeNull();
  });
  it('steps to the next point up or down', () => {
    expect(stepPoint([5, 20, 60], 20, 1)).toBe(60);
    expect(stepPoint([5, 20, 60], 20, -1)).toBe(5);
    expect(stepPoint([5, 20, 60], 60, 1)).toBeNull();
    expect(stepPoint([], 10, -1)).toBeNull();
  });
  it('reads stored points defensively', () => {
    expect(readPoints([30, 'x', 2, 2, 900, -1, 12.6, NaN], 1, 500)).toEqual([2, 13, 30]);
    expect(readPoints(null, 0, 100)).toEqual([]);
    expect(readPoints([1, 2, 3, 4, 5, 6], 0, 100)).toEqual([1, 2, 3, 4]);
  });
});
