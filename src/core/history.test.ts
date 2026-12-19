import { describe, expect, it } from 'vitest';
import { History } from './history';

/** A command that appends its name on do and removes it on undo. */
function step(log: string[], name: string, drawing?: string) {
  return { label: name, drawings: drawing ? [{ id: drawing }] : undefined, do: () => { log.push(name); }, undo: () => { log.splice(log.lastIndexOf(name), 1); } };
}

describe('History.combine', () => {
  it('makes the last steps one undo step that undoes backwards and redoes in order', () => {
    const h = new History(), log: string[] = [];
    h.push(step(log, 'a'), false);
    h.push(step(log, 'b', 'd1'), false);
    h.push(step(log, 'c', 'd2'), false);
    h.combine(2, 'b+c');
    expect(h.peekUndo()?.label).toBe('b+c');
    expect(h.peekUndo()?.drawings?.map((d) => d.id)).toEqual(['d1', 'd2']);
    h.undo();
    expect(log).toEqual(['a']);
    expect(h.peekUndo()?.label).toBe('a');
    h.redo();
    expect(log).toEqual(['a', 'b', 'c']);
  });

  it('ignores a count it cannot combine', () => {
    const h = new History(), log: string[] = [];
    h.push(step(log, 'a'), false);
    h.combine(2, 'x');
    h.combine(1, 'x');
    expect(h.peekUndo()?.label).toBe('a');
  });
});

describe('recovery point after undo then edit', () => {
  const make = () => {
    const log: string[] = [];
    let value = 0;
    const h = new History();
    const set = (to: number, label: string) => { const from = value; value = to; h.push({ label, do: () => { value = to; log.push(`do ${label}`); }, undo: () => { value = from; log.push(`undo ${label}`); } }); };
    return { h, set, get value() { return value; }, log };
  };

  it('keeps undone steps when a new edit replaces them, and brings them back', () => {
    const t = make();
    t.set(1, 'a'); t.set(2, 'b'); t.set(3, 'c');
    t.h.undo(); t.h.undo();
    expect(t.value).toBe(1);
    expect(t.h.recoverable).toBeNull();
    t.set(10, 'x');
    expect(t.h.canRedo).toBe(false);
    expect(t.h.recoverable).toBe('b');
    expect(t.h.restoreBranch()).toBe(true);
    expect(t.value).toBe(1);
    t.h.redo(); t.h.redo();
    expect(t.value).toBe(3);
    // and back to the newer edit
    expect(t.h.recoverable).toBe('x');
    t.h.restoreBranch();
    t.h.redo();
    expect(t.value).toBe(10);
  });

  it('has no recovery point for ordinary edits, and forgets it on clear', () => {
    const t = make();
    t.set(1, 'a'); t.set(2, 'b');
    expect(t.h.recoverable).toBeNull();
    expect(t.h.restoreBranch()).toBe(false);
    t.h.undo(); t.set(5, 'y');
    expect(t.h.recoverable).toBe('b');
    t.h.clear();
    expect(t.h.recoverable).toBeNull();
  });
});
