/**
 * Full-screen panels that are not <dialog> elements (Share, Projects) behave as modal dialogs for
 * keyboard and screen reader users (WCAG 2.4.3, 1.3.1): everything behind them is made inert, focus
 * moves into the panel, and closing returns focus to the control that opened it.
 * Dialogs, the panel itself and live regions (toasts) stay reachable: a <dialog> opened from the
 * panel (the manual, a confirmation) and its messages must still work and be announced.
 */
const KEEP = 'dialog, [aria-live], [role="status"], [role="alert"]';

export interface ModalHold {
  /** Restore the page behind and return focus to the opener (or `fallback` when it is gone). */
  release(fallback?: HTMLElement | null): void;
}

export function holdModal(panel: HTMLElement, first?: HTMLElement | null): ModalHold {
  panel.setAttribute('aria-modal', 'true');
  const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  const held: HTMLElement[] = [];
  for (const child of document.body.children) {
    if (!(child instanceof HTMLElement) || child === panel || child.contains(panel) || child.inert || child.matches(KEEP) || child.tagName === 'SCRIPT') continue;
    child.inert = true; held.push(child);
  }
  (first ?? panel.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))?.focus({ preventScroll: true });
  let released = false;
  return {
    release(fallback) {
      if (released) return; released = true;
      for (const e of held) e.inert = false;
      panel.removeAttribute('aria-modal');
      if (!panel.contains(document.activeElement) && document.activeElement !== document.body && document.activeElement) return; // focus already moved on
      const back = opener?.isConnected && opener.getClientRects().length ? opener : fallback;
      back?.focus({ preventScroll: true });
    },
  };
}
