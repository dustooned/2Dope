// Saved points on the brush Size and Opacity sliders (UX plan step 6): hold to save or remove, tap a
// mark to jump onto it, a drag snaps to it, P and Page Up/Down from the keyboard, kept on the device.
import { App } from '../app';
import { Project } from '../core/project';
import { Sidebar, sizeToT } from './sidebar';
const KEY = '2dope.slider.points', had = localStorage.getItem(KEY);
localStorage.removeItem(KEY);
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!, root = document.querySelector<HTMLElement>('#sidebar')!;
const size = root.querySelector<HTMLElement>('[data-slider="size"]')!, opacity = root.querySelector<HTMLElement>('[data-slider="opacity"]')!;
const app = new App(canvas, stage); app.loadProject(new Project(128, 128)); app.setWorkspace('draw');
const notices: string[] = []; app.onNotice = (m) => notices.push(m);
let sidebar = new Sidebar(app, root);
app.onBrushChange = () => sidebar.update();
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let passed = 0, failed = 0;
function check(name: string, ok: boolean): void { const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`; document.querySelector('#results')!.append(li); if (ok) passed++; else failed++; }
const yAt = (el: HTMLElement, t: number) => { const r = el.getBoundingClientRect(); return r.top + r.height * (1 - t); };
function pointer(el: HTMLElement, type: string, t: number, dx = 0): void { const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 7, buttons: type === 'pointerup' ? 0 : 1, clientX: r.left + r.width / 2 + dx, clientY: yAt(el, t) })); }
async function hold(el: HTMLElement, t: number): Promise<void> { pointer(el, 'pointerdown', t); await wait(650); pointer(el, 'pointerup', t); }
function tap(el: HTMLElement, t: number): void { pointer(el, 'pointerdown', t); pointer(el, 'pointerup', t); }
const marks = (el: HTMLElement) => el.querySelectorAll('.vpoint').length;
const key = (el: HTMLElement, k: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
try {
  app.brush.size = 10; app.brush.opacity = 1; sidebar.update();
  check('No points at first: no marks', marks(size) === 0 && marks(opacity) === 0);

  // hold still: saves the value where the finger is
  const t40 = sizeToT(40);
  await hold(size, t40);
  const saved = app.brush.size;
  check('Holding still saves the size there and shows a mark', Math.abs(saved - 40) <= 2 && marks(size) === 1 && notices.at(-1)!.startsWith(`Saved ${saved} px`));
  check('… and keeps it on this device', JSON.parse(localStorage.getItem(KEY)!).size[0] === saved);

  // a tap near the mark lands exactly on it
  app.brush.size = 5; sidebar.update();
  tap(size, t40 + 0.02);
  check('A tap near the mark jumps exactly onto the saved size', app.brush.size === saved);
  check('The value says it is a saved point', size.getAttribute('aria-valuetext') === `${saved} px, a saved point`);

  // a drag snaps to it as it passes
  app.brush.size = 5; sidebar.update();
  pointer(size, 'pointerdown', 0.1); pointer(size, 'pointermove', 0.2); pointer(size, 'pointermove', t40 + 0.012);
  const during = app.brush.size; pointer(size, 'pointerup', t40 + 0.012);
  check('A drag snaps to the mark as it passes', during === saved);
  pointer(size, 'pointerdown', 0.1); pointer(size, 'pointermove', 0.2); pointer(size, 'pointermove', 0.8); pointer(size, 'pointerup', 0.8);
  check('… and goes on past it', app.brush.size > saved + 50);

  // hold on the mark: removes it
  await hold(size, t40);
  check('Holding on a mark removes it', marks(size) === 0 && notices.at(-1)!.startsWith('Removed the') && JSON.parse(localStorage.getItem(KEY)!).size.length === 0);

  // keyboard: P saves, Page Up/Down step between points
  opacity.focus();
  app.brush.opacity = 0.25; sidebar.update(); key(opacity, 'p');
  app.brush.opacity = 0.75; sidebar.update(); key(opacity, 'P');
  check('P saves opacity points', marks(opacity) === 2 && JSON.parse(localStorage.getItem(KEY)!).opacity.join() === '25,75');
  app.brush.opacity = 0.5; sidebar.update(); key(opacity, 'PageUp');
  check('Page Up goes to the next point up', Math.round(app.brush.opacity * 100) === 75);
  key(opacity, 'PageDown');
  check('Page Down goes to the next point down', Math.round(app.brush.opacity * 100) === 25);

  // at most four
  for (const v of [40, 55, 90]) { app.brush.opacity = v / 100; sidebar.update(); key(opacity, 'p'); }
  check('At most four points; a fifth says so', marks(opacity) === 4 && notices.at(-1)!.includes('up to 4 points'));

  // kept after a reload
  sidebar = new Sidebar(app, root); sidebar.update();
  check('Points come back after a reload', marks(opacity) === 4 && marks(size) === 0);
} catch (e) {
  check(`threw: ${e instanceof Error ? e.message : String(e)}`, false);
} finally {
  if (had === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, had);
}
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
