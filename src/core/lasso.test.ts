import { describe, expect, it } from 'vitest';
import { extendLasso, insideLasso, lassoPath } from './lasso';

describe('timeline lasso', () => {
  const loop = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 50, y: 40 }, { x: 0, y: 100 }];
  it('finds points inside a freehand loop, including concave ones', () => {
    expect(insideLasso(20, 20, loop)).toBe(true);
    expect(insideLasso(90, 80, loop)).toBe(true);
    expect(insideLasso(50, 80, loop)).toBe(false); // the notch
    expect(insideLasso(150, 50, loop)).toBe(false);
  });
  it('needs at least three points', () => {
    expect(insideLasso(1, 1, [{ x: 0, y: 0 }, { x: 5, y: 5 }])).toBe(false);
  });
  it('skips tiny moves and draws a closed path', () => {
    const l = [{ x: 10, y: 10 }];
    expect(extendLasso(l, { x: 11, y: 10 })).toBe(false);
    expect(extendLasso(l, { x: 20, y: 10 })).toBe(true);
    extendLasso(l, { x: 20, y: 20 });
    expect(lassoPath(l, 10, 10)).toBe('M0.0 0.0L10.0 0.0L10.0 10.0Z');
  });
});
