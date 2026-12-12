/** Actual App, Motion panel and Camera box dialog: the window, its overlay, exports, reload and Undo. */
import { App } from '../app';
import { Project } from '../core/project';
import { setKey, staticProp, type Vec2 } from '../core/anim';
import { deliverySize, type CameraLayer } from '../core/comp';
import { drawComp } from '../view/composite';
import { captureProject, loadProjectFile } from '../io/projectio';
import { validateProjectFile } from '../io/schema';
import { exportSequence } from '../io/exportseq';
import { DEFAULT_EXPORT } from '../io/exportplan';
import { readZip } from '../io/zip';
import { planVideo } from '../io/videoplan';
import { exportVideo, videoSupport } from '../io/exportvideo';
import { CameraBoxUI } from './camerabox';
import { MotionPanel } from './motion';

const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
const app = new App(canvas, stage);
const motion = new MotionPanel(app, document.querySelector<HTMLElement>('#motion')!), box = new CameraBoxUI(app);
motion.openCameraBox = () => box.show();
const refresh = () => { document.body.className = `ui-simple ws-${app.workspace}`; motion.update(); };
app.onFrameChange = refresh; app.onWorkspaceChange = refresh; app.editor.onChange = refresh; app.history.onChange = refresh;
const P = 640;
const p0 = new Project(P, P); p0.comp.duration = 24; p0.comp.background = '#ffffff';
app.loadProject(p0); app.setWorkspace('motion');
const wait = (ms = 80) => new Promise<void>(r => setTimeout(r, ms));
const expect = (ok: unknown, reason: string) => { if (!ok) throw new Error(reason); };
const button = (name: string, root: ParentNode = document) => { const b = [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === name || b.textContent?.trim() === name); if (!b) throw new Error(`Missing ${name}`); return b; };
const click = (name: string, root: ParentNode = document) => { const b = button(name, root); expect(!b.disabled, `Disabled ${name}`); b.click(); };
const field = <T extends HTMLElement = HTMLInputElement>(name: string) => document.querySelector<T>(`[aria-label="${name}"]`)!;
const input = (name: string, value: string) => { const n = field<HTMLInputElement | HTMLSelectElement>(name); n.value = value; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); };
let passed = 0, failed = 0;
const errors: string[] = []; addEventListener('error', e => errors.push(e.message));
async function check(name: string, test: () => unknown | Promise<unknown>) { const li = document.createElement('li'); try { await test(); passed++; li.textContent = `PASS: ${name}`; } catch (e) { failed++; li.textContent = `FAIL: ${name}: ${e}`; box.close(); } document.querySelector('#results')!.append(li); }

// art across the page: a grey field and a green 10-px marker at the page centre
const art = app.drawing.line.getContext('2d')!;
app.project.layer.exposures[0]!.length = 24;
art.fillStyle = '#808080'; art.fillRect(0, 0, P, P); art.fillStyle = '#00c000'; art.fillRect(P / 2 - 5, P / 2 - 5, 10, 10); app.drawing.rev++;
await wait(200);
const cam = () => app.project.comp.layers.find(l => l.kind === 'camera') as CameraLayer | undefined;
/** The export compositor at the delivery size, as every final render draws it. */
function render(frame: number) {
  const size = deliverySize(app.project.comp), c = document.createElement('canvas'); c.width = size.width; c.height = size.height;
  drawComp(c.getContext('2d')!, app.project, app.project.comp, frame, { export: true, backgrounds: true, frame: size }); return c;
}
const pixel = (c: HTMLCanvasElement, x: number, y: number) => [...c.getContext('2d')!.getImageData(x, y, 1, 1).data];
const green = (px: number[]) => px[1]! > 150 && px[0]! < 60 && px[2]! < 60;
const hash = (c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]!) | 0; return `${c.width}x${c.height}:${h}`; };
/** Paint the stage now (a background tab gets no animation frames). */
const paintNow = () => (app as unknown as { render(): void }).render();
const screen = (doc: Vec2) => { const s = app.view.docToScreen(doc[0], doc[1]), k = canvas.width / canvas.clientWidth; return [...canvas.getContext('2d')!.getImageData(Math.round(s.x * k), Math.round(s.y * k), 1, 1).data, Math.round(s.x), Math.round(s.y)]; };

