/** Learn Animation starters, the pose test and hits/beats, on the real App and flipbook transport. */
import { App } from '../app';
import { Project } from '../core/project';
import { CONCEPT_ASSIGNMENTS, CONCEPT_IDS, conceptGuide } from '../core/concepts';
import { STARTERS } from '../core/projectstarter';
import { BEAT, HIT } from '../core/markers';
import { drawComp } from '../view/composite';
import { MemoryStore } from '../io/persist';
import { FlipMode } from './flipmode';
import { FileUI } from './files';
import { commandsIn } from './commands';
import { poseTest, setPoseTest } from './posetest';

const keys = ['2dope.posetest', '2dope.marker.bpm', '2dope.preview.mode', '2dope.draw.boardAlpha', '2dope.draw.layers', '2dope.draw.layersAlpha', '2dope.canvas.view'];
const saved = keys.map(k => localStorage.getItem(k)); keys.forEach(k => localStorage.removeItem(k));
const stage = document.querySelector<HTMLElement>('#stage')!, canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const app = new App(canvas, stage), flip = new FlipMode(app, stage);
const base = app.onFrameChange; app.onFrameChange = () => { base(); flip.update(); };
const notes: string[] = []; app.onNotice = m => { notes.push(m); };
const files = new FileUI(app, new MemoryStore(), false);
const clock = app as unknown as { playClock: { t0: number; f0: number }; tickPlayback(t: number): void };
const tick = (frames: number) => clock.tickPlayback(clock.playClock.t0 + frames * 1000 / app.project.fps + .01);
/** Keep the real playback loop near `frame` while the test waits for a render (frames 4..23 show the in-between). */
const playAt = (frame: number) => { clock.playClock = { t0: performance.now() - frame * 1000 / app.project.fps, f0: 0 }; tick(frame); };
const inBetween = () => app.frame >= 4 && app.frame < 24;

let passed = 0, failed = 0;
const assert = (v: unknown, m: string) => { if (!v) throw Error(m); };
const settle = (ms = 80) => new Promise(r => setTimeout(r, ms));
const errors: string[] = []; addEventListener('error', e => errors.push(e.message)); addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
const check = async (name: string, run: () => void | Promise<void>) => {
  try { await run(); passed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: 'PASS: ' + name })); }
  catch (e) { failed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: 'FAIL: ' + name + ' ' + e })); }
};
const inked = (g: CanvasRenderingContext2D, w: number, h: number) => g.getImageData(0, 0, w, h).data.some((v, i) => i % 4 === 3 && v > 0);
const range = () => document.querySelector<HTMLButtonElement>('.playback-range-button')!;
const marker = () => document.querySelector<HTMLButtonElement>('.marker-button')!;

await check('Every Learn Animation starter brings its assignment, and its guide shows on every frame but never exports', async () => {
  for (const id of CONCEPT_IDS) {
    const s = STARTERS.find(p => p.id === id)!;
    await files.newProject({ starter: id, purpose: 'learn', width: 640, height: 360, fps: s.fps, frames: s.seconds ? s.seconds * s.fps : 1, workspace: s.workspace, background: null });
    const p = app.project;
    assert(p.assignment?.id === CONCEPT_ASSIGNMENTS[id].id && p.purpose === 'learn' && p.fps === 24, `${id}: wrong assignment, purpose or frame rate`);
    const guide = p.comp.layers.find(l => l.guide);
    if (id === 'learn-hit-the-beat') { assert(!guide && p.length === 120, 'Hit the beat should be a 5-second shot with no guide'); continue; }
    assert(guide?.kind === 'comp' && guide.locked && !p.layer.guide, `${id}: guide missing or selected`);
    // grow the animation: the guide must still show on a later frame
    p.exposures = [{ drawing: p.exposures[0]!.drawing, length: 12 }];
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const g = cv.getContext('2d')!;
    drawComp(g, p, p.main, 9, { backgrounds: false });
    assert(inked(g, 640, 360), `${id}: guide gone on frame 10`);
    g.clearRect(0, 0, 640, 360); drawComp(g, p, p.main, 9, { export: true, backgrounds: false });
    assert(!inked(g, 640, 360), `${id}: guide leaked into export`);
  }
});

