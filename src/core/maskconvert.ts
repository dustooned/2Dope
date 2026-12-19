/**
 * Between Draw selections (a pixel mask) and shape masks (Bezier outlines): the outline of each
 * selected piece becomes a mask, and each hole inside a piece becomes a Subtract mask. Pure: works
 * on a plain on/off array, no DOM.
 */
import type { Vec2 } from './anim';
import { insidePath, MAX_MASK_POINTS, MIN_MASK_POINTS, segmentAt, type MaskNow, type MaskPath } from './shapemask';

export interface OnOffArea { mask: Uint8Array; x0: number; y0: number; x1: number; y1: number }

export interface TracedOutline {
  path: MaskPath;
  /** An outline of a hole inside a piece: cut it out (Subtract). */
  hole: boolean;
  /** Pixels it encloses (for ordering and dropping specks). */
  size: number;
}

/** Pieces and holes smaller than this many pixels are left out (stray specks). */
const MIN_PIXELS = 9;

/**
 * Outlines of the selected pixels of `area` on a w × h page: every 4-connected piece (biggest
 * first) and every hole in one, as corner-only outlines along the pixel edges, simplified to within
 * `tolerance` px and to at most MAX_MASK_POINTS points. At most `limit` outlines, pieces before
 * holes.
 */
export function areaOutlines(area: OnOffArea, w: number, h: number, limit: number, tolerance = 1.25): TracedOutline[] {
  if (limit <= 0) return [];
  // crop to the box with one empty cell around it, so the background around a piece is connected
  const ox = Math.max(0, area.x0) - 1, oy = Math.max(0, area.y0) - 1;
  const cw = Math.min(w - 1, area.x1) - ox + 2, ch = Math.min(h - 1, area.y1) - oy + 2;
  if (cw < 3 || ch < 3) return [];
  const on = new Uint8Array(cw * ch);
  for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) on[y * cw + x] = area.mask[(y + oy) * w + (x + ox)] ? 1 : 0;
  const pieces = regions(on, cw, ch, 1);
  // background regions that do not touch the border are holes
  const holes = regions(on, cw, ch, 0).filter((r) => !r.border);
  const out: TracedOutline[] = [];
  const add = (r: Region, hole: boolean) => {
    if (r.size < MIN_PIXELS || out.length >= limit) return;
    const loop = outerLoop(r.label, r.id, r.first, cw);
    const pts = simplifyClosed(loop, tolerance).map(([x, y]) => [x + ox, y + oy] as Vec2);
    if (pts.length < MIN_MASK_POINTS) return;
    out.push({ path: { points: pts, inH: pts.map(() => [0, 0] as Vec2), outH: pts.map(() => [0, 0] as Vec2) }, hole, size: r.size });
  };
  for (const r of pieces.sort((a, b) => b.size - a.size)) add(r, false);
  for (const r of holes.sort((a, b) => b.size - a.size)) add(r, true);
  return out;
}

interface Region { id: number; size: number; first: number; border: boolean; label: Int32Array }

/** 4-connected regions of cells equal to `value`; `first` is the region's first cell in scan order. */
function regions(on: Uint8Array, w: number, h: number, value: 0 | 1): Region[] {
  const label = new Int32Array(w * h).fill(-1);
  const out: Region[] = [];
  const stack: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (on[s] !== value || label[s] !== -1) continue;
    const id = out.length;
    let size = 0, border = false;
    label[s] = id; stack.push(s);
    while (stack.length) {
      const i = stack.pop()!, x = i % w, y = (i - x) / w;
      size++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border = true;
      if (x > 0 && on[i - 1] === value && label[i - 1] === -1) { label[i - 1] = id; stack.push(i - 1); }
      if (x < w - 1 && on[i + 1] === value && label[i + 1] === -1) { label[i + 1] = id; stack.push(i + 1); }
      if (y > 0 && on[i - w] === value && label[i - w] === -1) { label[i - w] = id; stack.push(i - w); }
      if (y < h - 1 && on[i + w] === value && label[i + w] === -1) { label[i + w] = id; stack.push(i + w); }
    }
    out.push({ id, size, first: s, border, label });
  }
  return out;
}

