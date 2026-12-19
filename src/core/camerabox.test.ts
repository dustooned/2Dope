import { describe, expect, it } from 'vitest';
import { CompEditor, scaledWindow } from '../compedit';
import type { App } from '../app';
import { History } from './history';
import { compFile, compsFromFile, minimumDrawingSchema, SCHEMA, validateProjectFile } from '../io/schema';
import { planVideo } from '../io/videoplan';
import { planGif } from '../io/exportgif';
import { planBlender } from '../io/blender';
import { setKey, staticProp, type Vec2 } from './anim';
import { aspectOf, boxReadout, boxWarning, defaultWindow, fitInPage, lockWindow, resizeWindow } from './camerabox';
import {
  activeCamera, apply, cameraFrame, cameraLayer, compLength, deliverySize, drawingsLayer, frameContent, invert, mismatchedWindows,
  newComp, nullLayer, viewMatrix, type CameraLayer, type Comp,
} from './comp';

const close = (a: Vec2, b: Vec2, digits = 6) => { expect(a[0]).toBeCloseTo(b[0], digits); expect(a[1]).toBeCloseTo(b[1], digits); };
const SQ = 4096;

/** A 4096-square page with art across it and one camera (no box yet). */
function page(): { c: Comp; comps: Map<string, Comp>; cam: CameraLayer } {
  const c = newComp('c1', 'Shot', SQ, SQ, 24);
  c.layers.push(drawingsLayer('art', 'Art', [{ drawing: 'd1', length: 48 }], SQ, SQ));
  const cam = cameraLayer('cam', c);
  c.layers.unshift(cam);
  return { c, comps: new Map([[c.id, c]]), cam };
}
const delivered = (c: Comp, comps: Map<string, Comp>, f: number) => viewMatrix(c, f, comps, deliverySize(c));

