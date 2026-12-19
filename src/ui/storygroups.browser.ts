import { App } from '../app';
import { Project } from '../core/project';
import { storyShots } from '../core/story';
import { normalize, startOf } from '../core/timeline';
import { soundStart } from '../core/audio';
import { BoardPanel } from './board';
import { Bubbles } from './bubbles';
import { captureProject, loadProjectFile } from '../io/projectio';
import { validateProjectFile } from '../io/schema';
import { writeZip } from '../io/zip';
import { parseProjectBytes } from '../io/projectzip';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
app.loadProject(new Project(320, 180)); app.setWorkspace('board');
const board = new BoardPanel(app, document.querySelector<HTMLElement>('#board')!);
const bubbles = new Bubbles(app, document.querySelector<HTMLElement>('#stage')!, { fit: () => app.fit(), brushLibrary: () => {}, colorPanel: () => {}, layers: () => {}, share: { open: () => false, show: () => {} }, story: { view: () => board.currentView, setView: v => board.setView(v), images: () => {}, exportBoard: () => {}, controlsInPanel: true } });
bubbles.setLevel('simple', false);
const refresh = () => { for (const mode of ['board', 'draw', 'animate', 'time', 'motion']) document.body.classList.toggle(`ws-${mode}`, app.workspace === mode); board.update(); bubbles.update(); };
app.onFrameChange = refresh; app.onWorkspaceChange = refresh; app.history.onChange = refresh; app.onThumbs = refresh;
const errors: string[] = []; addEventListener('error', e => errors.push(e.message));
const wait = (ms = 60) => new Promise<void>(r => setTimeout(r, ms));
const expect = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };
const button = (label: string, scope: ParentNode = document): HTMLButtonElement => { const b = [...scope.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === label || b.textContent?.trim() === label || (!!b.dataset.panel && label === `Select story panel ${Number(b.dataset.panel) + 1}`)); if (!b) throw new Error(`Missing ${label}`); return b; };
const panels = () => app.board!.exposures;
const serialized = (ex: typeof app.project.exposures) => JSON.stringify(ex.map(e => Object.fromEntries(Object.entries(e).sort(([a], [b]) => a.localeCompare(b)))));
const snapshot = () => serialized(panels());
let passed = 0, failed = 0;
async function check(name: string, test: () => unknown | Promise<unknown>) { const li = document.createElement('li'); try { await test(); passed++; li.textContent = `PASS: ${name}`; } catch (e) { failed++; li.textContent = `FAIL: ${name}: ${e}`; } document.querySelector('#results')!.append(li); }
refresh(); board.setView('panels');
await check('Flat Story starts without shot controls; new panels have independent identity', async () => {
  button('New panel').click(); button('New panel').click(); button('New panel').click(); button('New panel').click(); await wait();
  expect(panels().length === 4 && new Set(panels().map(e => e.panelId)).size === 4, 'IDs missing or duplicated');
  expect(!document.querySelector('.story-shot-context') && document.querySelector<HTMLElement>('.story-selection-bar')!.hidden, 'flat board exposes grouping clutter');
});
await check('Duplicate copies every text field and resident artwork with one Undo and stable Redo', async () => {
  app.goPanel(0);
  for (const [field, value] of [['dialogue', 'Sam: Come in.'], ['action', 'A hand opens the door.'], ['slug', 'Hold'], ['note', 'Keep the doorway clear'], ['shot', 'Sc 1 · Sh 1'], ['camera', 'CU']] as const) app.setCaption(0, field, value);
  const d = app.project.drawing(panels()[0]!.drawing); d.line.getContext('2d')!.fillRect(10, 10, 20, 20); d.rev++;
  const before = snapshot(); button('Panel options').click(); button('Duplicate panels', document.querySelector('.ctxmenu')!).click(); await wait(150);
  const made = panels()[1]!, source = panels()[0]!;
  expect(made.panelId !== source.panelId && made.drawing !== source.drawing && made.dialogue === source.dialogue && made.action === source.action && made.note === source.note && made.slug === source.slug && made.shot === source.shot && made.camera === source.camera, 'copy lost identity/text');
  const clone = app.project.drawing(made.drawing); expect(clone.line.getContext('2d')!.getImageData(15, 15, 1, 1).data[3] === 255, 'artwork missing');
  const after = snapshot(); app.undo(); await wait(); expect(snapshot() === before, 'Undo did not restore board'); app.redo(); await wait(); expect(snapshot() === after, 'Redo changed IDs');
});
await check('Next pose keeps the sketch and timing with empty writing', async () => {
  app.goPanel(0); button('Panel options').click(); button('Next pose', document.querySelector('.ctxmenu')!).click(); await wait(150);
  const e = panels()[1]!; expect(e.length === panels()[0]!.length && !e.dialogue && !e.action && !e.note && !e.camera && !e.shot, 'pose inherited writing');
  expect(app.project.drawing(e.drawing).line.getContext('2d')!.getImageData(15, 15, 1, 1).data[3] === 255, 'pose lost sketch'); app.undo(); await wait();
});
await check('Touch selection reveals grouping and creates a shot in one Undo', async () => {
  const before = snapshot(); button('Select panels').click();
  button('Select story panel 1').click(); button('Select story panel 2').click(); await wait();
  expect(app.selection.join(',') === '0,1' && !document.querySelector<HTMLElement>('.story-selection-bar')!.hidden, 'selection not available');
  button('Group into shot', document.querySelector('.story-selection-bar')!).click(); await wait();
  expect(storyShots(panels()).length === 1 && storyShots(panels())[0]!.frames === panels()[0]!.length + panels()[1]!.length, 'group/totals wrong');
  expect(app.history.peekUndo()?.label === 'Group into shot', 'group not one command'); const after = snapshot(); app.undo(); await wait(); expect(snapshot() === before, 'group Undo failed'); app.redo(); await wait(); expect(snapshot() === after, 'group Redo IDs changed');
  button('Done selecting').click();
});
await check('Rename, collapse and selecting a shot are direct; collapse does not edit the document', async () => {
  app.goPanel(0); button('Shot 1 options').click(); button('Rename shot…', document.querySelector('.ctxmenu')!).click(); await wait();
  const dialog = document.querySelector('dialog[open]')!, input = dialog.querySelector<HTMLInputElement>('input')!; input.value = 'Doorway'; button('Save', dialog).click(); await wait();
  expect(panels()[0]!.shotName === 'Doorway' && panels()[1]!.shotName === 'Doorway', 'name not applied to whole shot');
  const before = snapshot(), command = app.history.peekUndo(); button('Collapse Doorway').click(); await wait();
  expect(!document.querySelector('.story-panel-nav [data-panel="0"]') && snapshot() === before && app.history.peekUndo() === command, 'collapse edited doc or did not fold');
  button('Expand Doorway').click(); button('Select Doorway', document.querySelector('.story-panel-nav')!).click(); expect(app.selection.join(',') === '0,1', 'whole shot not selected');
});
await check('Whole shots move past adjacent shots without breaking membership', async () => {
  app.setSelection([2, 3]); app.groupStoryPanels(); const shots = storyShots(panels()), ids = panels().map(e => e.panelId), first = shots[0]!, second = shots[1]!;
  app.selectStoryShot(0); app.moveSelection(1);
  expect(panels()[0]!.shotId === second.id && panels()[2]!.shotId === first.id && storyShots(panels()).length === 2, 'shot move split a group');
  app.undo(); await wait(); expect(panels().map(e => e.panelId).join() === ids.join(), 'Undo changed order/IDs');
});
await check('Story clipboard keeps complete text and remaps copied shot identity', async () => {
  app.selectStoryShot(0); app.copySelection(); await app.paste(); await wait();
  expect(panels()[2]!.dialogue === panels()[0]!.dialogue && panels()[2]!.shotId !== panels()[0]!.shotId && panels()[2]!.panelId !== panels()[0]!.panelId, 'paste lost text or reused identity');
  app.undo(); await wait();
});
await check('Shared artwork panels do not merge; sound follows identity through reorder and delete/Undo', async () => {
  const b = app.board!, first = panels()[0]!;
  app.project.comp.audio = [{ id: 'a-story', asset: 'voice', name: 'Voice', start: 0, trimIn: 0, trimOut: 1, gain: 1, muted: false, link: { layer: b.id, drawing: first.drawing, occurrence: 0, panelId: first.panelId, offset: 0 } }];
  const clip = app.project.comp.audio[0]!; app.goPanel(0); app.moveSelectionTo(panels().length - 1);
  expect(soundStart(clip, app.project.comp) === startOf(panels(), panels().length - 1), 'sound lost panel'); app.deleteFrame(); expect(soundStart(clip, app.project.comp) === null, 'deleted link switched to another panel'); app.undo(); await wait(); expect(soundStart(clip, app.project.comp) !== null, 'Undo did not restore link'); app.undo(); await wait();
  expect(normalize(panels()) === panels(), 'normalization merged panels'); delete app.project.comp.audio;
});
await check('Autosave snapshot and standalone archive retain IDs, names, captions and artwork', async () => {
  const before = snapshot(), saved = await captureProject(app.project, { mode: 'archive' }).settle();
  expect(saved.file.schema === 20, 'story minimum reader not protected');
  const file = validateProjectFile(saved.file), restored = loadProjectFile(file).project;
  const rb = restored.comp.layers.find(l => l.kind === 'drawings' && l.guide); expect(rb?.kind === 'drawings' && serialized(rb.exposures) === before, 'snapshot lost story data');
  const zip = writeZip([{ name: 'project.json', data: new TextEncoder().encode(JSON.stringify(saved.file)) }, ...[...saved.assets].map(([name, data]) => ({ name, data }))]);
  const parsed = await parseProjectBytes(zip), standalone = loadProjectFile(parsed.file).project;
  expect(JSON.stringify(standalone.comp.layers.find(l => l.kind === 'drawings' && l.guide)) === JSON.stringify(rb), 'archive changed story');
  const loadedApp = new App(document.createElement('canvas'), document.createElement('div'));
  loadedApp.assets = async key => parsed.assets.get(key) ?? null; loadedApp.loadProject(standalone); loadedApp.setWorkspace('board');
  const source = loadedApp.board!.exposures[1]!, parked = standalone.drawing(source.drawing);
  expect(parked.parked && parked.line.width === 0, 'fixture must exercise a parked drawing'); loadedApp.setSelection([1]);
  await loadedApp.duplicateSelection();
  const copied = loadedApp.board!.exposures[2]!;
  expect(copied.dialogue === source.dialogue && copied.panelId !== source.panelId && standalone.drawing(copied.drawing).line.getContext('2d')!.getImageData(15, 15, 1, 1).data[3] === 255, 'parked duplicate lost pixels or writing');
});
await check('Cut/paste within a board preserves panel identity and its linked sound', async () => {
  app.goPanel(0); const original = panels()[0]!, b = app.board!;
  const clip = { id: 'cut-audio', asset: 'voice', name: 'Voice', start: 0, trimIn: 0, trimOut: 1, gain: 1, muted: false, link: { layer: b.id, drawing: original.drawing, occurrence: 0, offset: 0, panelId: original.panelId } };
  app.project.comp.audio = [clip]; const before = snapshot(); app.cutSelection();
  expect(soundStart(clip, app.project.comp) === null, 'cut link not silent'); app.goPanel(panels().length - 1); await app.paste();
  expect(panels().at(-1)!.panelId === original.panelId && soundStart(clip, app.project.comp) === startOf(panels(), panels().length - 1), 'paste changed cut identity');
  app.undo(); await wait(); app.undo(); await wait(); expect(snapshot() === before, 'cut/paste Undo lost original'); delete app.project.comp.audio;
});
await check('Repeat and split mint unique IDs; an unsupported scattered selection cannot become one shot', async () => {
  const before = snapshot(); app.goPanel(0); app.repeatSelection(1);
  expect(new Set(panels().map(e => e.panelId)).size === panels().length, 'repeat reused panel identity'); app.undo(); await wait();
  app.setLayerFrame(12); await app.splitHold();
  expect(new Set(panels().map(e => e.panelId)).size === panels().length && panels().length === JSON.parse(before).length + 1, 'split reused identity'); app.undo(); await wait();
  app.setSelection([0, 2]); const command = app.history.peekUndo(); app.groupStoryPanels(); expect(app.history.peekUndo() === command && snapshot() === before, 'scattered group changed document');
});
await check('Ungroup preserves panel identity and writing, with Undo', async () => {
  const s = storyShots(panels())[0]!, before = snapshot(), ids = panels().map(e => e.panelId); app.ungroupStoryShot(s.id);
  expect(!panels().some(e => e.shotId === s.id) && panels().map(e => e.panelId).join() === ids.join(), 'ungroup lost panels'); app.undo(); await wait(); expect(snapshot() === before, 'ungroup Undo failed');
});
await check('Animate this shot scopes a fresh animation track to its panels on the shared clock', async () => {
  app.goPanel(2); const shot = storyShots(panels()).find(s => s.start === 2)!; expect(shot, 'shot fixture missing');
  const start = app.board!.start + startOf(panels(), shot.start); app.animateShot();
  const layer = app.project.layer; expect(layer.kind === 'drawings' && !layer.guide && layer.start === start && layer.exposures.length === shot.end - shot.start + 1 && layer.exposures.reduce((n, e) => n + e.length, 0) === shot.frames, 'handoff used whole board');
  app.setWorkspace('board');
});
await check('Grouping remains reachable at small sizes with no horizontal page overflow', async () => {
  app.goPanel(0); button('Select panels').click(); button('Select story panel 1').click(); button('Select story panel 2').click(); await wait();
  expect(document.documentElement.scrollWidth <= innerWidth, 'page overflow');
  for (const selector of ['.board-bar', '.story-selection-bar', '.story-panel-workspace']) {
    const r = document.querySelector<HTMLElement>(selector)!.getBoundingClientRect(); expect(r.left >= -1 && r.right <= innerWidth + 1 && r.height > 0, `${selector} unreachable`);
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('.board-bar button')) if (b.offsetParent) expect(b.getBoundingClientRect().height >= 43.9, 'small header target');
  button('Done selecting').click(); board.setView('grid'); await wait();
  const shot = storyShots(panels())[0]!; button(`Collapse ${shot.name}`, document.querySelector('.bgrid')!).click(); expect(!document.querySelector(`.btile[data-i="${shot.start}"]`), 'grid shot did not fold');
  button(`Expand ${shot.name}`, document.querySelector('.bgrid')!).click(); board.setView('panels');
});
await check('No uncaught runtime errors', () => expect(!errors.length, errors.join('; ')));
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
Object.assign(window, { storyProof: { app, board } });
