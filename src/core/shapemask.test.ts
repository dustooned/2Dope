import { describe, expect, it } from 'vitest';
import {
  deletePoint, ellipsePath, insertPoint, insidePath, keyPathAt, masksAt, masksKey, moveHandle, newShapeMask, nextMaskName, outline,
  pathAt, readShapeMasks, rectPath, removePathKey, segmentAt, setNumberAt, setPathAt, splitSegment, toggleSmooth, translatePath, type MaskPath,
} from './shapemask';
import { drawingsLayer, newComp } from './comp';
import { compFile, compsFromFile, minimumDrawingSchema, SCHEMA, validateProjectFile } from '../io/schema';

const close = (a: number, b: number, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe('shape mask outlines', () => {
  it('makes rectangles and ellipses', () => {
    const r = rectPath(10, 20, 100, 50);
    expect(r.points).toEqual([[10, 20], [110, 20], [110, 70], [10, 70]]);
    expect(insidePath(r, [50, 40])).toBe(true);
    expect(insidePath(r, [5, 40])).toBe(false);
    const e = ellipsePath(100, 100, 50, 30);
    // the curve passes close to the true ellipse at 45°
    const mid = segmentAt(e, 0, 0.5);
    close(((mid[0] - 100) / 50) ** 2 + ((mid[1] - 100) / 30) ** 2, 1, 1e-3);
    expect(insidePath(e, [100, 100])).toBe(true);
    expect(insidePath(e, [149, 129])).toBe(false);
  });

  it('splits a segment without changing its shape', () => {
    const e = ellipsePath(0, 0, 40, 40);
    const s = splitSegment(e, 1, 0.3);
    expect(s.points.length).toBe(5);
    const before = outline(e, 40), after = outline(s, 40);
    // every sample of the new outline lies on the circle
    for (const p of after) close(Math.hypot(p[0], p[1]), 40, 0.05);
    expect(before.length).toBeLessThan(after.length);
  });

  it('switches corner and smooth points', () => {
    const r = rectPath(0, 0, 90, 90);
    const s = toggleSmooth(r, 1);
    expect(Math.hypot(...s.outH[1]!)).toBeGreaterThan(0);
    // handles opposite each other
    close(s.inH[1]![0] * s.outH[1]![1] - s.inH[1]![1] * s.outH[1]![0], 0);
    const back = toggleSmooth(s, 1);
    expect(back.inH[1]).toEqual([0, 0]);
    expect(back.outH[1]).toEqual([0, 0]);
  });

  it('mirrors a smooth handle and leaves a corner handle alone', () => {
    const e = ellipsePath(0, 0, 10, 10);
    const m = moveHandle(e, 0, 'out', [20, 0], true);
    close(m.inH[0]![0], -5.522847498, 1e-6);
    const c = moveHandle(e, 0, 'out', [0, 20], false);
    expect(c.inH[0]).toEqual(e.inH[0]);
  });
});

describe('shape mask keys', () => {
  const a = rectPath(0, 0, 100, 100);
  const b = translatePath(a, 50, 0);

  it('stays still without keys and blends between keys point by point', () => {
    const m = newShapeMask(a, 'Mask 1');
    expect(pathAt(m.path, 12)).toEqual(a);
    let p = setPathAt(m.path, 10, b, true, 'linear', 0);
    expect(p.keys.map(k => k.f)).toEqual([0, 10]);
    close(pathAt(p, 5).points[0]![0], 25);
    expect(pathAt(p, -3)).toEqual(a);
    expect(pathAt(p, 99)).toEqual(b);
    // editing a keyed outline writes a key even with auto-key off
    p = setPathAt(p, 20, a, false);
    expect(p.keys.length).toBe(3);
    // without keys and auto-key off the still outline changes
    expect(setPathAt(m.path, 10, b, false).keys.length).toBe(0);
  });

  it('refuses a key with a different point count', () => {
    const m = newShapeMask(a, 'Mask 1');
    expect(() => setPathAt(m.path, 3, splitSegment(a, 0, 0.5), true)).toThrow();
  });

  it('inserts and deletes points on every key', () => {
    let p = setPathAt(newShapeMask(a, 'M').path, 10, b, true, 'linear', 0);
    p = insertPoint(p, 0, 0.5);
    expect(p.keys.every(k => k.v.points.length === 5)).toBe(true);
    expect(p.keys[0]!.v.points[1]).toEqual([50, 0]);
    expect(p.keys[1]!.v.points[1]).toEqual([100, 0]);
    p = deletePoint(p, 1);
    expect(p.keys.every(k => k.v.points.length === 4)).toBe(true);
    // never fewer than three
    let q = p; for (let i = 0; i < 5; i++) q = deletePoint(q, 0);
    expect(q.value.points.length).toBe(3);
  });

  it('keys and unkeys', () => {
    const m = newShapeMask(a, 'M');
    const k = keyPathAt(m.path, 4);
    expect(k.keys.map(x => x.f)).toEqual([4]);
    expect(removePathKey(k, 4)).toEqual({ value: a, keys: [] });
  });

  it('writes number settings the same way', () => {
    const p = setNumberAt({ value: 0, keys: [] }, 6, 20, false);
    expect(p).toEqual({ value: 20, keys: [] });
    const k = setNumberAt({ value: 0, keys: [] }, 6, 20, true, 'linear', 0);
    expect(k.keys.map(x => [x.f, x.v])).toEqual([[0, 0], [6, 20]]);
  });
});

describe('shape mask values and files', () => {
  it('lists only visible masks, clamped, and keys their look', () => {
    const m = newShapeMask(rectPath(0, 0, 10, 10), 'Mask 1');
    m.feather = { value: 9999, keys: [] };
    const hidden = { ...newShapeMask(rectPath(0, 0, 5, 5), 'Mask 2'), visible: false };
    const now = masksAt([m, hidden], 0);
    expect(now.length).toBe(1);
    expect(now[0]!.feather).toBe(500);
    expect(masksKey(undefined, 0)).toBe('');
    const k1 = masksKey([m], 0);
    m.path.value = translatePath(m.path.value, 1, 0);
    expect(masksKey([m], 0)).not.toBe(k1);
  });

  it('names masks', () => {
    expect(nextMaskName(undefined)).toBe('Mask 1');
    expect(nextMaskName([newShapeMask(rectPath(0, 0, 1, 1), 'Mask 1')])).toBe('Mask 2');
  });

  it('round-trips through JSON and refuses bad input', () => {
    const m = newShapeMask(ellipsePath(10, 10, 5, 5), 'Mask 1', 'subtract');
    m.path = setPathAt(m.path, 8, translatePath(m.path.value, 3, 0), true, 'easeInOut', 0);
    m.opacity = setNumberAt(m.opacity, 8, 40, true, 'linear', 0);
    const read = readShapeMasks(JSON.parse(JSON.stringify([m])));
    expect(read).toEqual([m]);
    expect(readShapeMasks(undefined)).toBeUndefined();
    expect(readShapeMasks([])).toBeUndefined();
    const bad = (patch: (x: Record<string, unknown>) => void) => { const x = JSON.parse(JSON.stringify(m)); patch(x); return () => readShapeMasks([x]); };
    expect(bad(x => { x.mode = 'lighten'; })).toThrow();
    expect(bad(x => { (x.path as { value: MaskPath }).value.points.length = 2; })).toThrow();
    expect(bad(x => { (x.path as { value: MaskPath }).value.points[0] = [NaN, 0]; })).toThrow();
    expect(bad(x => { (x.path as { keys: { v: MaskPath }[] }).keys[1]!.v = rectPath(0, 0, 1, 1); (x.path as { keys: { v: MaskPath }[] }).keys[1]!.v.points.push([1, 1]); (x.path as { keys: { v: MaskPath }[] }).keys[1]!.v.inH.push([0, 0]); (x.path as { keys: { v: MaskPath }[] }).keys[1]!.v.outH.push([0, 0]); })).toThrow();
    expect(bad(x => { x.id = 'a b'; })).toThrow();
    expect(() => readShapeMasks([m, m])).toThrow();
    expect(() => readShapeMasks(Array.from({ length: 9 }, () => ({ ...m, id: Math.random().toString(36).slice(2) })))).toThrow();
  });
});

describe('shape masks in project files', () => {
  const file = (layer: Record<string, unknown>, schema = SCHEMA) => ({ format: '2dope', schema, canvas: { width: 64, height: 64 }, main: 'c1', comps: { c1: { name: 'Shot', width: 64, height: 64, fps: 12, duration: null, background: null, folder: null, layers: [layer] } }, folders: {}, drawings: { d1: { num: 1 } } });
  const make = () => {
    const c = newComp('c1', 'Shot', 64, 64, 12);
    const l = drawingsLayer('l1', 'Art', [{ drawing: 'd1', length: 4 }], 64, 64);
    c.layers.push(l);
    return { c, l };
  };

  it('writes format 19 only when a layer has shape masks, and reads them back', () => {
    const { c, l } = make();
    expect(minimumDrawingSchema({}, { c1: compFile(c) })).toBeLessThan(19);
    expect('shapeMasks' in compFile(c).layers[0]!).toBe(false);
    l.shapeMasks = [newShapeMask(ellipsePath(32, 32, 20, 10), 'Mask 1', 'subtract')];
    const written = compFile(c);
    expect(minimumDrawingSchema({}, { c1: written })).toBe(19);
    const checked = validateProjectFile(JSON.parse(JSON.stringify(file(written.layers[0] as unknown as Record<string, unknown>))));
    expect(compsFromFile(checked).get('c1')!.layers[0]!.shapeMasks).toEqual(l.shapeMasks);
  });

  it('refuses bad masks and masks on layers without artwork', () => {
    const { c, l } = make();
    l.shapeMasks = [newShapeMask(rectPath(0, 0, 10, 10), 'Mask 1')];
    const layer = JSON.parse(JSON.stringify(compFile(c).layers[0]));
    layer.shapeMasks[0].mode = 'difference';
    expect(() => validateProjectFile(file(layer))).toThrow();
    const ok = JSON.parse(JSON.stringify(compFile(c).layers[0]));
    expect(() => validateProjectFile(file({ ...ok, kind: 'null', exposures: undefined }))).toThrow();
  });

  it('opens older files unchanged and refuses newer ones', () => {
    const { c } = make();
    const old = validateProjectFile(file(JSON.parse(JSON.stringify(compFile(c).layers[0])), 18));
    expect(old.schema).toBe(SCHEMA);
    expect(SCHEMA).toBeGreaterThanOrEqual(19);
    expect(() => validateProjectFile(file(JSON.parse(JSON.stringify(compFile(c).layers[0])), SCHEMA + 1))).toThrow(/newer version/);
  });
});