// directions: 0 right, 1 down, 2 left, 3 up (y down)
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

/**
 * The outer boundary of one region, as pixel-corner points, walked clockwise (region on the right).
 * Starts on the top edge of the region's first cell in scan order, which is always on the outside.
 * At a corner where the region touches itself only diagonally the walk turns right, so a loop never
 * crosses itself.
 */
function outerLoop(label: Int32Array, id: number, first: number, w: number): Vec2[] {
  const h = label.length / w;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && label[y * w + x] === id;
  // is there a boundary edge leaving corner (x, y) in direction d, with the region on its right?
  const edge = (x: number, y: number, d: number): boolean => {
    // the cell to the right of the edge, and the one to its left
    switch (d) {
      case 0: return inside(x, y) && !inside(x, y - 1);       // along the top of cell (x, y)
      case 1: return inside(x - 1, y) && !inside(x, y);       // down the right side of cell (x-1, y)
      case 2: return inside(x - 1, y - 1) && !inside(x - 1, y); // along the bottom of cell (x-1, y-1)
      default: return inside(x, y - 1) && !inside(x - 1, y - 1); // up the left side of cell (x, y-1)
    }
  };
  const sx = first % w, sy = (first - sx) / w;
  const pts: Vec2[] = [];
  let x = sx, y = sy, d = 0;
  for (let guard = 0; guard < 4 * (w + 1) * (h + 1); guard++) {
    pts.push([x, y]);
    x += DX[d]!; y += DY[d]!;
    if (x === sx && y === sy) break;
    // prefer a right turn, then straight on, then a left turn
    const right = (d + 1) % 4, left = (d + 3) % 4;
    d = edge(x, y, right) ? right : edge(x, y, d) ? d : left;
  }
  // keep only the corners (where the direction changes)
  const n = pts.length, corners: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n]!, b = pts[i]!, c = pts[(i + 1) % n]!;
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) corners.push(b);
  }
  return corners;
}

/** Ramer–Douglas–Peucker on a closed loop, loosened until it fits MAX_MASK_POINTS. */
export function simplifyClosed(loop: Vec2[], tolerance: number): Vec2[] {
  if (loop.length <= MIN_MASK_POINTS) return loop;
  let tol = tolerance, out = loop;
  for (let tries = 0; tries < 40; tries++) {
    out = rdpClosed(loop, tol);
    if (out.length <= MAX_MASK_POINTS) break;
    tol *= 1.4;
  }
  return out;
}

function rdpClosed(loop: Vec2[], tol: number): Vec2[] {
  const n = loop.length;
  // split at the point farthest from the first, simplify both halves
  let far = 0, best = -1;
  for (let i = 1; i < n; i++) { const d = Math.hypot(loop[i]![0] - loop[0]![0], loop[i]![1] - loop[0]![1]); if (d > best) { best = d; far = i; } }
  const keep = new Uint8Array(n); keep[0] = 1; keep[far] = 1;
  const run = (s: number, e: number) => {
    const stack: [number, number][] = [[s, e]];
    while (stack.length) {
      const [a, b] = stack.pop()!;
      const A = loop[a % n]!, B = loop[b % n]!, dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      let bi = -1, bd = tol;
      for (let i = a + 1; i < b; i++) {
        const q = loop[i % n]!;
        const d = L < 1e-9 ? Math.hypot(q[0] - A[0], q[1] - A[1]) : Math.abs(dy * (q[0] - A[0]) - dx * (q[1] - A[1])) / L;
        if (d > bd) { bd = d; bi = i; }
      }
      if (bi >= 0) { keep[bi % n] = 1; stack.push([a, bi], [bi, b]); }
    }
  };
  run(0, far); run(far, n);
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(loop[i]!);
  return out;
}