describe('camera box: the view', () => {
  it('a camera with no box is exactly the old view at every frame', () => {
    const { c, comps, cam } = page();
    cam.transform.position = setKey(setKey(staticProp<Vec2>([2048, 2048]), 0, [2048, 2048]), 47, [2400, 1900]);
    cam.zoom = setKey(setKey(staticProp(100), 0, 100), 47, 180);
    cam.transform.rotation = setKey(setKey(staticProp(0), 0, 0), 47, 12);
    for (const f of [0, 11, 23, 47]) {
      const v = viewMatrix(c, f, comps), d = delivered(c, comps, f);
      expect(deliverySize(c)).toEqual({ width: SQ, height: SQ });
      expect(d).toEqual(v);
      // the old formula: T(page/2) · S(zoom) · R(−rotation) · T(−position), checked on a point
      const p: Vec2 = [1000, 3000], q = apply(v, p), back = apply(invert(v), q);
      close(back, p);
    }
  });

  it('a box the size of the page, centred, zoom 100, is the identity and keeps the export size', () => {
    const { c, comps, cam } = page();
    cam.win = { w: SQ, h: SQ };
    expect(deliverySize(c)).toEqual({ width: SQ, height: SQ });
    expect(delivered(c, comps, 0)).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('1920×1080 in a 4096 page delivers 1920×1080 and its (0,0) is page (1088, 1508)', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 };
    expect(deliverySize(c)).toEqual({ width: 1920, height: 1080 });
    const v = delivered(c, comps, 0);
    close(apply(invert(v), [0, 0]), [2048 - 960, 2048 - 540]);
    close(apply(invert(v), [1920, 1080]), [2048 + 960, 2048 + 540]);
    expect(cameraFrame(c, cam, 0)[0]).toEqual([1088, 1508]);
  });

  it('moving the camera +100 in x moves the picture 100 delivery pixels left (no anchor asymmetry)', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 };
    const before = apply(delivered(c, comps, 0), [2048, 2048]);
    cam.transform.position = staticProp<Vec2>([2148, 2048]);
    close(apply(delivered(c, comps, 0), [2048, 2048]), [before[0] - 100, before[1]]);
    // the frame on the page follows the camera, too
    expect(cameraFrame(c, cam, 0)[0]).toEqual([1188, 1508]);
  });

  it('zoom 200 shows half the window, twice as big, about the camera', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 };
    cam.zoom = staticProp(200);
    const inv = invert(delivered(c, comps, 0));
    close(apply(inv, [0, 0]), [2048 - 480, 2048 - 270]);
    close(apply(inv, [1920, 1080]), [2048 + 480, 2048 + 270]);
    close(apply(delivered(c, comps, 0), [2048, 2048]), [960, 540]);
  });

  it('a box parented to a rotating null turns with it (world angle, not the local one)', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 };
    const n = nullLayer('n', 'Spin', c);
    n.transform.rotation = staticProp(20);
    c.layers.push(n);
    cam.parent = 'n';
    cam.transform.rotation = staticProp(30);
    const v = delivered(c, comps, 0);
    // the picture turns by −(20 + 30)°
    expect(Math.atan2(v[1], v[0]) * 180 / Math.PI).toBeCloseTo(-50, 6);
    const [a, b] = cameraFrame(c, cam, 0);
    expect(Math.atan2(b![1] - a![1], b![0] - a![0]) * 180 / Math.PI).toBeCloseTo(50, 6);
  });

  it('a window of another shape is letterboxed in the page when looking through, never stretched', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 };
    const v = viewMatrix(c, 0, comps); // the editor's page-sized view
    expect(v[0]).toBeCloseTo(v[3], 9); // uniform scale
    expect(v[0]).toBeCloseTo(SQ / 1920, 9);
    const top = apply(v, cameraFrame(c, cam, 0)[0]!), bottom = apply(v, cameraFrame(c, cam, 0)[2]!);
    close(top, [0, (SQ - 1080 * SQ / 1920) / 2]);
    close(bottom, [SQ, (SQ + 1080 * SQ / 1920) / 2]);
  });

  it('two boxes with in/out 0–12 and 12–48 make a cut; hidden, out-of-range cameras never frame', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 }; cam.in = 0; cam.out = 12;
    const second = { ...cameraLayer('cam2', c), win: { w: 1920, h: 1080 }, in: 12, out: 48 } as CameraLayer;
    second.transform.position = staticProp<Vec2>([1000, 1000]);
    c.layers.splice(1, 0, second);
    for (let f = 0; f < 12; f++) expect(activeCamera(c, f, comps)?.id).toBe('cam');
    for (let f = 12; f < 48; f++) expect(activeCamera(c, f, comps)?.id).toBe('cam2');
    close(apply(delivered(c, comps, 12), [1000, 1000]), [960, 540]);
    second.visible = false;
    expect(activeCamera(c, 20, comps)).toBeNull();
    // no camera at that frame: the whole page is fitted into the delivery
    const v = delivered(c, comps, 20);
    close(apply(v, [0, 0]), [(1920 - 1080) / 2, 0]);
    expect(mismatchedWindows(c)).toEqual([]);
  });

  it('a lower box of another shape is fitted into the delivery and reported', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 }; cam.out = 12;
    const tall = { ...cameraLayer('tall', c), name: 'Tall', win: { w: 1080, h: 1920 }, in: 12 } as CameraLayer;
    c.layers.splice(1, 0, tall);
    expect(deliverySize(c)).toEqual({ width: 1920, height: 1080 });
    expect(mismatchedWindows(c).map(l => l.id)).toEqual(['tall']);
    const v = delivered(c, comps, 20);
    expect(v[0]).toBeCloseTo(1080 / 1920, 9);
    close(apply(v, cameraFrame(c, tall, 20)[0]!), [(1920 - 1080 * 1080 / 1920) / 2, 0]);
  });

  it('the frame key changes with the window, so exports never reuse a stale picture', () => {
    const { c, comps, cam } = page();
    const a = frameContent(comps, c, 0).key;
    cam.win = { w: 1920, h: 1080 };
    expect(frameContent(comps, c, 0).key).not.toBe(a);
  });
});

