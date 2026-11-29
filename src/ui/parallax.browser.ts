import { App } from '../app';
import { frameContent } from '../core/comp';
import { parallaxController } from '../core/parallax';
import { Project } from '../core/project';
import { exportGif } from '../io/exportgif';
import { exportVideo } from '../io/exportvideo';
import { DEFAULT_VIDEO } from '../io/videoplan';
import { decodeGif } from '../io/gifdecode';
import { captureProject, loadProjectFile } from '../io/projectio';
import { validateProjectFile } from '../io/schema';
import { drawComp } from '../view/composite';
import { MotionPanel } from './motion';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const motion = new MotionPanel(app, document.querySelector<HTMLElement>('#motion')!);
app.loadProject(new Project(640, 360)); app.project.comp.duration = 24; app.setWorkspace('motion');
const ed = app.editor;
const wait = (ms = 60) => new Promise<void>(r => setTimeout(r, ms));
const expect = (ok: unknown, reason: string) => { if (!ok) throw new Error(reason); };

let passed = 0, failed = 0;
const check = async (name: string, fn: () => void | Promise<void>) => {
  const li = document.createElement('li');
  try { await fn(); passed++; li.textContent = `PASS: ${name}`; } catch (e) { failed++; li.textContent = `FAIL: ${name}: ${(e as Error).message}`; console.error(e); }
  document.querySelector('#results')!.append(li);
};

// three layers, each a coloured square starting at x = 400: red (top), green, blue (bottom)
const first = ed.comp.layers[0]!.id;
const rows = [['Foreground', '#ff0000', 40], ['Midground', '#00ff00', 160], ['Background', '#0000ff', 280]] as const;
const ids: string[] = [];
for (const [name, colour, y] of [...rows].reverse()) {
  ed.select(null); ed.addLayer('drawings');
  const l = ed.primary!;
  ed.rename(l.id, name);
  ids.unshift(l.id);
  ed.edit('length', c => { const x = c.layers.find(y => y.id === l.id); if (x?.kind === 'drawings') x.exposures = [{ ...x.exposures[0]!, length: 24 }]; });
  if (l.kind !== 'drawings') throw new Error('no layer');
  const d = app.project.drawing(l.exposures[0]!.drawing), g = d.line.getContext('2d')!;
  g.fillStyle = colour; g.fillRect(400, y, 40, 40); d.rev++;
}
ed.deleteLayers([first]);
const [fg, mid, bg] = ids as [string, string, string];

/** Left edge of each square (red, green, blue) in a picture `scale` times the shot's size. */
const edges = (px: Uint8ClampedArray, width: number, scale = 1) => rows.map(([, colour, y]) => {
  const want = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
  const line = Math.round((y + 20) * scale);
  for (let x = 0; x < width; x++) {
    const at = (line * width + x) * 4;
    if (want.every((v, i) => Math.abs(px[at + i]! - v) < 80)) return Math.round(x / scale);
  }
  return -1;
});
const shot = (frame: number, project = app.project, parallax?: boolean) => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 360;
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 640, 360);
  drawComp(g, project, project.main, frame, parallax === undefined ? { export: true, backgrounds: true } : { parallax });
  return edges(g.getImageData(0, 0, 640, 360).data, 640).join();
};

const panel = () => document.querySelector<HTMLElement>('.mparallax')!;
const row = (id: string) => panel().querySelector<HTMLElement>(`.mp-layer[data-layer="${id}"]`)!;
const control = () => parallaxController(ed.comp)!;
const par = (key: string) => panel().querySelector<HTMLElement>(`[data-par="${key}"]`)!;
const slide = async (key: string, value: number) => {
  const s = par(key).querySelector<HTMLInputElement>('input')!;
  s.value = String(value); s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); await wait();
};
const press = async (sel: string) => { panel().querySelector<HTMLButtonElement>(sel)!.click(); await wait(); };
const open = () => [...document.querySelectorAll<HTMLButtonElement>('.motion-menus button')].find(b => b.textContent?.trim() === 'Parallax')!;

// the middle layer already has its own motion: 0 → +20 px over the pan
ed.setValue(mid, 'position', [320, 180]); ed.toggleKey(mid, 'position'); app.setFrame(12); ed.setValue(mid, 'position', [340, 180]); app.setFrame(0);

