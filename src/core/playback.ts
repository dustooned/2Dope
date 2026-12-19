/** Preview-only comp interval: zero-based start, exclusive end. Never trims content/export. */
export interface PlaybackRange { start: number; end: number }

export const RANGE_GESTURE_KEY = '2dope.playback.rangeGesture';
export const readRangeGesture = (stored: unknown): boolean => stored === true;

/** Resolve against the current length without destroying saved edges when an edit shortens it. */
export function playbackBounds(range: PlaybackRange | undefined, length: number): PlaybackRange {
  const end = Math.max(1, Math.floor(length));
  if (!range) return { start: 0, end };
  const start = Math.max(0, Math.min(end - 1, range.start));
  return { start, end: Math.max(start + 1, Math.min(end, range.end)) };
}

/** Clock and look-ahead both wrap at the same edges, including after a long background pause. */
export function loopFrame(frame: number, range: PlaybackRange): number {
  const length = range.end - range.start;
  return range.start + ((frame - range.start) % length + length) % length;
}

/** What preview playback does at the end of the range. A device choice; it never changes the project or exports. */
export type PreviewMode = 'loop' | 'once' | 'bounce';
export const PREVIEW_MODES: { id: PreviewMode; label: string }[] = [
  { id: 'loop', label: 'Start again (loop)' },
  { id: 'once', label: 'Stop (play once)' },
  { id: 'bounce', label: 'Play backwards, then forwards' },
];
export const PREVIEW_MODE_KEY = '2dope.playback.mode';
export const readPreviewMode = (stored: unknown): PreviewMode => (stored === 'once' || stored === 'bounce' ? stored : 'loop');

/** The frame `elapsed` frames after playback began on `from`. `done`: play-once has run past the last frame. */
export function playFrame(from: number, elapsed: number, range: PlaybackRange, mode: PreviewMode): { frame: number; done: boolean } {
  if (mode === 'once') {
    const at = from + elapsed;
    return { frame: Math.max(range.start, Math.min(range.end - 1, at)), done: at >= range.end };
  }
  if (mode === 'bounce') {
    // the end frames show once per turn: 0 1 2 3 2 1 0 1 ...
    const last = range.end - range.start - 1;
    if (last <= 0) return { frame: range.start, done: false };
    const phase = loopFrame(from - range.start + elapsed, { start: 0, end: last * 2 });
    return { frame: range.start + (phase <= last ? phase : last * 2 - phase), done: false };
  }
  return { frame: loopFrame(from + elapsed, range), done: false };
}
