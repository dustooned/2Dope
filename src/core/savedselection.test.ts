import { describe, expect, it } from 'vitest';
import { decodeSelection, encodeSelection, readSavedSelection } from './savedselection';

const W = 12, H = 8;
const area = () => {
  const mask = new Uint8Array(W * H);
  for (const [x, y] of [[2, 1], [3, 1], [4, 1], [3, 2], [5, 3], [2, 3]]) mask[y! * W + x!] = 1;
  return { mask, x0: 2, y0: 1, x1: 5, y1: 3 };
};

describe('saved selection', () => {
  it('round-trips the outline, feather and points', () => {
    const s = encodeSelection(area(), W, 6, [[2, 1], [6, 4]])!;
    expect(s.feather).toBe(6);
    const back = decodeSelection(s, W, H)!;
    expect([...back.mask]).toEqual([...area().mask]);
    expect([back.x0, back.y0, back.x1, back.y1]).toEqual([2, 1, 5, 3]);
  });

  it('survives JSON and checks it against the canvas', () => {
    const json = JSON.parse(JSON.stringify(encodeSelection(area(), W, 0, [])));
    expect(readSavedSelection(json, W, H)).toEqual(json);
    expect(readSavedSelection(json, 4, 4)).toBeUndefined();
    expect(readSavedSelection({ ...json, runs: [1, 2] }, W, H)).toBeUndefined();
    expect(readSavedSelection('nope', W, H)).toBeUndefined();
  });
});
