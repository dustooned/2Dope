import type { Area } from './fill';

/** The widest feather Select offers, in page pixels. */
export const MAX_FEATHER = 64;

/**
 * Soften a selection's edge (Feather): the edge fades over about `px` pixels, half inside and half
 * outside the hard outline. The result's `mask` marks every pixel with any weight (so it reaches a
 * little past the original outline) and `soft` holds each pixel's weight, 0-255. Feather 0 gives
 * the selection back unchanged.
 */
export function featherArea(base: Area, px: number, w: number, h: number): Area {
  const r = Math.max(0, Math.min(MAX_FEATHER, Math.round(px)));
  if (!r) return base;
  // three box blurs of radius r/3 approximate a Gaussian whose spread is about r
  const k = Math.max(1, Math.round(r / 3));
  const pad = k * 3 + 1;
  const x0 = Math.max(0, base.x0 - pad), y0 = Math.max(0, base.y0 - pad);
  const x1 = Math.min(w - 1, base.x1 + pad), y1 = Math.min(h - 1, base.y1 + pad);
  const rw = x1 - x0 + 1, rh = y1 - y0 + 1;
  const a = new Float32Array(rw * rh), b = new Float32Array(rw * rh);
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) a[y * rw + x] = base.mask[(y0 + y) * w + x0 + x] ? 1 : 0;
  for (let pass = 0; pass < 3; pass++) {
    blurRows(a, b, rw, rh, k);
    blurCols(b, a, rw, rh, k);
  }
  const mask = new Uint8Array(w * h), soft = new Uint8Array(w * h);
  let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    const v = Math.round(a[y * rw + x]! * 255);
    // weights start at 2: a stroke clip reads 1 as "wholly selected" (an unfeathered mask)
    if (v < 2) continue;
    const i = (y0 + y) * w + x0 + x;
    soft[i] = v; mask[i] = 1;
    const gx = x0 + x, gy = y0 + y;
    if (gx < bx0) bx0 = gx; if (gx > bx1) bx1 = gx; if (gy < by0) by0 = gy; if (gy > by1) by1 = gy;
  }
  if (bx1 < 0) return base;
  return { mask, soft, x0: bx0, y0: by0, x1: bx1, y1: by1 };
}

function blurRows(src: Float32Array, dst: Float32Array, w: number, h: number, k: number): void {
  const n = 2 * k + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -k; x <= k; x++) sum += x >= 0 && x < w ? src[row + x]! : 0;
    for (let x = 0; x < w; x++) {
      dst[row + x] = sum / n;
      const out = x - k, inn = x + k + 1;
      if (out >= 0) sum -= src[row + out]!;
      if (inn < w) sum += src[row + inn]!;
    }
  }
}

function blurCols(src: Float32Array, dst: Float32Array, w: number, h: number, k: number): void {
  const n = 2 * k + 1;
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -k; y <= k; y++) sum += y >= 0 && y < h ? src[y * w + x]! : 0;
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / n;
      const out = y - k, inn = y + k + 1;
      if (out >= 0) sum -= src[out * w + x]!;
      if (inn < h) sum += src[inn * w + x]!;
    }
  }
}

/** How much of a pixel a selection takes, 0-1: its feather weight, or all of it. */
export function selWeight(a: Area, i: number): number {
  if (!a.mask[i]) return 0;
  return a.soft ? a.soft[i]! / 255 : 1;
}
