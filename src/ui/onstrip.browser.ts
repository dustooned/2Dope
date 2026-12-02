// The settings strip (UX plan step 5): each switch says what it did, the strip lists what is not
// usual for the mode on screen, and tapping an item puts it back (a layer's switch as one Undo step).
import { App } from '../app';
import { Project } from '../core/project';
import { OnStrip } from './onstrip';
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
const app = new App(canvas, stage), strip = new OnStrip(app, stage);
const notices: string[] = [];
app.onNotice = (m) => notices.push(m);
for (const k of ['onToolChange', 'onFrameChange', 'onWorkspaceChange'] as const) { const was = app[k]; app[k] = () => { was(); strip.update(); }; }
{ const was = app.editor.onChange; app.editor.onChange = () => { was(); strip.update(); }; }
{ const was = app.history.onChange; app.history.onChange = () => { was?.(); strip.update(); }; }
let passed = 0, failed = 0;
function check(name: string, ok: boolean): void { const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`; document.querySelector('#results')!.append(li); if (ok) passed++; else failed++; }
const shown = () => [...strip.root.querySelectorAll<HTMLButtonElement>('.onstrip-item')].map((b) => b.dataset.state).join(',');
const tap = (id: string) => strip.root.querySelector<HTMLButtonElement>(`[data-state="${id}"]`)!.click();
const last = () => notices[notices.length - 1] ?? '';
// this page's own storage: start from the usual settings
const usual = () => { if (!app.onion.enabled) app.toggleOnion(false); app.setRipple(true); app.setFingerPaint(false); app.setSymmetry('off'); app.setAutoKey(false); };
try {
  const p = new Project(128, 96); p.comp.duration = 24; app.loadProject(p); app.setWorkspace('draw'); usual(); strip.update(); notices.length = 0;
  check('Nothing unusual: the strip is hidden', strip.root.hidden && shown() === '');

  app.toggleOnion(); app.setRipple(false); app.setFingerPaint(true); app.setSymmetry('quadrant');
  check('Each switch says what it did', notices.join('|') === 'Onion skin off|Ripple off: changes stay where they are|Finger paints on|Symmetry on: Quadrant');
  check('The strip lists them in Draw', !strip.root.hidden && shown() === 'onion,ripple,finger,symmetry');
  check('Each item says what a tap does', strip.root.querySelector('[data-state="onion"]')!.getAttribute('aria-label') === 'Onion skin off. Turn Onion skin back on');

  app.setWorkspace('motion');
  check('In Motion only Ripple matters', shown() === 'ripple');
  app.setAutoKey(true);
  check('Auto-key says so and shows in Motion', last() === 'Auto-key on: every change you make writes a key here' && shown() === 'ripple,autokey');
  tap('autokey');
  check('Tapping Auto-key turns it off and says so', !app.editor.autoKey && last() === 'Auto-key off' && shown() === 'ripple');
  app.setWorkspace('board');
  check('Story lists nothing', strip.root.hidden);
  app.setWorkspace('draw');

  tap('onion'); tap('ripple'); tap('finger'); tap('symmetry');
  check('Tapping each puts it back', app.onion.enabled && app.ripple && !app.fingerPaint && app.symmetry === 'off' && strip.root.hidden);
  check('… each with its sentence', notices.slice(-4).join('|') === 'Onion skin on|Ripple on: changes move everything after them|Finger paints off|Symmetry off');

  // a layer's Alpha Lock: an Undo step to turn on, and the strip's tap is one more
  const id = app.project.layer.id;
  app.editor.edit('Alpha Lock', (c) => { const x = c.layers.find((y) => y.id === id); if (x && x.kind === 'drawings') x.alphaLock = true; }); app.announceLayerFlag('alphaLock', true);
  check('Alpha Lock on the active layer shows', shown() === 'alphalock' && last().startsWith('Alpha Lock on'));
  const before = app.history.peekUndo(); tap('alphalock'); const step = app.history.peekUndo();
  check('Tapping Alpha Lock turns it off as one Undo step', app.project.layer.kind === 'drawings' && !app.project.layer.alphaLock && step !== before && step?.label === 'Alpha Lock off' && last() === 'Alpha Lock off' && strip.root.hidden);
  app.undo(); await new Promise((r) => setTimeout(r, 120)); // Undo runs after any parked drawing is back
  const l2 = app.project.layer;
  check('Undo brings Alpha Lock back, and the strip follows', l2.kind === 'drawings' && l2.alphaLock === true && shown() === 'alphalock');
  app.undo(); await new Promise((r) => setTimeout(r, 120)); usual();
} catch (e) {
  check(`threw: ${e instanceof Error ? e.message : String(e)}`, false);
}
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
