import { describe, expect, it } from 'vitest';
import { blocksPinch, DEFAULT_DISPLAY, readDisplay, reducesMotion, textScaleLabel } from './display';

describe('display settings', () => {
  it('reads saved choices and falls back to the defaults for anything unknown', () => {
    expect(readDisplay(null)).toEqual(DEFAULT_DISPLAY);
    expect(readDisplay({ textScale: 1.5, contrast: true, motion: 'reduce', flashing: 'calm' })).toEqual({ textScale: 1.5, contrast: true, motion: 'reduce', flashing: 'calm' });
    expect(readDisplay({ textScale: 3, contrast: 'yes', motion: 'fast', flashing: 1 })).toEqual(DEFAULT_DISPLAY);
  });
  it('reduces motion when this device asks, even if the system does not', () => {
    expect(reducesMotion({ ...DEFAULT_DISPLAY, motion: 'reduce' })).toBe(true);
    expect(reducesMotion(DEFAULT_DISPLAY)).toBe(false); // no matchMedia in tests: the system asks for nothing
  });
  it('labels text sizes as percentages', () => {
    expect(textScaleLabel(1.25)).toBe('125%');
    expect(textScaleLabel(2)).toBe('200%');
  });
  it('holds page zoom only where 2Dope handles the pinch itself', () => {
    for (const v of ['none', 'pan-x', 'pan-y', 'pan-x pan-y']) expect(blocksPinch(v)).toBe(true);
    for (const v of ['', 'auto', 'manipulation', 'pan-x pinch-zoom']) expect(blocksPinch(v)).toBe(false);
  });
});
