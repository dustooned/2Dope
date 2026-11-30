import { describe, expect, it } from 'vitest';
import { CompEditor } from '../compedit';
import type { App } from '../app';
import { compFile, compsFromFile, minimumDrawingSchema, SCHEMA, validateProjectFile } from '../io/schema';
import { setKey, staticProp, valueAt, type Vec2 } from './anim';
import { cameraLayer, compLength, drawingsLayer, frameContent, newComp, nullLayer, setParent, worldMatrix, type Comp, type Layer } from './comp';
import { newEffect } from './effects';
import { History } from './history';
import { defaultDepths, depthSource, parallaxController, parallaxOffset, speedForDepth, spreadDepths } from './parallax';
import { rippleComp } from './ripple';

/** A three-layer shot (top first: fg, mid, bg) and the few parts of the App the editor uses. */
function rig() {
  const comp = newComp('c1', 'Shot', 400, 300, 12);
  for (const [id, name] of [['fg', 'Foreground'], ['mid', 'Middle'], ['bg', 'Background']] as const) comp.layers.push(drawingsLayer(id, name, [{ drawing: `d${id}`, length: 24 }], 400, 300));
  const comps = new Map<string, Comp>([[comp.id, comp]]);
  let n = 0;
  const project = {
    comps, drawings: new Map(), main: 'c1', activeComp: 'c1', activeLayer: 'fg', width: 400, height: 300,
    get comp() { return comps.get(this.activeComp)!; },
    newId: (p: string) => `${p}${++n}`,
  };
  const notices: string[] = [];
  const app = {
    project, frame: 0, history: new History(), playing: false, strokeActive: false,
    requestRender() {}, onFrameChange() {}, onDocChanged() {}, onCompChange() {}, focusLayer() {},
    onNotice: (m: string) => { notices.push(m); },
    get compEnd() { return Math.max(1, compLength(project.comp, comps)); },
  };
  const ed = new CompEditor(app as unknown as App);
  const layer = (id: string) => ed.layer(id)!;
  const control = () => parallaxController(ed.comp)!;
  /** Where a layer's origin lands, in comp pixels. */
  const x = (id: string, f = app.frame) => worldMatrix(ed.comp, layer(id), f)[4];
  const y = (id: string, f = app.frame) => worldMatrix(ed.comp, layer(id), f)[5];
  const xs = (f?: number) => ['fg', 'mid', 'bg'].map((id) => x(id, f));
  const depths = () => ['fg', 'mid', 'bg'].map((id) => layer(id).depth);
  return { app, ed, comps, layer, control, x, y, xs, depths, notices };
}

/** Join all three and key Pan X from 0 (frame 0) to 180 (frame 12). */
function panned() {
  const r = rig();
  r.ed.setParallax(['fg', 'mid', 'bg']);
  const id = r.control().id;
  r.ed.toggleKey(id, 'par:panX');
  r.app.frame = 12;
  r.ed.setValue(id, 'par:panX', 180);
  return r;
}

/** Join all three with a still pan. */
function still(panX = 180, panY = 0) {
  const r = rig();
  r.ed.setParallax(['fg', 'mid', 'bg']);
  if (panX) r.ed.setValue(r.control().id, 'par:panX', panX);
  if (panY) r.ed.setValue(r.control().id, 'par:panY', panY);
  return r;
}

const close = (got: number[], want: number[], digits = 6) => want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, digits));

