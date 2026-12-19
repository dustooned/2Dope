/** Auto-hide the interface while drawing: the rules, with no DOM. */

export const AUTOHIDE_KEY = '2dope.interface.autohide';

/** This device's choice. Not part of a project or a student profile. */
export const AUTOHIDE_CHOICES = [
  ['off', 'Off'], ['1', 'After 1 s'], ['2', 'After 2 s'], ['3', 'After 3 s'], ['pen', 'While the pen is down'],
] as const;
export type AutoHideChoice = (typeof AUTOHIDE_CHOICES)[number][0];

export const readAutoHide = (v: unknown): AutoHideChoice => AUTOHIDE_CHOICES.find(([id]) => id === v)?.[0] ?? 'off';

export function autoHideMode(choice: AutoHideChoice): { mode: 'off' | 'pause' | 'pen'; delayMs: number } {
  if (choice === 'off') return { mode: 'off', delayMs: 0 };
  if (choice === 'pen') return { mode: 'pen', delayMs: 0 };
  return { mode: 'pause', delayMs: Number(choice) * 1000 };
}

/** The sentence said when the choice changes. */
export function autoHideSentence(choice: AutoHideChoice): string {
  if (choice === 'off') return 'Auto-hide off';
  if (choice === 'pen') return 'Auto-hide while the pen is down';
  return `Auto-hide after ${choice} s`;
}

export interface AutoHideInput {
  mode: 'off' | 'pause' | 'pen';
  delayMs: number;
  /** A stroke is being drawn. */
  penDown: boolean;
  lastInputAt: number;
  now: number;
  /** Hide interface was used: auto-hide stays out of its way. */
  manuallyHidden: boolean;
  /** Something needs the controls: playback, a panel, an edit with Apply, another workspace. */
  busy?: boolean;
}

export function autoHideState(s: AutoHideInput): { hidden: boolean } {
  if (s.mode === 'off' || s.manuallyHidden || s.busy) return { hidden: false };
  if (s.mode === 'pen') return { hidden: s.penDown };
  return { hidden: !s.penDown && s.now - s.lastInputAt >= s.delayMs };
}
