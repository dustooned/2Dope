import { describe, expect, it } from 'vitest';
import { scrollCue } from './scrollcue';

describe('scrollCue', () => {
  it('shows nothing when the row fits, is hidden or is out by rounding', () => {
    expect(scrollCue(0, 300, 300)).toEqual({ left: false, right: false });
    expect(scrollCue(0, 300, 301)).toEqual({ left: false, right: false });
    expect(scrollCue(0, 0, 500)).toEqual({ left: false, right: false });
  });
  it('points to the hidden end', () => {
    expect(scrollCue(0, 300, 500)).toEqual({ left: false, right: true });
    expect(scrollCue(100, 300, 500)).toEqual({ left: true, right: true });
    expect(scrollCue(199.5, 300, 500)).toEqual({ left: true, right: false });
  });
});
