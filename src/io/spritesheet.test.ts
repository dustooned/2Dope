import { describe, expect, it } from 'vitest';
import { newComp } from '../core/comp';
import type { Project } from '../core/project';
import { planSpriteSheet, spriteManifest, clipManifest, type SpriteOptions } from './spritesheet';
const opts: SpriteOptions = { name: 'walk', range: 'all', start: 0, end: 8, columns: 4, pivot: 'bottom-center', loop: true };
function project() {
  const comp = newComp('main', 'Walk', 64, 64, 12); comp.duration = 8;
  return { comp, comps: new Map([[comp.id, comp]]), main: comp.id, activeComp: comp.id, width: 64, height: 64, drawings: new Map() } as Project;
}
describe('sprite sheet planning', () => {
  it('plans one named frame clip with stable filenames, inclusive range and engine timing',()=>{
    const p=planSpriteSheet(project(),{...opts,delivery:'frames',range:'explicit',start:2,end:5,loop:false},false),m=clipManifest(p);
    expect([p.width,p.height]).toEqual([64,64]);
    expect(m).toMatchObject({clip:'walk',fps:12,timeBetweenFrames:1/12,loop:false,sourceRange:{start:3,end:5},pivot:{x:32,y:64}});
    expect(m.frames.map(f=>f.file)).toEqual(['frames/walk-00001.png','frames/walk-00002.png','frames/walk-00003.png']);
    expect(m.frames.map(f=>f.sourceFrame)).toEqual([3,4,5]);
  });
  it('does not require a sheet-sized surface for frames but caps retained PNGs',()=>{
    const p=project();p.comp.duration=200;
    expect(()=>planSpriteSheet(p,{...opts,columns:1},false)).toThrow();
    expect(planSpriteSheet(p,{...opts,delivery:'frames'},false).frames).toBe(200);
    expect(()=>planSpriteSheet(p,{...opts,delivery:'frames'},true,1024)).toThrow();
  });
  it('keeps all eight ticks and a common bottom-center pivot at native size', () => {
    const p = planSpriteSheet(project(), opts, false), m = spriteManifest(p);
    expect([p.width, p.height, p.columns, p.rows]).toEqual([256, 128, 4, 2]);
    expect(m).toMatchObject({ format: '2dope-sprite-sheet', version: 1, clip: 'walk', fps: 12, loop: true, sourceRange: { start: 1, end: 8 }, pivot: { x: 32, y: 64 } });
    expect(m.frames.map(f => f.sourceFrame)).toEqual([1,2,3,4,5,6,7,8]);
    expect(m.frames.every(f => f.ticks === 1)).toBe(true);
  });
  it('resolves playback and explicit ranges with documented endpoints', () => {
    const p = project(); p.comp.playbackRange = { start: 2, end: 7 };
    expect(spriteManifest(planSpriteSheet(p, { ...opts, range: 'playback' }, true)).sourceRange).toMatchObject({ start: 3, end: 7 });
    const m = spriteManifest(planSpriteSheet(p, { ...opts, range: 'explicit', start: 1, end: 5, pivot: 'center', loop: false }, false));
    expect(m).toMatchObject({ sourceRange: { start: 2, end: 5 }, loop: false, pivot: { x: 32, y: 32 } });
    expect(m.frames.map(f => f.sourceFrame)).toEqual([2,3,4,5]);
  });
  it('rejects invalid and oversized allocations before rendering', () => {
    for (const patch of [{ columns: 0 }, { columns: 1.5 }, { columns: 257 }, { name: '' }, { range: 'explicit', start: 7, end: 7 }, { range: 'explicit', start: -1, end: 4 }, { range: 'explicit', start: 0, end: 9 }]) {
      expect(() => planSpriteSheet(project(), { ...opts, ...patch } as SpriteOptions, false)).toThrow();
    }
    const p = project(); p.comp.width = 2048;
    expect(() => planSpriteSheet(p, opts, true)).toThrow('device limit');
    expect(() => planSpriteSheet(project(), opts, false, 1024)).toThrow('device limit');
  });
});