describe('camera box: delivery sizes', () => {
  const proj = (c: Comp, comps: Map<string, Comp>) => ({ comps, main: c.id, comp: c, activeComp: c.id });
  it('720p / 1080p / original video come from the window, aspect kept, no letterbox when shapes match', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 };
    const p = proj(c, comps);
    for (const [size, w, h] of [['720p', 1280, 720], ['1080p', 1920, 1080], ['original', 1920, 1080]] as const) {
      const plan = planVideo(p, { format: 'mp4', size, quality: 'standard', background: 'white' });
      expect([plan.width, plan.height, plan.x, plan.y]).toEqual([w, h, 0, 0]);
      expect(plan.frame).toEqual({ width: 1920, height: 1080 });
    }
    delete cam.win;
    const page720 = planVideo(p, { format: 'mp4', size: '720p', quality: 'standard', background: 'white' });
    expect([page720.width, page720.height]).toEqual([1280, 1280]); // 720p means a 1280 long side
  });

  it('GIF and Blender read the window too', () => {
    const { c, comps, cam } = page();
    cam.win = { w: 1920, h: 1080 };
    const gif = planGif(proj(c, comps), false);
    expect([gif.width, gif.height]).toEqual([480, 270]);
    const plan = planBlender({ name: 'x', main: c.id, width: SQ, height: SQ, comps }, 'test');
    const blenderCam = plan.scene.comps[c.id]!.layers.find(l => l.kind === 'camera')!;
    expect(blenderCam.size).toEqual([1920, 1080]);
    expect(compLength(c, comps)).toBe(48);
  });
});

describe('camera box: file format', () => {
  const raw = (comp: unknown, schema = SCHEMA) => ({ format: '2dope', schema, canvas: { width: SQ, height: SQ }, main: 'c1', folders: {}, comps: { c1: comp }, drawings: { d1: { num: 1, line: null, fill: null, vectors: [] } } });
  const json = <T>(v: T): T => JSON.parse(JSON.stringify(v));

  it('a camera without a box keeps the old file and reader; a box needs reader 22 and round-trips', () => {
    const { c, cam } = page();
    const plain = json(compFile(c));
    expect('win' in (plain.layers[0] as object)).toBe(false);
    expect(minimumDrawingSchema({}, { c1: plain })).toBeLessThan(22);
    const back = compsFromFile(validateProjectFile(json(raw(plain, 18)))).get('c1')!;
    expect((back.layers[0] as CameraLayer).win).toBeUndefined();
    cam.win = { w: 1920, h: 1080 };
    const boxed = json(compFile(c));
    expect(minimumDrawingSchema({}, { c1: boxed })).toBe(22);
    const again = compsFromFile(validateProjectFile(json(raw(boxed)))).get('c1')!;
    expect((again.layers[0] as CameraLayer).win).toEqual({ w: 1920, h: 1080 });
  });

  it('refuses broken boxes and boxes on other layers', () => {
    const { c, cam } = page();
    for (const bad of [{ w: 0, h: 10 }, { w: 1.5, h: 10 }, { w: 9000, h: 10 }, { w: '10', h: 10 }, 'big']) {
      const file = json(compFile(c)) as unknown as { layers: Record<string, unknown>[] };
      file.layers[0]!.win = bad;
      expect(() => validateProjectFile(raw(file))).toThrow(/camera box/);
    }
    cam.win = { w: 10, h: 10 };
    const file = json(compFile(c)) as unknown as { layers: Record<string, unknown>[] };
    file.layers[1]!.win = { w: 10, h: 10 };
    expect(() => validateProjectFile(raw(file))).toThrow(/only a camera/);
  });
});

