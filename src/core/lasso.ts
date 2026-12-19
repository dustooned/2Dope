/** Freehand lasso selection: which points fall inside a drawn loop (the loop closes itself). */

export type Pt = { x: number; y: number };

/** Even–odd test; the last point joins back to the first. */
export function insideLasso(x: number, y: number, loop: readonly Pt[]): boolean {
  if (loop.length < 3) return false;
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i]!, b = loop[j]!;
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Add a pointer position to the loop, skipping moves smaller than `min` px (keeps it light). */
export function extendLasso(loop: Pt[], p: Pt, min = 3): boolean {
  const last = loop[loop.length - 1];
  if (last && Math.hypot(p.x - last.x, p.y - last.y) < min) return false;
  loop.push(p);
  return true;
}

/** SVG path data for the loop, relative to an origin. */
export function lassoPath(loop: readonly Pt[], ox = 0, oy = 0): string {
  return loop.map((p, i) => `${i ? 'L' : 'M'}${(p.x - ox).toFixed(1)} ${(p.y - oy).toFixed(1)}`).join('') + (loop.length > 2 ? 'Z' : '');
}