await check('Three selected layers and Parallax: the panel lists them as Near, Middle and Far', async () => {
  app.history.clear();
  ed.select(fg); ed.select(mid, true); ed.select(bg, true);
  expect(open(), 'no Parallax button'); open().click(); await wait();
  expect(!panel().hidden, 'panel did not open');
  const got = ids.map(id => row(id).querySelector('[aria-pressed="true"]')?.getAttribute('data-depth')).join();
  expect(got === 'near,middle,far', `depths: ${got}`);
  expect(ids.every(id => row(id).querySelector<HTMLInputElement>('input')!.checked), 'not ticked');
  expect(row(fg).textContent?.includes('Foreground'), 'no layer name');
  expect(app.history.peekUndo()?.label === 'Add Parallax', 'not one named step');
  expect(document.querySelector('[data-prop="par:panX"]') && document.querySelector('[data-prop="par:strength"]'), 'no timeline rows');
});

await check('◆ then the slider key Pan X; +180 px shifts 180, 90, 36 on top of the layer motion', async () => {
  await press('[data-par="panX"] .mp-key');
  app.setFrame(12); await wait();
  await slide('panX', 180);
  expect(control().parallax!.panX.keys.map(k => `${k.f}:${k.v}`).join() === '0:0,12:180', JSON.stringify(control().parallax!.panX.keys));
  expect(shot(0) === '400,400,400', `frame 0: ${shot(0)}`);
  expect(shot(12) === '220,330,364', `frame 12: ${shot(12)}`); // green: 400 + 20 own − 90
  expect(shot(6) === '310,365,382', `frame 6: ${shot(6)}`);
  expect(par('panX').querySelector('.mp-value')!.textContent === '180 px', 'value not shown');
  expect(par('panX').querySelector('.mp-key')!.classList.contains('on'), 'diamond not on');
});

await check('One slider change is one Undo step, and Redo restores it', async () => {
  app.undo(); await wait(); expect(shot(12) === '400,420,400', `undo: ${shot(12)}`);
  app.redo(); await wait(); expect(shot(12) === '220,330,364', `redo: ${shot(12)}`);
});

await check('Preview without parallax changes only the canvas: nothing saved, no history, Play turns it off', async () => {
  const screen = () => document.querySelector<HTMLCanvasElement>('#canvas')!.toDataURL();
  app.requestRender(); await wait(200);
  const before = screen(), json = JSON.stringify(ed.comp.layers), last = app.history.peekUndo();
  await press('.mp-compare');
  await wait(200);
  expect(ed.parallaxCompare && screen() !== before, 'canvas did not change');
  expect(shot(12) === '220,330,364', `export changed: ${shot(12)}`);
  expect(shot(12, app.project, false) === '400,420,400', `compare picture: ${shot(12, app.project, false)}`);
  expect(JSON.stringify(ed.comp.layers) === json && app.history.peekUndo() === last, 'it changed the document');
  app.togglePlay(); await wait(); expect(!ed.parallaxCompare, 'still comparing in playback'); app.togglePlay(); app.setFrame(12); await wait();
  await press('.mp-compare'); open().click(); await wait();
  expect(!ed.parallaxCompare && panel().hidden, 'closing left it on');
  open().click(); await wait();
});

await check('0% Strength shows the original motion', async () => {
  await slide('strength', 0);
  expect(shot(12) === '400,420,400', `0%: ${shot(12)}`);
  app.undo(); await wait();
});

await check('Frames reached in playback match the same frames scrubbed', async () => {
  app.setFrame(0); app.togglePlay();
  const seen = new Map<number, string>();
  for (let i = 0; i < 30; i++) { await wait(40); seen.set(app.frame, shot(app.frame)); }
  app.togglePlay();
  expect(seen.size > 3, `only ${seen.size} frames played`);
  for (const [f, v] of seen) { app.setFrame(f); expect(shot(f) === v, `frame ${f}: ${shot(f)} vs ${v}`); }
  app.setFrame(12); await wait();
});