describe('camera box: editing', () => {
  function rig() {
    const { comps } = page();
    let n = 0;
    const project = { comps, drawings: new Map(), main: 'c1', activeComp: 'c1', activeLayer: 'art', width: SQ, height: SQ, get comp() { return comps.get(this.activeComp)!; }, newId: (p: string) => `${p}${++n}` };
    const history = new History();
    const app = { project, frame: 0, history, playing: false, strokeActive: false, requestRender() {}, onFrameChange() {}, onDocChanged() {}, onCompChange() {}, focusLayer() {}, onNotice() {}, get compEnd() { return 48; } };
    const ed = new CompEditor(app as unknown as App);
    return { ed, history, cam: () => ed.layer('cam') as CameraLayer };
  }

  it('setting and removing a box are one undo step each', () => {
    const { ed, history, cam } = rig();
    expect(ed.setCameraWindow('cam', { w: 1920, h: 1080 })).toBe(true);
    expect(cam().win).toEqual({ w: 1920, h: 1080 });
    expect(ed.setCameraWindow('cam', { w: 1920, h: 1080 })).toBe(false);
    expect(ed.setCameraWindow('cam', null)).toBe(true);
    expect(cam().win).toBeUndefined();
    history.undo();
    expect(cam().win).toEqual({ w: 1920, h: 1080 });
    history.undo();
    expect(cam().win).toBeUndefined();
    history.redo();
    expect(cam().win).toEqual({ w: 1920, h: 1080 });
    expect(() => ed.setCameraWindow('cam', { w: 0, h: 5 })).toThrow();
    cam().locked = true;
    expect(() => ed.setCameraWindow('cam', { w: 10, h: 10 })).toThrow(/Unlock/);
  });

  it('fits a box around the selection, at a shape, aimed at its centre', () => {
    const { ed, cam } = rig();
    ed.select('art');
    // the layout box of a parked drawing is its whole page
    expect(ed.cameraWindowFromSelection('cam', 16 / 9)).toBe(true);
    expect(cam().win).toEqual({ w: 7282, h: 4096 });
    expect(cam().transform.position.value).toEqual([2048, 2048]);
  });

  it('the box rectangle is the window around the camera, shrunk by zoom', () => {
    const { ed, cam } = rig();
    ed.throughCamera = false;
    ed.setCameraWindow('cam', { w: 1920, h: 1080 });
    expect(ed.corners(cam())[0]).toEqual([1088, 1508]);
    cam().zoom = staticProp(200);
    expect(ed.corners(cam())[0]).toEqual([1568, 1778]);
  });

  it('scaledWindow keeps the shape and stays in bounds', () => {
    expect(scaledWindow({ w: 1920, h: 1080 }, 0.5)).toEqual({ w: 960, h: 540 });
    expect(scaledWindow({ w: 1920, h: 1080 }, 100)).toEqual({ w: 8192, h: 4608 });
    expect(scaledWindow({ w: 1920, h: 1080 }, 0)).toEqual({ w: 2, h: 1 });
  });
});

describe('camera box: shapes and readout', () => {
  it('locks and resizes by shape', () => {
    expect(aspectOf({ w: 1920, h: 1080 })).toBe('16:9');
    expect(aspectOf({ w: 1080, h: 1920 })).toBe('9:16');
    expect(aspectOf({ w: 1000, h: 700 })).toBe('free');
    expect(resizeWindow({ w: 1920, h: 1080 }, 'w', 1280, '16:9')).toEqual({ w: 1280, h: 720 });
    expect(resizeWindow({ w: 1920, h: 1080 }, 'h', 600, 'free')).toEqual({ w: 1920, h: 600 });
    expect(lockWindow({ w: 1000, h: 300 }, '1:1')).toEqual({ w: 1000, h: 1000 });
  });
  it('says what the window decides', () => {
    expect(boxReadout({ w: 1920, h: 1080 }, { width: SQ, height: SQ }, { width: 1920, height: 1080 })).toBe('Window 1920×1080 → exports 1920×1080 (16:9) from a 4096×4096 page');
    expect(boxReadout(undefined, { width: 400, height: 300 }, { width: 400, height: 300 })).toBe('No box: the camera frames the page → exports 400×300 (4:3) from a 400×300 page');
  });
  it('starts a new box inside the page and warns when a box is bigger than it', () => {
    expect(defaultWindow({ width: SQ, height: SQ })).toEqual({ w: 1920, h: 1080 });
    expect(defaultWindow({ width: 320, height: 180 })).toEqual({ w: 320, h: 180 });
    expect(defaultWindow({ width: 640, height: 640 })).toEqual({ w: 640, h: 360 });
    expect(fitInPage({ width: 1920, height: 1080 }, '9:16')).toEqual({ w: 608, h: 1080 });
    expect(fitInPage({ width: 1000, height: 700 }, 'free')).toEqual({ w: 1000, h: 700 });
    expect(boxWarning({ w: 1920, h: 1080 }, { width: SQ, height: SQ })).toBeNull();
    expect(boxWarning(undefined, { width: 320, height: 180 })).toBeNull();
    expect(boxWarning({ w: 1920, h: 1080 }, { width: 320, height: 180 })).toMatch(/bigger than the 320×180 page/);
  });
});
