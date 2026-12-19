import { describe, expect, it } from 'vitest';
import { assign, comboLabel, isSingleCharacter, keyFor, KEY_ACTIONS, readKeyMap, resolve, type Combo } from './keymap';

const key = (code: string, key: string, more: Partial<Combo> = {}): Combo => ({ code, key, ...more });
const action = (id: string) => KEY_ACTIONS.find((a) => a.id === id)!;

describe('custom keyboard shortcuts', () => {
  it('leaves keys alone with no changes', () => {
    expect(resolve({}, key('KeyB', 'b'))).toBeNull();
    expect(resolve({}, key('KeyZ', 'z', { mod: true }))).toBeNull();
  });

  it('turns a chosen key into the action’s built-in key and stops the old one', () => {
    const map = assign({}, 'eraser', key('KeyK', 'k'));
    expect(resolve(map, key('KeyK', 'k'))).toEqual({ to: action('eraser').combo });
    expect(resolve(map, key('KeyE', 'e'))).toBe('block');
    expect(resolve(map, key('KeyK', 'k', { shift: true }))).toBeNull();
  });

  it('swaps two keys', () => {
    let map = assign({}, 'eraser', key('KeyB', 'b'));
    expect(keyFor(map, action('brush'))).toBeNull();
    map = assign(map, 'brush', key('KeyE', 'e'));
    expect(resolve(map, key('KeyB', 'b'))).toEqual({ to: action('eraser').combo });
    expect(resolve(map, key('KeyE', 'e'))).toEqual({ to: action('brush').combo });
    expect(comboLabel(keyFor(map, action('brush'))!)).toBe('E');
  });

  it('taking another action’s chosen key resets that action', () => {
    let map = assign({}, 'eraser', key('KeyK', 'k'));
    map = assign(map, 'fill', key('KeyK', 'k'));
    expect(map.eraser).toBeUndefined();
    expect(resolve(map, key('KeyK', 'k'))).toEqual({ to: action('fill').combo });
    expect(assign(map, 'fill', null).fill).toBeUndefined();
  });

  it('remaps modifier shortcuts too, and names them', () => {
    const map = assign({}, 'undo', key('KeyU', 'u'));
    expect(resolve(map, key('KeyU', 'u'))).toEqual({ to: action('undo').combo });
    expect(resolve(map, key('KeyZ', 'z', { mod: true }))).toBe('block');
    expect(comboLabel(action('redo').combo)).toBe('Ctrl+Shift+Z');
    expect(comboLabel(action('redo').combo, true)).toBe('⌘+Shift+Z');
    expect(comboLabel(action('manual').combo)).toBe('?');
  });

  it('knows which keys type one character on their own', () => {
    for (const c of [key('KeyB', 'b'), key('KeyX', 'X', { shift: true }), key('Digit3', '3'), key('BracketLeft', '['), key('Slash', '?', { shift: true })]) expect(isSingleCharacter(c)).toBe(true);
    for (const c of [key('Space', ' '), key('ArrowLeft', 'ArrowLeft'), key('Delete', 'Delete'), key('Tab', 'Tab'), key('KeyB', 'b', { mod: true }), key('KeyB', 'b', { alt: true })]) expect(isSingleCharacter(c)).toBe(false);
  });

  it('reads stored maps safely', () => {
    expect(readKeyMap(null)).toEqual({});
    expect(readKeyMap({ eraser: { code: 'KeyK', key: 'k' }, nope: { code: 'KeyJ', key: 'j' }, brush: { code: 'Tab', key: 'Tab' }, fill: { code: 'KeyK', key: 'k' } })).toEqual({ eraser: { code: 'KeyK', key: 'k' } });
  });
});
