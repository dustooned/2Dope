// Mode switch motion (docs/DRAW-ENTRY-MOTION-2026-11-29.md): the view glides between Motion and a
// drawing mode and lands exactly where step 1 said; input and another switch end it; the canvas is
// never scaled; the pill slides; the tools arrive and stop on a touch. The runner forces reduced
// motion, so the glide is switched on here by hand.
import { App } from '../app';
import { Project } from '../core/project';
import { MotionPanel } from './motion';
import { modeButtons, slidePill } from './modebar';
import { modeArrival } from './modemotion';
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
const app = new App(canvas, stage), motion = new MotionPanel(app, document.querySelector('#motion')!);
function refresh(): void { for (const ws of ['draw', 'animate', 'motion', 'time', 'board']) document.body.classList.toggle(`ws-${ws}`, app.workspace === ws); motion.update(); }
app.onWorkspaceChange = refresh; app.onFrameChange = refresh; app.editor.onChange = refresh;
const settle = (ms = 80) => new Promise<void>((r) => setTimeout(r, ms));
const frames = async (n: number) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
let passed = 0, failed = 0;
function check(name: string, ok: boolean): void { const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`; document.querySelector('#results')!.append(li); if (ok) passed++; else failed++; }
const view = () => JSON.stringify({ x: app.view.x, y: app.view.y, zoom: app.view.zoom, rot: app.view.rot, flipped: app.view.flipped });
function move(zoom: number, rot: number, dx: number, dy: number): string { app.view.zoom = zoom; app.view.rot = rot; app.view.pan(dx, dy); app.preserveCanvasView(); return view(); }
try {
  const p = new Project(128, 96); p.comp.duration = 24; app.loadProject(p); app.setWorkspace('draw'); app.fit(); await settle();
  const D = move(2.4, 10, 40, -20);
  app.setWorkspace('motion'); await settle();
  check('Reduced motion: Draw → Motion jumps, no glide', !app.gliding);
  const M = move(0.6, 0, -30, 20);

  // motion on: Motion → Draw starts where Motion was and lands exactly on Draw's view
  app.reduceMotion = () => false;
  app.setWorkspace('draw');
  check('Motion → Draw starts a glide from where Motion was', app.gliding && view() === M);
  await frames(3);
  const mid = app.view.zoom;
  check('Part way through, the zoom is between the two views', app.gliding && mid > 0.6 && mid < 2.4);
  // its size may change once (Motion's panel went away); it is never scaled to fake the framing
  check('The canvas is never scaled during the glide', getComputedStyle(canvas).transform === 'none' && canvas.clientWidth === stage.clientWidth && canvas.clientHeight === stage.clientHeight);
  await settle(400);
  check('The glide lands exactly on Draw’s view', !app.gliding && view() === D);

  // Draw ↔ Animate ↔ Timing share one view: no glide
  app.setWorkspace('animate'); check('Draw → Animate does not glide', !app.gliding && view() === D);
  app.setWorkspace('time'); app.setWorkspace('draw'); check('… nor Timing → Draw', !app.gliding && view() === D);

  // input wins
  app.setWorkspace('motion'); await frames(1);
  window.dispatchEvent(new PointerEvent('pointerdown'));
  check('A touch during a glide ends it at once, on Motion’s view', !app.gliding && view() === M);
  app.setWorkspace('draw'); await frames(1);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
  check('A key during a glide ends it at once', !app.gliding && view() === D);

  // a second switch mid-glide: the records stay the real ones
  app.setWorkspace('motion'); await frames(2); app.setWorkspace('draw'); await settle(400);
  check('Draw → Motion → Draw mid-glide still lands on Draw’s view', !app.gliding && view() === D);
  app.setWorkspace('motion'); await settle(400);
  check('… and Motion still comes back where it was left', view() === M);

  // a re-fit during a glide aims it instead of fighting it
  const q = new Project(160, 90); q.comp.duration = 12; app.loadProject(q); app.setWorkspace('draw'); app.fit(); await settle(400);
  app.setWorkspace('motion'); await frames(1);
  const was = app.gliding; app.refit();
  check('A re-fit during a glide keeps it going', was && app.gliding);
  await settle(400); const landed = view(); app.refit();
  check('… and it lands on the fitted view (a later re-fit changes nothing)', !app.gliding && view() === landed);

  // reduced motion again: instant, same end
  app.reduceMotion = () => true; app.setWorkspace('draw');
  check('Reduced motion: no glide, same end state', !app.gliding);

  // the pill slides to the new mode
  const row = document.querySelector<HTMLElement>('#row')!;
  const buttons = modeButtons({ icons: true }).map((m) => m.button); row.append(...buttons);
  const press = (ws: string) => { for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.ws === ws)); slidePill(row); };
  const pill = () => row.querySelector<HTMLElement>('.mode-pill')!;
  const at = (ws: string) => buttons.find((b) => b.dataset.ws === ws)!;
  press('draw'); await frames(3);
  check('The pill sits behind the active mode', pill().style.getPropertyValue('--pill-x') === `${at('draw').offsetLeft}px` && pill().style.getPropertyValue('--pill-w') === `${at('draw').offsetWidth}px`);
  check('After its first placement the pill slides (transition on transform)', row.classList.contains('pill-ready') && getComputedStyle(pill()).transitionProperty.includes('transform'));
  press('motion');
  check('It moves to the new mode', pill().style.getPropertyValue('--pill-x') === `${at('motion').offsetLeft}px`);
  for (const b of buttons) b.setAttribute('aria-pressed', 'false'); slidePill(row);
  check('No mode pressed (Share open): no pill', pill().hidden);

  // the tools arrive, staggered, and stop on a touch
  const tools = document.querySelector<HTMLElement>('#tools')!;
  for (let i = 0; i < 11; i++) { const b = document.createElement('button'); b.className = 'bub'; tools.append(b); }
  const arrive = modeArrival('draw', () => false);
  arrive('motion');
  const idx = [...tools.children].map((c) => (c as HTMLElement).style.getPropertyValue('--arrive-i'));
  check('Switching mode makes the tools arrive', document.body.classList.contains('mode-arrive') && !document.body.classList.contains('mode-arrive-quick'));
  check('… one after another, at most 8 steps', idx[0] === '0' && idx[1] === '1' && idx[10] === '7');
  window.dispatchEvent(new PointerEvent('pointerdown'));
  check('A touch ends the arrival at once', !document.body.classList.contains('mode-arrive'));
  arrive('draw'); arrive('animate');
  check('Draw → Animate is the quicker, chrome-only arrival', document.body.classList.contains('mode-arrive-quick'));
  await settle(500);
  check('The arrival classes go away by themselves', !document.body.classList.contains('mode-arrive'));
  const still = modeArrival('draw', () => true); still('motion');
  check('Reduced motion: no arrival', !document.body.classList.contains('mode-arrive'));
} catch (e) {
  check(`threw: ${e instanceof Error ? e.message : String(e)}`, false);
}
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