let pageHash = '';
await check('A camera with no box renders exactly as before, at the page size', async () => {
  const before = render(0); pageHash = hash(before);
  app.editor.addLayer('camera'); await wait();
  expect(cam() && !cam()!.win, 'no plain camera');
  expect(hash(render(0)) === pageHash && render(0).width === P, 'a plain camera changed the picture');
});

await check('Camera box dialog: shape lock, readout, Apply is one Undo step, Escape closes', async () => {
  app.history.clear(); app.editor.select(cam()!.id); box.show(); await wait();
  const dialog = document.querySelector('.camera-box')!;
  expect(dialog && field<HTMLSelectElement>('Camera').value === cam()!.id, 'dialog did not pick the selected camera');
  input('Shape', '16:9'); input('Window width (px)', '320'); await wait();
  expect(field('Window height (px)').value === '180', `16:9 lock gave ${field('Window height (px)').value}`);
  expect(dialog.querySelector('.camerabox-readout')!.textContent === `Window 320×180 → exports 320×180 (16:9) from a ${P}×${P} page`, dialog.querySelector('.camerabox-readout')!.textContent!);
  for (const b of dialog.querySelectorAll<HTMLButtonElement>('button')) if (!b.hidden) expect(b.getBoundingClientRect().height >= 43.5, `${b.textContent} is under 44 px`);
  click('Apply camera box', dialog); await wait();
  expect(!document.querySelector('.camera-box'), 'dialog stayed open');
  expect(cam()!.win?.w === 320 && cam()!.win?.h === 180, JSON.stringify(cam()!.win));
  expect(!app.editor.throughCamera && app.editor.primary?.id === cam()!.id, 'Apply should select the camera and leave its box on screen (not Look through)');
  app.undo(); await wait(); expect(!cam()!.win && !app.history.canUndo, 'Apply was not one step'); app.redo(); await wait();
  expect(cam()!.win?.w === 320, 'redo lost the box');
  box.show(); await wait(); document.querySelector('.camera-box')!.dispatchEvent(new Event('cancel', { cancelable: true })); await wait();
  expect(!document.querySelector('.camera-box'), 'Escape left the dialog open');
});

await check('The export is the window: 320×180, page centre in the middle, art outside cropped', async () => {
  const c = render(0);
  expect(c.width === 320 && c.height === 180, `${c.width}×${c.height}`);
  expect(green(pixel(c, 160, 90)), `centre ${pixel(c, 160, 90)}`);
  expect(!green(pixel(c, 150, 90)) && !green(pixel(c, 170, 90)), 'marker is not 10 px wide');
});

