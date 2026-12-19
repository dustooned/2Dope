/**
 * One context menu for the whole app: right-click with a mouse or pen button, or press and hold
 * with a finger. Each area builds its own items for what is under the pointer, so the menu always
 * shows what makes sense in that mode (frames on the X-sheet, layers in Motion, tools on the canvas).
 * On a narrow screen it opens as a sheet from the bottom, within thumb reach.
 */

import { isCommandHidden } from '../core/commandprefs';
import { commandPrefs } from './commands';
import { decorate } from './icons';

export type CtxItem =
  /** `id`: a registered menu entry (see MENU_ENTRIES) that this device can hide. */
  | { label: string; run: () => unknown; hint?: string; icon?: string; danger?: boolean; disabled?: boolean; checked?: boolean; id?: string }
  | { chips: { label: string; run: () => unknown; title?: string; on?: boolean; /** A colour dot instead of the label text (the label names it for screen readers); 'none' = no colour. */ swatch?: string }[] }
  | { title: string }
  | { sep: true };

/** How long a finger must stay still to count as press-and-hold. */
export const HOLD_MS = 450;
/** How far (css px) a finger may drift and still be holding still. */
export const HOLD_SLOP = 10;

let open: { root: HTMLElement; close: () => void } | null = null;
/** Where the last menu opened (a follow-up menu, such as Customize, opens there too). */
let last = { x: 0, y: 0 };

export function lastMenuPoint(): { x: number; y: number } {
  return last;
}

/** The items to show: hidden entries left out, then titles and separators that no longer head anything. */
export function visibleItems(items: CtxItem[], hidden: (id: string) => boolean): CtxItem[] {
  const kept = items.filter((it) => !('label' in it && it.id && hidden(it.id)));
  const out: CtxItem[] = [];
  kept.forEach((it, i) => {
    const next = kept[i + 1];
    if ('title' in it && (!next || 'sep' in next || 'title' in next)) return;
    if ('sep' in it && (!out.length || !next || 'sep' in next || 'sep' in out[out.length - 1]!)) return;
    out.push(it);
  });
  while (out.length && 'sep' in out[out.length - 1]!) out.pop();
  return out;
}

