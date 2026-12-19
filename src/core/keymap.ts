/**
 * Custom keyboard shortcuts. The app's key handlers keep their built-in keys; a remap in front
 * of them (ui/keymap.ts) turns a key you chose into the action's built-in key, and stops the old
 * key once you have moved that action elsewhere. Pure: combos, the action list, lookup and
 * reading stored maps.
 */

export interface Combo { code: string; key: string; shift?: boolean; mod?: boolean; alt?: boolean }
export interface KeyAction { id: string; label: string; group: string; combo: Combo }
/** Action id → the key the user chose for it. Missing = the built-in key. */
export type KeyMap = Record<string, Combo>;

export const KEYMAP_STORE = '2dope.keymap';
/** 'off' = keys that type one character do nothing on their own (WCAG 2.1.4). Missing = on. */
export const SINGLE_KEYS_STORE = '2dope.keys.single';

/**
 * A letter, number, punctuation mark or symbol pressed without Ctrl, Cmd or Alt: what speech input
 * types, and what is easily pressed by accident. Space, arrows, Delete and named keys are not.
 */
export function isSingleCharacter(c: Combo): boolean {
  return !c.mod && !c.alt && c.key !== ' ' && [...c.key].length === 1;
}

const k = (code: string, key: string, more: Partial<Combo> = {}): Combo => ({ code, key, ...more });

export const KEY_ACTIONS: KeyAction[] = [
  { id: 'play', label: 'Play / pause', group: 'Time', combo: k('Space', ' ') },
  { id: 'prevFrame', label: 'Previous frame', group: 'Time', combo: k('ArrowLeft', 'ArrowLeft') },
  { id: 'nextFrame', label: 'Next frame', group: 'Time', combo: k('ArrowRight', 'ArrowRight') },
  { id: 'nextDrawing', label: 'Next drawing', group: 'Time', combo: k('ArrowUp', 'ArrowUp') },
  { id: 'prevDrawing', label: 'Previous drawing', group: 'Time', combo: k('ArrowDown', 'ArrowDown') },
  { id: 'newFrame', label: 'New frame', group: 'Time', combo: k('KeyN', 'n') },
  { id: 'duplicate', label: 'Duplicate', group: 'Time', combo: k('KeyD', 'd') },
  { id: 'longer', label: 'Hold one frame longer', group: 'Time', combo: k('Equal', '=') },
  { id: 'shorter', label: 'Hold one frame shorter', group: 'Time', combo: k('Minus', '-') },
  { id: 'onion', label: 'Onion skin', group: 'Time', combo: k('KeyO', 'o') },
  { id: 'brush', label: 'Brush', group: 'Tools', combo: k('KeyB', 'b') },
  { id: 'pen', label: 'Vector pen', group: 'Tools', combo: k('KeyP', 'p') },
  { id: 'eraser', label: 'Eraser', group: 'Tools', combo: k('KeyE', 'e') },
  { id: 'fill', label: 'Bucket fill', group: 'Tools', combo: k('KeyG', 'g') },
  { id: 'eyedropper', label: 'Eyedropper', group: 'Tools', combo: k('KeyI', 'i') },
  { id: 'quickmenu', label: 'QuickMenu', group: 'Tools', combo: k('KeyQ', 'q') },
  { id: 'smaller', label: 'Smaller brush', group: 'Tools', combo: k('BracketLeft', '[') },
  { id: 'bigger', label: 'Bigger brush', group: 'Tools', combo: k('BracketRight', ']') },
  { id: 'plane', label: 'Paint on Ink or Colour', group: 'Tools', combo: k('KeyX', 'x') },
  { id: 'lock', label: 'Lock frame', group: 'Tools', combo: k('KeyL', 'l') },
  { id: 'fit', label: 'Fit the view', group: 'View', combo: k('KeyF', 'f') },
  { id: 'straighten', label: 'Straighten the view', group: 'View', combo: k('Digit0', '0') },
  { id: 'flip', label: 'Flip the view', group: 'View', combo: k('KeyH', 'h') },
  { id: 'undo', label: 'Undo', group: 'Edit', combo: k('KeyZ', 'z', { mod: true }) },
  { id: 'redo', label: 'Redo', group: 'Edit', combo: k('KeyZ', 'Z', { mod: true, shift: true }) },
  { id: 'manual', label: 'Manual', group: 'Help', combo: k('Slash', '?', { shift: true }) },
];

/** Keys that are never offered for remapping: they belong to text fields, dialogs and the system. */
const RESERVED = new Set(['Tab', 'Escape', 'Enter', 'NumpadEnter', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'CapsLock', 'ContextMenu', 'OSLeft', 'OSRight']);