await check('Arc marks remain dark over the transparency grid with Story and other layers turned down', async () => {
  await files.newProject({ starter: 'learn-arcs', purpose: 'learn', width: 400, height: 640, workspace: 'animate', background: null });
  assert(app.project.fps === 24, 'an assignment created without an explicit frame rate should start at 24 fps');
  app.setCanvasView({ transparency: true });
  app.setBoardAlpha(0);
  app.setShowLayers(false);
  const guide = app.project.comp.layers.find(l => l.guide)!;
  const { x, y } = conceptGuide('learn-arcs', 400 / 640)!.marks[4]!;
  const sample = () => {
    const point = app.view.docToScreen(x * 400, y * 640);
    const scale = canvas.width / canvas.clientWidth;
    return canvas.getContext('2d')!.getImageData(Math.round(point.x * scale), Math.round(point.y * scale), 1, 1).data[0]!;
  };
  try {
    await settle();
    assert(sample() < 90, 'dark guide mark is missing or faded');
    guide.visible = false; app.requestRender(); await settle();
    assert(sample() > 190, 'hiding the lesson guide should reveal the checkerboard');
  } finally {
    app.setBoardAlpha(.35);
    app.setShowLayers(true);
    app.setCanvasView({ transparency: false });
  }
});

/** a (key, red) 4 frames, b (in-between, blue) 20 frames, c (key, green) 4 frames */
function poseProject(): Project {
  const p = new Project(64, 64); p.fps = 12;
  const paint = (colour: string, role: 'key' | 'inbetween') => { const d = p.newDrawing(); const g = d.line.getContext('2d')!; g.fillStyle = colour; g.fillRect(0, 0, 64, 64); d.rev++; d.role = role; return d.id; };
  p.exposures = [{ drawing: paint('#ff0000', 'key'), length: 4 }, { drawing: paint('#0000ff', 'inbetween'), length: 20 }, { drawing: paint('#00ff00', 'key'), length: 4 }];
  return p;
}
const colours = () => {
  const g = canvas.getContext('2d')!, d = g.getImageData(0, 0, canvas.width, canvas.height).data; let red = 0, blue = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i]! > 200 && d[i + 1]! < 60 && d[i + 2]! < 60) red++; if (d[i + 2]! > 200 && d[i]! < 60 && d[i + 1]! < 60) blue++; }
  return { red, blue };
};

await check('Pose test plays keys only on the drawing layer, says so, and Every drawing plays as before', async () => {
  app.loadProject(poseProject()); app.setWorkspace('animate'); await settle();
  setPoseTest(app, 'keys'); notes.length = 0;
  app.togglePlay(); playAt(10); app.requestRender(); await settle();
  assert(app.playing && inBetween(), `not playing in the in-between (${app.frame})`);
  let c = colours();
  assert(c.red > 100 && c.blue === 0, `keys only showed the in-between (red ${c.red}, blue ${c.blue})`);
  assert(notes.some(n => n.startsWith('Pose test: keys only')), `no pose test notice: ${notes.join(' | ')}`);
  setPoseTest(app, 'off'); playAt(10); app.requestRender(); await settle();
  c = colours();
  assert(c.blue > 100 && c.red === 0, `every drawing did not show the in-between (red ${c.red}, blue ${c.blue})`);
  app.togglePlay(); setPoseTest(app, 'keys'); app.requestRender(); await settle();
  c = colours();
  assert(!app.playing && c.blue > 100, 'stopped canvas must show the real drawing you edit');
  setPoseTest(app, 'off');
});

await check('With no keys marked, the pose test says how to mark them and plays normally', async () => {
  const p = poseProject(); for (const d of p.drawings.values()) d.role = null;
  app.loadProject(p); await settle(); setPoseTest(app, 'keys'); notes.length = 0;
  app.togglePlay(); playAt(10); app.requestRender(); await settle();
  assert(inBetween() && colours().blue > 100, 'nothing to test, yet the picture changed');
  assert(notes.some(n => n.includes('no drawing on this layer is marked Key')), `missing help notice: ${notes.join(' | ')}`);
  app.togglePlay(); setPoseTest(app, 'off');
});

setPoseTest(app, 'off'); if (app.playing) app.togglePlay();
await check('Range sets Show while playing on this device without writing a playback range', async () => {
  app.loadProject(poseProject()); await settle();
  range().click(); await settle();
  const dialog = document.querySelector<HTMLDialogElement>('dialog.playback-range-dialog')!;
  const show = dialog.querySelector<HTMLSelectElement>('select[aria-label="Show while playing"]')!;
  assert(show && show.value === 'off', 'Show while playing missing');
  show.value = 'breakdowns'; dialog.querySelector<HTMLButtonElement>('button.primary')!.click(); await settle();
  assert(poseTest() === 'breakdowns' && localStorage.getItem('2dope.posetest') === 'breakdowns', 'choice not kept');
  assert(!app.project.comp.playbackRange, 'changing the pose test wrote a range into the project');
  assert(range().dataset.pose === 'breakdowns' && range().title.includes('Keys and breakdowns'), 'Range does not show the pose test');
  setPoseTest(app, 'off'); flip.update();
  assert(range().dataset.pose === 'off', 'Range still flags the pose test');
});

