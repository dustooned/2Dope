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
