import { describe, expect, it } from 'vitest';
import { arcToCubics, areaOutlines, masksShowAmount, masksShowPoint, pathOutlines, simplifyClosed } from './maskconvert';
import { parsePath } from './pathgeometry';
import { insidePath, rectPath, type MaskNow } from './shapemask';
import type { Vec2 } from './anim';

const W = 40, H = 30;
function area(fill: (x: number, y: number) => boolean) {
  const mask = new Uint8Array(W * H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fill(x, y)) { mask[y * W + x] = 1; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { mask, x0, y0, x1, y1 };
}
/** Pixel centres an outline covers, to compare with the selection. */
function covered(path: Parameters<typeof insidePath>[0]) {
  let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (insidePath(path, [x + 0.5, y + 0.5])) n++;
  return n;
}
const now = (path: MaskNow['path'], mode: MaskNow['mode'] = 'add', inverted = false): MaskNow => ({ mode, inverted, path, feather: 0, expansion: 0, opacity: 100 });

describe('selection to shape masks', () => {
  it('a rectangle becomes its four corners along the pixel edges', () => {
    const out = areaOutlines(area((x, y) => x >= 5 && x < 15 && y >= 4 && y < 10), W, H, 8);
    expect(out).toHaveLength(1);
    expect(out[0]!.hole).toBe(false);
    const pts = out[0]!.path.points.map((p) => p.join(',')).sort();
    expect(pts).toEqual(['15,10', '15,4', '5,10', '5,4']);
    expect(covered(out[0]!.path)).toBe(60);
  });

  it('two pieces become two outlines, biggest first', () => {
    const out = areaOutlines(area((x, y) => (x >= 2 && x < 6 && y >= 2 && y < 6) || (x >= 20 && x < 30 && y >= 10 && y < 20)), W, H, 8);
    expect(out.map((o) => o.size)).toEqual([100, 16]);
    expect(out.every((o) => !o.hole)).toBe(true);
  });

  it('a ring gives its outside and a Subtract hole', () => {
    const out = areaOutlines(area((x, y) => x >= 5 && x < 25 && y >= 5 && y < 25 && !(x >= 10 && x < 20 && y >= 10 && y < 20)), W, H, 8);
    expect(out.map((o) => o.hole)).toEqual([false, true]);
    expect(covered(out[0]!.path)).toBe(400);
    expect(covered(out[1]!.path)).toBe(100);
  });

  it('a disc keeps its shape within the tolerance', () => {
    const disc = (x: number, y: number) => Math.hypot(x + 0.5 - 20, y + 0.5 - 15) < 10;
    const a = area(disc);
    const [o] = areaOutlines(a, W, H, 8);
    let wrong = 0, count = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = disc(x, y); if (s) count++; if (s !== insidePath(o!.path, [x + 0.5, y + 0.5])) wrong++; }
    expect(wrong / count).toBeLessThan(0.08);
    expect(o!.path.points.length).toBeLessThan(40);
  });

  it('pieces that touch only at a corner stay separate, and specks are left out', () => {
    const out = areaOutlines(area((x, y) => (x >= 0 && x < 5 && y >= 0 && y < 5) || (x >= 5 && x < 10 && y >= 5 && y < 10) || (x === 30 && y === 20)), W, H, 8);
    expect(out.map((o) => o.size)).toEqual([25, 25]);
  });

  it('stops at the limit, pieces before holes', () => {
    const ring = (x: number, y: number) => x >= 5 && x < 25 && y >= 5 && y < 25 && !(x >= 10 && x < 20 && y >= 10 && y < 20);
    expect(areaOutlines(area(ring), W, H, 1).map((o) => o.hole)).toEqual([false]);
    expect(areaOutlines(area(ring), W, H, 0)).toEqual([]);
  });

  it('a long wiggly outline is loosened to the point limit', () => {
    const loop: Vec2[] = [];
    for (let i = 0; i < 2000; i++) { const t = (i / 2000) * Math.PI * 2, r = 400 + (i % 2 ? 3 : -3); loop.push([Math.cos(t) * r, Math.sin(t) * r]); }
    const out = simplifyClosed(loop, 1);
    expect(out.length).toBeLessThanOrEqual(256);
    expect(out.length).toBeGreaterThanOrEqual(3);
  });
});

