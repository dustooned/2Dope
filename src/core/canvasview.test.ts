import { describe, expect, it } from 'vitest';
import { ACTION_SAFE, DEFAULT_CANVAS_VIEW, overviewEntries, overviewPage, readCanvasView, safeRect, TITLE_SAFE } from './canvasview';

describe('canvas view options', () => {
  it('reads stored preferences, falling back to defaults', () => {
    expect(readCanvasView(null)).toEqual(DEFAULT_CANVAS_VIEW);
    expect(readCanvasView('yes')).toEqual(DEFAULT_CANVAS_VIEW);
    expect(readCanvasView({ overscan: true, safeAreas: 'on', centre: 1, overview: true, extra: true }))
      .toEqual({ transparency: false, overscan: true, safeAreas: false, centre: false, overview: true, scrubWheel: false });
  });

  it('places action-safe (90%) and title-safe (80%) frames in the middle', () => {
    expect(safeRect(1920, 1080, ACTION_SAFE)).toEqual({ x: 96, y: 54, w: 1728, h: 972 });
    expect(safeRect(1920, 1080, TITLE_SAFE)).toEqual({ x: 192, y: 108, w: 1536, h: 864 });
    expect(safeRect(100, 50, 2)).toEqual({ x: 0, y: 0, w: 100, h: 50 });
  });

  it('lists the drawings around the current one', () => {
    const ex = ['a', 'b', 'c', 'd', 'e', 'f'].map((drawing, i) => ({ drawing, length: i + 1 }));
    // starts: a0 b1 c3 d6 e10 f15
    const mid = overviewEntries(ex, 7);
    expect(mid.map((e) => e.drawing)).toEqual(['b', 'c', 'd', 'e', 'f']);
    expect(mid.find((e) => e.current)).toMatchObject({ drawing: 'd', start: 6, length: 4 });
    expect(overviewEntries(ex, 0, 1).map((e) => e.drawing)).toEqual(['a', 'b']);
    // past the end or before the start: the nearest drawing is current
    expect(overviewEntries(ex, 99, 1).filter((e) => e.current).map((e) => e.drawing)).toEqual(['f']);
    expect(overviewEntries(ex, -3, 0).map((e) => e.drawing)).toEqual(['a']);
    expect(overviewEntries([], 0)).toEqual([]);
  });

  it('pages the overview: a full window centred on the current drawing, moved by the arrows', () => {
    const ex = 'abcdefghijkl'.split('').map((drawing) => ({ drawing, length: 2 }));
    const names = (p: ReturnType<typeof overviewPage>) => p.entries.map((e) => e.drawing).join('');
    expect(names(overviewPage(ex, 12))).toBe('efghi'); // current g, centred
    expect(overviewPage(ex, 12)).toMatchObject({ first: 4, total: 12, canBack: true, canForward: true });
    // full at either end
    expect(names(overviewPage(ex, 0))).toBe('abcde');
    expect(overviewPage(ex, 0).canBack).toBe(false);
    expect(names(overviewPage(ex, 23))).toBe('hijkl');
    expect(overviewPage(ex, 23).canForward).toBe(false);
    // arrows move by a page, clamped; the current drawing may scroll out of view
    expect(names(overviewPage(ex, 12, 5, 5))).toBe('hijkl');
    expect(names(overviewPage(ex, 12, 5, -5))).toBe('abcde');
    expect(names(overviewPage(ex, 12, 5, -99))).toBe('abcde');
    expect(names(overviewPage(ex.slice(0, 3), 2))).toBe('abc');
    expect(overviewPage(ex.slice(0, 3), 2)).toMatchObject({ canBack: false, canForward: false });
    expect(overviewPage([], 0)).toMatchObject({ entries: [], total: 0, canBack: false, canForward: false });
  });
});
