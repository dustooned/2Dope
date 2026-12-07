// Shape masks in Motion: add from the Inspector, the compositor cuts the layer (Add, Subtract,
// Intersect, Invert, Feather, Grow), the outline is edited on the canvas and keyed, every gesture
// is one Undo step, a group (precomp) layer can be masked too, and the frame key follows the mask.
import { App } from '../app';
import { Project } from '../core/project';
import { frameContent } from '../core/comp';
import { drawComp, releaseScratch } from '../view/composite';
import { MotionInspector } from './inspector';
import { rectPath, ellipsePath, pathAt } from '../core/shapemask';
import type { Vec2 } from '../core/anim';

const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
const app = new App(canvas, stage);
const host = document.createElement('div'); document.body.append(host);
const inspector = new MotionInspector(app, host, { editClip: () => {}, openSymbol: null, clipPlayback: null, openCameraMove: null });
{ const was = app.editor.onChange; app.editor.onChange = () => { was(); inspector.update(); }; }
const notices: string[] = [];
app.onNotice = (m) => notices.push(m);
let passed = 0, failed = 0;
function check(name: string, ok: boolean, detail = ''): void { const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}${ok || !detail ? '' : ` (${detail})`}`; document.querySelector('#results')!.append(li); if (ok) passed++; else failed++; }

const W = 200, H = 100;
const render = (frame = app.frame) => { const c = document.createElement('canvas'); c.width = W; c.height = H; drawComp(c.getContext('2d')!, app.project, app.project.comp, frame, { export: true }); releaseScratch(); return c; };
const alpha = (c: HTMLCanvasElement, x: number, y: number) => c.getContext('2d')!.getImageData(x, y, 1, 1).data[3]!;
const ed = app.editor;
const layer = () => app.project.comp.layers.find((l) => l.id === id)!;
const masks = () => layer().shapeMasks ?? [];
const stageOf = (v: Vec2): Vec2 => { const m = ed.masks.matrix(layer()); return [m[0] * v[0] + m[2] * v[1] + m[4], m[1] * v[0] + m[3] * v[1] + m[5]]; };
const click = (sel: string) => { const b = host.querySelector<HTMLButtonElement>(sel); if (!b) throw new Error(`no ${sel}`); b.click(); };
let id = '';

try {
  const p = new Project(W, H); p.comp.duration = 24; app.loadProject(p);
  p.layer.exposures[0]!.length = 24; // one drawing held for the whole shot
  const d = p.drawing(p.layer.exposures[0]!.drawing);
  const g = d.line.getContext('2d')!; g.fillStyle = '#3366ff'; g.fillRect(0, 0, W, H); d.rev++;
  id = p.layer.id;
  app.setWorkspace('motion'); ed.autoKey = false; ed.select(id); inspector.toggle(true);
  const full = render();
  check('Without masks the layer covers the page', alpha(full, 5, 5) === 255 && alpha(full, 100, 50) === 255);
  const key0 = frameContent(app.project.comps, app.project.comp, 0).key;

  // Add an ellipse from the Masks tab
  inspector.openMasks();
  const undoBefore = app.history.peekUndo();
  click('[data-mask-add="ellipse"]');
  check('Add ellipse mask: one mask, one Undo step, editing it', masks().length === 1 && app.history.peekUndo() !== undoBefore && ed.masks.editing === masks()[0]!.id);
  const keyed = frameContent(app.project.comps, app.project.comp, 0).key;
  check('The frame key changes with a mask', keyed !== key0);
  // fit to the art's box (the full page plus a little): set a known outline for pixel checks
  ed.masks.change(id, masks()[0]!.id, 'test outline', (m) => { m.path.value = ellipsePath(100, 50, 60, 30); });
  let out = render();
  check('Add: inside shows, outside is cut', alpha(out, 100, 50) === 255 && alpha(out, 5, 5) === 0 && alpha(out, 165, 50) === 0);

  // Invert
  const mid = masks()[0]!.id;
  ed.masks.setInverted(id, mid, true); out = render();
  check('Invert: outside shows, inside is cut', alpha(out, 100, 50) === 0 && alpha(out, 5, 5) === 255);
  ed.masks.setInverted(id, mid, false);

  // Feather leaves a soft edge; grow widens
  ed.masks.setNumber(id, mid, 'feather', 20); out = render();
  const edge = alpha(out, 160, 50);
  check('Feather: partial coverage on the edge', edge > 20 && edge < 235, `edge alpha ${edge}`);
  ed.masks.setNumber(id, mid, 'feather', 0);
  ed.masks.setNumber(id, mid, 'expansion', 10); out = render();
  check('Grow 10 px: the edge moves out', alpha(out, 166, 50) === 255 && alpha(out, 175, 50) === 0);
  ed.masks.setNumber(id, mid, 'expansion', -10); out = render();
  check('Shrink 10 px: the edge moves in', alpha(out, 155, 50) === 0 && alpha(out, 140, 50) === 255);
  ed.masks.setNumber(id, mid, 'expansion', 0);

  // A second mask: Subtract a rectangle in the middle, then Intersect
  ed.masks.add('rect');
  const sid = masks()[1]!.id;
  ed.masks.change(id, sid, 'test outline', (m) => { m.path.value = rectPath(90, 40, 20, 20); });
  ed.masks.setMode(id, sid, 'subtract'); out = render();
  check('Subtract cuts a hole from the mask above', alpha(out, 100, 50) === 0 && alpha(out, 70, 50) === 255);
  ed.masks.setMode(id, sid, 'intersect'); out = render();
  check('Intersect keeps only the overlap', alpha(out, 100, 50) === 255 && alpha(out, 70, 50) === 0);
  ed.masks.setNumber(id, sid, 'opacity', 50); out = render();
  const half = alpha(out, 70, 50);
  check('Intersect at 50% keeps half outside the overlap', half > 110 && half < 145, `alpha ${half}`);
  ed.masks.setVisible(id, sid, false); out = render();
  check('A mask turned off is ignored', alpha(out, 70, 50) === 255 && alpha(out, 5, 5) === 0);
  ed.masks.remove(id, sid);
  check('Remove mask', masks().length === 1);

  // Edit on the canvas: drag a point, one Undo step
  ed.masks.start(mid);
  const z = app.view.zoom;
  const p0 = pathAt(masks()[0]!.path, 0).points[1]!; // right point (160, 50)
  const start = stageOf(p0), dest = stageOf([190, 50]);
  const steps = app.history.peekUndo();
  check('Grab the right point', ed.gestureStart(start, z));
  ed.gestureMove([(start[0] + dest[0]) / 2, start[1]]); ed.gestureMove(dest); ed.gestureEnd();
  out = render();
  check('Dragging a point moves the outline', alpha(out, 180, 50) === 255 && Math.abs(pathAt(masks()[0]!.path, 0).points[1]![0] - 190) < 0.01);
  check('… as one Undo step', app.history.peekUndo() !== steps && app.history.peekUndo()?.label === 'Move mask point');
  app.undo(); await new Promise((r) => setTimeout(r, 80));
  check('Undo puts the point back', Math.abs(pathAt(masks()[0]!.path, 0).points[1]![0] - 160) < 0.01);

  // Handle drag on a smooth point (mirrored), then double tap → corner
  check('Grab a handle of the selected point', (() => { ed.masks.point = 0; const at = pathAt(masks()[0]!.path, 0); const h = stageOf([at.points[0]![0] + at.outH[0]![0], at.points[0]![1] + at.outH[0]![1]]); const ok = ed.gestureStart(h, z); ed.gestureMove([h[0] + 20, h[1]]); ed.gestureMove([h[0] + 40, h[1]]); ed.gestureEnd(); return ok; })());
  { const at = pathAt(masks()[0]!.path, 0); check('Handles stay opposite on a smooth point', at.outH[0]![0] > 0 && at.inH[0]![0] < 0 && Math.abs(at.inH[0]![1]) < 1e-6, JSON.stringify([at.inH[0], at.outH[0]])); }
  const top = stageOf(pathAt(masks()[0]!.path, 0).points[0]!);
  ed.gestureStart(top, z); ed.gestureEnd(); ed.gestureStart(top, z); ed.gestureEnd();
  { const at = pathAt(masks()[0]!.path, 0); check('A double tap makes a corner', at.inH[0]![0] === 0 && at.outH[0]![0] === 0 && app.history.peekUndo()?.label === 'Corner mask point'); }

  // Move the whole mask by dragging inside
  const inside = stageOf([100, 50]), before = pathAt(masks()[0]!.path, 0).points[2]!;
  ed.gestureStart(inside, z); ed.gestureMove([inside[0] + 10, inside[1]]); ed.gestureMove([inside[0] + 10 * z / z, inside[1]]); ed.gestureEnd();
  const afterMove = pathAt(masks()[0]!.path, 0).points[2]!;
  check('Dragging inside moves the whole mask', Math.abs(afterMove[0] - before[0]) > 1 && app.history.peekUndo()?.label === 'Move shape mask');

  // Keys: ◆ at frame 0, move at frame 10 with keys → the outline blends
  app.frame = 0; ed.masks.stop(); inspector.openMasks();
  ed.masks.change(id, mid, 'test outline', (m) => { m.path = { value: rectPath(0, 0, 50, 100), keys: [] }; });
  click(`[data-mask-key="${mid}"]`);
  check('◆ keys the outline at the playhead', masks()[0]!.path.keys.map((k) => k.f).join() === '0');
  app.frame = 10; ed.masks.start(mid);
  const corner = stageOf([50, 0]);
  ed.gestureStart(stageOf([25, 50]), z); ed.gestureMove([stageOf([25, 50])[0] + 3, stageOf([25, 50])[1]]); ed.gestureMove(stageOf([175, 50])); ed.gestureEnd();
  check('Editing a keyed outline writes a key at the playhead', masks()[0]!.path.keys.map((k) => k.f).join() === '0,10', masks()[0]!.path.keys.map((k) => k.f).join());
  void corner;
  const at5 = render(5);
  check('Between keys the outline is between (frame 5)', alpha(at5, 100, 50) === 255 && alpha(at5, 10, 50) === 0, `${alpha(at5, 100, 50)} ${alpha(at5, 10, 50)}`);
  check('Frame keys differ where the outline moves', frameContent(app.project.comps, app.project.comp, 0).key !== frameContent(app.project.comps, app.project.comp, 5).key);

  // Escape leaves edit mode; switching mode too
  ed.masks.start(mid); canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check('Escape finishes editing the mask', ed.masks.editing === null);
  ed.masks.start(mid); app.setWorkspace('draw');
  check('Leaving Motion finishes editing', ed.masks.editing === null);
  app.setWorkspace('motion'); ed.select(id);

  // Save and open: masks survive
  const { compFile, compsFromFile } = await import('../io/schema');
  const back = compsFromFile({ comps: { [app.project.comp.id]: JSON.parse(JSON.stringify(compFile(app.project.comp))) } }).get(app.project.comp.id)!;
  check('The project file keeps the masks', JSON.stringify(back.layers.find((l) => l.id === id)!.shapeMasks) === JSON.stringify(masks()));

  // Slice 2: draw a mask with the pen (a corner, a pulled curve, close on the first point)
  for (const m of [...masks()]) ed.masks.remove(id, m.id);
  ed.masks.stop(); app.frame = 0; inspector.openMasks();
  click('[data-mask-add="pen"]');
  check('Draw mask starts the pen', !!ed.masks.draft && ed.masks.active && !ed.masks.editing);
  const penUndo = app.history.peekUndo();
  const tapAt = (v: Vec2) => { const q = stageOf(v); ed.gestureStart(q, z); ed.gestureEnd(); };
  tapAt([20, 20]); tapAt([180, 20]);
  { const a = stageOf([180, 80]); ed.gestureStart(a, z); ed.gestureMove([a[0] + 2, a[1]]); ed.gestureMove([a[0] - 30 * z, a[1]]); ed.gestureEnd(); }
  tapAt([20, 80]);
  const dr = ed.masks.draft!;
  check('Taps make corners, a drag pulls out mirrored handles', dr.path.points.length === 4 && dr.path.outH[0]![0] === 0 && dr.path.outH[2]![0] < 0 && Math.abs(dr.path.inH[2]![0] + dr.path.outH[2]![0]) < 1e-6, JSON.stringify(dr.path.outH));
  check('Nothing is in the project while drawing', masks().length === 0 && app.history.peekUndo() === penUndo);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', code: 'Backspace', bubbles: true }));
  check('Delete takes back the last point (not an Undo step)', ed.masks.draft?.path.points.length === 3 && app.history.peekUndo() === penUndo);
  tapAt([20, 80]);
  tapAt([20, 20]);
  check('Tapping the first point closes it as one Undo step and edits it', masks().length === 1 && !ed.masks.draft && ed.masks.editing === masks()[0]!.id && app.history.peekUndo()?.label === 'Draw shape mask');
  out = render(0);
  check('The drawn mask cuts the layer', alpha(out, 100, 50) === 255 && alpha(out, 5, 50) === 0 && alpha(out, 100, 95) === 0);
  const pid = masks()[0]!.id;

  // Esc while drawing drops the outline; too few points cannot finish
  ed.masks.startDrawing(); tapAt([10, 10]); tapAt([50, 10]);
  check('Finish needs three points', !ed.masks.finishDrawing() && !!ed.masks.draft);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check('Esc cancels the drawing', !ed.masks.draft && masks().length === 1);

  // Add a point on the edge: in every key; tap-and-drag moves it in the same step
  ed.masks.start(pid);
  ed.masks.togglePathKey(id, pid);
  app.frame = 10;
  ed.masks.change(id, pid, 'test move', (m, l) => { m.path = { ...m.path, keys: [...m.path.keys, { ...m.path.keys[0]!, f: 10, v: { ...m.path.keys[0]!.v, points: m.path.keys[0]!.v.points.map(([x, y]) => [x, y + 5] as Vec2) } }] }; void l; });
  const counts = () => masks()[0]!.path.keys.map((k) => k.v.points.length).join() + '/' + masks()[0]!.path.value.points.length;
  check('Two keys of four points', counts() === '4,4/4', counts());
  const edgeAt = stageOf([100, 25]); // top edge at frame 10 (y 20 + 5)
  const beforeAdd = app.history.peekUndo();
  ed.gestureStart(edgeAt, z); ed.gestureEnd();
  check('Tapping the edge adds a point to every key, one Undo step', counts() === '5,5/5' && app.history.peekUndo() !== beforeAdd && app.history.peekUndo()?.label === 'Add mask point' && ed.masks.point === 1, counts());
  check('… on the edge, so the outline keeps its shape', Math.abs(pathAt(masks()[0]!.path, 10).points[1]![1] - 25) < 0.5 && Math.abs(pathAt(masks()[0]!.path, 0).points[1]![1] - 20) < 0.5);
  app.undo(); await new Promise((r) => setTimeout(r, 80));
  check('Undo removes it from every key', counts() === '4,4/4', counts());
  { const q = stageOf([100, 25]), up = stageOf([100, 5]); ed.gestureStart(q, z); ed.gestureMove([q[0], q[1] - 1]); ed.gestureMove(up); ed.gestureEnd(); }
  check('Press on the edge and drag: added and moved in one step', counts() === '5,5/5' && app.history.peekUndo()?.label === 'Add mask point' && pathAt(masks()[0]!.path, 10).points[1]![1] < 15);
  // Delete the selected point (keyboard and Inspector)
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', code: 'Delete', bubbles: true }));
  check('Delete removes the selected point from every key', counts() === '4,4/4' && app.history.peekUndo()?.label === 'Delete mask point', counts());
  ed.masks.point = 0; ed.masks.deleteSelectedPoint();
  check('… down to three points', counts() === '3,3/3');
  ed.masks.point = 0;
  check('… and never fewer', !ed.masks.deleteSelectedPoint() && counts() === '3,3/3');
  app.frame = 0; ed.masks.stop();
  ed.masks.change(id, pid, 'test outline', (m) => { m.path = { value: rectPath(0, 0, 50, 100), keys: [] }; });

  // A group (precomp) layer takes a mask too
  ed.group([id], 'Group');
  const gl = app.project.comp.layers[0]!;
  id = gl.id; ed.select(id); app.frame = 0;
  check('A group layer can have shape masks', ed.masks.add('rect') && gl.kind === 'comp');
  ed.masks.change(id, masks()[0]!.id, 'test outline', (m) => { m.path.value = rectPath(0, 0, 100, 100); });
  out = render(0);
  // inside: the drawing (its own mask shows x < 50 at frame 0) ∩ the group's rectangle (x < 100)
  check('… and is cut by it', alpha(out, 25, 50) === 255 && alpha(out, 150, 50) === 0, `${alpha(out, 25, 50)} ${alpha(out, 150, 50)}`);
  ed.masks.change(id, masks()[0]!.id, 'test outline', (m) => { m.path.value = rectPath(0, 0, 20, 100); });
  out = render(0);
  check('… the group mask cuts what is inside it', alpha(out, 10, 50) === 255 && alpha(out, 30, 50) === 0, `${alpha(out, 10, 50)} ${alpha(out, 30, 50)}`);

  // Draw selection ↔ shape masks, and clicks on a hidden part pass through (Motion)
  {
    const q = new Project(W, H); q.comp.duration = 4; app.loadProject(q);
    const dq = q.drawing(q.layer.exposures[0]!.drawing);
    const gq = dq.line.getContext('2d')!; gq.fillStyle = '#ff3366'; gq.fillRect(0, 0, W, H); dq.rev++;
    app.setWorkspace('draw');
    // a ring: 20..180 × 10..90 with a 60..140 × 30..70 hole
    const sel = new Uint8Array(W * H); let n = 0;
    for (let y = 10; y < 90; y++) for (let x = 20; x < 180; x++) if (!(x >= 60 && x < 140 && y >= 30 && y < 70)) { sel[y * W + x] = 1; n++; }
    (app as unknown as { takeSelection(a: unknown, p: unknown, e: boolean): void }).takeSelection({ mask: sel, x0: 20, y0: 10, x1: 179, y1: 89 }, [[20, 10], [179, 10], [179, 89], [20, 89]], true);
    const ok = app.selectionToMask();
    const qm = q.layer.shapeMasks ?? [];
    check('To mask: a ring becomes an Add outline and a Subtract hole', ok && qm.length === 2 && qm[0]!.mode === 'add' && qm[1]!.mode === 'subtract' && qm.every((m) => m.path.value.points.length === 4), qm.map((m) => `${m.mode}:${m.path.value.points.length}`).join(' '));
    check('… as one Undo step', app.history.peekUndo()?.label === 'Shape masks from selection', app.history.peekUndo()?.label);
    const out = render(0);
    check('… and the layer shows only the ring', alpha(out, 25, 15) === 255 && alpha(out, 100, 50) === 0 && alpha(out, 5, 5) === 0, `${alpha(out, 25, 15)} ${alpha(out, 100, 50)} ${alpha(out, 5, 5)}`);
    app.clearSpatialSelection();
    const back = app.selectFromMasks(), a = app.spatialSelection;
    let m = 0; if (a) for (const v of a.mask) m += v;
    check('Select mask: the selection is what the masks show', back && m === n && !!a && a.mask[50 * W + 100] === 0, `${m} of ${n}`);
    app.clearSpatialSelection();
    app.setWorkspace('motion');
    const lq = q.layer, at = (v: Vec2) => ed.hitLayer(((mm) => [mm[0] * v[0] + mm[2] * v[1] + mm[4], mm[1] * v[0] + mm[3] * v[1] + mm[5]] as Vec2)(ed.matrixOf(lq)))?.id ?? null;
    check('A click on the ring picks the layer; in the hole or outside it does not', at([30, 15]) === lq.id && at([100, 50]) === null && at([5, 5]) === null, `${at([30, 15])} ${at([100, 50])} ${at([5, 5])}`);
    app.undo();
    await (app as unknown as { historyChain: Promise<void> }).historyChain;
    check('Undo takes both masks away', !(q.layer.shapeMasks?.length), `${q.layer.shapeMasks?.length}`);
    app.setWorkspace('draw');
    check('… and Select mask has nothing to select', !app.hasShapeMasks && !app.selectFromMasks());
  }
  // Draw: draw and edit the layer's masks on the page, with real pointer events; SVG to masks
  {
    const r = new Project(W, H); r.comp.duration = 4; app.loadProject(r);
    const dr = r.drawing(r.layer.exposures[0]!.drawing);
    const gr = dr.line.getContext('2d')!; gr.fillStyle = '#33aa66'; gr.fillRect(0, 0, W, H); dr.rev++;
    app.setWorkspace('draw'); app.setTool('brush');
    // the test page's canvas is tiny; a real zoom keeps the tap reach (12 screen px) realistic
    app.view.zoom = 3; app.view.x = 0; app.view.y = 0; app.view.rot = 0;
    const ptr = (type: string, v: Vec2) => {
      const q = app.view.docToScreen(v[0], v[1]), b = canvas.getBoundingClientRect();
      const e = new PointerEvent(type, { bubbles: true, cancelable: true, clientX: b.left + q.x, clientY: b.top + q.y, pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true });
      (type === 'pointerup' ? window : canvas).dispatchEvent(e);
    };
    const tap = (v: Vec2) => { ptr('pointerdown', v); ptr('pointerup', v); };
    const drawnBefore = dr.rev;
    check('Draw mask starts drawing on the page', app.drawPageMask() && app.pageMasksActive && !!ed.masks.draft);
    for (const v of [[40, 20], [160, 20], [160, 80], [40, 80]] as Vec2[]) tap(v);
    check('… taps on the canvas add points and do not paint', ed.masks.draft?.path.points.length === 4 && dr.rev === drawnBefore, `${ed.masks.draft?.path.points.length} ${dr.rev - drawnBefore}`);
    tap([40, 20]);
    const rm = r.layer.shapeMasks ?? [];
    check('Tapping the first point closes it: one mask, one Undo, now editing it', rm.length === 1 && rm[0]!.path.value.points.length === 4 && app.history.peekUndo()?.label === 'Draw shape mask' && ed.masks.editing === rm[0]!.id && app.pageMasksActive, `${rm.length} ${app.history.peekUndo()?.label}`);
    let o = render(0);
    check('… and the layer shows only inside it', alpha(o, 100, 50) === 255 && alpha(o, 10, 10) === 0, `${alpha(o, 100, 50)} ${alpha(o, 10, 10)}`);
    ptr('pointerdown', [160, 20]); ptr('pointermove', [175, 20]); ptr('pointermove', [190, 20]); ptr('pointerup', [190, 20]);
    const p1 = r.layer.shapeMasks![0]!.path.value.points[1]!;
    check('Dragging a point moves it (one Undo step)', Math.abs(p1[0] - 190) < 0.01 && Math.abs(p1[1] - 20) < 0.01 && app.history.peekUndo()?.label === 'Move mask point', `${p1} ${app.history.peekUndo()?.label}`);
    o = render(0);
    check('… and the picture follows', alpha(o, 180, 30) === 255, `${alpha(o, 180, 30)}`);
    app.stopPageMasks();
    check('Done stops editing; the Select row offers Edit mask', !app.pageMasksActive && app.layerHasMasks);
    const before = dr.rev; tap([100, 50]);
    check('… and the canvas paints again', dr.rev !== before || app.history.peekUndo()?.label !== 'Move mask point', `${dr.rev - before}`);
    check('Edit mask opens the mask on the page again', app.editPageMasks() && ed.masks.editing === r.layer.shapeMasks![0]!.id);
    app.stopPageMasks();

    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><path d="M0 0H100V100H0Z M25 25H75V75H25Z" fill="#000"/><circle cx="150" cy="50" r="20" fill="#000"/></svg>';
    const ok = await app.masksFromSvg(svg);
    const sm = r.layer.shapeMasks ?? [];
    check('SVG to mask: a square with a hole and a circle give Add, Subtract, Add', ok && sm.length === 4 && sm.slice(1).map((m) => m.mode).join() === 'add,subtract,add' && app.history.peekUndo()?.label === 'Shape masks from SVG', sm.map((m) => m.mode).join());
    check('… fitted to the page (the square from 0,0 to 100,100)', JSON.stringify(sm[1]!.path.value.points) === JSON.stringify([[0, 0], [100, 0], [100, 100], [0, 100]]), JSON.stringify(sm[1]!.path.value.points));

    // feather and grow count in Motion's click test
    app.setWorkspace('motion');
    ed.masks.change(r.layer.id, sm[0]!.id, 'off', (m) => { m.visible = false; });
    ed.masks.change(r.layer.id, sm[1]!.id, 'off', (m) => { m.visible = false; });
    ed.masks.change(r.layer.id, sm[2]!.id, 'off', (m) => { m.visible = false; });
    const lr = r.layer, hit = (v: Vec2) => ed.hitLayer(((mm) => [mm[0] * v[0] + mm[2] * v[1] + mm[4], mm[1] * v[0] + mm[3] * v[1] + mm[5]] as Vec2)(ed.matrixOf(lr)))?.id ?? null;
    check('Only the circle: a click just outside it misses', hit([150, 50]) === lr.id && hit([174, 50]) === null);
    ed.masks.setNumber(lr.id, sm[3]!.id, 'expansion', 6);
    check('… and grown by 6 px it hits', hit([174, 50]) === lr.id && hit([178, 50]) === null, `${hit([174, 50])} ${hit([178, 50])}`);
  }
} catch (e) {
  check(`threw: ${e instanceof Error ? e.message : String(e)}`, false);
}
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
