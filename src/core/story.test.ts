import { describe, expect, it } from 'vitest';
import { copyStoryPanels, identifyPanels, migrateStoryComp, storyShots } from './story';
import { normalize, repeatCycle, exposeAt, type Exposure } from './timeline';
import { drawingsLayer, newComp } from './comp';
import { soundStart, type SoundClip } from './audio';
import { compFile, compsFromFile, minimumDrawingSchema, SCHEMA, validateProjectFile } from '../io/schema';

const ids = () => { let i = 0; return () => `test-${++i}`; };
describe('story panel identity', () => {
  it('keeps existing identities, repairs repeats and separates non-contiguous shot fragments', () => {
    const original: Exposure[] = [{ drawing: 'd1', length: 12, panelId: 'p1', shotId: 's1' }, { drawing: 'd1', length: 12, panelId: 'p2', shotId: 's1' }];
    expect(identifyPanels(original)).toBe(original);
    const repeated = identifyPanels(repeatCycle(original, [0, 1], 1).ex, ids());
    expect(new Set(repeated.map(e => e.panelId)).size).toBe(4);
    const separated = identifyPanels([original[0]!, { drawing: 'd2', length: 1 }, original[1]!], ids());
    expect(separated[0]!.shotId).toBe('s1'); expect(separated[2]!.shotId).not.toBe('s1');
    expect(separated[2]!.panelId).toBe('p2');
  });
  it('copies complete text with new panel and shot identity, preserving internal grouping', () => {
    const source: Exposure[] = [{ drawing: 'd1', length: 12, panelId: 'p1', shotId: 's1', shotName: 'Door', dialogue: 'Sam: Hello', action: 'Knock', slug: 'Beat', note: 'Review', shot: 'Sc 1', camera: 'CU' }, { drawing: 'd2', length: 8, panelId: 'p2', shotId: 's1' }];
    const copy = copyStoryPanels(source, ['d3', 'd4'], ids());
    expect(copy[0]).toMatchObject({ drawing: 'd3', dialogue: 'Sam: Hello', action: 'Knock', slug: 'Beat', note: 'Review', camera: 'CU', shot: 'Sc 1', shotName: 'Door' });
    expect(copy[0]!.panelId).not.toBe('p1'); expect(copy[0]!.shotId).not.toBe('s1'); expect(copy[1]!.shotId).toBe(copy[0]!.shotId);
    expect(storyShots(copy)).toEqual([{ id: copy[0]!.shotId, name: 'Door', start: 0, end: 1, frames: 20 }]);
  });
  it('does not merge distinct panels that share artwork, and keeps split artwork in its shot', () => {
    const ex = [{ drawing: 'd1', length: 4, panelId: 'p1', shotId: 's1', note: 'First' }, { drawing: 'd1', length: 4, panelId: 'p2', note: 'Second' }];
    expect(normalize(ex)).toBe(ex);
    const split = identifyPanels(exposeAt(ex, 2, 'd2'), ids());
    expect(split).toHaveLength(3); expect(split[0]!.panelId).toBe('p1'); expect(split[1]!.panelId).not.toBe('p1'); expect(split[1]!.shotId).toBe('s1');
    expect(normalize([{ drawing: 'd1', length: 1 }, { drawing: 'd1', length: 2 }])).toEqual([{ drawing: 'd1', length: 3 }]);
  });
  it('migrates occurrence audio links once and follows identity through repeats, moves and deletion', () => {
    const comp = newComp('c1', 'Board', 320, 180, 12);
    const board = drawingsLayer('L1', 'Board', [{ drawing: 'd1', length: 12 }, { drawing: 'd1', length: 12 }], 320, 180); board.guide = true; comp.layers.push(board);
    const clip: SoundClip = { id: 'a1', asset: 's1', name: 'Voice', start: 12, trimIn: 0, trimOut: 1, gain: 1, muted: false, link: { layer: 'L1', drawing: 'd1', occurrence: 1, offset: 2 } }; comp.audio = [clip];
    migrateStoryComp(comp); const id = clip.link!.panelId;
    expect(id).toBe('legacy-2'); expect(soundStart(clip, comp)).toBe(14);
    const kept = board.exposures[1]!; board.exposures.unshift({ drawing: 'd1', length: 5, panelId: 'inserted' });
    migrateStoryComp(comp); expect(clip.link!.panelId).toBe(id); expect(soundStart(clip, comp)).toBe(19);
    board.exposures = [kept, ...board.exposures.filter(e => e !== kept)]; expect(soundStart(clip, comp)).toBe(2);
    board.exposures = board.exposures.filter(e => e !== kept); expect(soundStart(clip, comp)).toBeNull();
    board.exposures.unshift(kept); expect(soundStart(clip, comp)).toBe(2);
  });
  it('validates and round-trips identity/group metadata; only story files need schema 20', () => {
    const c = newComp('c1', 'Story', 320, 180, 12), b = drawingsLayer('L1', 'Board', [{ drawing: 'd1', length: 24, panelId: 'p1', shotId: 's1', shotName: 'Door' }], 320, 180); b.guide = true; c.layers.push(b);
    const raw = { format: '2dope', schema: SCHEMA, canvas: { width: 320, height: 180 }, main: 'c1', comps: { c1: compFile(c) }, folders: {}, drawings: { d1: { num: 1 } } };
    const file = validateProjectFile(raw); expect(compFile(compsFromFile(file).get('c1')!).layers[0]!.exposures).toEqual(b.exposures);
    expect(minimumDrawingSchema(file.drawings, file.comps)).toBe(20);
    const bad = structuredClone(raw); bad.comps.c1.layers[0]!.exposures![0]!.panelId = '../bad'; expect(() => validateProjectFile(bad)).toThrow(/panelId/);
    const plain = newComp('plain', 'Plain', 320, 180, 12); plain.layers.push(drawingsLayer('L2', 'Art', [{ drawing: 'd1', length: 2 }], 320, 180));
    expect(minimumDrawingSchema(file.drawings, { plain: compFile(plain) })).toBe(3);
    const legacy = structuredClone(raw); legacy.schema = 19; delete legacy.comps.c1.layers[0]!.exposures![0]!.panelId;
    const a = compsFromFile(validateProjectFile(legacy)), z = compsFromFile(validateProjectFile(legacy));
    expect(compFile(a.get('c1')!).layers[0]!.exposures).toEqual(compFile(z.get('c1')!).layers[0]!.exposures);
  });
});
