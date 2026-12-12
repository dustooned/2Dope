import { describe, expect, it } from 'vitest';
import { featherArea, selWeight } from './feather';
import type { Area } from './fill';

const square = (w: number, h: number, x0: number, y0: number, x1: number, y1: number): Area => {
  const mask = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mask[y * w + x] = 1;
  return { mask, x0, y0, x1, y1 };
};

describe('featherArea', () => {
  it('gives the selection back unchanged at 0', () => {
    const a = square(20, 20, 5, 5, 14, 14);
    expect(featherArea(a, 0, 20, 20)).toBe(a);
  });

  it('fades the edge: whole in the middle, partial at the outline, reaching a little past it', () => {
    const W = 60, a = square(W, W, 20, 20, 39, 39), f = featherArea(a, 9, W, W);
    expect(f.soft).toBeDefined();
    expect(selWeight(f, 30 * W + 30)).toBeGreaterThan(0.99);
    const edge = selWeight(f, 30 * W + 20);
    expect(edge).toBeGreaterThan(0.2);
    expect(edge).toBeLessThan(0.8);
    expect(selWeight(f, 30 * W + 18)).toBeGreaterThan(0);
    expect(f.x0).toBeLessThan(20);
    expect(f.x1).toBeGreaterThan(39);
    expect(selWeight(f, 30 * W + 2)).toBe(0);
  });

  it('stays inside the page', () => {
    const W = 16, f = featherArea(square(W, W, 0, 0, 15, 15), 12, W, W);
    expect(f.x0).toBe(0);
    expect(f.x1).toBe(15);
    expect(f.mask.length).toBe(W * W);
  });

  it('counts an unfeathered selection as whole', () => {
    const a = square(4, 4, 1, 1, 2, 2);
    expect(selWeight(a, 5)).toBe(1);
    expect(selWeight(a, 0)).toBe(0);
  });
});