/** Distance from `pt` to the outline (curves sampled finely enough for clicking). */
function edgeDistance(path: MaskPath, pt: Vec2, steps = 16): number {
  let best = Infinity, prev: Vec2 | null = null;
  const n = path.points.length;
  for (let seg = 0; seg < n; seg++) {
    for (let k = 0; k <= steps; k++) {
      const q = k === 0 ? path.points[seg]! : segmentAt(path, seg, k / steps);
      if (prev) {
        const dx = q[0] - prev[0], dy = q[1] - prev[1], len = dx * dx + dy * dy;
        const t = len ? Math.max(0, Math.min(1, ((pt[0] - prev[0]) * dx + (pt[1] - prev[1]) * dy) / len)) : 0;
        best = Math.min(best, Math.hypot(prev[0] + dx * t - pt[0], prev[1] + dy * t - pt[1]));
      }
      prev = q;
    }
  }
  return best;
}

/**
 * How much one mask covers a point, 0..1, as the picture draws it: Grow / shrink moves the edge out
 * or in, Feather blends across the edge (half inside, half outside), Invert flips it.
 */
export function maskCoverAt(m: MaskNow, pt: Vec2): number {
  const inside = insidePath(m.path, pt);
  let c: number;
  if (!m.feather && !m.expansion) c = inside ? 1 : 0;
  else {
    const d = edgeDistance(m.path, pt), edge = (inside ? -d : d) - m.expansion;
    c = m.feather > 0 ? Math.max(0, Math.min(1, 0.5 - edge / m.feather)) : edge <= 0 ? 1 : 0;
  }
  return m.inverted ? 1 - c : c;
}

/**
 * How much the masks show a layer point, 0..1: the same top-to-bottom rule as the picture (the
 * first Add mask starts from nothing, Subtract or Intersect from everything), with each mask's
 * feather, grow / shrink, invert and opacity.
 */
export function masksShowAmount(masks: readonly MaskNow[], pt: Vec2): number {
  if (!masks.length) return 1;
  let a = masks[0]!.mode === 'add' ? 0 : 1;
  for (const m of masks) {
    const o = m.opacity / 100;
    if (o <= 0) continue;
    const c = maskCoverAt(m, pt);
    if (m.mode === 'add') a = c * o + a * (1 - c * o);
    else if (m.mode === 'subtract') a *= 1 - c * o;
    else a *= 1 - o + o * c;
  }
  return a;
}

/** Do the masks show a layer point (at least half)? What a tap on the canvas goes by. */
export function masksShowPoint(masks: readonly MaskNow[], pt: Vec2): boolean {
  return masksShowAmount(masks, pt) >= 0.5;
}

// ---------------------------------------------------------------------------------------------
// SVG paths to outlines

type Affine = readonly [number, number, number, number, number, number];
const at = (m: Affine, p: Vec2): Vec2 => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];

/** An SVG arc as cubic pieces [control 1, control 2, end] (the endpoint form of the SVG spec). */
export function arcToCubics(from: Vec2, rx: number, ry: number, angle: number, large: number, sweep: number, to: Vec2): [Vec2, Vec2, Vec2][] {
  if ((from[0] === to[0] && from[1] === to[1])) return [];
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (!rx || !ry) return [[from, to, to]];
  const phi = (angle * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (from[0] - to[0]) / 2, dy = (from[1] - to[1]) / 2;
  const x1 = cos * dx + sin * dy, y1 = -sin * dx + cos * dy;
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) { rx *= Math.sqrt(lambda); ry *= Math.sqrt(lambda); }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (co * rx * y1) / ry, cy1 = (-co * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2, cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI; else if (sweep && dt < 0) dt += 2 * Math.PI;
  const pieces = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2))), step = dt / pieces, k = (4 / 3) * Math.tan(step / 4);
  const point = (t: number): Vec2 => [cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
  const deriv = (t: number): Vec2 => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
  const out: [Vec2, Vec2, Vec2][] = [];
  for (let i = 0; i < pieces; i++) {
    const a = t1 + i * step, b = a + step, pa = point(a), pb = i === pieces - 1 ? to : point(b), da = deriv(a), db = deriv(b);
    out.push([[pa[0] + k * da[0], pa[1] + k * da[1]], [pb[0] - k * db[0], pb[1] - k * db[1]], pb]);
  }
  return out;
}

