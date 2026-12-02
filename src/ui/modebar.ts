import { MODES, type Mode } from '../core/modes';
import { el } from './dom';
import { decorate } from './icons';

/**
 * One button per mode, wherever modes are offered (top bar, Menu, mode bubbles). Each carries
 * data-ws; the caller wires the tap and keeps aria-pressed, since each place has its own rules.
 */
export function modeButtons(o: { icons?: boolean; className?: string } = {}): { mode: Mode; button: HTMLButtonElement }[] {
  return MODES.map((mode) => {
    const button = el('button', { type: 'button', 'data-ws': mode.id, title: mode.help, 'aria-label': mode.label, 'data-ask': `workspace:${mode.id}` }, mode.label);
    if (o.className) button.className = o.className;
    if (o.icons) decorate(button, mode.icon);
    return { mode, button };
  });
}

/**
 * The highlight behind the active mode button, which slides to the new mode instead of jumping
 * (docs/DRAW-ENTRY-MOTION-2026-11-29.md, "The pill that slides"). Call after aria-pressed changes.
 * A hidden row places it without sliding the next time it shows; a resized row moves it at once.
 */
export function slidePill(row: HTMLElement): void {
  let pill = row.querySelector<HTMLElement>(':scope > .mode-pill');
  if (!pill) {
    pill = el('span', { class: 'mode-pill', 'aria-hidden': 'true' });
    row.append(pill);
    row.classList.add('has-pill');
    new ResizeObserver(() => { row.classList.remove('pill-ready'); slidePill(row); }).observe(row);
  }
  const on = row.querySelector<HTMLElement>(':scope > [data-ws][aria-pressed="true"]');
  pill.hidden = !on;
  // hidden (no boxes): place it without sliding when it shows again
  if (!on || !row.getClientRects().length || !on.offsetWidth) {
    row.classList.remove('pill-ready');
    return;
  }
  pill.style.setProperty('--pill-x', `${on.offsetLeft}px`);
  pill.style.setProperty('--pill-y', `${on.offsetTop}px`);
  pill.style.setProperty('--pill-w', `${on.offsetWidth}px`);
  pill.style.setProperty('--pill-h', `${on.offsetHeight}px`);
  pill.style.setProperty('--pill-r', getComputedStyle(on).borderRadius);
  // first placement (or after being hidden or resized): no slide; from then on it slides
  if (!row.classList.contains('pill-ready')) {
    requestAnimationFrame(() => requestAnimationFrame(() => row.classList.add('pill-ready')));
  }
}
