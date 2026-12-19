import { describe, expect, it } from 'vitest';
import { drawingsLayer, newComp, paintLayerForCaption, type Comp, type DrawingsLayer } from './comp';
import { defaultCaption } from '../lettering/spec';

const layer = (id: string): DrawingsLayer => drawingsLayer(id, id, [{ drawing: `d-${id}`, length: 24 }], 100, 100, 100, 100);
function setup(...ids: string[]): { c: Comp; comps: Map<string, Comp> } {
  const c = newComp('c1', 'Shot', 100, 100, 24);
  c.layers = ids.map(layer);
  for (const l of c.layers as DrawingsLayer[]) if (l.id.startsWith('cap')) l.caption = defaultCaption(50, 50, 'speech');
  return { c, comps: new Map([[c.id, c]]) };
}

describe('paint while a caption is selected', () => {
  it('goes to the drawing layer under the caption, past other captions', () => {
    const { c, comps } = setup('top', 'cap1', 'cap2', 'art');
    expect(paintLayerForCaption(c, 'cap1', 0, comps)?.id).toBe('art');
  });
  it('looks above when nothing is below', () => {
    const { c, comps } = setup('art', 'cap1');
    expect(paintLayerForCaption(c, 'cap1', 0, comps)?.id).toBe('art');
  });
  it('skips locked, hidden, guide and out-of-time layers', () => {
    const { c, comps } = setup('cap1', 'locked', 'hidden', 'guide', 'later');
    const [, locked, hidden, guide, later] = c.layers as DrawingsLayer[];
    locked!.locked = true; hidden!.visible = false; guide!.guide = true; later!.start = later!.in = 48;
    expect(paintLayerForCaption(c, 'cap1', 0, comps)).toBeNull();
    expect(paintLayerForCaption(c, 'cap1', 48, comps)?.id).toBe('later');
  });
});