describe('parallax depth', () => {
  it('moves depths 0, 0.25 and 1 by 180, 90 and 36 px, keyed along the way', () => {
    const r = panned();
    expect(r.depths()).toEqual([0, 0.25, 1]);
    close(r.xs(), [-180, -90, -36]);
    close(r.xs(6), [-90, -45, -18]);
    expect(r.x('fg', 0)).toBe(0);
    expect(defaultDepths(1)).toEqual([0.25]);
    expect(defaultDepths(4)).toEqual([0, 0.25, 0.25, 1]);
  });

  it('gives a depth in between its own speed: 0.1 moves 128.57 px, 0.5 moves 60', () => {
    const r = panned();
    r.ed.setParallax(['mid'], 0.1);
    expect(r.x('mid')).toBeCloseTo(-128.571428, 5);
    r.ed.setParallax(['mid'], 0.5);
    expect(r.x('mid')).toBeCloseTo(-60, 9);
    expect([0, 0.25, 0.75, 1].map(speedForDepth)).toEqual([1, 0.5, 0.25, 0.2]);
  });

  it('halves every shift at 50% Strength', () => {
    const r = panned();
    r.ed.setValue(r.control().id, 'par:strength', 50);
    close(r.xs(), [-90, -45, -18]);
  });

  it('pans up and down too: Pan Y 100 lifts them 100, 50 and 20 px', () => {
    const r = still(0, 100);
    close(['fg', 'mid', 'bg'].map((id) => r.y(id)), [-100, -50, -20]);
    close(r.xs(), [0, 0, 0]);
  });

  it('is exactly the layers’ own motion at pan 0 or Strength 0, whatever the depths', () => {
    const r = rig();
    r.layer('mid').transform.position = setKey(setKey(staticProp<Vec2>([200, 150]), 0, [200, 150]), 12, [260, 130]);
    const before = structuredClone(r.layer('mid').transform);
    const frames = [0, 5, 12, 23];
    const own = () => r.ed.comp.layers.filter((l) => l.kind === 'drawings').map((l) => frames.map((f) => worldMatrix(r.ed.comp, l, f)));
    const plain = own();
    r.ed.setParallax(['fg', 'mid', 'bg']);
    r.ed.setParallax(['fg'], 1.7);
    expect(own()).toEqual(plain);
    r.ed.setValue(r.control().id, 'par:panX', 500);
    r.ed.setValue(r.control().id, 'par:panY', -300);
    r.ed.setValue(r.control().id, 'par:strength', 0);
    expect(own()).toEqual(plain);
    // the layer's own keys are never rewritten
    expect(r.layer('mid').transform).toEqual(before);
  });

  it('keeps depths between 0 and 2', () => {
    const r = panned();
    r.ed.setParallax(['mid'], 9);
    expect(r.layer('mid').depth).toBe(2);
    r.ed.setParallax(['mid'], -1);
    expect(r.layer('mid').depth).toBe(0);
  });

  it('stops moving a removed layer, and Undo and Redo bring it back', () => {
    const r = panned();
    r.ed.setParallax(['mid'], null);
    expect(r.layer('mid').depth).toBeUndefined();
    close(r.xs(), [-180, 0, -36]);
    r.app.history.undo();
    expect(r.x('mid')).toBeCloseTo(-90);
    r.app.history.redo();
    expect(r.x('mid')).toBe(0);
    expect(r.ed.removeParallax()).toBe(true);
    expect(parallaxController(r.ed.comp)).toBeUndefined();
    expect(r.ed.comp.layers.some((l) => l.depth !== undefined)).toBe(false);
    r.app.history.undo();
    expect(r.x('fg')).toBe(-180);
  });

  it('adds the control and its depths as one undo step, and drags a depth as one', () => {
    const r = rig();
    r.ed.setParallax(['fg', 'bg']);
    expect(r.ed.comp.layers).toHaveLength(4);
    r.app.history.undo();
    expect(r.ed.comp.layers).toHaveLength(3);
    expect(r.ed.comp.layers.some((l) => l.depth !== undefined)).toBe(false);
    expect(r.app.history.canUndo).toBe(false);
    r.ed.setParallax(['mid'], 0.25);
    r.ed.scrubStart();
    r.ed.scrubParallaxDepth('mid', 0.4);
    r.ed.scrubParallaxDepth('mid', 0.7);
    r.ed.scrubEnd('Parallax depth');
    expect(r.layer('mid').depth).toBe(0.7);
    r.app.history.undo();
    expect(r.layer('mid').depth).toBe(0.25);
  });

  it('turns off while the control is hidden', () => {
    const r = panned();
    r.ed.setFlag(r.control().id, 'visible', false);
    expect(r.x('fg')).toBe(0);
  });

  it('applies once through parents: a child moves with its parent, or at its own depth', () => {
    const r = panned(), c = r.ed.comp;
    r.ed.setParallax(['mid', 'bg'], null);
    setParent(c, r.layer('mid'), 'fg', 0);
    expect(r.x('mid')).toBe(r.x('fg'));
    expect(depthSource(c, r.layer('mid'))).toMatchObject({ via: 'parent', depth: 0 });
    r.ed.setParallax(['mid'], 1);
    expect(r.x('mid')).toBeCloseTo(-36);
    const rigNull = nullLayer('N', 'Rig', r.ed.comp);
    r.ed.comp.layers.push(rigNull);
    r.layer('bg').parent = 'N';
    rigNull.parent = 'fg';
    expect(parallaxOffset(r.ed.comp, r.layer('bg'), 12)).toEqual([-180, 0]);
  });

  it('keeps re-parenting free of the shift, so no parallax is written into keys', () => {
    const r = panned(), before = [...r.layer('bg').transform.position.value];
    r.ed.setParentOf('bg', 'fg');
    expect(r.layer('bg').transform.position.value).toEqual(before);
  });

  it('keeps clipped and linked art together', () => {
    const r = panned();
    r.ed.setParallax(['fg', 'mid', 'bg'], null);
    const [fg, mid] = r.ed.comp.layers.filter((l) => l.kind === 'drawings');
    (fg as Extract<Layer, { kind: 'drawings' }>).clip = true;
    r.ed.setParallax([mid!.id], 0);
    expect(r.x(fg!.id)).toBe(-180);
    mid!.cel = 'g';
    r.layer('bg').cel = 'g';
    r.ed.setParallax(['bg'], 1);
    close([r.x('mid'), r.x('bg')], [-36, -36]);
    r.ed.setParallax(['bg'], null);
    expect([r.x('mid'), r.x('bg')]).toEqual([0, 0]);
  });

  it('never moves or gives a depth to locked, camera, adjustment, board or notes layers', () => {
    const r = rig(), c = r.ed.comp;
    const cam = cameraLayer('cam', c), board = drawingsLayer('board', 'Board', [{ drawing: 'x', length: 24 }], 400, 300), notes = drawingsLayer('notes', 'Notes', [{ drawing: 'y', length: 24 }], 400, 300);
    board.guide = true;
    notes.guide = true;
    notes.notes = true;
    c.layers.push(cam, board, notes);
    r.layer('bg').locked = true;
    r.layer('mid').adjust = true;
    const ids = ['bg', 'mid', 'cam', 'board', 'notes'];
    expect(r.ed.setParallax(ids)).toBe(false);
    expect(parallaxController(r.ed.comp)).toBeUndefined();
    r.ed.setParallax(['fg', ...ids]);
    r.ed.setValue(r.control().id, 'par:panX', 180);
    for (const id of ids) {
      expect(r.layer(id).depth).toBeUndefined();
      expect(parallaxOffset(r.ed.comp, r.layer(id), 0)).toEqual([0, 0]);
    }
  });

  it('changes what a frame is, so exports do not reuse a picture across the pan', () => {
    const r = panned();
    const key = (f: number) => frameContent(r.comps, r.ed.comp, f).key;
    expect(key(0)).not.toBe(key(6));
    r.ed.setValue(r.control().id, 'par:strength', 0);
    expect(key(0)).toBe(key(6));
  });

  it('keeps strength in range and ripples every control key with the timeline', () => {
    const r = panned();
    r.ed.setValue(r.control().id, 'par:strength', 900);
    expect(valueAt(r.control().parallax!.strength, 12)).toBe(200);
    r.ed.toggleKey(r.control().id, 'par:panY');
    const out = rippleComp(r.ed.comp, r.comps, null, 4, 2);
    const moved = out.layers.find((l) => l.kind === 'null' && l.parallax) as Extract<Layer, { kind: 'null' }>;
    expect(moved.parallax!.panX.keys.map((k) => k.f)).toEqual([0, 14]);
    expect(moved.parallax!.panY.keys.map((k) => k.f)).toEqual([0, 14]);
  });
});