await check('Pose test in the Timing row toggles keys only', async () => {
  const cmd = commandsIn('time').find(c => c.id === 'time.posetest')!;
  assert(cmd && !cmd.isOn?.(app), 'command missing or on');
  cmd.run(app); assert(poseTest() === 'keys' && cmd.isOn?.(app), 'did not turn on');
  cmd.run(app); assert(poseTest() === 'off', 'did not turn off');
});

await check('While playing, Marker becomes Hit and marks the playing frame without stopping', async () => {
  app.loadProject(poseProject()); await settle();
  app.togglePlay(); flip.update();
  assert(marker().textContent?.includes('Hit') && marker().dataset.hit === 'true', `button reads ${marker().textContent}`);
  tick(5); marker().click(); tick(9); marker().click(); marker().click();
  const hits = (app.project.comp.markers ?? []).filter(m => HIT.test(m.name));
  assert(app.playing, 'tapping Hit stopped playback');
  assert(hits.length === 2 && hits[0]!.frame === 5 && hits[0]!.name === 'Hit 1' && hits[1]!.frame === 9 && hits[1]!.name === 'Hit 2', `hits: ${JSON.stringify(hits)}`);
  app.togglePlay(); flip.update();
  assert(marker().textContent?.includes('Marker') && !marker().dataset.hit, 'button did not return to Marker');
});

await check('A beat grid is one Undo step, keeps hits, and Enter in its fields adds the grid', async () => {
  marker().click(); await settle();
  let dialog = document.querySelector<HTMLDialogElement>('dialog.marker-dialog')!;
  assert(dialog.querySelector<HTMLDetailsElement>('.marker-beats')!.open, 'Hits and beats closed although hits exist');
  const bpm = dialog.querySelector<HTMLInputElement>('input[aria-label="Tempo in beats per minute"]')!;
  bpm.value = '120';
  [...dialog.querySelectorAll('button')].find(b => b.textContent === 'Add beat grid')!.click(); await settle();
  const beats = () => (app.project.comp.markers ?? []).filter(m => BEAT.test(m.name)).map(m => m.frame);
  assert(JSON.stringify(beats()) === '[0,6,12,18,24]', `beats ${JSON.stringify(beats())}`);
  assert((app.project.comp.markers ?? []).filter(m => HIT.test(m.name)).length === 2, 'grid removed hits');
  assert(notes.some(n => n.includes('5 beat markers, one every 6 frames')), `no grid notice: ${notes.at(-1)}`);
  app.undo(); await settle();
  assert(!beats().length && (app.project.comp.markers ?? []).length === 2, 'Undo did not remove the whole grid at once');
  marker().click(); await settle();
  dialog = document.querySelector<HTMLDialogElement>('dialog.marker-dialog')!;
  const field = dialog.querySelector<HTMLInputElement>('input[aria-label="Tempo in beats per minute"]')!;
  assert(field.value === '120', 'tempo not remembered');
  field.value = '60'; field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await settle();
  assert(JSON.stringify(beats()) === '[0,12,24]', `Enter grid ${JSON.stringify(beats())}`);
  assert(!(app.project.comp.markers ?? []).some(m => m.name === 'Marker'), 'Enter also added a plain marker');
  marker().click(); await settle();
  dialog = document.querySelector<HTMLDialogElement>('dialog.marker-dialog')!;
  [...dialog.querySelectorAll('button')].find(b => b.textContent === 'Remove beat grid')!.click(); await settle();
  assert(!beats().length && (app.project.comp.markers ?? []).length === 2, 'Remove beat grid failed');
});

await check('Beat flags are slim ticks without names; hits are flagged with their names', async () => {
  app.setMarker(3, 'Beat 1'); flip.update(); await settle();
  const flags = [...document.querySelectorAll<HTMLElement>('.marker-flag')];
  if (flags.length) {
    assert(flags.some(f => f.classList.contains('marker-beat') && !f.textContent), 'beat flag shows a name');
    assert(flags.some(f => f.classList.contains('marker-hit') && f.textContent === 'Hit 1'), 'hit flag missing');
  }
  const ruler = document.createElement('div'); document.body.append(ruler);
  const { markMarkers } = await import('./markers'); markMarkers(app, ruler, 10);
  assert(ruler.querySelector('.marker-beat') && ruler.querySelector('.marker-hit')?.textContent === 'Hit 1', 'ruler flags wrong');
  ruler.remove();
});

await check('No unhandled browser errors', async () => { await settle(); assert(!errors.length, errors.join('; ')); });
keys.forEach((k, i) => saved[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, saved[i]!));
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
