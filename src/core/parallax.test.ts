import { describe, expect, it } from 'vitest';
import { CompEditor } from '../compedit';
import type { App } from '../app';
import { compFile, compsFromFile, minimumDrawingSchema, SCHEMA, validateProjectFile } from '../io/schema';
import { setKey, staticProp, valueAt, type Vec2 } from './anim';
import { compLength, drawingsLayer, frameContent, newComp, nullLayer, setParent, worldMatrix, type Comp, type Layer } from './comp';
import { History } from './history';
import { defaultDepths, depthSource, parallaxController, parallaxOffset } from './parallax';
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
  const app = {
    project, frame: 0, history: new History(),
    requestRender() {}, onFrameChange() {}, onDocChanged() {}, onCompChange() {}, focusLayer() {},
    get compEnd() { return Math.max(1, compLength(project.comp, comps)); },
  };
  const ed = new CompEditor(app as unknown as App);
  const layer = (id: string) => ed.layer(id)!;
  const control = () => parallaxController(ed.comp)!;
  /** Where a layer's origin lands, in comp pixels. */
  const x = (id: string, f = app.frame) => worldMatrix(ed.comp, layer(id), f)[4];
  return { app, ed, comps, layer, control, x };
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

describe('parallax motion', () => {
  it('joins layers Near, Middle, Far by stack order and shifts them 180, 90 and 36 px left', () => {
    const r = panned();
    expect(['fg', 'mid', 'bg'].map((id) => r.layer(id).parallaxDepth)).toEqual(['near', 'middle', 'far']);
    expect([r.x('fg'), r.x('mid'), r.x('bg')]).toEqual([-180, -90, -36]);
    // keyed: halfway through the pan, half the shift; at the start, none
    expect([r.x('fg', 6), r.x('mid', 6), r.x('bg', 6)]).toEqual([-90, -45, -18]);
    expect(r.x('fg', 0)).toBe(0);
    expect(defaultDepths(1)).toEqual(['middle']);
    expect(defaultDepths(4)).toEqual(['near', 'middle', 'middle', 'far']);
  });

  it('shows the original motion at 0% strength, with the layer already animated', () => {
    const r = rig();
    r.layer('mid').transform.position = setKey(setKey(staticProp<Vec2>([200, 150]), 0, [200, 150]), 12, [260, 130]);
    const before = structuredClone(r.layer('mid').transform);
    const own = [0, 6, 12].map((f) => worldMatrix(r.ed.comp, r.layer('mid'), f));
    r.ed.setParallax(['mid'], 'middle');
    r.ed.setValue(r.control().id, 'par:panX', 180);
    for (const [i, f] of [0, 6, 12].entries()) {
      const now = worldMatrix(r.ed.comp, r.layer('mid'), f);
      expect(now[4]).toBeCloseTo(own[i]![4] - 90, 9);
      expect(now[5]).toBeCloseTo(own[i]![5], 9);
      expect(worldMatrix(r.ed.comp, r.layer('mid'), f, false)).toEqual(own[i]);
    }
    // the layer's own keys are never rewritten
    expect(r.layer('mid').transform).toEqual(before);
    r.ed.setValue(r.control().id, 'par:strength', 0);
    expect([0, 6, 12].map((f) => worldMatrix(r.ed.comp, r.layer('mid'), f))).toEqual(own);
  });

  it('stops moving a removed layer, and Undo and Redo bring it back', () => {
    const r = panned();
    r.ed.setParallax(['mid'], null);
    expect(r.layer('mid').parallaxDepth).toBeUndefined();
    expect([r.x('fg'), r.x('mid'), r.x('bg')]).toEqual([-180, 0, -36]);
    r.app.history.undo();
    expect(r.x('mid')).toBe(-90);
    r.app.history.redo();
    expect(r.x('mid')).toBe(0);
    expect(r.ed.removeParallax()).toBe(true);
    expect(parallaxController(r.ed.comp)).toBeUndefined();
    expect(r.ed.comp.layers.some((l) => l.parallaxDepth)).toBe(false);
    r.app.history.undo();
    expect(r.x('fg')).toBe(-180);
  });

  it('adds the control and its depths as one undo step', () => {
    const r = rig();
    r.ed.setParallax(['fg', 'bg']);
    expect(r.ed.comp.layers).toHaveLength(4);
    r.app.history.undo();
    expect(r.ed.comp.layers).toHaveLength(3);
    expect(r.ed.comp.layers.some((l) => l.parallaxDepth)).toBe(false);
    expect(r.app.history.canUndo).toBe(false);
  });

  it('turns off while the control is hidden', () => {
    const r = panned();
    r.ed.setFlag(r.control().id, 'visible', false);
    expect(r.x('fg')).toBe(0);
  });

  it('applies once through parents: a child moves with its parent, or at its own depth', () => {
    const r = panned(), c = r.ed.comp;
    r.ed.setParallax(['mid', 'bg'], null);
    // parented (without jumping) to the Near foreground: it follows it, 180 not 360
    setParent(c, r.layer('mid'), 'fg', 0);
    expect(r.x('mid')).toBe(r.x('fg'));
    expect(depthSource(c, r.layer('mid'))).toMatchObject({ via: 'parent', depth: 'near' });
    // its own depth replaces the parent's; it is not added to it
    r.ed.setParallax(['mid'], 'far');
    expect(r.x('mid')).toBe(-36);
    // through an unshifted rig null as well
    const rigNull = nullLayer('N', 'Rig', r.ed.comp);
    r.ed.comp.layers.push(rigNull);
    r.layer('bg').parent = 'N';
    rigNull.parent = 'fg';
    expect(parallaxOffset(r.ed.comp, r.layer('bg'), 12)).toEqual([-180, 0]);
  });

  it('keeps re-parenting free of the shift, so no parallax is baked into keys', () => {
    const r = panned(), before = [...r.layer('bg').transform.position.value];
    r.ed.setParentOf('bg', 'fg');
    expect(r.layer('bg').transform.position.value).toEqual(before);
  });

  it('keeps clipped and linked art together', () => {
    const r = panned();
    r.ed.setParallax(['fg', 'mid', 'bg'], null);
    const [fg, mid] = r.ed.comp.layers.filter((l) => l.kind === 'drawings');
    (fg as Extract<Layer, { kind: 'drawings' }>).clip = true;
    r.ed.setParallax([mid!.id], 'near');
    expect(r.x(fg!.id)).toBe(-180);
    mid!.cel = 'g';
    r.layer('bg').cel = 'g';
    r.ed.setParallax(['bg'], 'far');
    expect([r.x('mid'), r.x('bg')]).toEqual([-36, -36]);
    r.ed.setParallax(['bg'], null);
    expect([r.x('mid'), r.x('bg')]).toEqual([0, 0]);
  });

  it('leaves locked, camera and adjustment layers alone', () => {
    const r = rig();
    r.layer('bg').locked = true;
    r.layer('mid').adjust = true;
    expect(r.ed.setParallax(['bg', 'mid'])).toBe(false);
    expect(parallaxController(r.ed.comp)).toBeUndefined();
  });

  it('changes what a frame is, so exports do not reuse a picture across the pan', () => {
    const r = panned();
    const key = (f: number) => frameContent(r.comps, r.ed.comp, f).key;
    expect(key(0)).not.toBe(key(6));
    r.ed.setValue(r.control().id, 'par:strength', 0);
    expect(key(0)).toBe(key(6));
  });

  it('keeps strength in range and ripples the control keys with the timeline', () => {
    const r = panned();
    r.ed.setValue(r.control().id, 'par:strength', 900);
    expect(valueAt(r.control().parallax!.strength, 12)).toBe(200);
    const out = rippleComp(r.ed.comp, r.comps, null, 4, 2);
    const moved = out.layers.find((l) => l.kind === 'null' && l.parallax) as Extract<Layer, { kind: 'null' }>;
    expect(moved.parallax!.panX.keys.map((k) => k.f)).toEqual([0, 14]);
  });
});

