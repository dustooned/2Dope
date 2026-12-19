import { MAX_WINDOW, type CameraWindow } from './comp';

/**
 * Camera box helpers: the shapes students pick, the sizes they deliver, and the one-line readout
 * of what the window decides. Pure, so the dialog, Inspector and tests share them.
 */

export type BoxAspect = '16:9' | '9:16' | '4:3' | '1:1' | 'free';
export const BOX_ASPECTS: { id: BoxAspect; label: string; ratio: number | null }[] = [
  { id: '16:9', label: '16:9 (wide)', ratio: 16 / 9 },
  { id: '9:16', label: '9:16 (tall)', ratio: 9 / 16 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '1:1', label: '1:1 (square)', ratio: 1 },
  { id: 'free', label: 'Free', ratio: null },
];

export const BOX_DELIVERIES: { label: string; win: CameraWindow; aspect: BoxAspect }[] = [
  { label: '1920 × 1080', win: { w: 1920, h: 1080 }, aspect: '16:9' },
  { label: '1080 × 1920', win: { w: 1080, h: 1920 }, aspect: '9:16' },
  { label: '1080 × 1080', win: { w: 1080, h: 1080 }, aspect: '1:1' },
];

/** The listed shape a window has (within a pixel), or free. */
export function aspectOf(win: CameraWindow): BoxAspect {
  for (const a of BOX_ASPECTS) if (a.ratio && Math.abs(win.w / a.ratio - win.h) <= 1) return a.id;
  return 'free';
}

const clamp = (n: number) => Math.max(1, Math.min(MAX_WINDOW, Math.round(n)));

/** Change one side; with a locked shape the other side follows. */
export function resizeWindow(win: CameraWindow, side: 'w' | 'h', value: number, aspect: BoxAspect): CameraWindow {
  const ratio = BOX_ASPECTS.find((a) => a.id === aspect)?.ratio ?? null;
  const v = clamp(value);
  if (!ratio) return side === 'w' ? { w: v, h: win.h } : { w: win.w, h: v };
  return side === 'w' ? { w: v, h: clamp(v / ratio) } : { w: clamp(v * ratio), h: v };
}

/** Lock a window to a shape, keeping its width (or its height when that would overflow). */
export function lockWindow(win: CameraWindow, aspect: BoxAspect): CameraWindow {
  const ratio = BOX_ASPECTS.find((a) => a.id === aspect)?.ratio ?? null;
  if (!ratio) return win;
  const h = win.w / ratio;
  return h <= MAX_WINDOW ? { w: clamp(win.w), h: clamp(h) } : { w: clamp(MAX_WINDOW * ratio), h: MAX_WINDOW };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** "16:9", or a reduced w:h when it is not a common shape. */
export function ratioText(w: number, h: number): string {
  const a = aspectOf({ w, h });
  if (a !== 'free') return a;
  const g = gcd(w, h) || 1;
  return `${w / g}:${h / g}`;
}

/** The largest window of a shape that fits inside the page (the whole page for Free). */
export function fitInPage(page: { width: number; height: number }, aspect: BoxAspect): CameraWindow {
  const ratio = BOX_ASPECTS.find((a) => a.id === aspect)?.ratio ?? null;
  const pw = Math.min(MAX_WINDOW, page.width), ph = Math.min(MAX_WINDOW, page.height);
  if (!ratio) return { w: clamp(pw), h: clamp(ph) };
  return pw / ph > ratio ? { w: clamp(ph * ratio), h: clamp(ph) } : { w: clamp(pw), h: clamp(pw / ratio) };
}

/** A new box: 1920×1080 when the page has room for it, else the largest 16:9 inside the page. */
export function defaultWindow(page: { width: number; height: number }): CameraWindow {
  return page.width >= 1920 && page.height >= 1080 ? { w: 1920, h: 1080 } : fitInPage(page, '16:9');
}

/** "Window 1920×1080 → exports 1920×1080 (16:9) from a 4096×4096 page" */
export function boxReadout(win: CameraWindow | undefined, page: { width: number; height: number }, delivered: { width: number; height: number }): string {
  const w = win ?? { w: page.width, h: page.height };
  const what = win ? `Window ${w.w}×${w.h}` : 'No box: the camera frames the page';
  const fitted = delivered.width !== w.w || delivered.height !== w.h ? ' (fitted into the export, with bars)' : '';
  return `${what} → exports ${delivered.width}×${delivered.height} (${ratioText(delivered.width, delivered.height)}) from a ${page.width}×${page.height} page${fitted}`;
}

/** A warning when the window is bigger than the page (its edges export empty), else null. */
export function boxWarning(win: CameraWindow | undefined, page: { width: number; height: number }): string | null {
  if (!win || (win.w <= page.width && win.h <= page.height)) return null;
  return `The box is bigger than the ${page.width}×${page.height} page, so the picture will have empty edges and no room to pan. Pick a smaller size, or start on a bigger page.`;
}
