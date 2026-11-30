import { describe, expect, it } from 'vitest';
import { markerName, rippleMarkers, withMarker } from './markers';
import { newComp } from './comp';
import { compFile, compsFromFile, SCHEMA, validateProjectFile } from '../io/schema';

const list = [{ frame: 2, name: 'a' }, { frame: 6, name: 'b' }, { frame: 8, name: 'c' }];

describe('markers', () => {
  it('adds in frame order, renames and removes without touching the input', () => {
    expect(withMarker(list, 4, ' new ')).toEqual([list[0], { frame: 4, name: 'new' }, list[1], list[2]]);
    expect(withMarker(list, 6, 'B')[1]).toEqual({ frame: 6, name: 'B' });
    expect(withMarker(list, 6, null)).toEqual([list[0], list[2]]);
    expect(list).toHaveLength(3);
    expect(markerName('   ')).toBe('Marker');
    expect(markerName('x'.repeat(60))).toHaveLength(40);
  });
  it('follows inserted frames from the edit point on', () => {
    expect(rippleMarkers(list, 6, 3).map((m) => m.frame)).toEqual([2, 9, 11]);
  });
  it('gathers removed frames on the edit point and keeps both names', () => {
    expect(rippleMarkers(list, 5, -3)).toEqual([list[0], { frame: 5, name: 'b / c' }]);
  });
  it('returns the same list when nothing moves', () => {
    expect(rippleMarkers(list, 9, 4)).toBe(list);
    expect(rippleMarkers(list, 0, 0)).toBe(list);
  });
});

describe('markers in project files', () => {
  const file = (markers: unknown) => {
    const c = newComp('c1', 'Shot', 64, 64, 12);
    return { format: '2dope', schema: SCHEMA, canvas: { width: 64, height: 64 }, main: 'c1', comps: { c1: { ...compFile(c), markers } }, folders: {}, drawings: {} };
  };
  it('round trips through save and open', () => {
    const checked = validateProjectFile(file([{ frame: 8, name: 'late' }, { frame: 1, name: 'early' }]));
    const comp = compsFromFile(checked).get('c1')!;
    expect(comp.markers).toEqual([{ frame: 1, name: 'early' }, { frame: 8, name: 'late' }]);
    expect(compFile(comp).markers).toEqual(comp.markers);
  });
  it('leaves projects without markers as they were', () => {
    expect('markers' in compFile(newComp('c1', 'Shot', 64, 64, 12))).toBe(false);
    expect('markers' in validateProjectFile(file(undefined)).comps.c1!).toBe(false);
  });
  it('refuses broken markers', () => {
    for (const bad of ['no', [{ frame: -1, name: 'x' }], [{ frame: 1.5, name: 'x' }], [{ frame: 1 }], [{ frame: 1, name: 'x' }, { frame: 1, name: 'y' }]]) {
      expect(() => validateProjectFile(file(bad))).toThrow();
    }
  });
});
