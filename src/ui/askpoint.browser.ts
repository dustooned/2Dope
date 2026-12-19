/** Ask's "Show me" on real controls: it highlights and focuses them and presses nothing. */
import { App } from '../app';
import { Project } from '../core/project';
import { defaultQuickMenu } from '../core/quickmenu';
import { openAsk } from './ask';
import { Bubbles } from './bubbles';
import { AppSettingsUI } from './settings';
import type { SettingsPage } from './settings';

const saved = Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).map((k) => [k, localStorage.getItem(k)!] as const);
const wipe = () => Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).forEach((k) => localStorage.removeItem(k));
wipe();
let passed = 0, failed = 0;
function check(name: string, ok: boolean) {
  const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`;
  document.querySelector('#results')!.append(li); if (ok) passed++; else failed++;
}
const wait = (ms = 250) => new Promise<void>((r) => setTimeout(r, ms));
try {
  const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
  const app = new App(canvas, stage);
  app.loadProject(new Project(128, 128)); app.setWorkspace('draw');
  const bubbles = new Bubbles(app, stage, { brushLibrary() {}, colorPanel() {}, layers() {}, fit: () => app.refit() });
  bubbles.update(); app.onToolChange = () => bubbles.update(); app.onWorkspaceChange = () => bubbles.update();
  const said: string[] = []; app.onNotice = (m) => said.push(m);
  const settings = new AppSettingsUI(app, canvas, defaultQuickMenu, () => {});
  const hooks = { showManual() {}, showSettings: (page: string) => settings.show(undefined, page as SettingsPage) };

  /** Type a word and press the top result's button. */
  const ask = async (word: string) => {
    await openAsk(app, hooks);
    const input = document.querySelector<HTMLInputElement>('.ask-input')!;
    input.value = word; input.dispatchEvent(new Event('input'));
    const row = document.querySelector('.ask-row')!;
    const name = row.querySelector('.ask-tt')!.firstChild!.textContent!;
    const go = row.querySelector<HTMLButtonElement>('.ask-go');
    go?.click(); await wait();
    return { name, label: go?.textContent ?? '' };
  };
  const flashed = () => document.querySelector<HTMLElement>('.ask-flash');
  const clear = () => document.querySelectorAll('.ask-flash').forEach((e) => e.classList.remove('ask-flash'));
  const history = app.history.peekUndo(), onion = app.onion.enabled, ripple = app.ripple, quickShape = app.quickShape;

  let r = await ask('undo');
  check('"undo" shows me the Undo button, focused', r.name === 'Undo' && r.label === 'Show me' && flashed()?.dataset.ask === 'control:undo' && document.activeElement === flashed());
  flashed()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check('Escape goes back to the canvas', document.activeElement === canvas);
  clear();

  r = await ask('onion skin');
  check('"onion skin" shows the tool bar button without switching it', flashed()?.dataset.ask === 'control:onion' && app.onion.enabled === onion);
  clear(); said.length = 0;

  r = await ask('ripple');
  check('"ripple" with no button on screen says where it is', !flashed() && said.at(-1)?.startsWith('Ripple is not on screen here') === true && app.ripple === ripple);

  const page = () => [...document.querySelectorAll<HTMLElement>('.settings-page')].find((p) => !p.hidden)?.dataset.page;
  const pref = (key: string) => document.querySelector<HTMLElement>(`.app-settings [data-pref="${key}"]`);
  const close = () => [...document.querySelectorAll<HTMLButtonElement>('.app-settings-foot button')].find((b) => b.textContent === 'Cancel')?.click();
  r = await ask('quick shape');
  check('"quick shape" opens the Drawing page and rings QuickShape without flipping it', page() === 'drawing' && flashed() === pref('drawing.quickShape') && !!pref('drawing.quickShape')?.contains(document.activeElement)
    && pref('drawing.quickShape')!.querySelector('[role=switch]')!.getAttribute('aria-checked') === String(quickShape) && app.quickShape === quickShape);
  close(); await wait();
  check('Closing Settings returns to the canvas', document.activeElement === canvas);

  r = await ask('auto-hide');
  check('"auto-hide" opens the Interface page on the auto-hide choice', page() === 'interface' && flashed() === pref('interface.autoHide') && document.activeElement?.tagName === 'SELECT' && app.autoHide === 'off');
  close(); await wait();
  check('Asking did not change the remembered Settings page', localStorage.getItem('2dope.settings.page') === null);

  clear();
  r = await ask('eraser');
  check('A tool is picked and its button ringed', app.tool === 'eraser' && flashed()?.dataset.ask === 'tool:eraser');
  check('No History entry from any of it', app.history.peekUndo() === history);
} catch (e) {
  check(`No error: ${(e as Error).message}`, false);
} finally {
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  wipe();
  for (const [k, v] of saved) localStorage.setItem(k, v);
  document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
}
