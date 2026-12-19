import { describe, expect, it } from 'vitest';
import { isAnimated, joinProp, keyFrames, mapAxes, mapVec, moveKey, movePathPoint, pathPoints, removeKey, setKey, shiftKeys, splitProp, valueAt, type Prop, type Vec2 } from './anim';
import { drawingsLayer, newComp } from './comp';
import { compFile, compsFromFile, minimumDrawingSchema, SCHEMA } from '../io/schema';
import { channels } from '../io/blender';
import { getProp, propsOf } from '../compedit';

const path = (): Prop<Vec2> => setKey(setKey({ value: [0, 0], keys: [] }, 0, [0, 0], 'easeInOut'), 10, [100, 50], 'easeInOut');

describe('Separate X / Y', () => {
  it('splits a position into X and Y tracks that play exactly as before', () => {
    const p = path(), s = splitProp(p);
    expect(s.keys).toEqual([]);
    expect(s.split![0].keys.map(k => k.v)).toEqual([0, 100]);
    expect(s.split![1].keys.map(k => k.v)).toEqual([0, 50]);
    for (const f of [0, 3, 5, 7, 10, 15]) expect(valueAt(s, f)).toEqual(valueAt(p, f));
    expect(isAnimated(s)).toBe(true);
  });

  it('gives X and Y their own keys and timing', () => {
    let s = splitProp(path());
    s = { ...s, split: [s.split![0], moveKey(s.split![1], 10, 20)] };
    expect(valueAt(s, 10)).toEqual([100, valueAt(s.split![1], 10)]);
    expect(valueAt(s, 10)[1]).toBeLessThan(50);
    expect(valueAt(s, 20)).toEqual([100, 50]);
    expect(keyFrames(s)).toEqual([0, 10, 20]);
  });

  it('keys both tracks when a whole value is set (a canvas drag) and removes from both', () => {
    let s = splitProp(path());
    s = setKey(s, 5, [7, 9]);
    expect(s.split![0].keys.map(k => k.f)).toEqual([0, 5, 10]);
    expect(s.split![1].keys.map(k => k.f)).toEqual([0, 5, 10]);
    expect(valueAt(s, 5)).toEqual([7, 9]);
    s = removeKey(s, 5);
    expect(keyFrames(s)).toEqual([0, 10]);
  });

  it('shifts both tracks when the layer moves in time', () => {
    const s = shiftKeys(splitProp(path()), 4);
    expect(keyFrames(s)).toEqual([4, 14]);
  });

  it('joins back with a key wherever either track had one', () => {
    let s = splitProp(path());
    s = { ...s, split: [s.split![0], moveKey(s.split![1], 10, 20)] };
    const j = joinProp(s);
    expect(j.split).toBeUndefined();
    expect(j.keys.map(k => k.f)).toEqual([0, 10, 20]);
    for (const f of [0, 10, 20]) expect(valueAt(j, f)).toEqual(valueAt(s, f));
  });

  it('moves split tracks axis by axis, and turns them through a join', () => {
    const s = mapAxes(splitProp(path()), x => x + 10, y => y * 2);
    expect(valueAt(s, 10)).toEqual([110, 100]);
    expect(s.split).toBeDefined();
    const r = mapVec(splitProp(path()), ([x, y]) => [-y, x]);
    expect(r.split).toBeDefined();
    expect(valueAt(r, 10)).toEqual([-50, 100]);
  });

  it('shows Position X and Position Y rows on a split layer and edits one track', () => {
    const l = drawingsLayer('a', 'A', [], 100, 100);
    expect(propsOf(l)).toContain('position');
    l.transform.position = splitProp(path());
    expect(propsOf(l).slice(0, 3)).toEqual(['position.x', 'position.y', 'scale']);
    expect(getProp(l, 'position.y').keys.map(k => k.v)).toEqual([0, 50]);
  });

  it('exports each track to its own Blender channel', () => {
    let s = splitProp(path());
    s = { ...s, split: [s.split![0], moveKey(s.split![1], 10, 20)] };
    const ch = channels(s, ['position.x', 'position.y'], 0);
    expect(ch['position.x']!.keys!.map(k => k.frame)).toEqual([0, 10]);
    expect(ch['position.y']!.keys!.map(k => k.frame)).toEqual([0, 20]);
  });

  it('saves and loads split tracks, and needs file format 21', () => {
    const c = newComp('c', 'Shot', 100, 100, 12), l = drawingsLayer('a', 'A', [], 100, 100);
    expect(minimumDrawingSchema({}, { c: compFile({ ...c, layers: [l] }) })).toBeLessThan(21);
    l.transform.scale = splitProp(setKey(setKey(l.transform.scale, 0, [100, 100]), 6, [150, 80]));
    c.layers = [l];
    const file = compFile(c);
    expect(minimumDrawingSchema({}, { c: file })).toBe(21);
    expect(SCHEMA).toBeGreaterThanOrEqual(21);
    const back = compsFromFile({ comps: { c: JSON.parse(JSON.stringify(file)) } }).get('c')!.layers[0]!;
    expect(back.transform.scale.split).toBeDefined();
    expect(valueAt(back.transform.scale, 6)).toEqual([150, 80]);
    expect(valueAt(back.transform.scale, 3)).toEqual(valueAt(l.transform.scale, 3));
  });
});

describe('motion path with X and Y split', () => {
  it('shows a point wherever either track has a key, at the played value', () => {
    let s = splitProp(path());
    s = { ...s, split: [s.split![0], moveKey(s.split![1], 10, 20)] };
    expect(pathPoints(s).map((p) => p.f)).toEqual([0, 10, 20]);
    expect(pathPoints(s)[1]!.v).toEqual(valueAt(s, 10));
    expect(pathPoints(path()).map((p) => p.f)).toEqual([0, 10]);
  });

  it('moving a point keys only the tracks that change or already have a key there', () => {
    let s = splitProp(path());
    s = { ...s, split: [s.split![0], moveKey(s.split![1], 10, 20)] };
    const y10 = valueAt(s, 10)[1];
    const moved = movePathPoint(s, 10, [130, y10]);
    expect(moved.split![0].keys.map((k) => k.f)).toEqual([0, 10]);
    expect(moved.split![1].keys.map((k) => k.f)).toEqual([0, 20]);
    expect(valueAt(moved, 10)).toEqual([130, y10]);
    const both = movePathPoint(s, 10, [130, 0]);
    expect(both.split![1].keys.map((k) => k.f)).toEqual([0, 10, 20]);
    expect(valueAt(both, 10)).toEqual([130, 0]);
  });
});
