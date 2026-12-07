/**
 * Display settings for low vision and motion sensitivity (WCAG 1.4.3, 1.4.4, 1.4.11, 2.3.3), saved
 * on this device. Text size scales the reading surfaces (dialogs, the Menu, the manual, Share's
 * options and messages) with CSS zoom; the canvas and timelines keep their size so pointer maths
 * stays exact. Pinch zoom (now allowed) and browser zoom still scale everything.
 */
export const DISPLAY_KEY = '2dope.display';
export const TEXT_SCALES = [1, 1.25, 1.5, 1.75, 2] as const;
export type TextScale = (typeof TEXT_SCALES)[number];
export type MotionChoice = 'device' | 'reduce';
/** Flashing effects: show them (default), or hold their pattern still while working. */
export type FlashChoice = 'show' | 'calm';

export interface DisplayPrefs {
  textScale: TextScale;
  /** Brighter text, borders and focus rings. */
  contrast: boolean;
  motion: MotionChoice;
  flashing: FlashChoice;
}

export const DEFAULT_DISPLAY: DisplayPrefs = { textScale: 1, contrast: false, motion: 'device', flashing: 'show' };

export function readDisplay(v: unknown): DisplayPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const scale = TEXT_SCALES.find((s) => s === o.textScale) ?? 1;
  return {
    textScale: scale,
    contrast: o.contrast === true,
    motion: o.motion === 'reduce' ? 'reduce' : 'device',
    flashing: o.flashing === 'calm' ? 'calm' : 'show',
  };
}

/** The system asks for reduced motion. */
export const deviceReducesMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Motion is reduced by this device's setting or the system's. */
export const reducesMotion = (p: DisplayPrefs): boolean => p.motion === 'reduce' || deviceReducesMotion();

/** Put the choices on the page: classes and a CSS variable read by style.css. */
export function applyDisplay(p: DisplayPrefs, root: HTMLElement = document.documentElement): void {
  root.style.setProperty('--text-scale', String(p.textScale));
  root.classList.toggle('text-scaled', p.textScale !== 1);
  root.classList.toggle('high-contrast', p.contrast);
  root.classList.toggle('reduce-motion', p.motion === 'reduce');
  root.classList.toggle('calm-flashing', p.flashing === 'calm');
}

export const textScaleLabel = (s: TextScale): string => `${Math.round(s * 100)}%`;

/** A touch-action value that leaves out pinch-zoom (2Dope handles the pinch there). */
export const blocksPinch = (touchAction: string): boolean => {
  const v = touchAction.trim();
  return v !== '' && v !== 'auto' && v !== 'manipulation' && !v.includes('pinch-zoom');
};

/** The target sits in an element that handles its own pinch, so page zoom is held there. */
export function ownsPinch(target: EventTarget | null): boolean {
  for (let n = target instanceof Element ? target : null; n; n = n.parentElement) {
    if (blocksPinch(getComputedStyle(n).touchAction)) return true;
  }
  return false;
}