await check('A pan key moves the picture by delivery pixels; PNG sequence writes 320×180 images', async () => {
  const id = cam()!.id;
  app.editor.edit('Pan', c => { const l = c.layers.find(x => x.id === id)!; l.transform.position = setKey(setKey(staticProp<Vec2>([P / 2, P / 2]), 0, [P / 2, P / 2]), 10, [P / 2 + 100, P / 2]); });
  const at10 = render(10);
  expect(green(pixel(at10, 60, 90)) && !green(pixel(at10, 160, 90)), `frame 10 marker ${pixel(at10, 60, 90)}`);
  const result = await exportSequence(app.project, { ...DEFAULT_EXPORT, name: 'box', passes: ['combined'], background: 'white' }, [], () => {}, undefined, app.residency);
  const zip = await readZip(result.zip), manifest = JSON.parse(new TextDecoder().decode(zip.get('box/export.json')!));
  expect(manifest.size.width === 320 && manifest.size.height === 180, JSON.stringify(manifest.size));
  const at = async (n: number) => { const bmp = await createImageBitmap(new Blob([zip.get(`box/combined/box_${String(n).padStart(4, '0')}.png`)! as BlobPart])); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d')!.drawImage(bmp, 0, 0); bmp.close(); return c; };
  const f1 = await at(1), f11 = await at(11);
  expect(f1.width === 320 && f1.height === 180 && green(pixel(f1, 160, 90)), `PNG 1 ${f1.width}×${f1.height}`);
  expect(green(pixel(f11, 60, 90)), `PNG 11 marker ${pixel(f11, 60, 90)}`);
});

await check('Video plans from the window (720p = 320×180, no letterbox) and an MP4 encodes at that size', async () => {
  const plan = planVideo(app.project, { format: 'mp4', size: '720p', quality: 'standard', background: 'white' });
  expect(plan.width === 320 && plan.height === 180 && plan.x === 0 && plan.y === 0, `${plan.width}×${plan.height}`);
  const support = await videoSupport(plan);
  if (!support.codec) { (document.querySelector('#notes')!).textContent = `MP4 not encoded here: ${support.message}`; return; }
  const out = await exportVideo(app.project, plan.options, () => {}, new AbortController().signal, app.residency);
  const video = document.createElement('video'); video.muted = true; video.src = URL.createObjectURL(out.blob);
  await new Promise<void>((resolve, reject) => { video.onloadedmetadata = () => resolve(); video.onerror = () => reject(new Error('MP4 did not load')); });
  expect(video.videoWidth === 320 && video.videoHeight === 180, `MP4 ${video.videoWidth}×${video.videoHeight}`);
  URL.revokeObjectURL(video.src);
});

await check('Looking through the box dims the letterbox, not the window; the page view shows the box outline', async () => {
  app.setFrame(0); app.editor.throughCamera = true; app.fit(); await wait(120); paintNow();
  const inside = screen([P / 2, P / 2 + 60]), band = screen([P / 2, 60]);
  expect(inside[0]! > 110 && band[0]! < inside[0]! - 40, `inside ${inside} band ${band}`);
  app.editor.throughCamera = false; app.editor.select(null); paintNow();
  const open = screen([P / 2, 60]);
  expect(open[0]! > band[0]! + 40, `page view still dims the band: ${open}`);
});

await check('Corner drag resizes the window, keeping its shape, as one Undo step', async () => {
  const c = cam()!; app.editor.select(c.id); app.editor.throughCamera = false; app.history.clear();
  const corners = app.editor.corners(c), tl = corners[0]!, anchor: Vec2 = [P / 2, P / 2];
  const grabbed = app.editor.gestureStart(tl, app.view.zoom); expect(grabbed, 'corner not grabbed');
  app.editor.gestureMove([anchor[0] + (tl[0] - anchor[0]) * 1.5, anchor[1] + (tl[1] - anchor[1]) * 1.5]); app.editor.gestureEnd();
  expect(cam()!.win?.w === 480 && cam()!.win?.h === 270, JSON.stringify(cam()!.win));
  app.undo(); await wait(); expect(cam()!.win?.w === 320 && !app.history.canUndo, 'resize was not one step');
});

await check('Save, reopen: the box, its delivery size and the reader version survive', async () => {
  const captured = await captureProject(app.project, { mode: 'archive' }).settle();
  expect(captured.file.schema === 22, `schema ${captured.file.schema}`);
  const loaded = loadProjectFile(validateProjectFile(JSON.parse(JSON.stringify(captured.file))));
  const reopened = loaded.project.comp.layers.find(l => l.kind === 'camera') as CameraLayer;
  expect(reopened.win?.w === 320 && reopened.win?.h === 180, JSON.stringify(reopened.win));
  expect(JSON.stringify(reopened) === JSON.stringify(cam()), 'camera changed on reopen');
  const size = deliverySize(loaded.project.comp); expect(size.width === 320 && size.height === 180, JSON.stringify(size));
});

await check('Remove box returns to the page picture', async () => {
  app.editor.setCameraWindow(cam()!.id, null); app.editor.edit('Unpan', c => { const l = c.layers.find(x => x.kind === 'camera')!; l.transform.position = staticProp<Vec2>([P / 2, P / 2]); });
  expect(hash(render(0)) === pageHash, 'page picture changed after removing the box');
  expect(!errors.length, errors.join('; '));
});

document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
