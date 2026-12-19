import { assign, assignable, comboLabel, comboOf, isSingleCharacter, SINGLE_KEYS_STORE, KEY_ACTIONS, KEYMAP_STORE, keyFor, readKeyMap, resolve, usedBy, type Combo, type KeyMap } from '../core/keymap';

import { switchRow } from './controls';

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
let map: KeyMap = load();
let singleKeys = (() => { try { return localStorage.getItem(SINGLE_KEYS_STORE) !== 'off'; } catch { return true; } })();
const synthetic = new WeakSet<Event>();
/** Physical keys currently held that were remapped, so their release is remapped too. */
const held = new Map<string, Combo>();

function load(): KeyMap {
  try { return readKeyMap(JSON.parse(localStorage.getItem(KEYMAP_STORE) ?? 'null')); } catch { return {}; }
}

/** Keep a new map on this device. Returns false when the browser could not save it. */
export function setKeyMap(next: KeyMap): boolean {
  map = readKeyMap(next);
  held.clear();
  try {
    if (Object.keys(map).length) localStorage.setItem(KEYMAP_STORE, JSON.stringify(map));
    else localStorage.removeItem(KEYMAP_STORE);
    return true;
  } catch { return false; }
}

/** Turn single-key shortcuts on or off on this device. Returns false when it could not be saved. */
export function setSingleKeys(on: boolean): boolean {
  singleKeys = on;
  held.clear();
  try {
    if (on) localStorage.removeItem(SINGLE_KEYS_STORE); else localStorage.setItem(SINGLE_KEYS_STORE, 'off');
    return true;
  } catch { return false; }
}

const ignored = (e: KeyboardEvent): boolean => {
  if (synthetic.has(e) || document.querySelector('dialog[open]')) return true;
  const t = e.target instanceof Element ? e.target : null;
  return !!t?.closest('input,select,textarea,[contenteditable]:not([contenteditable="false"]),[data-own-keys]');
};

const send = (type: 'keydown' | 'keyup', c: Combo, from: KeyboardEvent) => {
  const ev = new KeyboardEvent(type, {
    code: c.code, key: c.key, shiftKey: !!c.shift, altKey: !!c.alt,
    ctrlKey: !!c.mod && !MAC, metaKey: !!c.mod && MAC,
    repeat: from.repeat, bubbles: true, cancelable: true, composed: true,
  });
  synthetic.add(ev);
  (from.target ?? window).dispatchEvent(ev);
};

/**
 * Put custom shortcuts in front of every other key handler (a capture listener on window,
 * installed first): a chosen key is swapped for the action's built-in key, and an action's old
 * key is stopped once the action has moved. Text fields and open dialogs are never touched.
 */