await check('Unticking a layer removes only that layer; Undo restores it', async () => {
  row(mid).querySelector<HTMLInputElement>('input')!.click(); await wait();
  expect(shot(12) === '220,420,364', `removed: ${shot(12)}`);
  expect(row(mid).textContent?.includes('Not in Parallax'), 'panel does not say so');
  app.undo(); await wait(); expect(shot(12) === '220,330,364', `undone: ${shot(12)}`);
});

await check('Saved and reopened: same depths, keys and pictures (format 17)', async () => {
  const saved = await captureProject(app.project, { mode: 'archive' }).settle();
  expect(saved.file.schema === 17, `schema ${saved.file.schema}`);
  const back = loadProjectFile(validateProjectFile(JSON.parse(JSON.stringify(saved.file)))).project;
  for (const [id, d] of app.project.drawings) back.drawings.set(id, d); // the same pixels; the settings are what reloads
  for (const f of [0, 6, 12, 23]) {
    expect(shot(f, back) === shot(f), `frame ${f}: ${shot(f, back)} vs ${shot(f)}`);
    expect(frameContent(back.comps, back.main, f).key === frameContent(app.project.comps, app.project.main, f).key, `frame ${f} key`);
  }
});

await check('GIF export has the same positions at the same frame, even while comparing', async () => {
  await press('.mp-compare');
  const blob = await exportGif(app.project, false, new AbortController().signal, { pin: async () => {}, unpin: () => {} }, () => {});
  const gif = decodeGif(new Uint8Array(await blob.arrayBuffer()));
  await press('.mp-compare');
  const per = gif.frames.length / 24, k = gif.width / 640;
  for (const f of [0, 12]) {
    const got = edges(gif.frames[Math.round(f * per)]!.rgba, gif.width, k), want = shot(f).split(',').map(Number);
    expect(got.every((v, i) => Math.abs(v - want[i]!) <= Math.ceil(1 / k)), `frame ${f}: ${got} vs ${want} (${gif.frames.length} frames, ${gif.width} wide)`);
  }
});

await check('MP4 export has the same positions at the same frames', async () => {
  const result = await exportVideo(app.project, DEFAULT_VIDEO, () => {}, new AbortController().signal, { pin: async () => {}, unpin: () => {} });
  const video = document.createElement('video');
  video.muted = true;
  video.src = URL.createObjectURL(result.blob);
  await new Promise((r, j) => { video.onloadeddata = r; video.onerror = () => j(new Error('the MP4 did not open')); });
  const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!, k = c.width / 640, fps = app.project.comp.fps;
  for (const f of [0, 6, 12]) {
    await new Promise(r => { video.onseeked = r; video.currentTime = (f + 0.5) / fps; });
    g.drawImage(video, 0, 0);
    const got = edges(g.getImageData(0, 0, c.width, c.height).data, c.width, k), want = shot(f).split(',').map(Number);
    expect(got.every((v, i) => Math.abs(v - want[i]!) <= 3), `frame ${f}: ${got} vs ${want} (${c.width} wide)`);
  }
  URL.revokeObjectURL(video.src);
});

await check('A group in Parallax moves as one piece: Parallax inside it is not added on top', async () => {
  const made = ed.group([fg, mid])!;
  ed.setParallax([made], 'near');
  ed.enter(made);
  ed.setParallax([ed.comp.layers[0]!.id], 'near');
  ed.setValue(parallaxController(ed.comp)!.id, 'par:panX', 100);
  ed.exit();
  await wait();
  expect(shot(12) === '220,240,364', `group: ${shot(12)}`); // both squares once by 180; green keeps its own +20
  app.undo(); app.undo(); app.undo(); app.undo(); await wait();
});

await check('Remove Parallax restores the original shot in one step', async () => {
  await press('.mp-remove');
  expect(!parallaxController(ed.comp) && shot(12) === '400,420,400', `removed: ${shot(12)}`);
  app.undo(); await wait(); expect(shot(12) === '220,330,364', `undo: ${shot(12)}`);
});

await check('Panel buttons and ticks are at least 44 px tall', () => {
  const small = [...panel().querySelectorAll<HTMLElement>('.mi-body button, .mp-pick')].filter(e => e.offsetHeight < 44);
  expect(!small.length, small.map(e => `${e.className} ${e.textContent} ${e.offsetHeight}`).join('; '));
});

motion.update();
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