export function comboOf(e: { code: string; key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): Combo {
  return { code: e.code, key: e.key, ...(e.shiftKey ? { shift: true } : {}), ...(e.ctrlKey || e.metaKey ? { mod: true } : {}), ...(e.altKey ? { alt: true } : {}) };
}

export function sameCombo(a: Combo, b: Combo): boolean {
  return a.code === b.code && !!a.shift === !!b.shift && !!a.mod === !!b.mod && !!a.alt === !!b.alt;
}

/** Can this key be chosen as a shortcut? */
export function assignable(c: Combo): boolean {
  return !!c.code && !RESERVED.has(c.code) && !/^F(5|11|12)$/.test(c.code);
}

const NAMES: Record<string, string> = { Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', BracketLeft: '[', BracketRight: ']', Equal: '+', Minus: '−', Slash: '/', Backslash: '\\', Comma: ',', Period: '.', Semicolon: ';', Quote: "'", Backquote: '`', Delete: 'Delete', Backspace: 'Backspace', Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down', Insert: 'Insert' };

/** A readable name for a combo, e.g. "Ctrl+Shift+Z". `mac` shows ⌘ for the command key. */
export function comboLabel(c: Combo, mac = false): string {
  if (c.code === 'Slash' && c.shift && !c.mod && !c.alt) return '?';
  const base = NAMES[c.code] ?? (/^Key[A-Z]$/.test(c.code) ? c.code.slice(3) : /^Digit\d$/.test(c.code) ? c.code.slice(5) : /^Numpad/.test(c.code) ? `Num ${c.code.slice(6)}` : c.code);
  return [c.mod ? (mac ? '⌘' : 'Ctrl') : '', c.alt ? (mac ? '⌥' : 'Alt') : '', c.shift ? 'Shift' : '', base].filter(Boolean).join('+');
}

export function effective(map: KeyMap, a: KeyAction): Combo {
  return map[a.id] ?? a.combo;
}

/** The key an action answers to now, or null when another action took its built-in key. */
export function keyFor(map: KeyMap, a: KeyAction): Combo | null {
  const c = effective(map, a);
  return map[a.id] || !KEY_ACTIONS.some((b) => b.id !== a.id && map[b.id] && sameCombo(map[b.id]!, c)) ? c : null;
}

/** The action (other than `except`) already using this combo, if any. */
export function usedBy(map: KeyMap, c: Combo, except?: string): KeyAction | null {
  return KEY_ACTIONS.find((a) => a.id !== except && sameCombo(effective(map, a), c)) ?? null;
}

/**
 * What a pressed key should do: `{ to }` = act as that built-in key; `'block'` = this was an
 * action's built-in key, but the action has moved and nothing else uses it now; null = leave it.
 */
export function resolve(map: KeyMap, pressed: Combo): { to: Combo } | 'block' | null {
  for (const a of KEY_ACTIONS) {
    const own = map[a.id];
    if (own && sameCombo(own, pressed)) return sameCombo(a.combo, pressed) ? null : { to: a.combo };
  }
  for (const a of KEY_ACTIONS) if (map[a.id] && sameCombo(a.combo, pressed)) return 'block';
  return null;
}

/** Set (or with `null`, reset) one action's key. Taking a key from another action resets that one. */
export function assign(map: KeyMap, id: string, c: Combo | null): KeyMap {
  const next: KeyMap = { ...map };
  const action = KEY_ACTIONS.find((a) => a.id === id);
  if (!action) return next;
  if (!c || sameCombo(c, action.combo)) { delete next[id]; return next; }
  const other = usedBy(next, c, id);
  // the action that had this key gives it up (an action whose built-in key it is has no key until reset)
  if (other) delete next[other.id];
  next[id] = { code: c.code, key: c.key, ...(c.shift ? { shift: true } : {}), ...(c.mod ? { mod: true } : {}), ...(c.alt ? { alt: true } : {}) };
  return next;
}

/** A stored map, keeping only known actions and well-formed, assignable keys. */
export function readKeyMap(raw: unknown): KeyMap {
  const out: KeyMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const a of KEY_ACTIONS) {
    const c = (raw as Record<string, unknown>)[a.id];
    if (!c || typeof c !== 'object') continue;
    const o = c as Record<string, unknown>;
    if (typeof o.code !== 'string' || typeof o.key !== 'string' || o.code.length > 32 || o.key.length > 16) continue;
    const combo: Combo = { code: o.code, key: o.key, ...(o.shift === true ? { shift: true } : {}), ...(o.mod === true ? { mod: true } : {}), ...(o.alt === true ? { alt: true } : {}) };
    if (assignable(combo) && !usedBy(out, combo, a.id)) out[a.id] = combo;
  }
  return out;
}
