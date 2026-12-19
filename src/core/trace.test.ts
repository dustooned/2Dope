import { describe, expect, it } from 'vitest';
import { traceLines } from './trace';

function canvas(w: number, h: number) {
  const data = new Uint8ClampedArray(w * h * 4);
  const dot = (x: number, y: number, rgb = [20, 40, 60]) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const o = (y * w + x) * 4; data[o] = rgb[0]!; data[o + 1] = rgb[1]!; data[o + 2] = rgb[2]!; data[o + 3] = 255;
  };
  const disc = (cx: number, cy: number, r: number, rgb?: number[]) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) dot(x, y, rgb);
  };
  const line = (ax: number, ay: number, bx: number, by: number, r: number, rgb?: number[]) => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let i = 0; i <= n; i++) disc(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, r, rgb);
  };
  return { px: { width: w, height: h, data }, line, disc };
}

const len = (pts: { x: number; y: number }[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y), 0);

describe('trace raster to vector', () => {
  it('finds nothing on an empty drawing', () => {
    expect(traceLines(canvas(20, 20).px)).toEqual([]);
  });

  it('turns a thick straight line into one centre line with its width and colour', () => {
    const c = canvas(120, 40);
    c.line(10, 20, 110, 20, 4);
    const out = traceLines(c.px);
    expect(out).toHaveLength(1);
    const l = out[0]!;
    expect(l.points.length).toBeLessThanOrEqual(4);
    expect(len(l.points)).toBeGreaterThan(85);
    for (const p of l.points) expect(Math.abs(p.y - 20)).toBeLessThan(1.5);
    const mid = l.points[Math.floor(l.points.length / 2)]!;
    expect(mid.w).toBeGreaterThan(6);
    expect(mid.w).toBeLessThan(10);
    expect(l.color).toBe('#14283c');
  });

  it('follows a diagonal without stair steps', () => {
    const c = canvas(100, 100);
    c.line(10, 10, 90, 70, 1.5);
    const [l] = traceLines(c.px);
    expect(l!.points.length).toBeLessThanOrEqual(6);
    const a = l!.points[0]!, b = l!.points.at(-1)!;
    expect(Math.abs(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(60, 80))).toBeLessThan(0.05);
  });

  it('splits a cross into four lines at the junction, each with its own colour', () => {
    const c = canvas(100, 100);
    c.line(10, 50, 90, 50, 2, [255, 0, 0]);
    c.line(50, 10, 50, 90, 2, [0, 0, 255]);
    const out = traceLines(c.px);
    expect(out).toHaveLength(4);
    const total = out.reduce((s, l) => s + len(l.points), 0);
    expect(total).toBeGreaterThan(140);
    expect(out.filter((l) => l.color.startsWith('#f') || l.color.startsWith('#e')).length).toBe(2);
  });

  it('keeps a ring as one closed line and a dot as a dot', () => {
    const c = canvas(100, 100);
    for (let a = 0; a < 360; a += 2) {
      const r = (a * Math.PI) / 180, s = ((a + 2) * Math.PI) / 180;
      c.line(50 + 30 * Math.cos(r), 50 + 30 * Math.sin(r), 50 + 30 * Math.cos(s), 50 + 30 * Math.sin(s), 1.5);
    }
    c.disc(90, 90, 3);
    const out = traceLines(c.px);
    expect(out).toHaveLength(2);
    const ring = out.find((l) => l.points.length > 3)!;
    const a = ring.points[0]!, b = ring.points.at(-1)!;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2);
    expect(len(ring.points)).toBeGreaterThan(170);
    const dot = out.find((l) => l !== ring)!;
    expect(Math.hypot(dot.points[0]!.x - 90, dot.points[0]!.y - 90)).toBeLessThan(2);
  });

  it('drops pale pixels below the threshold', () => {
    const c = canvas(60, 20);
    c.line(5, 10, 55, 10, 2);
    for (let i = 3; i < c.px.data.length; i += 4) if (c.px.data[i]) c.px.data[i] = 60;
    expect(traceLines(c.px)).toEqual([]);
    expect(traceLines(c.px, { threshold: 40 })).toHaveLength(1);
  });
});
