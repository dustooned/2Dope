import { describe, expect, it } from 'vitest';
import { onStates, type OnStateInput } from './onstates';

const usual: OnStateInput = { workspace: 'draw', onion: true, ripple: true, autoKey: false, fingerPaint: false, symmetry: 'off', alphaLock: false, clip: false };
const ids = (s: Partial<OnStateInput>) => onStates({ ...usual, ...s }).map((x) => x.id);

describe('settings that are not at their usual value', () => {
  it('lists nothing when everything is usual', () => {
    for (const workspace of ['draw', 'animate', 'time', 'motion', 'board'] as const) expect(ids({ workspace })).toEqual([]);
  });
  it('lists the drawing switches in Draw, Animate and Timing', () => {
    const all = { onion: false, ripple: false, fingerPaint: true, symmetry: 'radial' as const, alphaLock: true, clip: true };
    for (const workspace of ['draw', 'animate', 'time'] as const) expect(ids({ ...all, workspace })).toEqual(['onion', 'ripple', 'finger', 'symmetry', 'alphalock', 'clip']);
    expect(onStates({ ...usual, symmetry: 'vertical' })[0]!.label).toBe('Symmetry: Mirror ↔');
  });
  it('in Motion lists only what matters there: Ripple and Auto-key', () => {
    expect(ids({ workspace: 'motion', onion: false, fingerPaint: true, symmetry: 'quadrant', alphaLock: true, clip: true })).toEqual([]);
    expect(ids({ workspace: 'motion', ripple: false, autoKey: true })).toEqual(['ripple', 'autokey']);
    expect(ids({ workspace: 'draw', autoKey: true })).toEqual([]);
  });
  it('lists nothing in Story', () => {
    expect(ids({ workspace: 'board', onion: false, ripple: false, autoKey: true })).toEqual([]);
  });
});
