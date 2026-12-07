import { describe, expect, it } from 'vitest';
import { applyChange, hexToRgb, protectMask, recolourPixels, rgbHex } from './recolour';

const px = (...p: number[][]) => Uint8ClampedArray.from(p.flat());

describe('recolour and protect colour', () => {
  it('reads and writes hex colours', () => {
    expect(hexToRgb('#ff8000')).toEqual([255, 128, 0]);
    expect(hexToRgb('nope')).toBeNull();
    expect(rgbHex([255, 128, 0])).toBe('#ff8000');
  });

  it('changes only the matching visible pixels, keeps alpha, and undoes', () => {
    const d = px([255, 0, 0, 255], [255, 0, 0, 80], [0, 0, 255, 255], [255, 0, 0, 0]);
    const c = recolourPixels(d, [255, 0, 0], [0, 200, 0])!;
    expect([...d]).toEqual([0, 200, 0, 255, 0, 200, 0, 80, 0, 0, 255, 255, 255, 0, 0, 0]);
    expect([...c.idx]).toEqual([0, 1]);
    applyChange(d, c, 'old');
    expect([...d.slice(0, 8)]).toEqual([255, 0, 0, 255, 255, 0, 0, 80]);
    applyChange(d, c, 'next');
    expect(d[1]).toBe(200);
  });

  it('keeps shading within the tolerance', () => {
    const d = px([200, 10, 10, 255], [255, 0, 0, 255]);
    recolourPixels(d, [255, 0, 0], [0, 0, 255], 60);
    expect([...d.slice(0, 3)]).toEqual([0, 0, 246]);
    expect([...d.slice(4, 7)]).toEqual([0, 0, 255]);
  });

  it('returns null when nothing matches', () => {
    expect(recolourPixels(px([1, 2, 3, 255]), [200, 200, 200], [0, 0, 0])).toBeNull();
  });

  it('masks the protected colour’s pixels', () => {
    const m = protectMask(px([0, 0, 0, 255], [3, 2, 0, 255], [255, 255, 255, 255], [0, 0, 0, 0]), [0, 0, 0], 8);
    expect([m[3], m[7], m[11], m[15]]).toEqual([255, 255, 0, 0]);
  });
});
