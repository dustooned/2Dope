import { expect, it } from 'vitest';
import { outputSize } from './outputsize';
it('keeps exact dimensions and legacy scales without silently resizing', () => {
  expect(outputSize(64, 32, {}, .5)).toEqual({ width: 32, height: 16 });
  expect(outputSize(64, 32, { output: { width: 17, height: 9 }, resampling: 'pixel' })).toEqual({ width: 17, height: 9 });
});
it('rejects invalid dimensions and device allocations before canvas creation', () => {
  for (const width of [NaN, Infinity, 0, -1, 1.5, 8193]) expect(() => outputSize(64, 64, { output: { width, height: 32 } })).toThrow();
  expect(() => outputSize(64, 64, { output: { width: 4096, height: 2048 } }, 1, true)).toThrow();
});
