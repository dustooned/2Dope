/** Named flags on a comp's frames ("jump starts here"). Notes for the animator: never drawn or exported. */
export interface Marker {
  /** Comp frame, from 0. */
  frame: number;
  name: string;
}

export const MAX_MARKERS = 200;
export const MARKER_NAME = 40;

export const markerName = (name: string): string => name.trim().slice(0, MARKER_NAME) || 'Marker';

export const markerAt = (list: readonly Marker[] | undefined, frame: number): Marker | undefined => list?.find((m) => m.frame === frame);

/** The list with the marker on `frame` named, added or (name null) removed. Kept in frame order. */
export function withMarker(list: readonly Marker[] | undefined, frame: number, name: string | null): Marker[] {
  const rest = (list ?? []).filter((m) => m.frame !== frame);
  if (name !== null) rest.push({ frame, name: markerName(name) });
  return rest.sort((a, b) => a.frame - b.frame);
}

/**
 * Markers moved for a ripple edit at comp frame `at` adding `delta` frames, so each stays with the
 * moment it names. Markers inside removed frames collect on `at`, and names that meet are joined
 * rather than lost. Returns the same list when nothing moves.
 */
export function rippleMarkers(list: readonly Marker[], at: number, delta: number): readonly Marker[] {
  if (!delta || !list.some((m) => m.frame >= at)) return list;
  const byFrame = new Map<number, string>();
  for (const m of list) {
    const frame = m.frame < at ? m.frame : Math.max(at, m.frame + delta);
    const there = byFrame.get(frame);
    byFrame.set(frame, there === undefined ? m.name : markerName(`${there} / ${m.name}`));
  }
  const out = [...byFrame].map(([frame, name]) => ({ frame, name })).sort((a, b) => a.frame - b.frame);
  return out.length === list.length && out.every((m, i) => m.frame === list[i]!.frame) ? list : out;
}

/** Hits are tapped while the sound plays; beats come from a beat grid. Both are ordinary markers. */
export const HIT = /^Hit \d+$/;
export const BEAT = /^Beat \d+$/;
export const BPM_MIN = 30, BPM_MAX = 300;

/** The next free hit name: one past the highest numbered hit. */
export function nextHitName(list: readonly Marker[] | undefined): string {
  let n = 0;
  for (const m of list ?? []) if (HIT.test(m.name)) n = Math.max(n, Number(m.name.slice(4)));
  return `Hit ${n + 1}`;
}

/** Comp frames of a beat grid: every beat from `start` up to (not including) `end`. */
export function beatFrames(fps: number, bpm: number, start: number, end: number): number[] {
  const per = (fps * 60) / Math.max(BPM_MIN, Math.min(BPM_MAX, bpm));
  const out: number[] = [];
  for (let k = 0; ; k++) {
    const f = Math.round(start + k * per);
    if (f >= end) break;
    if (f >= 0 && f !== out[out.length - 1]) out.push(f);
  }
  return out;
}

/**
 * The list with every earlier beat marker replaced by a new grid. A frame that holds another
 * marker (a hit, a note) keeps it, so a grid never overwrites your own names. Stops at the limit.
 */
export function withBeats(list: readonly Marker[] | undefined, frames: readonly number[]): { list: Marker[]; added: number; skipped: number } {
  const kept = (list ?? []).filter((m) => !BEAT.test(m.name));
  const taken = new Set(kept.map((m) => m.frame));
  let added = 0, skipped = 0;
  frames.forEach((frame, i) => {
    if (taken.has(frame) || kept.length >= MAX_MARKERS) { skipped++; return; }
    kept.push({ frame, name: `Beat ${i + 1}` }); taken.add(frame); added++;
  });
  return { list: kept.sort((a, b) => a.frame - b.frame), added, skipped };
}

export const withoutMatching = (list: readonly Marker[] | undefined, re: RegExp): Marker[] => (list ?? []).filter((m) => !re.test(m.name));
