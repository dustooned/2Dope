import { describe, expect, it } from 'vitest';
import { autoHideMode, autoHideSentence, autoHideState, readAutoHide, type AutoHideInput } from './autohide';

const base: AutoHideInput = { mode: 'pause', delayMs: 2000, penDown: false, lastInputAt: 1000, now: 3000, manuallyHidden: false };

describe('auto-hide', () => {
  it('is off unless a known choice was saved', () => {
    for (const bad of [null, undefined, 2, '', 'yes', {}]) expect(readAutoHide(bad)).toBe('off');
    expect(readAutoHide('2')).toBe('2');
    expect(readAutoHide('pen')).toBe('pen');
  });
  it('turns a choice into a mode and says it', () => {
    expect(autoHideMode('off').mode).toBe('off');
    expect(autoHideMode('3')).toEqual({ mode: 'pause', delayMs: 3000 });
    expect(autoHideMode('pen').mode).toBe('pen');
    expect([autoHideSentence('off'), autoHideSentence('2'), autoHideSentence('pen')]).toEqual(['Auto-hide off', 'Auto-hide after 2 s', 'Auto-hide while the pen is down']);
  });
  it('never hides when off', () => {
    expect(autoHideState({ ...base, mode: 'off', now: 1e9, penDown: true }).hidden).toBe(false);
  });
  it('after a pause: hides once the delay has passed, not before and not while drawing', () => {
    expect(autoHideState({ ...base, now: 2999 }).hidden).toBe(false);
    expect(autoHideState(base).hidden).toBe(true);
    expect(autoHideState({ ...base, now: 9000, penDown: true }).hidden).toBe(false);
    // the touch that reveals is the newest input, so the interface stays for another delay
    expect(autoHideState({ ...base, lastInputAt: 3000 }).hidden).toBe(false);
  });
  it('while the pen is down: hidden for the stroke only', () => {
    expect(autoHideState({ ...base, mode: 'pen', penDown: true }).hidden).toBe(true);
    expect(autoHideState({ ...base, mode: 'pen', now: 1e9 }).hidden).toBe(false);
  });
  it('stays out of the way of manual hide and of anything that needs the controls', () => {
    expect(autoHideState({ ...base, manuallyHidden: true }).hidden).toBe(false);
    expect(autoHideState({ ...base, busy: true }).hidden).toBe(false);
  });
});
