/** The on/off switch row (ui/controls.ts), its use in App settings and the on/off messages. */
import { App } from '../app';
import { Project } from '../core/project';
import { defaultQuickMenu } from '../core/quickmenu';
import { switchRow } from './controls';
import { AppSettingsUI } from './settings';

const saved = Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).map((k) => [k, localStorage.getItem(k)!] as const);
const wipe = () => Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).forEach((k) => localStorage.removeItem(k));
wipe();
let passed = 0, failed = 0;
function check(name: string, ok: boolean) {
  const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`;
  document.querySelector('#results')!.append(li); if (ok) passed++; else failed++;
}
try {
  const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
  app.loadProject(new Project(128, 128)); app.setWorkspace('draw');
  const said: string[] = []; app.onNotice = (m) => said.push(m);

  const changes: boolean[] = [];
  const s = switchRow({ id: 't-switch', label: 'Finger paints', help: 'Draw with a finger', onChange: (v) => changes.push(v) });
  document.querySelector('#host')!.append(s.row);
  const b = s.button;
  check('It is a real button with the switch role, off to start', b.tagName === 'BUTTON' && b.type === 'button' && b.getAttribute('role') === 'switch' && b.getAttribute('aria-checked') === 'false');
  const named = (id: string | null) => document.getElementById(id ?? '')?.textContent;
  check('It is named by its label and described by its help', named(b.getAttribute('aria-labelledby')) === 'Finger paints' && named(b.getAttribute('aria-describedby')) === 'Draw with a finger');
  const r = b.getBoundingClientRect(), row = s.row.getBoundingClientRect();
  check('The switch and its row are at least 44px', r.width >= 43.9 && r.height >= 43.9 && row.height >= 43.9);
  b.click();
  check('A tap turns it on and reports it once', s.checked && b.getAttribute('aria-checked') === 'true' && changes.join() === 'true');
  s.row.querySelector<HTMLElement>('.switch-label')!.click();
  check('A tap on the label turns it off, once', !s.checked && changes.join() === 'true,false');
  b.focus();
  const space = new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true });
  b.dispatchEvent(space);
  b.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true, cancelable: true }));
  check('Canvas shortcuts leave Space on a focused switch to the switch, without playing', !space.defaultPrevented && !app.playing);
  s.checked = true;
  check('Setting it from code redraws without reporting a change', b.getAttribute('aria-checked') === 'true' && changes.length === 2);

  app.setFingerPaint(true); app.setFingerPaint(true); app.setFingerPaint(false);
  check('Finger paints says each change once', said.splice(0).join('|') === 'Finger paints on|Finger paints off');
  const was = app.onion.enabled;
  app.toggleOnion(); app.toggleOnion();
  check('Onion skin says its state', said.splice(0).join('|') === (was ? 'Onion skin off|Onion skin on' : 'Onion skin on|Onion skin off'));
  app.toggleOnion(false); app.toggleOnion(false);
  check('A change the app makes itself is silent', said.length === 0);
  app.toggleTransformSnap('snap'); app.toggleTransformSnap('magnetics');
  check('Snapping and Magnetics say their state', said.splice(0).every((m) => /^(Snapping|Magnetics) (on|off)$/.test(m)));
  app.toggleUI(); app.toggleUI();
  check('Hiding the interface says how to get it back', said.splice(0).join('|') === 'Interface hidden: four-finger tap or Shift+Tab shows it|Interface shown');

  const settings = new AppSettingsUI(app, document.querySelector<HTMLCanvasElement>('#canvas')!, defaultQuickMenu, () => {});
  const dialog = () => document.querySelector<HTMLDialogElement>('.app-settings')!;
  const names = ['set-inkpaint', 'set-quickshape', 'set-fingerpaint', 'set-quickmenu-button', 'set-rangehold'];
  const get = (id: string) => dialog().querySelector<HTMLButtonElement>(`#${id}`)!;
  const press = (text: string) => [...dialog().querySelectorAll('button')].find((x) => x.textContent === text)!.click();
  settings.show();
  check('The five behaviour settings are switches', names.every((id) => get(id)?.getAttribute('role') === 'switch'));
  get('set-fingerpaint').click(); press('Cancel');
  check('Cancel leaves the preference alone and says nothing', !app.fingerPaint && said.length === 0);
  settings.show(); get('set-fingerpaint').click();
  check('A switch in Settings waits for Apply', !app.fingerPaint);
  press('Apply settings');
  check('Apply keeps it and says so', app.fingerPaint && said.includes('Finger paints on'));
} catch (e) {
  check(`No error: ${(e as Error).message}`, false);
} finally {
  wipe();
  for (const [k, v] of saved) localStorage.setItem(k, v);
  document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
}
