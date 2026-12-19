/**
 * The keyboard's place in panels that rebuild themselves. Only a control the browser shows a focus
 * ring on counts: after a tap or click, focus is left alone so Space and the arrows stay the canvas's.
 */

const CONTROLS = 'button:not([disabled]), [role="button"], a[href], select, input';
const nameOf = (e: Element) => e.getAttribute('aria-label') || e.textContent?.trim() || '';

/** The control the keyboard is on (not the canvas or the page itself), if it is being used. */
export function keyboardControl(): HTMLElement | null {
  const e = document.activeElement;
  return e instanceof HTMLElement && e.matches(CONTROLS) && e.matches(':focus-visible') ? e : null;
}

/**
 * Call before rebuilding `root`; call the result after. The keyboard goes back to the control with
 * the same name, or (when its name changed, such as Hide to Show) to the one in the same place.
 * Text fields are left to the panel, which knows whether you were still typing.
 */
export function keepKeyboard(root: HTMLElement): () => void {
  const at = keyboardControl();
  if (!at || !root.contains(at) || at.matches('input:not([type=range], [type=checkbox], [type=radio])')) return () => {};
  const list = () => [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter((e) => !e.closest('[hidden]'));
  const before = list(), name = nameOf(at), same = (e: HTMLElement) => e.tagName === at.tagName && nameOf(e) === name;
  const index = before.indexOf(at), nth = before.filter(same).indexOf(at);
  return () => {
    if (root.hidden || root.contains(document.activeElement)) return;
    const now = list(), twins = now.filter(same);
    (twins[nth] ?? twins[0] ?? now[Math.min(index, now.length - 1)])?.focus({ preventScroll: true });
  };
}

/** Remember what opened a panel; the result gives the keyboard back to it, even if its bar was rebuilt. */
export function returnTo(opener: Element | null, otherwise: () => void): () => void {
  const from = opener instanceof HTMLElement && opener !== document.body ? opener : null, name = from ? nameOf(from) : '';
  return () => {
    const to = from?.isConnected ? from : name ? [...document.querySelectorAll<HTMLElement>('button')].find((b) => nameOf(b) === name && b.getClientRects().length) : null;
    if (to) to.focus({ preventScroll: true }); else otherwise();
  };
}