describe('spreading depths', () => {
  const two = () => {
    const r = panned();
    r.ed.setParallax(['fg'], 0.2);
    r.ed.setParallax(['mid'], 0.6);
    r.ed.select('fg');
    r.ed.select('mid', true);
    return r;
  };

  it('+ takes 0.2 and 0.6 to 0.17 and 0.63; Flat makes both 0.4; − closes in; one undo each', () => {
    const r = two();
    expect(r.ed.spreadParallax('apart')).toBe(true);
    expect([r.layer('fg').depth, r.layer('mid').depth]).toEqual([0.17, 0.63]);
    expect(r.layer('bg').depth).toBe(1);
    r.app.history.undo();
    expect([r.layer('fg').depth, r.layer('mid').depth]).toEqual([0.2, 0.6]);
    r.ed.spreadParallax('flat');
    expect([r.layer('fg').depth, r.layer('mid').depth]).toEqual([0.4, 0.4]);
    r.app.history.undo();
    r.ed.spreadParallax('closer');
    expect([r.layer('fg').depth, r.layer('mid').depth]).toEqual([0.23, 0.57]);
    expect(spreadDepths([0, 2], 'apart')).toEqual([0, 2]);
  });

  it('changes nothing with one layer selected, and says why', () => {
    const r = two(), step = r.app.history.peekUndo();
    r.ed.select('fg');
    expect(r.ed.spreadParallax('apart')).toBe(false);
    expect(r.layer('fg').depth).toBe(0.2);
    expect(r.app.history.peekUndo()).toBe(step);
    expect(r.notices.at(-1)).toContain('two or more');
  });

  it('says so when there is nothing left to do, and counts linked art once', () => {
    const r = two();
    r.ed.spreadParallax('flat');
    expect(r.ed.spreadParallax('apart')).toBe(false);
    expect(r.notices.at(-1)).toContain('different depths');
    r.layer('fg').cel = 'g';
    r.layer('mid').cel = 'g';
    expect(r.ed.spreadParallax('flat')).toBe(false);
    expect(r.notices.at(-1)).toContain('two or more');
  });
});

