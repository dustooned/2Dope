// Mode switch (docs/MODE-SWITCHING-SPEC-2026-11-29.md, Part 1): two view records, user switches
// say so and move focus, programmatic ones stay quiet, edits are finished before leaving.
import { App } from '../app';
import { Project } from '../core/project';
import { MotionPanel } from './motion';
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
const app = new App(canvas, stage), motion = new MotionPanel(app, document.querySelector('#motion')!);
function refresh(): void { for (const ws of ['draw', 'animate', 'motion', 'time', 'board']) document.body.classList.toggle(`ws-${ws}`, app.workspace === ws); motion.update(); }
app.onWorkspaceChange = refresh; app.onFrameChange = refresh; app.editor.onChange = refresh;
// as main.ts wires it
app.modeFocus = (w) => w === 'motion' ? document.querySelector<HTMLElement>('#motion .mscroll') : null;
const notices: { m: string; action?: { label: string; run: () => void } }[] = [];
app.onNotice = (m, action) => notices.push({ m, action });
let fits = 0; const fit = app.fit.bind(app); app.fit = () => { fits++; fit(); };
const settle = (ms = 80) => new Promise<void>((r) => setTimeout(r, ms));
let passed = 0, failed = 0;
function check(name: string, ok: boolean): void { const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`; document.querySelector('#results')!.append(li); if (ok) passed++; else failed++; }
const view = () => JSON.stringify({ x: app.view.x, y: app.view.y, zoom: app.view.zoom, rot: app.view.rot, flipped: app.view.flipped });
function move(zoom: number, rot: number, dx: number, dy: number): string { app.view.zoom = zoom; app.view.rot = rot; app.view.pan(dx, dy); app.preserveCanvasView(); return view(); }
try {
  const p = new Project(128, 96); p.comp.duration = 24; app.loadProject(p); app.setWorkspace('draw'); app.fit(); await settle();

  // 1. Draw → Motion → Draw restores, no fit on return; Motion → Draw → Motion restores Motion's
  const drawView = move(2.1, 13, 31, -19);
  app.setWorkspace('motion'); await settle(); const motionView = move(0.7, 0, -40, 25);
  fits = 0; app.setWorkspace('draw'); await settle();
  check('Draw → Motion → Draw restores Draw’s view and does not fit', view() === drawView && fits === 0);
  app.setWorkspace('motion'); await settle();
  check('Motion → Draw → Motion restores Motion’s view', view() === motionView);
  app.setWorkspace('draw'); await settle();

  // Draw, Animate and Timing are one view
  app.setWorkspace('time'); await settle(); check('Draw → Timing keeps the same view', view() === drawView);
  app.setWorkspace('animate'); await settle(); app.setWorkspace('draw'); await settle();
  check('Draw → Timing → Animate → Draw keeps its zoom', view() === drawView);

  // 2. Story → Motion → Draw restores Draw's view, not Story's
  app.createBoard(); app.setWorkspace('board'); await settle(); const storyView = move(3.3, -20, 70, 12);
  app.setWorkspace('motion'); await settle(); app.setWorkspace('draw'); await settle();
  check('Story → Motion → Draw restores Draw’s view, not Story’s', view() === drawView && view() !== storyView);
  app.setWorkspace('motion'); await settle(); check('… and Motion still comes back where it was left', view() === motionView);
  app.setWorkspace('draw'); await settle();

  // 3. a user switch during playback pauses, then switches, with exactly one notice
  notices.length = 0; app.togglePlay(); await settle(150);
  const was = app.playing, moved = app.setWorkspace('motion', { user: true }); await settle(150);
  check('A user switch during playback pauses, switches, and says so once', was && moved && !app.playing && app.workspace === 'motion' && notices.length === 1 && notices[0]!.m === 'Switched to Motion.');
  check('A user switch to Motion moves focus to its layer list', document.activeElement === document.querySelector('#motion .mscroll'));
  notices.length = 0; app.setWorkspace('draw', { user: true }); await settle();
  check('A user switch to Draw moves focus to the canvas', document.activeElement === canvas && notices.length === 1);

  // 4. a programmatic switch announces nothing and moves no focus
  const other = document.querySelector<HTMLButtonElement>('#other')!; other.focus(); notices.length = 0;
  app.setWorkspace('motion'); await settle(); app.setWorkspace('animate'); await settle();
  check('A programmatic switch announces nothing and leaves focus alone', notices.length === 0 && document.activeElement === other && app.workspace === 'animate');
  check('Switching to the mode already open does nothing', !app.setWorkspace('animate', { user: true }) && notices.length === 0);

  // 5. two switches in a row end in the second, each a new generation
  const g = app.modeGeneration; app.setWorkspace('motion', { user: true }); app.setWorkspace('draw', { user: true }); await settle(300);
  check('Two quick switches end in the second mode', app.workspace === 'draw' && app.modeGeneration === g + 2 && document.activeElement === canvas);

  // a transform left open is kept on the way out, and the notice offers Undo for it
  const d = app.drawing, gx = d.line.getContext('2d')!; gx.fillStyle = '#ff0000'; gx.fillRect(10, 10, 20, 20); d.rev++;
  app.toggleDrawTransform(); app.setTransform({ dx: 30 }); notices.length = 0;
  const before = app.history.peekUndo(); app.setWorkspace('motion', { user: true }); await settle();
  const kept = app.history.peekUndo(), note = notices[0];
  check('Leaving with a transform open keeps it as one undo step', !!kept && kept !== before && notices.length === 1);
  check('The switch notice names the kept edit and offers Undo', !!note && note.m.startsWith('Switched to Motion. Kept:') && note.action?.label === 'Undo');
  note?.action?.run(); await settle();
  check('Undo from the notice takes the kept edit back', app.history.peekUndo() === before);
  app.setWorkspace('draw'); await settle();

  // a panel that cannot finish keeps the mode, and a user switch says why
  app.finishPanels = () => false; notices.length = 0;
  check('A panel that cannot finish keeps the mode', !app.setWorkspace('motion', { user: true }) && app.workspace === 'draw' && /Finish the current edit first/.test(notices[0]?.m ?? ''));
  app.finishPanels = () => true;

  // Escape does not change mode
  canvas.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); await settle();
  check('Escape does not change mode', app.workspace === 'draw');

  // records are in memory and belong to one project and comp
  const kept1 = move(1.9, 5, 12, 12); app.setWorkspace('motion'); app.loadProject(new Project(128, 96)); app.setWorkspace('draw'); await settle();
  check('Opening another project does not restore the previous project’s view', view() !== kept1);
  let stored = false; for (let i = 0; i < localStorage.length; i++) if (/view/i.test(localStorage.key(i) ?? '') && /zoom/.test(localStorage.getItem(localStorage.key(i)!) ?? '')) stored = true;
  check('View records are not written to localStorage', !stored);

  // the canvas is never dimmed or scaled by a switch
  const css = getComputedStyle(canvas);
  check('The canvas is not dimmed, filtered or scaled', css.opacity === '1' && css.filter === 'none' && css.transform === 'none');
} catch (error) { check(error instanceof Error ? `${error.message}\n${error.stack}` : String(error), false); }
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
