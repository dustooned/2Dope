/**
 * The selection kept by Save selection, as it travels in the project file: the hard outline as
 * run lengths inside its box, plus the feather (recomputed on load, so the file stays small).
 */
import type { Area } from '../fill/fill';

export interface SavedSelection {
  x0: number; y0: number; x1: number; y1: number;
  /** Alternating run lengths across the box, row by row, starting with unselected pixels. */
  runs: number[];
  /** Feather in page pixels (0 or absent: a hard edge). */
  feather?: number;
  /** The outline points the marching ants follow. */
  points: [number, number][];
}

/** Very detailed selections are not worth a huge project file; they stay for this session only. */
export const MAX_SAVED_RUNS = 200_000;

export function encodeSelection(a: Area, w: number, feather: number, points: [number, number][]): SavedSelection | null {
  const runs: number[] = [];
  let on = 0, n = 0;
  for (let y = a.y0; y <= a.y1; y++) for (let x = a.x0; x <= a.x1; x++) {
    const v = a.mask[y * w + x] ? 1 : 0;
    if (v === on) { n++; continue; }
    runs.push(n); on = v; n = 1;
    if (runs.length > MAX_SAVED_RUNS) return null;
  }
  runs.push(n);
  return { x0: a.x0, y0: a.y0, x1: a.x1, y1: a.y1, runs, ...(feather > 0 ? { feather } : {}), points: points.map(p => [p[0], p[1]]) };
}

export function decodeSelection(s: SavedSelection, w: number, h: number): Area | null {
  if (s.x1 >= w || s.y1 >= h) return null;
  const mask = new Uint8Array(w * h), bw = s.x1 - s.x0 + 1;
  let i = 0, on = 0, any = false;
  for (const n of s.runs) {
    if (on) for (let k = 0; k < n; k++) { const j = i + k; mask[(s.y0 + Math.floor(j / bw)) * w + s.x0 + (j % bw)] = 1; any = true; }
    i += n; on ^= 1;
  }
  return any ? { mask, x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 } : null;
}

const int = (v: unknown, max: number): number | null => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : null;

/** Check a saved selection read from a file against the canvas; null when it does not fit. */
export function readSavedSelection(raw: unknown, w: number, h: number): SavedSelection | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const x0 = int(r.x0, w - 1), y0 = int(r.y0, h - 1), x1 = int(r.x1, w - 1), y1 = int(r.y1, h - 1);
  if (x0 === null || y0 === null || x1 === null || y1 === null || x1 < x0 || y1 < y0) return undefined;
  if (!Array.isArray(r.runs) || r.runs.length > MAX_SAVED_RUNS + 1) return undefined;
  const size = (x1 - x0 + 1) * (y1 - y0 + 1);
  let total = 0;
  for (const n of r.runs) { if (int(n, size) === null) return undefined; total += n as number; }
  if (total !== size) return undefined;
  const feather = typeof r.feather === 'number' && r.feather > 0 && r.feather <= 64 ? Math.round(r.feather) : 0;
  const points = Array.isArray(r.points) ? r.points.slice(0, 10_000).filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && p.every(v => typeof v === 'number' && Number.isFinite(v))) : [];
  return { x0, y0, x1, y1, runs: r.runs as number[], ...(feather ? { feather } : {}), points: points.map(p => [p[0], p[1]]) };
}