describe('Reset view', () => {
  it('puts both pans to 0 in one step and leaves Strength and depths', () => {
    const r = still(180, 60);
    r.ed.setValue(r.control().id, 'par:strength', 50);
    const pans = () => [r.control().parallax!.panX.value, r.control().parallax!.panY.value];
    expect(r.ed.resetParallaxView()).toBe(true);
    expect(pans()).toEqual([0, 0]);
    expect(r.control().parallax!.strength.value).toBe(50);
    expect(r.depths()).toEqual([0, 0.25, 1]);
    r.app.history.undo();
    expect(pans()).toEqual([180, 60]);
    r.ed.resetParallaxView();
    expect(r.ed.resetParallaxView()).toBe(false);
  });

  it('sets 0 at the playhead where the pan is keyed, keeping the other keys', () => {
    const r = panned();
    r.app.frame = 6;
    r.ed.resetParallaxView();
    expect(r.control().parallax!.panX.keys.map((k) => [k.f, k.v])).toEqual([[0, 0], [6, 0], [12, 180]]);
    expect(r.control().parallax!.panY.keys).toEqual([]);
  });
});

describe('Keep this look', () => {
  /** A shot with everything that has to hold still: parents, another depth, a camera and notes on a moving layer. */
  function busy() {
    const r = panned(), c = r.ed.comp;
    r.ed.setValue(r.control().id, 'par:panY', 70);
    const fg = r.layer('fg');
    fg.transform.rotation.value = 30;
    fg.transform.scale.value = [150, 60];
    const child = drawingsLayer('child', 'Child', [{ drawing: 'c', length: 24 }], 400, 300);
    child.parent = 'fg';
    child.depth = 1;
    child.transform.position = setKey(setKey(staticProp<Vec2>([10, 20]), 0, [10, 20]), 20, [60, 80]);
    const follower = drawingsLayer('follower', 'Follower', [{ drawing: 'e', length: 24 }], 400, 300);
    follower.parent = 'fg';
    const cam = cameraLayer('cam', c);
    cam.parent = 'mid';
    const note = drawingsLayer('note', 'Note', [{ drawing: 'f', length: 24 }], 400, 300);
    note.guide = true;
    note.notes = true;
    note.parent = 'bg';
    const onControl = drawingsLayer('rider', 'Rider', [{ drawing: 'g', length: 24 }], 400, 300);
    c.layers.push(child, follower, cam, note, onControl);
    setParent(c, onControl, r.control().id, 0);
    onControl.depth = 0.5;
    return r;
  }
  const picture = (r: ReturnType<typeof rig>) => r.ed.comp.layers.filter((l) => !(l.kind === 'null' && l.parallax)).map((l) => ({ id: l.id, m: worldMatrix(r.ed.comp, l, r.app.frame) }));

  it('looks the same either side, then Parallax is gone; Undo brings it all back', () => {
    const r = busy();
    r.app.frame = 7;
    const before = picture(r), layers = structuredClone(r.ed.comp.layers);
    expect(r.ed.parallaxBakePlan()).toMatchObject({ refusal: null, keyed: true, warnings: [] });
    expect(r.ed.bakeParallax()).toBe(true);
    expect(parallaxController(r.ed.comp)).toBeUndefined();
    expect(r.ed.comp.layers.some((l) => l.depth !== undefined)).toBe(false);
    for (const [i, p] of picture(r).entries()) {
      expect(p.id).toBe(before[i]!.id);
      close(p.m, before[i]!.m, 8);
    }
    // every Position key moved by the same amount, so the layer's own motion is kept
    const keys = r.layer('child').transform.position.keys;
    expect(keys[1]!.v[0] - keys[0]!.v[0]).toBeCloseTo(50, 8);
    expect(keys[1]!.v[1] - keys[0]!.v[1]).toBeCloseTo(60, 8);
    // a child that only travels with its parent is not moved a second time
    expect(r.layer('follower').transform.position).toEqual(layers.find((l) => l.id === 'follower')!.transform.position);
    expect(r.app.history.peekUndo()?.label).toBe('Keep this look');
    r.app.history.undo();
    expect(r.ed.comp.layers).toEqual(layers);
    r.app.history.redo();
    expect(parallaxController(r.ed.comp)).toBeUndefined();
  });

  it('freezes the pan of the playhead frame when the pan is keyed', () => {
    const r = panned();
    r.app.frame = 6;
    r.ed.bakeParallax();
    close(r.xs(0), [-90, -45, -18]);
    close(r.xs(12), [-90, -45, -18]);
  });

  it('only asks first when something is keyed', () => {
    expect(still().ed.parallaxBakePlan().keyed).toBe(false);
    expect(panned().ed.parallaxBakePlan().keyed).toBe(true);
  });

  it('refuses while a moving layer is locked, or when it cannot keep the look', () => {
    const r = panned();
    r.layer('mid').locked = true;
    expect(r.ed.bakeParallax()).toBe(false);
    expect(r.notices.at(-1)).toContain('Unlock “Middle”');
    expect(parallaxController(r.ed.comp)).toBeDefined();
    r.layer('mid').locked = false;
    r.ed.setFlag(r.control().id, 'visible', false);
    expect(r.ed.parallaxBakePlan().refusal).toContain('hidden');
    r.ed.setFlag(r.control().id, 'visible', true);
    r.layer('fg').transform.scale.value = [0, 100];
    const child = drawingsLayer('child', 'Child', [{ drawing: 'c', length: 24 }], 400, 300);
    child.parent = 'fg';
    child.depth = 1;
    r.ed.comp.layers.push(child);
    expect(r.ed.parallaxBakePlan().refusal).toContain('scaled to zero');
  });

  it('warns when motion blur was drawing the pan', () => {
    const r = panned();
    const mid = r.layer('mid') as Extract<Layer, { kind: 'drawings' }>;
    mid.effects = [newEffect('motionblur', 'b', 1)];
    expect(r.ed.parallaxBakePlan().warnings.join()).toContain('“Middle”');
    expect(still().ed.parallaxBakePlan().warnings).toEqual([]);
  });

  it('refuses where a group’s own Parallax would switch back on, from either side', () => {
    const r = panned();
    const made = r.ed.group(['fg', 'bg'])!;
    r.ed.setParallax([made], 0.25);
    const compId = (r.layer(made) as Extract<Layer, { kind: 'comp' }>).comp;
    const inner = r.comps.get(compId)!;
    inner.layers.unshift({ ...nullLayer('pc', 'Parallax', inner), parallax: { panX: staticProp(10), panY: staticProp(0), strength: staticProp(100) } });
    expect(r.ed.parallaxBakePlan().refusal).toContain('of its own inside');
    r.app.project.activeComp = compId;
    expect(r.ed.parallaxBakePlan().refusal).toContain('outside it');
  });

  it('leaves layers parented to the control where they are when Parallax is removed', () => {
    const r = rig();
    r.ed.setParallax(['fg']);
    setParent(r.ed.comp, r.layer('bg'), r.control().id, 0);
    const before = worldMatrix(r.ed.comp, r.layer('bg'), 0);
    r.ed.removeParallax();
    close(worldMatrix(r.ed.comp, r.layer('bg'), 0), before, 8);
  });
});

