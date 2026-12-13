/** A selection as a painting stencil: the real App and Bubbles, an in-memory project, no library/autosave. */
import { App } from '../app';
import { Project } from '../core/project';
import { captureProject, loadProjectFile } from '../io/projectio';
import { parseProjectFile, stringifyProjectFile } from '../io/schema';
import { Bubbles } from './bubbles';

// device preferences this page changes, put back exactly as they were at the end
const saved = Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).map((k) => [k, localStorage.getItem(k)!] as const);
for (const k of ['2dope.symmetry', '2dope.guide', '2dope.guide.assist', '2dope.inkpaint', '2dope.quickshape', '2dope.fill.mode', '2dope.select.shape', '2dope.ui.level', '2dope.eraser.vector']) localStorage.removeItem(k);
const stage = document.querySelector<HTMLElement>('#stage')!, canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const app = new App(canvas, stage);
app.loadProject(new Project(128, 128));
app.project.comp.duration = 24;
app.setWorkspace('draw');
app.setFrame(0);
const bubbles = new Bubbles(app, stage, { brushLibrary() {}, colorPanel() {}, layers() {}, layerCards() {}, fit: () => app.refit(), editShape() {} });
bubbles.setLevel('simple', false);
const refresh = () => bubbles.update();
app.onFrameChange = refresh; app.onCompChange = refresh; app.onToolChange = refresh; app.onBrushChange = refresh; app.onShapeChange = refresh; app.history.onChange = refresh;
const notices: string[] = [];
app.onNotice = (m) => notices.push(m);
const settle = (ms = 140) => new Promise<void>((r) => setTimeout(r, ms));
const options = () => document.querySelector<HTMLElement>('.bub-ctx')!;
const chip = (name: string) => [...options().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.getAttribute('aria-label') === name) ?? null;
function pointer(type: string, x: number, y: number) {
  const r = canvas.getBoundingClientRect(), p = app.view.docToScreen(x, y);
  canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, pressure: 1, clientX: r.left + p.x, clientY: r.top + p.y }));
}
/** A straight stroke through the points, with pen-up unless `hold`. */
function stroke(pts: [number, number][], up = true) {
  pointer('pointerdown', pts[0]![0], pts[0]![1]);
  const [x0, y0] = pts[0]!;
  for (const [x1, y1] of pts.slice(1)) for (let k = 1; k <= 8; k++) pointer('pointermove', x0 + ((x1 - x0) * k) / 8, y0 + ((y1 - y0) * k) / 8);
  if (up) pointer('pointerup', pts[pts.length - 1]![0], pts[pts.length - 1]![1]);
}
const across = (y: number): [number, number][] => [[20, y], [108, y]];
const px = (c: HTMLCanvasElement, x: number, y: number) => [...c.getContext('2d')!.getImageData(x, y, 1, 1).data];
const alpha = (x: number, y: number) => px(app.drawing.line, x, y)[3]!;
/** Every pixel of the line plane outside the selected box, in these rows, is still `a`. */
function outsideUnchanged(y0: number, y1: number, x0: number, x1: number, before: Uint8ClampedArray): boolean {
  const d = app.drawing.line.getContext('2d')!.getImageData(0, 0, 128, 128).data;
  for (let y = y0; y < y1; y++) for (let x = 0; x < 128; x++) if (x < x0 || x >= x1) for (let c = 0; c < 4; c++) if (d[(y * 128 + x) * 4 + c] !== before[(y * 128 + x) * 4 + c]) return false;
  return true;
}
const snapshot = () => app.drawing.line.getContext('2d')!.getImageData(0, 0, 128, 128).data;
function brush(tool: 'brush' | 'eraser' | 'pen' = 'brush') {
  app.setSmudging(false);
  app.setTool(tool);
  app.setPlane('line');
  app.setColor('#ff0000');
  Object.assign(app.brush, { size: 8, opacity: 1, smoothing: 0, stabilize: 0, motionFilter: 0, taperStart: 0, taperEnd: 0, postSmooth: 0, grain: 0 });
}
/** Clear the page and every temporary state between checks. */
async function fresh() {
  app.clearSpatialSelection();
  app.setSymmetry('off');
  app.project.layer.alphaLock = false;
  app.quickShape = false;
  for (const c of [app.drawing.line, app.drawing.fill]) c?.getContext('2d')!.clearRect(0, 0, 128, 128);
  app.drawing.vectors = [];
  app.history.clear();
  brush();
  await settle();
}
/** Select tool, a rectangle from (x0,y0) to (x1,y1). */
async function selectRect(x0: number, y0: number, x1: number, y1: number) {
  app.setTool('fill');
  app.setFillMode('lasso');
  app.setSelectShape('rect');
  app.setSelectOp('new');
  app.clearSpatialSelection();
  stroke([[x0, y0], [x1, y1]]);
  await settle();
}
let passed = 0, failed = 0;
function check(name: string, ok: boolean, info?: unknown) {
  const li = document.createElement('li');
  li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}${ok || info === undefined ? '' : ' ' + JSON.stringify(info)}`;
  document.querySelector('#results')!.append(li);
  if (ok) passed++; else failed++;
}

try {
  app.fit();
  await settle();
  await fresh();

  // 1. a new selection stays a selection
  await selectRect(40, 8, 88, 120);
  check('A new rectangle selection does not enter Transform', !!app.spatialSelection && !app.transforming);
  check('The Transform chip is the first selection action', !!chip('Transform') && !!chip('Deselect'));

  // 2. explicit shape and operation chips
  const shapeNames = ['Automatic', 'Freehand', 'Rectangle', 'Ellipse'], opNames = ['Add', 'Remove'];
  check('Every shape and operation has its own chip', [...shapeNames, ...opNames].every((n) => chip(n)));
  chip('Ellipse')!.click(); await settle();
  check('Ellipse sets the shape directly and is the only pressed shape', app.selectShape === 'ellipse' && shapeNames.every((n) => chip(n)!.getAttribute('aria-pressed') === String(n === 'Ellipse')));
  chip('Remove')!.click(); await settle();
  check('Remove sets the operation directly and is the only pressed operation', app.selectOp === 'subtract' && opNames.every((n) => chip(n)!.getAttribute('aria-pressed') === String(n === 'Remove')));
  chip('Remove')!.click(); chip('Rectangle')!.click(); await settle();
  check('Tapping Remove again goes back to a new selection', app.selectOp === 'new');
  check('Transform still starts from its chip', (() => { chip('Transform')!.click(); const on = app.transforming; app.cancelTransform(); return on; })());

  // 3. Brush across the boundary
  brush();
  const before3 = snapshot(), step0 = app.history.peekUndo();
  stroke(across(64)); await settle();
  check('Brush across the selection paints only inside it', alpha(30, 64) === 0 && alpha(64, 64) > 0 && alpha(100, 64) === 0, [alpha(30, 64), alpha(64, 64), alpha(100, 64)]);
  check('Pixels at the boundary are hard: nothing at x 39, paint at x 40 and 87, nothing at x 88', alpha(39, 64) === 0 && alpha(40, 64) === 255 && alpha(87, 64) === 255 && alpha(88, 64) === 0, [alpha(39, 64), alpha(40, 64), alpha(87, 64), alpha(88, 64)]);
  check('The clipped stroke is one undo step', app.history.peekUndo() !== step0 && app.history.peekUndo()?.label === 'Brush stroke');

  // 4. one Undo
  app.undo(); await settle();
  check('One Undo removes exactly that stroke', snapshot().every((v, i) => v === before3[i]) && app.history.peekUndo() === step0);

  // 5. a stroke entirely outside
  const canUndo5 = app.history.canUndo, top5 = app.history.peekUndo(), before5 = snapshot();
  stroke([[4, 30], [24, 30]]); await settle();
  check('A stroke outside the selection changes no pixels', snapshot().every((v, i) => v === before5[i]));
  check('A stroke outside the selection adds no undo step', app.history.canUndo === canUndo5 && app.history.peekUndo() === top5);

  // 7. the live preview is clipped while the pen is down
  stroke(across(80), false);
  const live = app.raster.displaySource();
  check('The live preview shows nothing outside the selection while drawing', px(live, 30, 80)[3] === 0 && px(live, 64, 80)[3]! > 0 && px(live, 100, 80)[3] === 0, [px(live, 30, 80)[3], px(live, 64, 80)[3], px(live, 100, 80)[3]]);
  pointer('pointerup', 108, 80); await settle();

  // 6. Eraser across the boundary
  await fresh();
  stroke(across(64)); await settle();
  await selectRect(40, 8, 88, 120);
  brush('eraser');
  stroke(across(64)); await settle();
  check('Eraser across the selection removes paint only inside', alpha(30, 64) > 0 && alpha(64, 64) === 0 && alpha(100, 64) > 0, [alpha(30, 64), alpha(64, 64), alpha(100, 64)]);
  const top6 = app.history.peekUndo();
  stroke([[4, 64], [30, 64]]); await settle();
  check('Erasing outside the selection does nothing and adds no undo step', alpha(20, 64) > 0 && app.history.peekUndo() === top6);

  // 8. Deselect, then a change of frame
  brush();
  app.clearSpatialSelection(); await settle();
  stroke(across(100)); await settle();
  check('After Deselect the same stroke paints on both sides', alpha(30, 100) > 0 && alpha(64, 100) > 0 && alpha(100, 100) > 0);
  await selectRect(40, 8, 88, 120);
  const frame = app.frame;
  app.setFrame(frame + 1); await settle();
  check('Changing frame drops the selection', !app.spatialSelection);
  brush();
  stroke(across(64)); await settle();
  check('After a frame change painting is unrestricted', alpha(30, 64) > 0 && alpha(100, 64) > 0);
  app.setFrame(frame); await settle();

  // 9. Alpha Lock with a selection
  await fresh();
  stroke(across(64)); await settle(); // red paint on both sides
  await selectRect(40, 8, 88, 120);
  brush();
  app.setColor('#0000ff');
  app.project.layer.alphaLock = true;
  stroke(across(64)); stroke(across(30)); await settle();
  const outRed = px(app.drawing.line, 30, 64), inBlue = px(app.drawing.line, 64, 64);
  check('Alpha Lock + selection recolours only inside', outRed[0]! > 200 && outRed[2]! < 50 && inBlue[2]! > 200 && inBlue[0]! < 50, { outRed, inBlue });
  check('Alpha Lock + selection keeps coverage (empty pixels inside stay empty)', alpha(64, 30) === 0 && alpha(30, 30) === 0);

  // 10. symmetry: mirrored dabs are clipped too (selection on the right only)
  await fresh();
  await selectRect(64, 8, 120, 120);
  brush();
  app.setSymmetry('vertical');
  stroke([[72, 40], [96, 40]]); await settle();
  check('Symmetry + selection: the stroke inside paints, its mirror outside does not', alpha(84, 40) > 0 && alpha(44, 40) === 0, [alpha(84, 40), alpha(44, 40)]);
  app.clearSpatialSelection();
  stroke([[72, 50], [96, 50]]); await settle();
  check('Without the selection the mirror paints (the check above is meaningful)', alpha(84, 50) > 0 && alpha(44, 50) > 0);

  // 11. Vector pen strokes keep to the selection
  const inSel = (x: number, y: number) => app.spatialSelection?.mask[Math.floor(y) * 128 + Math.floor(x)] === 1;
  const allInside = (vs: { points: { x: number; y: number }[] }[]) => vs.every((v) => v.points.every((p) => inSel(p.x, p.y)));
  await fresh();
  await selectRect(40, 8, 88, 120);
  brush('pen');
  const top11 = app.history.peekUndo();
  stroke(across(64)); await settle();
  const one = app.drawing.vectors;
  const xs = one.flatMap((v) => v.points.map((p) => p.x));
  check('A vector stroke across the selection keeps only its inside part, with both ends on the edges', one.length === 1 && allInside(one) && Math.min(...xs) < 41 && Math.max(...xs) > 87, { n: one.length, min: Math.min(...xs), max: Math.max(...xs) });
  check('The clipped vector stroke is one undo step', app.history.peekUndo() !== top11 && app.history.peekUndo()?.label === 'Vector stroke');
  app.undo(); await settle();
  check('Undo removes the clipped vector stroke', app.drawing.vectors.length === 0);
  // two separate selected areas: one stroke becomes two records
  app.setSelectOp('add'); app.setTool('fill'); app.setFillMode('lasso');
  stroke([[96, 8], [120, 120]]); await settle();
  app.setSelectOp('new');
  brush('pen');
  stroke(across(64)); await settle();
  const two = app.drawing.vectors;
  check('A vector stroke crossing two selected areas becomes two records, none outside', two.length === 2 && allInside(two) && new Set(two.map((v) => v.id)).size === 2, two.map((v) => v.id));
  check('Point editing works on each clipped piece', two.every((v) => { const ok = app.enterPointEdit(v.id) && app.pointStroke?.id === v.id; app.exitPointEdit(); return ok; }));
  await settle();
  // a stroke wholly outside: nothing, no undo step
  const n11 = app.drawing.vectors.length, top11b = app.history.peekUndo();
  notices.length = 0;
  stroke([[4, 30], [30, 30]]); await settle();
  check('A vector stroke outside the selection adds nothing and no undo step', app.drawing.vectors.length === n11 && app.history.peekUndo() === top11b && notices.includes('The stroke is outside the selection.'), notices);
  // symmetry: the mirrored copy outside the selection is dropped
  await fresh();
  await selectRect(64, 8, 120, 120);
  brush('pen');
  app.setSymmetry('vertical');
  stroke([[72, 40], [96, 40]]); await settle();
  check('Symmetry + selection: the vector copy outside is dropped', app.drawing.vectors.length === 1 && allInside(app.drawing.vectors));
  app.setSymmetry('off');

  // a vector QuickShape and Edit shape → Keep my stroke stay inside too
  await fresh();
  await selectRect(40, 8, 88, 120);
  brush('pen');
  app.quickShape = true;
  stroke(across(64), false); await settle(560); pointer('pointerup', 108, 64); await settle();
  const snapped = app.drawing.vectors;
  check('A vector QuickShape in a selection is clipped', !!app.lastShape && snapped.length === 1 && allInside(snapped));
  app.swapShape('stroke'); await settle();
  check('Edit shape → Keep my stroke keeps the vector line inside the selection, as one undo step', app.lastShape?.choice === 'stroke' && app.drawing.vectors.length === 1 && allInside(app.drawing.vectors) && app.history.peekUndo()?.label === 'Vector keep my stroke');
  app.quickShape = false;

  // 13–14. The vector eraser keeps to the selection
  await fresh();
  brush('pen');
  stroke(across(64)); await settle();
  const original = app.drawing.vectors[0]!;
  await selectRect(40, 8, 88, 120);
  app.setVectorErase('crossing');
  brush('eraser');
  const top13v = app.history.peekUndo();
  stroke([[4, 64], [30, 64]]); await settle();
  check('A vector eraser outside the selection changes no vector and adds no undo step', app.drawing.vectors.length === 1 && app.drawing.vectors[0] === original && app.history.peekUndo() === top13v);
  stroke([[50, 64], [70, 64]]); await settle();
  const left = app.drawing.vectors;
  const insideLeft = left.flatMap((v) => v.points).filter((p) => inSel(p.x, p.y) && p.x > 41 && p.x < 87);
  check('A vector eraser inside the selection cuts only inside; the outside ends stay', left.length >= 2 && insideLeft.length === 0 && left.some((v) => v.points.some((p) => p.x < 30)) && left.some((v) => v.points.some((p) => p.x > 100)), left.map((v) => v.id));
  app.undo(); await settle();
  check('Undo restores the original single vector record', app.drawing.vectors.length === 1 && app.drawing.vectors[0] === original);

  // 12. QuickShape and Edit shape keep the clip
  await fresh();
  await selectRect(40, 8, 88, 120);
  brush();
  app.quickShape = true;
  const before12 = snapshot(), step12 = app.history.peekUndo();
  stroke(across(64), false); await settle(560); pointer('pointerup', 108, 64); await settle();
  check('A QuickShape snapped inside a selection stays inside', !!app.lastShape && alpha(30, 64) === 0 && alpha(64, 64) > 0 && alpha(100, 64) === 0, { shape: !!app.lastShape, a: [alpha(30, 64), alpha(64, 64), alpha(100, 64)] });
  app.swapShape('stroke'); await settle();
  check('Edit shape → Keep my stroke stays inside the selection', app.lastShape?.choice === 'stroke' && outsideUnchanged(0, 128, 40, 88, before12) && alpha(64, 64) > 0);
  app.undo(); await settle();
  check('One Undo removes the kept stroke', snapshot().every((x, i) => x === before12[i]) && app.history.peekUndo() === step12);

  // stretch: Smudge
  await fresh();
  app.clearSpatialSelection();
  for (let y = 80; y <= 100; y += 4) stroke(across(y));
  await settle();
  await selectRect(40, 8, 88, 120);
  brush();
  Object.assign(app.brush, { size: 16 });
  app.setSmudging(true);
  const before13 = snapshot(), top13 = app.history.peekUndo();
  stroke([[30, 92], [30, 124]]); await settle();
  check('Smudge outside the selection changes nothing and adds no undo step', snapshot().every((x, i) => x === before13[i]) && app.history.peekUndo() === top13);
  stroke([[24, 92], [70, 124]]); await settle();
  let inside = 0;
  for (let y = 104; y < 128; y++) for (let x = 40; x < 88; x++) if (alpha(x, y) > 0) inside++;
  check('Smudge across the edge moves paint only inside the selection, with a hard edge', outsideUnchanged(0, 128, 40, 88, before13) && inside > 0, { inside });
  app.setSmudging(false);

  // Adjust: colour and blur change only what is inside the selection
  await fresh();
  stroke(across(64)); await settle();
  await selectRect(40, 8, 88, 120);
  const before14 = snapshot();
  app.beginAdjust('hsb'); app.setAdjust({ hue: 180 }); await settle(); app.applyAdjust(); await settle();
  const red = (x: number) => { const [r, g] = px(app.drawing.line, x, 64); return r! > 200 && g! < 60; };
  check('Adjust colour changes only the paint inside the selection, as one undo step', red(30) && red(100) && !red(64) && alpha(64, 64) > 0 && outsideUnchanged(0, 128, 40, 88, before14) && app.history.peekUndo()?.label === 'Hue, saturation, brightness', { at: [px(app.drawing.line, 30, 64), px(app.drawing.line, 64, 64)] });
  app.undo(); await settle();
  check('Undo puts the selected colour back', red(64));
  const before15 = snapshot();
  app.beginAdjust('blur'); app.setAdjust({ blur: 12 }); await settle(); app.applyAdjust(); await settle();
  let softened = false;
  for (let y = 50; y < 78 && !softened; y++) { const a = alpha(64, y); if (a > 0 && a < 250 && before15[(y * 128 + 64) * 4 + 3] !== a) softened = true; }
  check('Blur softens only inside the selection', softened && outsideUnchanged(0, 128, 40, 88, before15));
  await fresh();
  brush('pen'); stroke(across(40)); await settle();
  await selectRect(40, 8, 88, 120);
  app.beginAdjust('hsb'); app.setAdjust({ hue: 180 }); await settle(); app.applyAdjust(); await settle();
  const colours = app.drawing.vectors.map((v) => v.color.toLowerCase());
  check('A vector line across the edge changes colour only inside the selection', colours.length >= 2 && colours.includes('#ff0000') && colours.some((c) => c !== '#ff0000') && new Set(app.drawing.vectors.map((v) => v.id)).size === colours.length, { colours });
  app.undo(); await settle();
  check('Undo puts the whole vector line back', app.drawing.vectors.length === 1 && app.drawing.vectors[0]!.color.toLowerCase() === '#ff0000');
  await fresh();
  stroke([[4, 64], [30, 64]]); await settle();
  await selectRect(40, 8, 88, 120);
  notices.length = 0;
  app.beginAdjust('hsb');
  check('Adjust with nothing drawn inside the selection says so', !app.adjusting && notices.some((n) => n.startsWith('Nothing is drawn inside the selection')), { notices });

  // press inside the selection with Select and drag: the art moves, lifting applies it
  await fresh();
  stroke(across(64)); await settle();
  await selectRect(40, 8, 88, 120);
  const moveStep = app.history.peekUndo();
  stroke([[64, 64], [64, 94]]); await settle();
  check('Dragging inside the selection moves the selected art, not the rest', alpha(64, 94) > 0 && alpha(64, 64) === 0 && alpha(30, 64) > 0 && alpha(30, 94) === 0, [alpha(64, 94), alpha(64, 64), alpha(30, 64), alpha(30, 94)]);
  check('Lifting applies it as one undo step, the selection follows and Transform is not left open', !app.transforming && app.history.peekUndo() !== moveStep && app.history.peekUndo()?.label === 'Transform selection' && app.insideSelection(64, 125) && !app.insideSelection(64, 20));
  app.undo(); await settle();
  check('One Undo puts the art back', alpha(64, 64) > 0 && alpha(64, 94) === 0);
  app.setSelectOp('add'); app.setSelectShape('rect');
  stroke([[60, 60], [70, 70]]); await settle();
  check('With Add on, a drag inside draws more selection instead of moving', !app.transforming && alpha(64, 64) > 0 && app.history.peekUndo()?.label !== 'Transform selection');
  app.setSelectOp('new');

  // Automatic: press, then slide sideways before lifting to close gaps in the lines
  await fresh();
  const lg = app.drawing.line.getContext('2d')!;
  lg.fillStyle = '#000';
  // a box from 30 to 90 with a 6 px gap in its top edge
  lg.fillRect(30, 30, 25, 4); lg.fillRect(61, 30, 29, 4); lg.fillRect(30, 86, 60, 4); lg.fillRect(30, 30, 4, 60); lg.fillRect(86, 30, 4, 60);
  app.setTool('fill'); app.setFillMode('lasso'); app.setSelectShape('auto'); app.setSelectOp('new');
  app.autoGap = 0;
  pointer('pointerdown', 60, 60); pointer('pointerup', 60, 60); await settle();
  check('Automatic with no gap closing leaks through the gap', app.insideSelection(60, 60) && app.insideSelection(10, 10));
  app.clearSpatialSelection();
  const z = app.view.zoom;
  pointer('pointerdown', 60, 60);
  for (let k = 1; k <= 10; k++) pointer('pointermove', 60 + (k * 12) / z, 60);
  pointer('pointerup', 60 + 120 / z, 60); await settle();
  check('Sliding right closes the gap: only the inside of the box is selected', app.autoGap >= 6 && app.insideSelection(60, 60) && !app.insideSelection(10, 10), { gap: app.autoGap });
  check('The gap setting is remembered for Automatic', JSON.parse(localStorage.getItem('2dope.select.autogap') ?? 'null') === app.autoGap);
  app.autoGap = 4; localStorage.removeItem('2dope.select.autogap');

  // Rectangle: a second finger while dragging makes a square
  await fresh();
  app.setTool('fill'); app.setFillMode('lasso'); app.setSelectShape('rect'); app.setSelectOp('new');
  const touch = (type: string, x: number, y: number) => {
    const r = canvas.getBoundingClientRect(), q = app.view.docToScreen(x, y);
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 5, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: r.left + q.x, clientY: r.top + q.y }));
  };
  pointer('pointerdown', 20, 20); pointer('pointermove', 60, 40);
  touch('pointerdown', 110, 110);
  pointer('pointermove', 60, 42); pointer('pointerup', 60, 42); touch('pointerup', 110, 110); await settle();
  check('A second finger turns the rectangle into a square', app.insideSelection(30, 55) && !app.insideSelection(30, 70) && app.insideSelection(55, 30), { a: app.insideSelection(30, 55) });
  app.clearSpatialSelection();
  pointer('pointerdown', 20, 20); pointer('pointermove', 60, 40); pointer('pointerup', 60, 40); await settle();
  check('Without it the rectangle keeps its shape', app.insideSelection(30, 35) && !app.insideSelection(30, 55));

  // mask editing is never clipped by the artwork selection
  await fresh();
  app.addMask(); await settle();
  app.setMaskEditing(false); // Add mask starts editing it; select on the artwork first
  await selectRect(40, 8, 88, 120);
  app.setMaskEditing(true);
  brush();
  const mask = app.maskDrawing!, selected = !!app.spatialSelection;
  stroke(across(64)); await settle();
  const ma = (x: number) => px(mask.line, x, 64)[3]!;
  check('Painting a layer mask ignores the selection', app.editingMask && selected && ma(30) > 0 && ma(64) > 0 && ma(100) > 0, { editing: app.editingMask, selected, a: [ma(30), ma(64), ma(100)] });
  app.setMaskEditing(false);

  // Feather: Fill fades at the softened edge; Delete clears only its share
  await fresh();
  await selectRect(40, 40, 88, 88);
  app.featherSelection(12); await settle();
  app.setColor('#00ff00');
  app.fillSelectedArea(); await settle();
  const fa = (x: number) => px(app.drawing.fill!, x, 64)[3]!;
  check('Feather softens the selection edge for Fill', app.selectionFeather === 12 && fa(64) === 255 && fa(40) > 20 && fa(40) < 235 && fa(34) > 0 && fa(20) === 0, [fa(20), fa(34), fa(40), fa(64)]);
  // a brush stroke across the feathered edge fades there too
  app.featherSelection(12); brush(); stroke(across(64)); await settle();
  const la = (x: number) => px(app.drawing.line, x, 64)[3]!;
  check('A brush stroke fades at a feathered edge', la(64) > 240 && la(40) > 20 && la(40) < 235 && la(20) === 0, [la(20), la(40), la(64)]);
  app.setTool('fill'); app.setFillMode('lasso');
  check('Feather 0 makes the edge hard again', (app.featherSelection(0), app.selectionFeather === 0 && !app.insideSelection(37, 64) && app.insideSelection(41, 64)));
  // Save, then load on another drawing: the same region, with its feather
  app.featherSelection(6);
  app.saveSelection();
  const first = app.drawing;
  app.clearSpatialSelection(); app.flipAddFrame(true); await settle();
  const can = app.canLoadSelection, other = app.drawing !== first;
  app.loadSelection(); await settle();
  check('Load selection brings the saved region to another drawing', can && other && !!app.spatialSelection && app.insideSelection(64, 64) && !app.insideSelection(10, 10) && app.selectionFeather === 6, { can, other, f: app.selectionFeather });
  // the saved selection travels in the project file: reopen it and load again
  app.clearSpatialSelection();
  const { file } = await captureProject(app.project, { mode: 'archive' }).settle();
  app.loadProject(loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project); await settle();
  const reopened = app.canLoadSelection;
  app.loadSelection(); await settle();
  check('A saved selection is kept in the project file and loads after reopening', reopened && app.insideSelection(64, 64) && !app.insideSelection(10, 10) && app.selectionFeather === 6, { reopened, f: app.selectionFeather });
} catch (e) {
  check(String(e), false);
} finally {
  app.clearSpatialSelection();
  for (const k of Object.keys(localStorage)) if (k.startsWith('2dope.')) localStorage.removeItem(k);
  for (const [k, v] of saved) localStorage.setItem(k, v);
}
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed · ${innerWidth}×${innerHeight}`;
