import { App } from '../app';
import { STARTERS, EXPORT_TARGETS, PURPOSES } from '../core/projectstarter';
import { NewProjectUI } from './newdialog';
import { FileUI, type NewProjectOptions } from './files';
import { ShareView } from './share';
import { MemoryStore } from '../io/persist';
import { SoundBank } from '../io/sound';
import { captureProject, loadProjectFile } from '../io/projectio';
import { parseProjectFile, stringifyProjectFile } from '../io/schema';
import { exportSpriteSheet } from '../io/spritesheet';
import { readZip } from '../io/zip';
import { drawComp } from '../view/composite';
import { boardOf } from '../io/animatic';

const keys = ['2dope.m2.new', '2dope.new.setup', '2dope.new.saved-setups', '2dope.share.kind'];
const old = keys.map(k => localStorage.getItem(k)); keys.forEach(k => localStorage.removeItem(k));
const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const files = new FileUI(app, new MemoryStore(), false);
const ui = new NewProjectUI();
const share = new ShareView(app, { sounds: new SoundBank(() => false), backup() {}, onOpenChange() {} });
const wait = () => new Promise<void>(r => setTimeout(r, 60));
const assert = (v: unknown, why: string) => { if (!v) throw new Error(why); };
const dialog = () => document.querySelector<HTMLDialogElement>('dialog.newproject[open]')!;
const click = (selector: string) => { const e = dialog().querySelector<HTMLElement>(selector); assert(e, `missing ${selector}`); e!.click(); };
const input = (label: string, value: string) => { const e = dialog().querySelector<HTMLInputElement | HTMLSelectElement>(`[aria-label="${label}"]`)!; assert(e, `missing ${label}`); e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
const button = (text: string) => { const b = [...dialog().querySelectorAll('button')].find(b => b.textContent === text); assert(b, `missing button ${text}`); b!.click(); };
const finish = async (pending: Promise<NewProjectOptions | null>) => { button('Create'); const o = await pending; assert(o, 'creation cancelled'); return o!; };
let passed = 0, failed = 0;
async function check(name: string, run: () => void | Promise<void>) { try { await run(); passed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `PASS: ${name}` })); } catch (e) { failed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `FAIL: ${name}: ${e}` })); document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d => d.close()); share.close(); } }
const errors: string[] = []; addEventListener('error', e => errors.push(e.message)); addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
let options: NewProjectOptions;
await check('New starts with seven categories and compact customization; tab arrows retain keyboard focus', async () => {
  const pending = ui.open('folder-1');
  assert(dialog().querySelectorAll('[role="tab"]').length === 7, 'wrong category count');
  assert(!dialog().querySelector<HTMLDetailsElement>('.new-customize')!.open, 'customization is initially expanded');
  const first = dialog().querySelector<HTMLButtonElement>('[role="tab"]')!; first.focus(); first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert(document.activeElement?.getAttribute('data-purpose') === 'game', 'tab arrow lost focus');
  options = await finish(pending); assert(options.folder === 'folder-1' && options.purpose === 'game' && options.width === 256 && options.workspace === 'animate', 'game starter options missing');
});
await check('Custom dimensions, timing, colour and workspace survive category switches and Create', async () => {
  const pending = ui.open(); click('[data-purpose="game"]'); click('[data-starter="sprite"]'); click('.new-customize > summary'); await wait();
  input('Project name', 'My custom character'); input('Width', '321'); input('Height', '197'); input('Frames per second', '18');
  input('Length in seconds', '3.5'); input('Canvas background', 'custom'); input('Background colour', '#123456'); input('Start in workspace', 'motion');
  click('[data-purpose="comic"]'); click('[data-purpose="game"]');
  assert(dialog().querySelector<HTMLInputElement>('[aria-label="Width"]')!.value === '321', 'switch reset customized dimensions');
  assert(dialog().querySelector<HTMLInputElement>('[aria-label="Project name"]')!.value === 'My custom character', 'name lost');
  options = await finish(pending);
  assert(options.width === 321 && options.height === 197 && options.fps === 18 && options.frames === 63 && options.background === '#123456' && options.workspace === 'motion', JSON.stringify(options));
});
await check('Real creation applies settings; autosave and standalone file keep purpose/background/timing', async () => {
  await files.newProject(options);
  assert(app.project.width === 321 && app.project.comp.background === '#123456' && app.workspace === 'motion' && app.project.length === 63, 'creation did not apply setup');
  const capture = captureProject(app.project); app.project.purpose = 'comic'; const { file } = await capture.settle();
  assert(file.purpose === 'game', 'capture read live metadata after snapshot'); app.project.purpose = 'game';
  const roundtrip = loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project;
  assert(roundtrip.purpose === 'game' && roundtrip.comp.background === '#123456' && roundtrip.length === 63, 'file roundtrip lost settings');
  const id = files.current!.id; await files.openProject(id);
  assert(app.project.purpose === 'game' && app.project.comp.background === '#123456', 'autosave lost setup');
  const raw = { ...file, purpose: 'unknown future kind' }; assert(!parseProjectFile(JSON.stringify(raw)).purpose, 'unknown category not ignored');
});
await check('Saved setups restore exact settings; duplicate names do not overwrite; cancel creates nothing', async () => {
  let pending = ui.open(); input('Setup name', 'My character'); button('Save setup'); button('Save setup');
  assert(JSON.parse(localStorage.getItem('2dope.new.saved-setups')!).length === 1, 'duplicate overwrote/added setup');
  click('[data-purpose="draw"]'); input('My saved setups', '0');
  assert(dialog().querySelector<HTMLInputElement>('[aria-label="Width"]')!.value === '321', 'saved setup lost dimensions');
  const count = (await files.store.listProjects()).length; button('Cancel'); assert(await pending === null && (await files.store.listProjects()).length === count, 'cancel created a project');
  pending = ui.open(); input('My saved setups', '0'); button('Remove saved setup');
  assert(JSON.parse(localStorage.getItem('2dope.new.saved-setups')!).length === 0, 'remove failed'); button('Cancel'); await pending;
});
await check('Every starter creates its advertised size/timing/workspace without locking out another category', async () => {
  for (const category of PURPOSES) for (const p of STARTERS.filter(p => p.purpose === category.id)) {
    const pending = ui.open(); click(`[data-purpose="${p.purpose}"]`); click(`[data-starter="${p.id}"]`);
    const tab=dialog().querySelector<HTMLElement>(`[data-purpose="${p.purpose}"]`)!;
    assert(tab.querySelector('svg[aria-hidden="true"]') && tab.getAttribute('aria-label')===category.label, 'category icon replaced its accessible name');
    const result = await finish(pending);
    assert(result.width === p.width && result.height === p.height && result.fps === p.fps && result.frames === (p.seconds ? p.seconds * p.fps : 1) && result.workspace === p.workspace, `bad ${p.id}`);
  }
});
await check('Drawing templates create editable art with non-exporting guides and survive reopen', async () => {
  for (const id of ['character-turnaround', 'animation-background', 'character-model-sheet', 'concept-art-board']) {
    const pending = ui.open(); click('[data-purpose="draw"]'); click(`[data-starter="${id}"]`);
    input('Width', '640'); input('Height', '360');
    const opts = await finish(pending);
    assert(opts.starter === id, 'template selection lost during customization');
    await files.newProject(opts);
    const p = app.project, guide = p.comp.layers.find(l => l.guide)!;
    assert(p.width === 640 && p.height === 360 && app.workspace === 'draw' && !p.layer.locked && !p.layer.guide, 'not ready to draw');
    assert(guide?.kind === 'comp' && guide.locked && !guide.guideExport && !boardOf(p.comp), 'guides confused with Story or export art');
    if (id === 'animation-background') assert(['Background','Midground','Foreground'].every(name => p.comp.layers.some(l => l.name === name)) && p.layer.name === 'Midground', 'paint layers/selection wrong');
    else assert(p.layer.name === (id === 'concept-art-board' ? 'Concept artwork' : 'Character artwork'), 'paint layer missing');
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360;
    const g = cv.getContext('2d')!;
    drawComp(g, p, p.main, 0, { export: true, backgrounds: false });
    assert(!g.getImageData(0,0,640,360).data.some(v => v), 'guide leaked into export');
    drawComp(g, p, p.main, 0, { backgrounds: false });
    assert(g.getImageData(0,0,640,360).data.some(v => v), 'template guides not visible');
    const art = p.drawing(p.exposures[0]!.drawing); await app.residency.ensure(art);
    art.line.getContext('2d')!.fillRect(10,10,10,10); art.rev++;
    app.editor.edit('Hide template guides', c => { c.layers.find(l => l.id === guide.id)!.visible = false; });
    app.undo(); await wait(); assert(p.comp.layers.find(l => l.id === guide.id)!.visible, 'guide visibility not undoable');
    const { file, assets } = await captureProject(p).settle();
    const loaded = loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project;
    assert(loaded.comp.layers.some(l => l.guide && l.kind === 'comp') && assets.size > 0, 'standalone roundtrip lost guides');
    await files.autosaver.flush(); const pid = files.current!.id; await files.openProject(pid);
    assert(!app.project.layer.guide && !app.project.layer.locked && app.project.comp.layers.some(l => l.guide), 'autosave reopen lost template or selected a guide');
    const restoredArt = app.project.drawing(art.id); await app.residency.ensure(restoredArt);
    assert(restoredArt.line.getContext('2d')!.getImageData(12,12,1,1).data[3] === 255, 'reopen lost student artwork');
  }
});
await check('Lite custom sizes use the actual capped dimensions in summary and created project', async () => {
  const lite = new NewProjectUI({ maxShort: 720, maxPixels: 1280 * 720 }); const pending = lite.open(); click('[data-purpose="motion"]'); click('[data-starter="vertical"]');
  const result = await finish(pending); assert(result.width! * result.height! <= 1280 * 720 && result.width! < 1080, 'Lite cap bypassed');
  const template = lite.open(); click('[data-purpose="draw"]'); click('[data-starter="animation-background"]');
  const capped = await finish(template); await files.newProject(capped);
  assert(app.project.width * app.project.height <= 1280 * 720 && app.project.comp.layers.length === 4 && !app.project.layer.guide, 'Lite template lost size cap or layer layout');
});
await check('Export destinations promote related outputs, keep all ten formats and never change the document', async () => {
  await files.newProject({ width: 64, height: 64, frames: 12, purpose: 'game', workspace: 'animate' });
  const before = JSON.stringify((await captureProject(app.project).settle()).file.comps); const undo = app.history.peekUndo();
  share.show(); await wait(); assert(share.lastKind === 'sprite', 'game did not start on Sprite Sheet');
  for (const t of EXPORT_TARGETS) {
    const e = document.querySelector<HTMLSelectElement>('[aria-label="Export destination"]')!; e.value = t.id; e.dispatchEvent(new Event('change'));
    assert(document.querySelectorAll('[data-share-kind]').length === 10, `formats hidden for ${t.id}`);
    if (t.kinds.length) assert(document.querySelector('.share-formats > .share-kinds [data-share-kind]')?.getAttribute('data-share-kind') === t.kinds[0], `wrong suggestions for ${t.id}`);
    if (t.url) assert(document.querySelector<HTMLAnchorElement>('.share-target-guide a')?.href === t.url, 'missing official import guide');
  }
  share.close();
  assert(app.workspace === 'animate' && app.history.peekUndo() === undo && JSON.stringify((await captureProject(app.project).settle()).file.comps) === before, 'destination choice changed the document');
});
await check('A selected format remains available when the destination changes', async () => {
  share.show('apng'); await wait(); const e = document.querySelector<HTMLSelectElement>('[aria-label="Export destination"]')!; e.value = 'unity'; e.dispatchEvent(new Event('change'));
  assert(share.lastKind === 'apng' && document.querySelector<HTMLDetailsElement>('.share-more-formats')!.open, 'destination discarded selected format'); share.close();
});
await check('Small custom game assets preserve native pixels through creation and sprite export', async () => {
  const pending = ui.open(); click('[data-purpose="game"]'); click('[data-starter="sprite"]');
  const details = dialog().querySelector<HTMLDetailsElement>('.new-customize')!; details.open = true;
  input('Width', '16'); input('Height', '32');
  const result = await finish(pending); await files.newProject(result);
  const drawing = app.project.drawing(app.project.exposures[0]!.drawing); drawing.line.getContext('2d')!.fillRect(0, 0, 1, 1); drawing.rev++;
  const resultSheet = await exportSpriteSheet(app.project, { name: 'small', range: 'all', start: 0, end: 12, columns: 4, pivot: 'bottom-center', loop: true }, false, new AbortController().signal, app.residency, () => {});
  const zip = await readZip(new Uint8Array(await resultSheet.blob.arrayBuffer())); const png = [...zip.entries()].find(([name]) => name.endsWith('.png'))![1];
  const bitmap = await createImageBitmap(new Blob([png as BlobPart], { type: 'image/png' }));
  try { assert(bitmap.width === 64 && bitmap.height === 96, `small sprites rescaled: ${bitmap.width}×${bitmap.height}`); } finally { bitmap.close(); }
});
await check('Narrow dialogs fit horizontally and Create remains reachable with customization open', async () => {
  const pending = ui.open(); click('[data-purpose="game"]'); click('[data-starter="sprite"]'); click('.new-customize > summary'); await wait();
  assert(dialog().scrollWidth <= dialog().clientWidth + 1, `dialog overflows at ${innerWidth}px`);
  dialog().scrollTop = dialog().scrollHeight; await wait(); const r = dialog().querySelector<HTMLElement>('.vfoot .primary')!.getBoundingClientRect();
  assert(r.top >= 0 && r.bottom <= innerHeight, 'Create off screen'); button('Cancel'); await pending;
});
await check('No unhandled browser errors', async () => { await wait(); assert(!errors.length, errors.join('; ')); });
keys.forEach((k, i) => old[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, old[i]!));
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
