/**
 * Between Draw selections (a pixel mask) and shape masks (Bezier outlines): the outline of each
 * selected piece becomes a mask, and each hole inside a piece becomes a Subtract mask. Pure: works
 * on a plain on/off array, no DOM.
 */
import type { Vec2 } from './anim';
import { insidePath, MAX_MASK_POINTS, MIN_MASK_POINTS, type MaskNow, type MaskPath } from './shapemask';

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

/**
 * Do the masks show a layer point? The same top-to-bottom rule as the picture (the first Add mask
 * starts from nothing, Subtract or Intersect from everything; Invert flips one mask), on the
 * outlines only: feather and grow/shrink are left out, and a mask at 0% opacity does not count.
 */
export function masksShowPoint(masks: readonly MaskNow[], pt: Vec2): boolean {
  if (!masks.length) return true;
  let shown = masks[0]!.mode !== 'add';
  for (const m of masks) {
    if (m.opacity <= 0) continue;
    const inside = insidePath(m.path, pt) !== m.inverted;
    if (m.mode === 'add') shown = shown || inside;
    else if (m.mode === 'subtract') shown = shown && !inside;
    else shown = shown && inside;
  }
  return shown;
}