export function installKeymap(): void {
  window.addEventListener('keydown', (e) => {
    if ((singleKeys && !Object.keys(map).length) || ignored(e)) return;
    // turned off: no handler sees the key, whether it is built in or chosen here. A chosen key with
    // Ctrl, Cmd or Alt still works: the built-in key it sends is synthetic, so it is let through.
    if (!singleKeys && isSingleCharacter(comboOf(e))) { e.stopImmediatePropagation(); return; }
    const r = resolve(map, comboOf(e));
    if (!r) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (r === 'block') return;
    held.set(e.code, r.to);
    send('keydown', r.to, e);
  }, true);
  window.addEventListener('keyup', (e) => {
    if (synthetic.has(e)) return;
    const to = held.get(e.code);
    if (!to) return;
    held.delete(e.code);
    e.preventDefault(); e.stopImmediatePropagation();
    send('keyup', to, e);
  }, true);
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => {
  const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e;
};

/** The Keyboard page of App settings: a draft of the map, applied with the other settings. */
export function keyboardSection(): { section: HTMLElement; read: () => KeyMap; singleKeys: () => boolean } {
  let draft: KeyMap = { ...map };
  const section = el('section', 'settings-keyboard');
  const list = el('div', 'keymap-list');
  const note = el('p', 'menu-note', '');
  note.setAttribute('aria-live', 'polite');
  let listening: { id: string; button: HTMLButtonElement; text: string } | null = null;
  // put the waiting button back as it was (no re-render: it may be the one being clicked)
  const stop = () => { if (!listening) return; listening.button.removeAttribute('aria-pressed'); listening.button.textContent = listening.text; listening = null; };
  const render = () => {
    list.replaceChildren();
    let group = '';
    for (const a of KEY_ACTIONS) {
      if (a.group !== group) { group = a.group; list.append(el('h4', 'keymap-group', group)); }
      const row = el('div', 'keymap-row');
      const now = keyFor(draft, a), changed = !!draft[a.id];
      const key = el('button', `keymap-key${changed ? ' changed' : ''}`, now ? comboLabel(now, MAC) : 'None');
      key.type = 'button';
      key.dataset.action = a.id;
      key.setAttribute('aria-label', `${a.label}: ${now ? comboLabel(now, MAC) : 'no key'}. Press to choose a new key`);
      key.addEventListener('click', () => {
        stop();
        listening = { id: a.id, button: key, text: key.textContent ?? '' };
        key.textContent = 'Press a key…';
        key.setAttribute('aria-pressed', 'true');
        note.textContent = `Press the new key for ${a.label}. Escape cancels.`;
      });
      key.addEventListener('keydown', (e) => {
        if (!listening || listening.id !== a.id) return;
        if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        if (e.code === 'Escape') { note.textContent = ''; stop(); key.focus(); return; }
        const c = comboOf(e);
        if (!assignable(c)) { note.textContent = `${comboLabel(c, MAC)} is kept for moving around the app. Choose another key.`; return; }
        const other = usedBy(draft, c, a.id);
        draft = assign(draft, a.id, c);
        note.textContent = other ? `${comboLabel(c, MAC)} now does ${a.label}. ${other.label} no longer has a key; give it one, or reset it.` : `${a.label}: ${comboLabel(c, MAC)}. Apply settings to keep it.`;
        listening = null;
        render();
        list.querySelector<HTMLButtonElement>(`[data-action="${a.id}"]`)?.focus();
      });
      key.addEventListener('blur', () => { if (listening?.id === a.id) stop(); });
      const reset = el('button', 'keymap-reset', 'Reset');
      reset.type = 'button';
      reset.disabled = !changed && !!now;
      reset.setAttribute('aria-label', `Reset ${a.label} to ${comboLabel(a.combo, MAC)}`);
      reset.addEventListener('click', () => { draft = assign(draft, a.id, null); note.textContent = `${a.label}: back to ${comboLabel(a.combo, MAC)}.`; render(); });
      row.append(el('span', 'keymap-label', a.label), key, reset);
      list.append(row);
    }
  };
  const all = el('button', '', 'Restore default shortcuts');
  all.type = 'button';
  all.addEventListener('click', () => { draft = {}; note.textContent = 'Every shortcut is back to its built-in key. Apply settings to keep it.'; render(); });
  const single = switchRow({ id: 'set-singlekeys', label: 'Single-key shortcuts', help: 'Turn off if you use speech input or press keys by accident', checked: singleKeys });
  single.row.dataset.pref = 'keyboard.singleKeys';
  section.append(el('h3', '', 'Keyboard shortcuts'), single.row,
    el('p', 'menu-note', 'Off: letters, numbers and symbols on their own do nothing on the canvas. Space, arrows, Delete, and shortcuts with Ctrl, Cmd or Alt still work, so you can give any action below one of those. This applies to this device.'),
    el('p', 'menu-note', 'Choose a key, then press the new key for that action. Keys you choose replace the built-in ones; a key another action used moves to this one. Text fields, dialogs and Tab, Enter and Escape keep their usual keys. These shortcuts apply to this browser/device.'),
    list, note, all);
  render();
  return { section, read: () => ({ ...draft }), singleKeys: () => single.checked };
}
