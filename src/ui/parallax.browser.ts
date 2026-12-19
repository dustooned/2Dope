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

/** The whole picture at a frame, as bytes. */
const picture = (frame: number, project = app.project) => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 360;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff'; g.fillRect(0, 0, 640, 360);
  drawComp(g, project, project.main, frame, { export: true, backgrounds: true });
  return g.getImageData(0, 0, 640, 360).data;
};
const differing = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.reduce((n, v, i) => n + (v === b[i] ? 0 : 1), 0);
/** Top edge of each square in a picture `scale` times the shot's size. */
const topsOf = (px: Uint8ClampedArray, width: number, scale = 1) => rows.map(([, colour]) => {
  const want = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
  for (let at = 0; at < px.length; at += 4) if (want.every((v, i) => Math.abs(px[at + i]! - v) < 80)) return Math.round(Math.floor(at / 4 / width) / scale);
  return -1;
});
const tops = (frame: number, project = app.project) => topsOf(picture(frame, project), 640).join();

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
  expect(['panX', 'panY', 'strength'].every(k => document.querySelector(`[data-prop="par:${k}"]`)), 'no timeline rows');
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

await check('Saved and reopened: same depths, keys and pictures (format 18)', async () => {
  const saved = await captureProject(app.project, { mode: 'archive' }).settle();
  expect(saved.file.schema === 18, `schema ${saved.file.schema}`);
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
  ed.setParallax([made], 0);
  ed.enter(made);
  ed.setParallax([ed.comp.layers[0]!.id], 0);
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

const depthSlider = (id: string) => row(id).querySelector<HTMLInputElement>('.mp-depth input')!;
const move = async (input: HTMLInputElement, value: number) => { input.value = String(value); input.dispatchEvent(new Event('input')); input.dispatchEvent(new Event('change')); await wait(); };
const depthsNow = () => ids.map(id => ed.layer(id)!.depth).join();
const choose = async (...chosen: string[]) => { ed.select(null); for (const id of chosen) ed.select(id, true); motion.update(); await wait(); };
const dialog = () => document.querySelector<HTMLDialogElement>('dialog[open]');
const answer = async (label: string) => { [...dialog()!.querySelectorAll('button')].find(b => b.textContent === label)!.click(); await wait(); };

await check('A depth slider per layer shows its speed; 10% moves 128.57 px; one Undo step', async () => {
  expect(ids.every(id => depthSlider(id)), 'a layer has no slider');
  expect(ids.map(id => depthSlider(id).value).join() === '0,25,100', ids.map(id => depthSlider(id).value).join());
  await move(depthSlider(mid), 10);
  expect(row(mid).querySelector('.mp-depth-text')!.textContent === 'Depth 10% · moves 71%', row(mid).querySelector('.mp-depth-text')!.textContent!);
  expect(shot(12) === '220,292,364', `10%: ${shot(12)}`); // 400 + 20 − 128.57 = 291.43: pixel 291 is under half covered
  expect(!row(mid).querySelector('[data-depth][aria-pressed="true"]'), 'a preset still shows pressed');
  app.undo(); await wait();
  expect(shot(12) === '220,330,364' && depthSlider(mid).value === '25', `undo: ${shot(12)}`);
});

await check('Pan Y slides the artwork up by the same speeds', async () => {
  const before = tops(12);
  expect(before === '40,160,280', `before: ${before}`);
  await slide('panY', 20);
  expect(tops(12) === '20,150,276', `after: ${tops(12)}`);
  app.undo(); await wait();
});

await check('At pan 0 or Strength 0 every pixel is as with no Parallax at all', async () => {
  for (const f of [0, 6, 12]) {
    await slide('strength', 0);
    const zero = picture(f);
    app.undo(); await wait();
    ed.removeParallax(); const none = picture(f); app.undo(); await wait();
    expect(!differing(zero, none), `frame ${f}: strength 0 differs in ${differing(zero, none)} bytes`);
  }
  app.setFrame(0); await wait();
  const atZero = picture(0);
  ed.removeParallax(); const none = picture(0); app.undo(); await wait();
  expect(!differing(atZero, none), 'pan 0 differs');
  app.setFrame(12); await wait();
});

await check('Spread needs two selected layers and says so; + then Flat give 0.17/0.63 and 0.4/0.4', async () => {
  await move(depthSlider(fg), 20);
  await move(depthSlider(mid), 60);
  await choose(fg);
  const buttons = () => [...panel().querySelectorAll<HTMLButtonElement>('[data-spread]')];
  expect(buttons().length === 3 && buttons().every(b => b.disabled), 'enabled with one layer');
  expect(panel().querySelector('.mp-spread-why')!.textContent!.startsWith('Needs two or more'), 'no reason shown');
  expect(row(fg).textContent!.includes('Selected'), 'selection not marked');
  await choose(fg, mid);
  expect(buttons().every(b => !b.disabled), 'disabled with two layers');
  await press('[data-spread="apart"]');
  expect(depthsNow() === '0.17,0.63,1', `+: ${depthsNow()}`);
  app.undo(); await wait();
  expect(depthsNow() === '0.2,0.6,1', `undo: ${depthsNow()}`);
  await press('[data-spread="flat"]');
  expect(depthsNow() === '0.4,0.4,1', `flat: ${depthsNow()}`);
  app.undo(); app.undo(); app.undo(); await wait();
  expect(depthsNow() === '0,0.25,1', `back: ${depthsNow()}`);
});

await check('Reset view puts Pan X and Pan Y to 0 in one step', async () => {
  app.setFrame(12); await slide('panY', 20);
  const strength = JSON.stringify(control().parallax!.strength);
  await press('.mp-reset');
  expect(par('panX').querySelector('.mp-value')!.textContent === '0 px' && par('panY').querySelector('.mp-value')!.textContent === '0 px', 'not 0');
  expect(JSON.stringify(control().parallax!.strength) === strength && depthsNow() === '0,0.25,1', 'changed more than the pan');
  app.undo(); await wait();
  expect(par('panX').querySelector('.mp-value')!.textContent === '180 px' && par('panY').querySelector('.mp-value')!.textContent === '20 px' && tops(12) === '20,150,276', 'one undo did not restore both');
  app.undo(); await wait();
});

await check('Keep this look asks first when the pan is keyed, and leaves every pixel as it was', async () => {
  // a turned and scaled parent, with a child deeper than it
  const undoable = app.history.peekUndo();
  ed.setValue(fg, 'rotation', 8); ed.setValue(fg, 'scale', [90, 110]); ed.setParentOf(bg, fg); ed.setValue(fg, 'rotation', 12);
  app.setFrame(7); await wait();
  const before = picture(7), layers = JSON.stringify(ed.comp.layers);
  await press('.mp-bake');
  expect(dialog()?.textContent?.includes('animation will be lost'), 'did not ask');
  await answer('Cancel');
  expect(JSON.stringify(ed.comp.layers) === layers, 'Cancel changed the shot');
  await press('.mp-bake');
  await answer('Keep this look');
  expect(!parallaxController(ed.comp) && ed.comp.layers.every(l => l.depth === undefined), 'Parallax still there');
  const after = picture(7);
  expect(!differing(before, after), `${differing(before, after)} bytes differ`);
  expect(app.history.peekUndo()?.label === 'Keep this look', app.history.peekUndo()?.label ?? '');
  app.undo(); await wait();
  expect(JSON.stringify(ed.comp.layers) === layers && !differing(before, picture(7)), 'undo did not restore it');
  while (app.history.peekUndo() !== undoable) app.history.undo(); // app.undo() is queued: it cannot be looped on
  app.setFrame(12); await wait();
});

await check('A format-17 project opens at depths 0, 0.25 and 1 with the same picture', async () => {
  const saved = await captureProject(app.project, { mode: 'archive' }).settle();
  const old = JSON.parse(JSON.stringify(saved.file));
  old.schema = 17;
  const names: Record<string, string> = { '0': 'near', '0.25': 'middle', '1': 'far' };
  for (const l of old.comps[old.main].layers) {
    if (l.depth !== undefined) { l.parallaxDepth = names[String(l.depth)]; delete l.depth; }
    if (l.parallax) delete l.parallax.panY;
  }
  const back = loadProjectFile(validateProjectFile(old)).project;
  for (const [id, d] of app.project.drawings) back.drawings.set(id, d);
  expect(back.comps.get(back.main)!.layers.map(l => l.depth).join() === ',0,0.25,1', back.comps.get(back.main)!.layers.map(l => l.depth).join());
  expect(shot(12, back) === '220,330,364', `reopened: ${shot(12, back)}`);
});

await check('A diagonal pan and a depth of its own survive save, GIF and MP4', async () => {
  const undoable = app.history.peekUndo();
  app.setFrame(0); await wait(); await press('[data-par="panY"] .mp-key');
  app.setFrame(12); await wait(); await slide('panY', 16);
  await move(depthSlider(mid), 10);
  const want = (f: number) => ({ x: shot(f).split(',').map(Number), y: tops(f).split(',').map(Number) });
  expect(want(12).x.join() === '220,292,364' && want(12).y.join() === '24,149,277', JSON.stringify(want(12)));
  const saved = await captureProject(app.project, { mode: 'archive' }).settle();
  const back = loadProjectFile(validateProjectFile(JSON.parse(JSON.stringify(saved.file)))).project;
  for (const [id, d] of app.project.drawings) back.drawings.set(id, d);
  for (const f of [0, 6, 12]) expect(!differing(picture(f), picture(f, back)), `saved frame ${f}`);
  const near = (px: Uint8ClampedArray, width: number, k: number, f: number, slack: number, what: string) => {
    const x = edges(px, width, k), y = topsOf(px, width, k), w = want(f);
    expect(x.every((v, i) => Math.abs(v - w.x[i]!) <= slack) && y.every((v, i) => Math.abs(v - w.y[i]!) <= slack), `${what} frame ${f}: ${x} / ${y} vs ${w.x} / ${w.y}`);
  };
  const hold = { pin: async () => {}, unpin: () => {} };
  const gif = decodeGif(new Uint8Array(await (await exportGif(app.project, false, new AbortController().signal, hold, () => {})).arrayBuffer()));
  for (const f of [0, 12]) near(gif.frames[Math.round(f * gif.frames.length / 24)]!.rgba, gif.width, gif.width / 640, f, Math.ceil(640 / gif.width), 'GIF');
  const result = await exportVideo(app.project, DEFAULT_VIDEO, () => {}, new AbortController().signal, hold);
  const video = document.createElement('video');
  video.muted = true;
  video.src = URL.createObjectURL(result.blob);
  await new Promise((r, j) => { video.onloadeddata = r; video.onerror = () => j(new Error('the MP4 did not open')); });
  const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (const f of [0, 6, 12]) {
    await new Promise(r => { video.onseeked = r; video.currentTime = (f + 0.5) / app.project.comp.fps; });
    g.drawImage(video, 0, 0);
    near(g.getImageData(0, 0, c.width, c.height).data, c.width, c.width / 640, f, 3, 'MP4');
  }
  URL.revokeObjectURL(video.src);
  while (app.history.peekUndo() !== undoable) app.history.undo(); // app.undo() is queued: it cannot be looped on
  await wait();
});

await check('Panel controls are at least 44 px tall, named, and in reading order', async () => {
  await choose(fg, mid);
  const small = [...panel().querySelectorAll<HTMLElement>('button, .mp-pick, input[type=range]')].filter(e => e.offsetHeight < 44);
  expect(!small.length, small.map(e => `${e.className} ${e.textContent} ${e.offsetHeight}`).join('; '));
  const controls = [...panel().querySelectorAll<HTMLElement>('button, input')];
  const nameless = controls.filter(e => !(e.getAttribute('aria-label') || e.textContent?.trim() || e.closest('label')?.textContent?.trim()));
  expect(!nameless.length, nameless.map(e => e.outerHTML).join('; '));
  const keys = controls.map(e => e.dataset.focus ?? '').filter(Boolean);
  const order = ['compare', 'value-panX', 'key-panX', 'slider-panX', 'value-panY', 'key-panY', 'slider-panY', 'value-strength', 'reset', 'bake', 'spread-closer', 'spread-flat', 'spread-apart', `use-${fg}`, `near-${fg}`, `depth-${fg}`, `use-${mid}`, 'remove'];
  const at = order.map(k => keys.indexOf(k));
  expect(at.every((v, i) => v >= 0 && (!i || v > at[i - 1]!)), `${at}`);
  expect(!controls.some(e => e.tabIndex < 0), 'a control cannot be reached by keyboard');
  // the app's Tab shortcut must leave the key to the browser, or focus never moves on
  for (const shiftKey of [false, true]) {
    const tab = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', shiftKey, bubbles: true, cancelable: true });
    controls[0]!.dispatchEvent(tab);
    expect(!tab.defaultPrevented && app.workspace === 'motion', 'Tab was taken by the app');
  }
});

motion.update();
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
