import { describe, expect, it } from 'vitest';
import { searchAsk } from './ask';
import { effectAndToolEntries } from './askcatalog';
import { controlEntries } from './askcontrols';

const entries = [...effectAndToolEntries(), ...controlEntries()];
const top = (q: string) => searchAsk(entries, q)[0]?.entry.id;

describe('Ask controls', () => {
  it('has unique ids and a target for each', () => {
    const ids = controlEntries().map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of controlEntries()) expect(e.point.selector.length).toBeGreaterThan(5);
  });
  it('puts the control first for what a student would type', () => {
    expect(top('undo')).toBe('control.undo');
    expect(top('oops')).toBe('control.undo');
    expect(top('ripple')).toBe('control.ripple');
    expect(top('quick shape')).toBe('pref.drawing.quickShape');
    expect(top('auto-hide')).toBe('pref.interface.autoHide');
    expect(top('onion skin')).toBe('control.onion');
  });
  it('leaves effects first for effect words', () => {
    expect(top('glow')).toBe('glow');
    expect(top('wiggle')).toBe('boil');
  });
});
