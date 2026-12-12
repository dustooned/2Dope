/**
 * Pose test: while playing, the layer you draw on shows only its key drawings (and, optionally,
 * breakdowns), each held until the next. A playback view only: it never changes the timing,
 * the drawings or any export.
 */
import { locate, type Exposure } from './timeline';
import type { Role } from './project';

export type PoseTest = 'off' | 'keys' | 'breakdowns';
export const POSE_TESTS: { id: PoseTest; label: string }[] = [
  { id: 'off', label: 'Every drawing' },
  { id: 'keys', label: 'Keys only (pose test)' },
  { id: 'breakdowns', label: 'Keys and breakdowns' },
];
export const readPoseTest = (v: unknown): PoseTest => (v === 'keys' || v === 'breakdowns' ? v : 'off');

const shows = (role: Role | null | undefined, mode: PoseTest): boolean =>
  role === 'key' || (mode === 'breakdowns' && role === 'breakdown');

/**
 * The drawing a pose test shows at layer frame `frame`: the latest pose at or before it. Before the
 * first pose it is the first pose, so a shot that opens on an in-between still shows a pose. Null
 * when the test is off or the layer has no poses marked (nothing to test: play as usual).
 */
export function poseDrawingAt(exposures: readonly Exposure[], roleOf: (drawing: string) => Role | null | undefined, frame: number, mode: PoseTest): string | null {
  if (mode === 'off') return null;
  const at = locate(exposures as Exposure[], frame);
  if (!at) return null;
  for (let i = at.index; i >= 0; i--) { const d = exposures[i]!.drawing; if (d && shows(roleOf(d), mode)) return d; }
  for (let i = at.index + 1; i < exposures.length; i++) { const d = exposures[i]!.drawing; if (d && shows(roleOf(d), mode)) return d; }
  return null;
}

export function hasPoses(exposures: readonly Exposure[], roleOf: (drawing: string) => Role | null | undefined, mode: PoseTest): boolean {
  return mode !== 'off' && exposures.some(e => !!e.drawing && shows(roleOf(e.drawing), mode));
}