describe('parallax in the project file', () => {
  it('saves depths and controller keys, reopens to the same pictures and needs reader 17', () => {
    const r = panned();
    const file = compFile(r.ed.comp);
    expect(SCHEMA).toBeGreaterThanOrEqual(17);
    expect(minimumDrawingSchema({}, { c1: file })).toBe(17);
    const raw = { format: '2dope', schema: SCHEMA, canvas: { width: 400, height: 300 }, main: 'c1', folders: {}, comps: { c1: JSON.parse(JSON.stringify(file)) }, drawings: Object.fromEntries(['dfg', 'dmid', 'dbg'].map((id, i) => [id, { num: i + 1, line: null, fill: null, vectors: [] }])) };
    const back = compsFromFile(validateProjectFile(raw)).get('c1')!;
    for (const f of [0, 5, 12]) expect(frameContent(new Map([['c1', back]]), back, f).key).toBe(frameContent(r.comps, r.ed.comp, f).key);
    expect(parallaxController(back)!.parallax).toEqual(r.control().parallax);
    expect(back.layers.map((l) => l.parallaxDepth)).toEqual([undefined, 'near', 'middle', 'far']);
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

  it('gives a group the depth its layers share, and gives it back on Ungroup', () => {
    const r = panned();
    r.ed.setParallax(['mid'], 'near');
    const made = r.ed.group(['fg', 'mid'])!;
    expect(r.layer(made).parallaxDepth).toBe('near');
    expect(r.x(made)).toBe(-180);
    // inside the group there is no control, so nothing is added a second time
    const inner = r.comps.get((r.layer(made) as Extract<Layer, { kind: 'comp' }>).comp)!;
    expect(inner.layers.map((l) => parallaxOffset(inner, l, 12))).toEqual([[0, 0], [0, 0]]);
    r.ed.setParallax([made], 'far');
    expect(r.x(made)).toBe(-36);
    r.ed.ungroup(made);
    // their own choices were kept
    expect(r.ed.comp.layers.filter((l) => l.parallaxDepth === 'near')).toHaveLength(2);
  });

  it('says so when grouped layers had different depths', () => {
    const r = panned(), notices: string[] = [];
    Object.assign(r.app, { onNotice: (m: string) => notices.push(m) });
    const made = r.ed.group(['fg', 'mid'])!;
    expect(r.layer(made).parallaxDepth).toBeUndefined();
    expect(notices.join()).toContain('not in Parallax');
    r.app.history.undo();
    expect([r.x('fg'), r.x('mid')]).toEqual([-180, -90]);
  });

  it('is never moved by a Motion preset', () => {
    const r = panned();
    expect(r.ed.applyMotionPreset([r.control().id], 'bounce')).toBe(false);
  });
});
