/** Auto-hide while drawing, with the real App and real pointer events on its canvas. */
import { App } from '../app';
import { AUTOHIDE_KEY } from '../core/autohide';
import { Project } from '../core/project';
import { AutoHider } from './autohide';

const saved = Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).map((k) => [k, localStorage.getItem(k)!] as const);
const wipe = () => Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).forEach((k) => localStorage.removeItem(k));
wipe();
let passed = 0, failed = 0;
function check(name: string, ok: boolean) {
  const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`;
  document.querySelector('#results')!.append(li); if (ok) passed++; else failed++;
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let hider: AutoHider | null = null;
try {
  const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
  const app = new App(canvas, stage);
  app.loadProject(new Project(256, 128)); app.setWorkspace('draw'); app.setInkPaint(false); app.quickShape = false; app.fit();
  const said: string[] = []; app.onNotice = (m) => said.push(m);
  check('Off by default', app.autoHide === 'off' && localStorage.getItem(AUTOHIDE_KEY) === null);
  hider = new AutoHider(app);

  let id = 1;
  const send = (type: string, x: number, pointerId: number, target: Element = canvas) => {
    const r = canvas.getBoundingClientRect(), p = app.view.docToScreen(x, 64);
    const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId, pointerType: 'pen', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, pressure: type === 'pointerup' ? 0 : 0.8, clientX: r.left + p.x, clientY: r.top + p.y });
    target.dispatchEvent(e);
    return e;
  };
  const stroke = async () => { const n = ++id; send('pointerdown', 40, n); for (let x = 60; x <= 200; x += 20) send('pointermove', x, n); send('pointerup', 200, n); await wait(80); };
  const edits = () => app.history.peekUndo();
  const hidden = () => document.body.classList.contains('ui-auto-hidden');
  const seen = (s: string) => { const e = document.querySelector(s)!; return e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'; };
  const frame = () => { const r = stage.getBoundingClientRect(); return `${r.width}x${r.height}`; };

  await wait(1300);
  check('Nothing hides while it is off', !hidden() && seen('.topbar'));
  const size = frame(), start = edits();
  app.setAutoHide('1');
  check('Choosing a delay says so and is saved on the device', said.at(-1) === 'Auto-hide after 1 s' && JSON.parse(localStorage.getItem(AUTOHIDE_KEY)!) === '1');
  await stroke();
  check('A stroke draws as usual while the controls show', edits() !== start && !hidden());
  await wait(1500);
  check('After the pause the bar, side controls and timeline are hidden, Menu stays', hidden() && !seen('.topbar') && !seen('#sidebar') && !seen('#strip') && seen('#dock') && seen('#canvas'));
  check('The page area keeps its size', frame() === size);

  const before = edits();
  await stroke();
  check('The first touch only brings the controls back', !hidden() && seen('.topbar') && edits() === before && !app.strokeActive);
  await stroke();
  check('The next touch draws', edits() !== before);

  await wait(1500);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  check('Escape brings the controls back', !hidden());

  await wait(1500);
  const wasHidden = hidden();
  app.toggleUI(); await wait(250);
  check('Hide interface takes over from auto-hide', wasHidden && !hidden() && app.uiHidden && document.body.classList.contains('ui-hidden'));
  app.toggleUI(); await wait(250);
  check('Showing it again shows everything, with a fresh wait', !app.uiHidden && !hidden() && seen('.topbar'));

  await wait(1500);
  app.togglePlay(); await wait(300);
  const playing = app.playing && !hidden();
  await wait(1300);
  check('Playback never auto-hides', playing && !hidden());
  app.togglePlay();

  app.setWorkspace('time'); await wait(1400);
  check('Timing keeps its controls', !hidden());
  app.setWorkspace('draw'); await wait(200);

  const tool = document.querySelector<HTMLElement>('#tool')!;
  tool.focus(); await wait(1400);
  check('A field being typed in is not hidden from under it', !hidden() && document.activeElement === tool);
  tool.blur();

  app.setAutoHide('pen'); await wait(1400);
  check('While the pen is down: shown between strokes', !hidden() && said.at(-1) === 'Auto-hide while the pen is down');
  const n = ++id, atDown = edits();
  send('pointerdown', 40, n); await wait(200);
  const during = hidden();
  send('pointermove', 160, n); send('pointerup', 160, n); await wait(200);
  check('…hidden for the stroke, which draws, then shown again', during && !hidden() && edits() !== atDown);

  app.setAutoHide('off'); await wait(1300);
  check('Off shows everything and stays that way', !hidden() && said.at(-1) === 'Auto-hide off');
  const reloaded = new App(document.createElement('canvas'), document.createElement('div'));
  app.setAutoHide('3');
  const again = new App(document.createElement('canvas'), document.createElement('div'));
  check('The choice survives a reload', reloaded.autoHide === 'off' && again.autoHide === '3');
} catch (e) {
  check(`No error: ${(e as Error).message}`, false);
} finally {
  hider?.stop();
  wipe();
  for (const [k, v] of saved) localStorage.setItem(k, v);
  document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
}
