/** Point at a control: highlight and focus it, never press it. */

const onScreen = (e: Element): boolean => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible';

/** The first element matching the selector that can be seen, or null. */
export const findOnScreen = (selector: string): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(selector)].find(onScreen) ?? null;

/** Highlights the first visible match and puts keyboard focus on it. False when none is on screen. */
export function pointAt(selector: string): boolean {
  const target = findOnScreen(selector);
  if (!target) return false;
  target.scrollIntoView({ block: 'center', inline: 'nearest' });
  // a settings row is highlighted whole; its own control takes the focus
  const control = target.matches('button, select, input, [tabindex]') ? target : target.querySelector<HTMLElement>('button, select, input') ?? target;
  control.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  target.classList.add('ask-flash');
  window.setTimeout(() => target.classList.remove('ask-flash'), 1600);
  // Escape goes back to drawing (in a dialog, Escape already closes it)
  if (!control.closest('dialog')) {
    const back = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      control.removeEventListener('keydown', back);
      document.querySelector<HTMLElement>('#canvas')?.focus({ preventScroll: true });
    };
    control.addEventListener('keydown', back);
  }
  return true;
}
