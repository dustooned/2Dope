// Motion values: Scale's Keep proportions lock (Motion rows and the Inspector), dragging a label to
// change a value, Shift/Alt steps on the arrow keys, one undo step each, saved with the project.
import { App } from '../app';
import { Project } from '../core/project';
import { MotionPanel } from './motion';
const saved = ['2dope.motion.inspector', '2dope.motion.inspector.tab', '2dope.motion.allRows'].map((k) => [k, localStorage.getItem(k)] as const);
localStorage.setItem('2dope.motion.inspector.tab', 'transform'); localStorage.setItem('2dope.motion.allRows', '1');
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
const app = new App(canvas, stage);
const p = new Project(160, 90); p.comp.duration = 24; app.loadProject(p); app.setWorkspace('motion');
const motion = new MotionPanel(app, document.querySelector('#motion')!);
const notices: string[] = []; app.onNotice = (m) => notices.push(m);
const wait = (ms = 80) => new Promise<void>((r) => setTimeout(r, ms));
let passed = 0, failed = 0;
function check(name: string, ok: boolean, info?: unknown): void { const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}${ok || info === undefined ? '' : ' ' + JSON.stringify(info)}`; document.querySelector('#results')!.append(li); if (ok) passed++; else failed++; }
const ed = app.editor, id = app.project.comp.layers[0]!.id;
const scale = () => (ed.valueNow(ed.layer(id)!, 'scale') as [number, number]).map((v) => Math.round(v * 100) / 100);
const layer = () => ed.layer(id)!;
function drag(el: HTMLElement, dx: number, mods: PointerEventInit = {}): void {
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 3, button: 0, buttons: 1, clientX: x, clientY: y }));
  for (const k of [0.5, 1]) el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, pointerId: 3, buttons: 1, clientX: x + dx * k, clientY: y, ...mods }));
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 3, button: 0, buttons: 0, clientX: x + dx, clientY: y }));
}
const insp = () => motion.inspector.root;
const box = (axis: 'X' | 'Y') => insp().querySelector<HTMLInputElement>(`input[data-val="scale"][aria-label$=" ${axis}"]`)!;
const type = (input: HTMLInputElement, v: number) => { input.value = String(v); input.dispatchEvent(new Event('change')); };
try {
  ed.select(id); ed.open.add(id); motion.inspector.toggle(true); motion.update(); await wait();
  ed.setValue(id, 'scale', [100, 50], 'Set scale'); motion.update(); await wait();
  const chain = () => insp().querySelector<HTMLButtonElement>('.mi-link')!;
  check('Keep proportions is on for a layer by default (Inspector and Motion row)', chain()?.getAttribute('aria-pressed') === 'true' && document.querySelector('#motion [data-act="scalelink"]')?.getAttribute('aria-pressed') === 'true' && !layer().scaleFree);

  type(box('X'), 200);
  check('Typing X with the lock on keeps the ratio', scale().join() === '200,100', scale());
  type(box('Y'), 25);
  check('Typing Y with the lock on keeps the ratio', scale().join() === '50,25', scale());

  const label = [...insp().querySelectorAll<HTMLElement>('.mi-label')].find((x) => x.textContent === 'Scale')!;
  const before = app.history.peekUndo();
  drag(label, 40); await wait();
  check('Dragging the Scale label changes both, in proportion, as one undo step', scale()[0] === 70 && scale()[1] === 35 && app.history.peekUndo() !== before, scale());
  drag(label, 10, { shiftKey: true }); await wait();
  check('Shift while dragging moves ten times as far', scale()[0] === 120 && scale()[1] === 60, scale());

  box('X').focus(); box('X').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true, cancelable: true }));
  check('Shift+Up in a box adds 10, still in proportion', scale().join() === '130,65', scale());

  // the Motion row's value drags the same way
  const pval = document.querySelector<HTMLElement>('#motion .pval[data-val="scale"]')!;
  drag(pval, 20); await wait();
  check('Dragging the Motion row value keeps proportions too', scale()[0] === 140 && scale()[1] === 70, scale());

  chain().click(); await wait();
  check('The chain turns the lock off, says so, and is one undo step', layer().scaleFree === true && notices.at(-1) === 'Keep proportions off: X and Y scale separately' && app.history.peekUndo()?.label === 'Scale X and Y separately');
  type(box('X'), 300);
  check('With the lock off, X changes alone', scale().join() === '300,70', scale());
  app.undo(); await wait(150); app.undo(); await wait(150); motion.update(); await wait();
  check('Undo brings the lock back on, and the chain shows it', !layer().scaleFree && chain().getAttribute('aria-pressed') === 'true' && scale().join() === '140,70', { free: layer().scaleFree, s: scale() });

  // opacity: a single value drags from its label and clamps
  const op = [...insp().querySelectorAll<HTMLElement>('.mi-label')].find((x) => x.textContent === 'Opacity');
  if (op) { drag(op, -400); await wait(); check('Dragging Opacity stops at 0', ed.valueNow(layer(), 'opacity') === 0); }
} catch (e) {
  check(`threw: ${e instanceof Error ? e.message : String(e)}`, false);
} finally {
  for (const [k, v] of saved) if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
}
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