/**
 * The closed outlines of an SVG path (`d`, already parsed) under matrix `m`: every subpath becomes
 * one outline of corner and curve points (open subpaths are closed). Subpaths with fewer than three
 * points or more than MAX_MASK_POINTS are left out.
 */
export function pathOutlines(nodes: readonly { cmd: string; values: number[] }[], m: Affine): MaskPath[] {
  const out: MaskPath[] = [];
  let cur: { points: Vec2[]; inH: Vec2[]; outH: Vec2[] } | null = null, pen: Vec2 = [0, 0];
  const close = () => {
    if (!cur) return;
    const n = cur.points.length;
    // a closing point on top of the first: merge it (its curve arrives at the first point)
    if (n > 1) {
      const a = cur.points[0]!, b = cur.points[n - 1]!;
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) { cur.inH[0] = cur.inH[n - 1]!; cur.points.pop(); cur.inH.pop(); cur.outH.pop(); }
    }
    if (cur.points.length >= MIN_MASK_POINTS && cur.points.length <= MAX_MASK_POINTS) {
      // to page space: points through the whole matrix, handles through its linear part
      const lin = (h: Vec2): Vec2 => [m[0] * h[0] + m[2] * h[1], m[1] * h[0] + m[3] * h[1]];
      out.push({ points: cur.points.map(p => at(m, p)), inH: cur.inH.map(lin), outH: cur.outH.map(lin) });
    }
    cur = null;
  };
  const lineTo = (p: Vec2) => { cur!.points.push(p); cur!.inH.push([0, 0]); cur!.outH.push([0, 0]); pen = p; };
  const curveTo = (c1: Vec2, c2: Vec2, p: Vec2) => {
    const i = cur!.points.length - 1, last = cur!.points[i]!;
    cur!.outH[i] = [c1[0] - last[0], c1[1] - last[1]];
    cur!.points.push(p); cur!.inH.push([c2[0] - p[0], c2[1] - p[1]]); cur!.outH.push([0, 0]); pen = p;
  };
  for (const node of nodes) {
    const v = node.values;
    if (node.cmd === 'M') { close(); cur = { points: [], inH: [], outH: [] }; lineTo([v[0]!, v[1]!]); continue; }
    if (node.cmd === 'Z') { const start = cur?.points[0]; close(); if (start) pen = start; continue; }
    if (!cur) { cur = { points: [], inH: [], outH: [] }; lineTo(pen); }
    if (node.cmd === 'L') lineTo([v[0]!, v[1]!]);
    else if (node.cmd === 'C') curveTo([v[0]!, v[1]!], [v[2]!, v[3]!], [v[4]!, v[5]!]);
    else if (node.cmd === 'Q') {
      const q: Vec2 = [v[0]!, v[1]!], p: Vec2 = [v[2]!, v[3]!], s = pen;
      curveTo([s[0] + (2 / 3) * (q[0] - s[0]), s[1] + (2 / 3) * (q[1] - s[1])], [p[0] + (2 / 3) * (q[0] - p[0]), p[1] + (2 / 3) * (q[1] - p[1])], p);
    } else if (node.cmd === 'A') for (const [c1, c2, p] of arcToCubics(pen, v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, [v[5]!, v[6]!])) curveTo(c1, c2, p);
  }
  close();
  return out;
}
