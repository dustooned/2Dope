/**
 * Trace raster line art to vector centre lines. Pure: works on RGBA pixels (ImageData shape).
 *
 * 1. Pixels whose alpha passes `threshold` form the ink mask (cropped to the ink's bounds).
 * 2. A chamfer distance transform gives each ink pixel its distance to the paper: the local
 *    half-width of the line.
 * 3. Zhang–Suen thinning reduces the mask to a one-pixel skeleton.
 * 4. The skeleton is walked into polylines, split where lines meet (junctions) and at ends.
 *    Short spurs off junctions (thinning noise at corners) are dropped.
 * 5. Each polyline is lightly smoothed (stair steps) and simplified (Ramer–Douglas–Peucker),
 *    keeping a width (diameter, px) and the average ink colour of its pixels.
 */

export interface PixelsLike { width: number; height: number; data: Uint8ClampedArray | Uint8Array }
export interface TracedPoint { x: number; y: number; /** Line width (diameter) in pixels. */ w: number }
export interface TracedLine { points: TracedPoint[]; color: string }
export interface TraceOptions {
  /** Alpha (0..255) a pixel needs to count as ink. Default 128. */
  threshold?: number;
  /** Simplify tolerance in pixels. Default 0.8. */
  tolerance?: number;
  /** Lines shorter than this (px) are dropped unless they are a lone dot. Default 3. */
  minLength?: number;
  /** Stop after this many lines (the rest are dropped). Default 5000. */
  maxLines?: number;
}

const NB: [number, number][] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]; // N NE E SE S SW W NW

export function traceLines(px: PixelsLike, opt: TraceOptions = {}): TracedLine[] {
  const threshold = opt.threshold ?? 128, tol = opt.tolerance ?? 0.8, minLength = opt.minLength ?? 3, maxLines = opt.maxLines ?? 5000;
  const { width: W, height: H, data } = px;
  // ink bounds, padded by one so every neighbour lookup stays inside the crop
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3]! >= threshold) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return [];
  const ox = x0 - 1, oy = y0 - 1, w = x1 - x0 + 3, h = y1 - y0 + 3, n = w * h;
  const ink = new Uint8Array(n);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (data[(y * W + x) * 4 + 3]! >= threshold) ink[(y - oy) * w + (x - ox)] = 1;

  const dist = chamfer(ink, w, h);
  const sk = ink.slice();
  thin(sk, w, h);
  keepBlobs(ink, sk, dist, w);

  const runs = (i: number): number => {
    let r = 0;
    for (let k = 0; k < 8; k++) {
      const a = NB[k]!, b = NB[(k + 1) % 8]!;
      if (!sk[i + a[0] + a[1] * w] && sk[i + b[0] + b[1] * w]) r++;
    }
    return r;
  };
  const count = (i: number): number => { let c = 0; for (const [dx, dy] of NB) c += sk[i + dx + dy * w]!; return c; };
  // node: an end (one neighbour), a lone dot, or a junction (3+ branches)
  const node = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (sk[i]) { const c = count(i); if (c <= 1 || runs(i) >= 3) node[i] = 1; }

  const seen = new Uint8Array(n);
  const ORDER = [0, 2, 4, 6, 1, 3, 5, 7]; // orthogonal first: follows stair steps without skipping pixels
  const walk = (start: number, first: number): { path: number[]; end: number } => {
    const path = [start];
    let prev = start, cur = first;
    for (;;) {
      path.push(cur);
      if (node[cur]) return { path, end: cur };
      seen[cur] = 1;
      let next = -1;
      for (const k of ORDER) {
        const j = cur + NB[k]![0] + NB[k]![1] * w;
        if (!sk[j] || j === prev) continue;
        if (node[j]) { if (j !== start || path.length > 3) { next = j; break; } continue; }
        if (!seen[j]) { next = j; break; }
      }
      if (next < 0) return { path, end: -1 };
      prev = cur; cur = next;
    }
  };

  const raw: { path: number[]; freeEnds: number; loop?: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    if (!node[i]) continue;
    if (count(i) === 0) { raw.push({ path: [i], freeEnds: 2 }); continue; }
    for (const k of ORDER) {
      const j = i + NB[k]![0] + NB[k]![1] * w;
      if (!sk[j] || seen[j]) continue;
      // two end pixels touching: a tiny piece (a dot thinned to two pixels)
      if (node[j]) { if (j > i && count(i) === 1 && count(j) === 1) raw.push({ path: [i, j], freeEnds: 2 }); continue; }
      const { path, end } = walk(i, j);
      const freeEnds = (count(i) <= 1 ? 1 : 0) + (end < 0 || count(end) <= 1 ? 1 : 0);
      raw.push({ path, freeEnds });
    }
  }
  // closed loops (no ends or junctions anywhere on them)
  for (let i = 0; i < n; i++) {
    if (!sk[i] || node[i] || seen[i]) continue;
    seen[i] = 1;
    let j = -1;
    for (const k of ORDER) { const q = i + NB[k]![0] + NB[k]![1] * w; if (sk[q] && !seen[q]) { j = q; break; } }
    if (j < 0) { raw.push({ path: [i], freeEnds: 2 }); continue; }
    const { path } = walk(i, j);
    raw.push({ path: [...path, i], freeEnds: 0, loop: true });
  }

  const out: TracedLine[] = [];
  for (const r of raw) {
    if (out.length >= maxLines) break;
    let pts: TracedPoint[] = r.path.map((i) => ({ x: (i % w) + ox + 0.5, y: Math.floor(i / w) + oy + 0.5, w: Math.max(1, 2 * dist[i]! - 0.5) }));
    const len = pathLength(pts);
    const avgW = pts.reduce((s, p) => s + p.w, 0) / pts.length;
    if (pts.length === 1) { if (avgW < 2 && minLength > 1) continue; }
    else if (r.freeEnds === 2 ? len < minLength && avgW < minLength : r.freeEnds === 1 ? len < Math.max(minLength, avgW * 1.2) : len < 1) continue;
    pts = simplify(smooth(pts, r.loop), tol);
    out.push({ points: pts, color: averageColor(data, r.path.map((i) => ((Math.floor(i / w) + oy) * W) + (i % w) + ox)) });
  }
  return out;
}

