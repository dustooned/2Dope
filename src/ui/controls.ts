import { el } from './dom';

export interface SwitchOptions {
  id: string;
  label: string;
  /** One short line under the label. */
  help?: string;
  /** A fuller name for screen readers, when the visible label is short. */
  ariaLabel?: string;
  checked?: boolean;
  onChange?(checked: boolean): void;
}

export interface SwitchRow {
  row: HTMLLabelElement;
  button: HTMLButtonElement;
  /** Setting it only redraws the switch; onChange is for the person using it. */
  checked: boolean;
}

/**
 * The one on/off control: the whole row is the target, the switch is a real button, so Space and
 * Enter work and a screen reader says the name and "on" or "off". Not for tool picks or tabs.
 */
export function switchRow(o: SwitchOptions): SwitchRow {
  const row = el('label', { class: 'switch-row', for: o.id });
  const text = el('span', { class: 'switch-text' });
  const name = el('span', { class: 'switch-label', id: `${o.id}-label` }, o.label);
  const button = el('button', { type: 'button', role: 'switch', id: o.id, class: 'switch' });
  if (o.ariaLabel) button.setAttribute('aria-label', o.ariaLabel);
  else button.setAttribute('aria-labelledby', name.id);
  text.append(name);
  if (o.help) {
    const help = el('span', { class: 'switch-help', id: `${o.id}-help` }, o.help);
    button.setAttribute('aria-describedby', help.id);
    text.append(help);
  }
  button.append(el('span', { class: 'lc-switch-knob', 'aria-hidden': 'true' }));
  row.append(text, button);
  const api: SwitchRow = {
    row,
    button,
    get checked() { return button.getAttribute('aria-checked') === 'true'; },
    set checked(v: boolean) { button.setAttribute('aria-checked', String(v)); },
  };
  api.checked = !!o.checked;
  button.addEventListener('click', () => {
    api.checked = !api.checked;
    o.onChange?.(api.checked);
  });
  return api;
}