describe('parallax in the project file', () => {
  const raw = (comp: unknown, schema = SCHEMA) => ({ format: '2dope', schema, canvas: { width: 400, height: 300 }, main: 'c1', folders: {}, comps: { c1: comp }, drawings: Object.fromEntries(['dfg', 'dmid', 'dbg'].map((id, i) => [id, { num: i + 1, line: null, fill: null, vectors: [] }])) });
  const json = <T>(v: T): T => JSON.parse(JSON.stringify(v));

  it('saves depths and every control key, reopens to the same pictures and needs reader 18', () => {
    const r = panned();
    r.ed.setValue(r.control().id, 'par:panY', 40);
    r.ed.setParallax(['mid'], 0.17);
    const file = compFile(r.ed.comp);
    expect(SCHEMA).toBeGreaterThanOrEqual(18);
    expect(minimumDrawingSchema({}, { c1: file })).toBe(18);
    const back = compsFromFile(validateProjectFile(json(raw(file)))).get('c1')!;
    for (const f of [0, 5, 12]) expect(frameContent(new Map([['c1', back]]), back, f).key).toBe(frameContent(r.comps, r.ed.comp, f).key);
    expect(parallaxController(back)!.parallax).toEqual(r.control().parallax);
    expect(back.layers.map((l) => l.depth)).toEqual([undefined, 0, 0.17, 1]);
  });

  it('opens a format-17 project as depths 0, 0.25 and 1, still moving 180, 90 and 36', () => {
    const r = panned();
    const old = json(compFile(r.ed.comp)) as unknown as { layers: Record<string, unknown>[] };
    const names: Record<number, string> = { 0: 'near', 0.25: 'middle', 1: 'far' };
    for (const l of old.layers) {
      if (l.depth !== undefined) { l.parallaxDepth = names[l.depth as number]; delete l.depth; }
      if (l.parallax) delete (l.parallax as Record<string, unknown>).panY;
    }
    const file = raw(old, 17), untouched = json(file);
    const back = compsFromFile(validateProjectFile(file)).get('c1')!;
    expect(file).toEqual(untouched);
    expect(back.layers.map((l) => l.depth)).toEqual([undefined, 0, 0.25, 1]);
    expect(parallaxController(back)!.parallax!.panY).toEqual({ value: 0, keys: [] });
    close(['fg', 'mid', 'bg'].map((id) => worldMatrix(back, back.layers.find((l) => l.id === id)!, 12)[4]), [-180, -90, -36]);
  });

  it('refuses a depth outside 0 to 2, or one that is not a number', () => {
    const r = panned();
    for (const bad of [2.5, -0.1, 'near', null]) {
      const file = json(compFile(r.ed.comp)) as unknown as { layers: Record<string, unknown>[] };
      file.layers[1]!.depth = bad;
      expect(() => validateProjectFile(raw(file))).toThrow(/parallax depth/);
    }
    const unknown = json(compFile(r.ed.comp)) as unknown as { layers: Record<string, unknown>[] };
    unknown.layers[1]!.parallaxDepth = 'sideways';
    expect(() => validateProjectFile(raw(unknown, 17))).toThrow(/parallax depth/);
  });

  it('keeps ordinary projects readable by older builds', () => {
    expect(minimumDrawingSchema({}, { c1: compFile(rig().ed.comp) })).toBeLessThan(17);
  });
});

