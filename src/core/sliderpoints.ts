/**
 * Saved points on the brush Size and Opacity sliders (UX plan step 6): a few values a student keeps
 * coming back to. Hold on a slider to save its value (or remove a point already there), tap near a
 * mark to jump to it, and a drag snaps to a mark as it passes. Pure: values in the slider's own
 * units (px, %), kept sorted, at most MAX_POINTS.
 */
export const MAX_POINTS = 4;

/** Add `v`, or remove the point already at `v` (within `same`). Returns the new list and what happened. */
export function togglePoint(points: readonly number[], v: number, same: number): { points: number[]; change: 'added' | 'removed' | 'full' } {
  const near = points.findIndex((p) => Math.abs(p - v) <= same);
  if (near >= 0) return { points: points.filter((_, i) => i !== near), change: 'removed' };
  if (points.length >= MAX_POINTS) return { points: [...points], change: 'full' };
  return { points: [...points, v].sort((a, b) => a - b), change: 'added' };
}

/** The point within `range` of `v` (the closest), or null. */
export function snapTo(points: readonly number[], v: number, range: number): number | null {
  let best: number | null = null;
  for (const p of points) if (Math.abs(p - v) <= range && (best === null || Math.abs(p - v) < Math.abs(best - v))) best = p;
  return best;
}

/** The next point above (dir 1) or below (dir -1) `v`, or null at the end. */
export function stepPoint(points: readonly number[], v: number, dir: 1 | -1): number | null {
  const sorted = [...points].sort((a, b) => a - b);
  if (dir > 0) return sorted.find((p) => p > v) ?? null;
  return [...sorted].reverse().find((p) => p < v) ?? null;
}

/** Read stored points defensively (bad or old data becomes an empty list). */
export function readPoints(raw: unknown, min: number, max: number): number[] {
  if (!Array.isArray(raw)) return [];
  const ok = raw.filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max).map((v) => Math.round(v));
  return [...new Set(ok)].sort((a, b) => a - b).slice(0, MAX_POINTS);
}
