import { afterEach, describe, expect, it } from 'vitest';
import { effectTick, newEffect, setCalmEffects, strobeRisk, strobeWarnings, type LayerEffect } from './effects';

const fx = (type: 'tv' | 'glitch' | 'shake' | 'grain', hold: number, amount = 100): LayerEffect => ({ ...newEffect(type, type, 1), hold, amount, on: true });

describe('flashing effects', () => {
  afterEach(() => setCalmEffects(0));
  it('flags strobing effects that change more than 3 times a second', () => {
    expect(strobeRisk(fx('tv', 1), 24)).toBe(true);
    expect(strobeRisk(fx('glitch', 2), 24)).toBe(true);
    expect(strobeRisk(fx('glitch', 8), 24)).toBe(false); // 3 a second
    expect(strobeRisk(fx('tv', 1, 0), 24)).toBe(false); // no strength
    expect(strobeRisk({ ...fx('tv', 1), on: false }, 24)).toBe(false);
  });
  it('finds them on visible layers and inside nested comps, with a safer hold', () => {
    const comps = new Map([
      ['main', { fps: 24, layers: [
        { kind: 'drawing', name: 'Static', effects: [fx('tv', 1)] },
        { kind: 'drawing', name: 'Hidden', visible: false, effects: [fx('shake', 1)] },
        { kind: 'comp', name: 'Shot', comp: 'inner' },
      ] }],
      ['inner', { fps: 12, layers: [{ kind: 'drawing', name: 'Glitchy', effects: [fx('glitch', 2)] }, { kind: 'comp', name: 'Loop', comp: 'main' }] }],
    ]);
    const w = strobeWarnings(comps, 'main');
    expect(w.map((x) => x.layer)).toEqual(['Static', 'Glitchy']);
    expect(w[0]).toMatchObject({ perSecond: 24, saferHold: 8 });
    expect(w[1]!.perSecond).toBe(12); // judged at the top comp's frame rate
  });
  it('calm flashing holds a pattern longer on screen, and only while it is set', () => {
    const e = fx('tv', 1);
    expect(effectTick(e, 5)).toBe(5);
    setCalmEffects(12);
    expect(effectTick(e, 5)).toBe(0);
    expect(effectTick(e, 13)).toBe(1);
    setCalmEffects(0);
    expect(effectTick(e, 5)).toBe(5);
  });
});
