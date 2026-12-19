/**
 * Settings that change how 2Dope behaves and are not at their usual value (UX plan step 5): the
 * stage corner lists them so "it does nothing" has an answer, and a tap puts one back. Only what
 * matters in the mode on screen is listed. Pure: the UI reads the app into `OnStateInput`.
 */
import type { SymmetryMode } from './adjust';
import type { Workspace } from './workspace';

export type OnStateId = 'onion' | 'ripple' | 'autokey' | 'finger' | 'symmetry' | 'alphalock' | 'clip';

export interface OnStateInput {
  workspace: Workspace;
  onion: boolean;
  ripple: boolean;
  autoKey: boolean;
  fingerPaint: boolean;
  symmetry: SymmetryMode;
  /** The active layer's switches (false when it is not a drawings layer). */
  alphaLock: boolean;
  clip: boolean;
}

export interface OnState {
  id: OnStateId;
  /** What the strip shows. */
  label: string;
  /** What a tap does, for the button's name ("Turn Onion skin back on"). */
  reset: string;
}

export const SYMMETRY_NAMES: Record<SymmetryMode, string> = { off: 'Off', vertical: 'Mirror ↔', horizontal: 'Mirror ↕', quadrant: 'Quadrant', radial: 'Radial' };

const drawing = (w: Workspace) => w === 'draw' || w === 'animate' || w === 'time';

export function onStates(s: OnStateInput): OnState[] {
  const out: OnState[] = [];
  const w = s.workspace;
  if (w === 'board') return out;
  if (drawing(w) && !s.onion) out.push({ id: 'onion', label: 'Onion skin off', reset: 'Turn Onion skin back on' });
  if (!s.ripple) out.push({ id: 'ripple', label: 'Ripple off', reset: 'Turn Ripple back on' });
  if (w === 'motion' && s.autoKey) out.push({ id: 'autokey', label: 'Auto-key', reset: 'Turn Auto-key off' });
  if (drawing(w) && s.fingerPaint) out.push({ id: 'finger', label: 'Finger paints', reset: 'Turn Finger paints off' });
  if (drawing(w) && s.symmetry !== 'off') out.push({ id: 'symmetry', label: `Symmetry: ${SYMMETRY_NAMES[s.symmetry]}`, reset: 'Turn Symmetry off' });
  if (drawing(w) && s.alphaLock) out.push({ id: 'alphalock', label: 'Alpha Lock', reset: 'Turn Alpha Lock off on this layer' });
  if (drawing(w) && s.clip) out.push({ id: 'clip', label: 'Clipping mask', reset: 'Turn Clipping mask off on this layer' });
  return out;
}