/** Two-pass chamfer (3-4) distance to the nearest non-ink pixel, in pixels. */
function chamfer(ink: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const BIG = 1e9;
  for (let i = 0; i < d.length; i++) d[i] = ink[i] ? BIG : 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!d[i]) continue;
    d[i] = Math.min(d[i]!, d[i - 1]! + 3, d[i - w]! + 3, d[i - w - 1]! + 4, d[i - w + 1]! + 4);
  }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) {
    const i = y * w + x; if (!d[i]) continue;
    d[i] = Math.min(d[i]!, d[i + 1]! + 3, d[i + w]! + 3, d[i + w + 1]! + 4, d[i + w - 1]! + 4);
  }
  for (let i = 0; i < d.length; i++) d[i] = d[i]! / 3;
  return d;
}

/** Zhang–Suen thinning in place (the border row/column stays empty). */
function thin(m: Uint8Array, w: number, h: number): void {
  const del: number[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      del.length = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x; if (!m[i]) continue;
        const p2 = m[i - w]!, p3 = m[i - w + 1]!, p4 = m[i + 1]!, p5 = m[i + w + 1]!, p6 = m[i + w]!, p7 = m[i + w - 1]!, p8 = m[i - 1]!, p9 = m[i - w - 1]!;
        const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
        if (b < 2 || b > 6) continue;
        const a = (+(!p2 && !!p3)) + (+(!p3 && !!p4)) + (+(!p4 && !!p5)) + (+(!p5 && !!p6)) + (+(!p6 && !!p7)) + (+(!p7 && !!p8)) + (+(!p8 && !!p9)) + (+(!p9 && !!p2));
        if (a !== 1) continue;
        if (pass === 0 ? (p2 && p4 && p6) || (p4 && p6 && p8) : (p2 && p4 && p8) || (p2 && p6 && p8)) continue;
        del.push(i);
      }
      for (const i of del) m[i] = 0;
      if (del.length) changed = true;
    }
  }
}

/** Thinning erases small blobs (a 2×2 square) entirely: give each ink piece left without a
 * skeleton one pixel, at its thickest point, so dots survive as dots. */
function keepBlobs(ink: Uint8Array, sk: Uint8Array, dist: Float32Array, w: number): void {
  const done = new Uint8Array(ink.length), stack: number[] = [];
  for (let s = 0; s < ink.length; s++) {
    if (!ink[s] || done[s]) continue;
    let has = false, best = s;
    done[s] = 1; stack.push(s);
    while (stack.length) {
      const i = stack.pop()!;
      if (sk[i]) has = true;
      if (dist[i]! > dist[best]!) best = i;
      for (const [dx, dy] of NB) { const j = i + dx + dy * w; if (ink[j] && !done[j]) { done[j] = 1; stack.push(j); } }
    }
    if (!has) sk[best] = 1;
  }
}

function pathLength(p: TracedPoint[]): number {
  let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y); return s;
}

/** Three-point average twice: takes the pixel stair steps out; ends stay put (loops wrap). */
function smooth(p: TracedPoint[], loop = false): TracedPoint[] {
  if (p.length < 3) return p;
  let a = p;
  for (let it = 0; it < 2; it++) {
    const n = a.length, b = a.slice();
    for (let i = 0; i < n; i++) {
      if (!loop && (i === 0 || i === n - 1)) continue;
      if (loop && i === n - 1) { b[i] = b[0]!; continue; }
      const q = a[i === 0 ? n - 2 : i - 1]!, r = a[i + 1]!, c = a[i]!;
      b[i] = { x: (q.x + 2 * c.x + r.x) / 4, y: (q.y + 2 * c.y + r.y) / 4, w: (q.w + 2 * c.w + r.w) / 4 };
    }
    a = b;
  }
  return a;
}

/** Ramer–Douglas–Peucker; also keeps a point where the width changes by more than a pixel. */
export function simplify(p: TracedPoint[], tol: number): TracedPoint[] {
  if (p.length <= 2) return p;
  const keep = new Uint8Array(p.length); keep[0] = 1; keep[p.length - 1] = 1;
  const stack: [number, number][] = [[0, p.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    const a = p[s]!, b = p[e]!, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
    let best = -1, bi = -1;
    for (let i = s + 1; i < e; i++) {
      const q = p[i]!;
      const d = L < 1e-9 ? Math.hypot(q.x - a.x, q.y - a.y) : Math.abs(dy * (q.x - a.x) - dx * (q.y - a.y)) / L;
      const t = (i - s) / (e - s), wd = Math.abs(q.w - (a.w + (b.w - a.w) * t)) / 2;
      const m = Math.max(d, wd > 0.5 ? wd : 0);
      if (m > best) { best = m; bi = i; }
    }
    if (best > tol && bi > 0) { keep[bi] = 1; stack.push([s, bi], [bi, e]); }
  }
  return p.filter((_, i) => keep[i]);
}

function averageColor(data: PixelsLike["data"], idx: number[]): string {
  let r = 0, g = 0, b = 0, a = 0;
  for (const i of idx) { const o = i * 4, al = data[o + 3]!; r += data[o]! * al; g += data[o + 1]! * al; b += data[o + 2]! * al; a += al; }
  if (!a) return '#000000';
  const h = (v: number) => Math.round(v / a).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}
