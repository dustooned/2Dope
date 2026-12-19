/**
 * Colour tools for line and colour art: recolour one colour everywhere, and find a protected
 * colour's pixels (so strokes leave it alone). Pure: works on RGBA arrays (unpremultiplied, as
 * getImageData gives them).
 */

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Within `tol` (0..255) on every channel. */
export function near(r: number, g: number, b: number, c: RGB, tol: number): boolean {
  return Math.abs(r - c[0]) <= tol && Math.abs(g - c[1]) <= tol && Math.abs(b - c[2]) <= tol;
}

/** One colour moved from `from` to `to`, keeping its brightness difference from `from`. */
export function shiftColour(c: RGB, from: RGB, to: RGB): RGB {
  const dl = 0.299 * (c[0] - from[0]) + 0.587 * (c[1] - from[1]) + 0.114 * (c[2] - from[2]);
  return [to[0] + dl, to[1] + dl, to[2] + dl].map((v) => Math.max(0, Math.min(255, Math.round(v)))) as RGB;
}

/** The pixels a recolour changed: their indices (pixel number) and old RGB, for Undo. */
export interface PixelChange { idx: Uint32Array; old: Uint8Array; next: Uint8Array }

/**
 * Change every visible pixel near `from` to `to`, in place. Shading inside the tolerance is kept
 * (a slightly darker `from` becomes a slightly darker `to`). Alpha never changes.
 */
export function recolourPixels(data: Uint8ClampedArray, from: RGB, to: RGB, tol = 0): PixelChange | null {
  const idx: number[] = [], old: number[] = [], next: number[] = [];
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    if (!data[i + 3]) continue;
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    if (!near(r, g, b, from, tol)) continue;
    // the pixel's brightness difference from `from` carries over (shading survives a hue change)
    const dl = 0.299 * (r - from[0]) + 0.587 * (g - from[1]) + 0.114 * (b - from[2]);
    const nr = to[0] + dl, ng = to[1] + dl, nb = to[2] + dl;
    data[i] = nr; data[i + 1] = ng; data[i + 2] = nb;
    if (data[i] === r && data[i + 1] === g && data[i + 2] === b) continue;
    idx.push(p); old.push(r, g, b); next.push(data[i]!, data[i + 1]!, data[i + 2]!);
  }
  return idx.length ? { idx: Uint32Array.from(idx), old: Uint8Array.from(old), next: Uint8Array.from(next) } : null;
}

/** Put a change's old (Undo) or new (Redo) colours back. */
export function applyChange(data: Uint8ClampedArray, c: PixelChange, which: 'old' | 'next'): void {
  const src = c[which];
  for (let k = 0; k < c.idx.length; k++) {
    const i = c.idx[k]! * 4;
    data[i] = src[k * 3]!; data[i + 1] = src[k * 3 + 1]!; data[i + 2] = src[k * 3 + 2]!;
  }
}

/** RGBA mask, opaque where a visible pixel is near the protected colour (for 'destination-out'). */
export function protectMask(data: Uint8ClampedArray, c: RGB, tol = 8): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] && near(data[i]!, data[i + 1]!, data[i + 2]!, c, tol)) out[i + 3] = 255;
  return out;
}