describe('what the masks show at a point', () => {
  const box = rectPath(10, 10, 10, 10);
  it('no masks: everything', () => expect(masksShowPoint([], [0, 0])).toBe(true));
  it('add shows inside only; invert flips it', () => {
    expect(masksShowPoint([now(box)], [15, 15])).toBe(true);
    expect(masksShowPoint([now(box)], [5, 5])).toBe(false);
    expect(masksShowPoint([now(box, 'add', true)], [5, 5])).toBe(true);
  });
  it('subtract first starts from everything', () => {
    expect(masksShowPoint([now(box, 'subtract')], [15, 15])).toBe(false);
    expect(masksShowPoint([now(box, 'subtract')], [5, 5])).toBe(true);
  });
  it('add then intersect keeps the overlap; a mask at 0% does not count', () => {
    const other = rectPath(15, 15, 10, 10);
    expect(masksShowPoint([now(box), now(other, 'intersect')], [17, 17])).toBe(true);
    expect(masksShowPoint([now(box), now(other, 'intersect')], [12, 12])).toBe(false);
    expect(masksShowPoint([now(box), { ...now(other, 'intersect'), opacity: 0 }], [12, 12])).toBe(true);
  });
});

describe('feather and grow/shrink in the point test', () => {
  const box = rectPath(10, 10, 10, 10);
  it('grow reaches past the outline, shrink pulls in from it', () => {
    expect(masksShowPoint([{ ...now(box), expansion: 3 }], [22, 15])).toBe(true);
    expect(masksShowPoint([{ ...now(box), expansion: 3 }], [24, 15])).toBe(false);
    expect(masksShowPoint([{ ...now(box), expansion: -3 }], [11.5, 15])).toBe(false);
    expect(masksShowPoint([{ ...now(box), expansion: -3 }], [15, 15])).toBe(true);
  });
  it('feather blends across the edge: half at the outline, fading out', () => {
    const f = { ...now(box), feather: 4 };
    expect(masksShowAmount([f], [20, 15])).toBeCloseTo(0.5, 5);
    expect(masksShowAmount([f], [21, 15])).toBeCloseTo(0.25, 5);
    expect(masksShowAmount([f], [15, 15])).toBe(1);
    expect(masksShowAmount([f], [23, 15])).toBe(0);
  });
  it('a half-strength mask counts by how much it shows', () => {
    expect(masksShowAmount([{ ...now(box), opacity: 40 }], [15, 15])).toBeCloseTo(0.4, 5);
    expect(masksShowPoint([{ ...now(box), opacity: 40 }], [15, 15])).toBe(false);
    expect(masksShowPoint([now(rectPath(0, 0, 40, 40)), { ...now(box, 'subtract'), opacity: 40 }], [15, 15])).toBe(true);
  });
});

describe('SVG paths to mask outlines', () => {
  const I = [1, 0, 0, 1, 0, 0] as const;
  it('a rectangle path becomes four corners, through the matrix', () => {
    const [o] = pathOutlines(parsePath('M0 0H10V5H0Z'), [2, 0, 0, 2, 100, 0]);
    expect(o!.points).toEqual([[100, 0], [120, 0], [120, 10], [100, 10]]);
    expect(o!.inH.every((h) => h[0] === 0 && h[1] === 0)).toBe(true);
  });
  it('a circle made of arcs keeps its shape', () => {
    const [o] = pathOutlines(parsePath('M10 0A10 10 0 1 0 -10 0A10 10 0 1 0 10 0Z'), I);
    let wrong = 0;
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (Math.abs(Math.hypot(x, y) - 10) > 0.6 && insidePath(o!, [x, y]) !== Math.hypot(x, y) < 10) wrong++;
    expect(wrong).toBe(0);
    expect(o!.points.length).toBeGreaterThanOrEqual(4);
  });
  it('curves keep their handles; a closing point on the first is merged', () => {
    const [o] = pathOutlines(parsePath('M0 0C5 -5 15 -5 20 0L20 20Q10 30 0 20C0 10 0 10 0 0Z'), I);
    expect(o!.points).toHaveLength(4);
    expect(o!.outH[0]).toEqual([5, -5]);
    expect(o!.inH[1]).toEqual([-5, -5]);
    expect(o!.inH[0]).toEqual([0, 10]);
  });
  it('each subpath is an outline; open ones close, too-small ones are left out', () => {
    const out = pathOutlines(parsePath('M0 0H30V30H0Z M10 10H20V20H10Z M50 50L60 60'), I);
    expect(out).toHaveLength(2);
  });
  it('an arc piece ends exactly where the arc ends', () => {
    const pieces = arcToCubics([0, 0], 5, 5, 0, 0, 1, [10, 0]);
    expect(pieces.at(-1)![2]).toEqual([10, 0]);
    expect(pieces).toHaveLength(2);
  });
});
