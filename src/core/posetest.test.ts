import { describe, expect, it } from 'vitest';
import { hasPoses, poseDrawingAt, readPoseTest } from './posetest';
import type { Role } from './project';

// a(key) b(inbetween) c(breakdown) d(inbetween) e(key), two frames each
const ex = ['a', 'b', 'c', 'd', 'e'].map(drawing => ({ drawing, length: 2 }));
const roles: Record<string, Role> = { a: 'key', b: 'inbetween', c: 'breakdown', d: 'inbetween', e: 'key' };
const roleOf = (d: string) => roles[d];

describe('pose test', () => {
  it('holds each key until the next', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(f => poseDrawingAt(ex, roleOf, f, 'keys'))).toEqual(['a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'e', 'e']);
  });
  it('can include breakdowns', () => {
    expect([0, 2, 4, 6, 8].map(f => poseDrawingAt(ex, roleOf, f, 'breakdowns'))).toEqual(['a', 'a', 'c', 'c', 'e']);
  });
  it('shows the first pose before any pose, and nothing to test without poses', () => {
    const late = [{ drawing: 'b', length: 3 }, { drawing: 'e', length: 2 }];
    expect(poseDrawingAt(late, roleOf, 0, 'keys')).toBe('e');
    expect(poseDrawingAt(ex, () => undefined, 3, 'keys')).toBeNull();
    expect(hasPoses(ex, () => null, 'keys')).toBe(false);
    expect(hasPoses(ex, roleOf, 'keys')).toBe(true);
  });
  it('is off by default and past the end', () => {
    expect(poseDrawingAt(ex, roleOf, 3, 'off')).toBeNull();
    expect(poseDrawingAt(ex, roleOf, 99, 'keys')).toBeNull();
    expect(readPoseTest('keys')).toBe('keys');
    expect(readPoseTest('nonsense')).toBe('off');
  });
});
