import { describe, expect, it } from 'vitest';
import { changedPart, keepProportions, linkedScale, stepScale } from './valueedit';

describe('Keep proportions', () => {
  it('scales the other part by the same ratio', () => {
    expect(linkedScale([100, 50], 0, 200)).toEqual([200, 100]);
    expect(linkedScale([100, 50], 1, 25)).toEqual([50, 25]);
    expect(linkedScale([80, 80], 0, 120)).toEqual([120, 120]);
  });
  it('from 0 both parts take the new value', () => {
    expect(linkedScale([0, 40], 0, 50)).toEqual([50, 50]);
  });
  it('a typed X or Y keeps the ratio only when locked and only one part changed', () => {
    expect(keepProportions([100, 50], [150, 50], true)).toEqual([150, 75]);
    expect(keepProportions([100, 50], [100, 100], true)).toEqual([200, 100]);
    expect(keepProportions([100, 50], [150, 50], false)).toEqual([150, 50]);
    expect(keepProportions([100, 50], [150, 90], true)).toEqual([150, 90]);
    expect(changedPart([1, 2], [1, 2])).toBeNull();
  });
  it('steps: Shift ×10, Alt or Ctrl ×0.1', () => {
    expect(stepScale({ shiftKey: true, altKey: false })).toBe(10);
    expect(stepScale({ shiftKey: false, altKey: true })).toBe(0.1);
    expect(stepScale({ shiftKey: false, altKey: false, ctrlKey: true })).toBe(0.1);
    expect(stepScale({ shiftKey: false, altKey: false })).toBe(1);
  });
});