export function closeContextMenu(): void {
  open?.close();
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Show a menu at a screen point (css px). Empty lists show nothing. */
export function showContextMenu(x: number, y: number, all: CtxItem[]): void {
  closeContextMenu();
  const prefs = commandPrefs(), items = visibleItems(all, (id) => isCommandHidden(prefs, id));
  if (!items.length) return;
  last = { x, y };
  const sheet = window.innerWidth < 600;
  const root = el('div', `ctxmenu${sheet ? ' sheet' : ''}`);
  root.setAttribute('role', 'menu');
  const heading = items.find((it) => 'title' in it && !('label' in it) && !('chips' in it)) as { title: string } | undefined;
  root.setAttribute('aria-label', heading?.title ?? 'Menu');
  root.tabIndex = -1;
  // where the keyboard goes back to when the menu closes
  const from = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  const back = () => { if (from?.isConnected) from.focus({ preventScroll: true }); };
  const close = () => {
    if (open?.root !== root) return;
    open = null;
    root.remove();
    window.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('resize', close);
    window.removeEventListener('blur', close);
  };
  const run = (fn: () => unknown, e: MouseEvent) => {
    close();
    // chosen with the keyboard (a click with no pointer): put focus back first, so a dialog the
    // item opens returns there too. A tap leaves focus alone, so Space and the arrows stay the canvas's.
    if (e.detail === 0) back();
    void fn();
  };
  for (const it of items) {
    if ('sep' in it) root.append(el('div', 'ctx-sep'));
    else if ('title' in it) root.append(el('div', 'ctx-title', it.title));
    else if ('chips' in it) {
      const row = el('div', 'ctx-chips');
      row.setAttribute('role', 'group');
      const choice = it.chips.some((c) => c.on !== undefined);
      for (const c of it.chips) {
        const b = el('button', c.on ? 'on' : '', c.swatch ? '' : c.label);
        b.type = 'button';
        b.setAttribute('role', choice ? 'menuitemcheckbox' : 'menuitem');
        if (choice) b.setAttribute('aria-checked', String(!!c.on));
        if (c.title) b.title = c.title;
        if (c.swatch) {
          b.classList.add('swatch');
          b.setAttribute('aria-label', c.label);
          // 'none': an empty dot with a slash (no colour)
          const dot = el('span', c.swatch === 'none' ? 'ctx-swatch none' : 'ctx-swatch');
          if (c.swatch !== 'none') dot.style.background = c.swatch;
          b.append(dot);
        }
        b.addEventListener('click', (e) => run(c.run, e));
        row.append(b);
      }
      root.append(row);
    } else {
      const b = el('button', it.danger ? 'danger' : '', `${it.checked && !it.icon ? '✓ ' : ''}${it.label}`);
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      if (it.icon) decorate(b, it.checked ? 'check' : it.icon);
      if (it.icon && it.checked !== undefined) {
        b.setAttribute('role', 'menuitemcheckbox');
        b.setAttribute('aria-checked', String(it.checked));
      }
      if (it.disabled) b.disabled = true;
      if (it.hint) b.append(el('span', 'ctx-hint', it.hint));
      b.addEventListener('click', (e) => run(it.run, e));
      root.append(b);
    }
  }
  document.body.append(root);
  if (!sheet) {
    const r = root.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - r.width - 8, x));
    const top = y + r.height + 8 > window.innerHeight ? Math.max(8, y - r.height) : y;
    root.style.left = `${left}px`;
    root.style.top = `${Math.min(top, Math.max(8, window.innerHeight - r.height - 8))}px`;
  }
  const outside = (e: PointerEvent) => {
    if (!root.contains(e.target as Node)) {
      close();
      // the tap that closes the menu does nothing else
      e.stopPropagation();
      e.preventDefault();
    }
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      back();
      return;
    }
    // Tab leaves the menu from where it was opened; the arrows, Home and End move through it
    if (e.key === 'Tab') {
      e.stopPropagation();
      close();
      back();
      return;
    }
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...root.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
    if (!all.length) return;
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]!.focus();
  };
  // attach after this event finishes, so the press that opened the menu does not close it
  setTimeout(() => {
    if (open?.root !== root) return;
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
  }, 0);
  open = { root, close };
  ((root.querySelector('button:not([disabled])') as HTMLButtonElement | null) ?? root).focus({ preventScroll: true });
}

/**
 * Give an element a context menu: right-click, plus press-and-hold for fingers. `items` returns
 * the menu for the point (or null for none). `onHold` runs when a hold starts, so the element can
 * cancel whatever the press began (a drag, a stroke). Pens are left alone (they draw), except for
 * the barrel button, which arrives as a right-click.
 */
export function attachContextMenu(target: HTMLElement, items: (e: { x: number; y: number; target: EventTarget | null }) => CtxItem[] | null, opts: { onHold?: () => void; hold?: boolean } = {}): void {
  target.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const list = items({ x: e.clientX, y: e.clientY, target: e.target });
    if (list) showContextMenu(e.clientX, e.clientY, list);
  });
  if (opts.hold === false) return;
  let timer = 0;
  let start: { x: number; y: number; id: number; target: EventTarget | null } | null = null;
  const cancel = () => {
    clearTimeout(timer);
    start = null;
  };
  target.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !e.isPrimary) return cancel();
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, target: e.target };
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const s = start;
      start = null;
      if (!s) return;
      const list = items({ x: s.x, y: s.y, target: s.target });
      if (!list) return;
      opts.onHold?.();
      swallowNextClick();
      showContextMenu(s.x, s.y, list);
    }, HOLD_MS);
  });
  target.addEventListener('pointermove', (e) => {
    if (start && e.pointerId === start.id && Math.hypot(e.clientX - start.x, e.clientY - start.y) > HOLD_SLOP) cancel();
  });
  target.addEventListener('pointerup', cancel);
  target.addEventListener('pointercancel', cancel);
  // a second finger means a pinch or a gesture, not a hold
  target.addEventListener('pointerdown', (e) => {
    if (start && e.pointerId !== start.id) cancel();
  });
}

/** The click that follows a press-and-hold should not also press a button. */
export function swallowNextClick(): void {
  const eat = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', eat, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', eat, true), 600);
}