describe('parallax with dragging and grouping', () => {
  it('drags a panned layer, and a child at another depth than its parent, by exactly the drag', () => {
    const r = panned();
    setParent(r.ed.comp, r.layer('bg'), 'fg', 0);
    for (const id of ['mid', 'bg']) {
      r.ed.select(id);
      const before = r.x(id), position = [...r.layer(id).transform.position.value] as Vec2;
      const start: Vec2 = [before + 200, 150];
      expect(r.ed.gestureStart(start, 1, false, { accept: (l) => l.id === id })).toBe(true);
      r.ed.gestureMove([start[0] + 25, start[1]]);
      r.ed.gestureEnd();
      expect(r.x(id)).toBeCloseTo(before + 25, 6);
      expect(r.layer(id).transform.position.value[0]).toBeCloseTo(position[0] + 25, 6);
    }
  });

  it('gives a group the depth its layers share, Near included, and gives it back on Ungroup', () => {
    const r = panned();
    r.ed.setParallax(['mid'], 0);
    const made = r.ed.group(['fg', 'mid'])!;
    expect(r.layer(made).depth).toBe(0);
    expect(r.x(made)).toBe(-180);
    const inner = r.comps.get((r.layer(made) as Extract<Layer, { kind: 'comp' }>).comp)!;
    expect(inner.layers.map((l) => parallaxOffset(inner, l, 12))).toEqual([[0, 0], [0, 0]]);
    r.ed.setParallax([made], 1);
    expect(r.x(made)).toBeCloseTo(-36);
    r.ed.ungroup(made);
    expect(r.ed.comp.layers.filter((l) => l.depth === 0)).toHaveLength(2);
  });

  it('says so when grouped layers had different depths', () => {
    const r = panned();
    const made = r.ed.group(['fg', 'mid'])!;
    expect(r.layer(made).depth).toBeUndefined();
    expect(r.notices.join()).toContain('not in Parallax');
    r.app.history.undo();
    close([r.x('fg'), r.x('mid')], [-180, -90]);
  });

  it('is never moved by a Motion preset', () => {
    const r = panned();
    expect(r.ed.applyMotionPreset([r.control().id], 'bounce')).toBe(false);
  });
});
