/** App settings as pages: navigation, last page, per-page restore and the profile round trip. */
import { App } from '../app';
import { Project } from '../core/project';
import { defaultQuickMenu, type QuickMenuPrefs } from '../core/quickmenu';
import { STUDENT_PROFILES_KEY, readStudentProfiles } from '../core/studentprefs';
import { installKeymap, setKeyMap, setSingleKeys } from './keymap';
import { AppSettingsUI, SETTINGS_PAGES, SETTINGS_PAGE_KEY } from './settings';

const saved = Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).map((k) => [k, localStorage.getItem(k)!] as const);
const wipe = () => Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).forEach((k) => localStorage.removeItem(k));
wipe();
let passed = 0, failed = 0;
function check(name: string, ok: boolean) {
  const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`;
  document.querySelector('#results')!.append(li); if (ok) passed++; else failed++;
}
const settle = () => new Promise<void>((r) => setTimeout(r, 100));
try {
  installKeymap();
  const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
  const app = new App(canvas, document.querySelector<HTMLElement>('#stage')!);
  app.loadProject(new Project(128, 128)); app.setWorkspace('draw');
  let quick: QuickMenuPrefs = defaultQuickMenu();
  const settings = new AppSettingsUI(app, canvas, () => quick, (p) => { quick = p; });
  const dialog = () => document.querySelector<HTMLDialogElement>('.app-settings')!;
  const press = (text: string) => [...dialog().querySelectorAll('button')].find((b) => b.textContent === text)!.click();
  const tab = (id: string) => dialog().querySelector<HTMLButtonElement>(`.settings-nav [data-page="${id}"]`)!;
  const shown = () => [...dialog().querySelectorAll<HTMLElement>('.settings-page')].filter((p) => !p.hidden).map((p) => p.dataset.page!);
  const at = <T extends HTMLElement = HTMLElement>(id: string) => dialog().querySelector<T>(`[data-pref="${id}"]`)!;
  const sw = (id: string) => at(id).querySelector<HTMLButtonElement>('[role=switch]')!;
  const select = (id: string) => at(id).querySelector<HTMLSelectElement>('select')!;
  const visible = (e: HTMLElement) => e.getClientRects().length > 0;

  settings.show(); await settle();
  check('It opens on Profiles the first time, with one page shown', shown().join() === 'profiles' && tab('profiles').getAttribute('aria-current') === 'page');
  check('Every page is in the list with a 44px target', SETTINGS_PAGES.every(([id, label]) => tab(id).textContent === label && tab(id).getBoundingClientRect().height >= 43.9));
  const reach: [string, string][] = [['profiles', 'profiles.profile'], ['interface', 'interface.level'], ['tools', 'tools.tool.eraser'], ['drawing', 'drawing.inkPaint'],
    ['interface', 'interface.quickmenu'], ['quickmenu', 'quickmenu.edge'], ['gestures', 'gestures.rangeHold'], ['workspaces', 'workspaces.mode']];
  check('One tap on a page shows its settings', reach.every(([page, id]) => { tab(page).click(); return shown().join() === page && visible(at(id)); }));
  tab('pen').click(); await settle();
  const pad = dialog().querySelector<HTMLCanvasElement>('.pen-pad')!;
  check('The pen page opens with a sized test pad', shown().join() === 'pen' && visible(pad) && pad.width > 0 && pad.getBoundingClientRect().height > 0);
  const frame = dialog().getBoundingClientRect();
  check('The dialog and Apply stay on screen', frame.bottom <= innerHeight + 1 && frame.right <= innerWidth + 1 && [...dialog().querySelectorAll<HTMLElement>('.app-settings-foot button')].every((b) => b.getBoundingClientRect().bottom <= innerHeight + 1));

  tab('drawing').click(); press('Cancel'); settings.show(); await settle();
  check('It reopens on the page used last', shown().join() === 'drawing' && localStorage.getItem(SETTINGS_PAGE_KEY) === 'drawing' && document.activeElement === tab('drawing'));
  press('Cancel'); settings.show(undefined, 'quickmenu'); await settle();
  check('Asking for a page opens that page without changing the remembered one', shown().join() === 'quickmenu' && document.activeElement === select('quickmenu.edge') && localStorage.getItem(SETTINGS_PAGE_KEY) === 'drawing');
  press('Cancel');

  app.setFingerPaint(true); app.setQuickShape(false); app.setRangeGestureEnabled(true);
  quick = { ...quick, showButton: false };
  settings.show();
  tab('drawing').click(); press('Restore drawing defaults');
  check('Restore drawing defaults changes only the drawing draft', sw('drawing.fingerPaint').getAttribute('aria-checked') === 'false' && sw('drawing.quickShape').getAttribute('aria-checked') === 'true'
    && sw('gestures.rangeHold').getAttribute('aria-checked') === 'true' && sw('interface.quickmenu').getAttribute('aria-checked') === 'false' && app.fingerPaint && !app.quickShape);
  tab('gestures').click(); press('Restore ruler gesture default');
  check('Restore ruler gesture default changes only that switch', sw('gestures.rangeHold').getAttribute('aria-checked') === 'false' && sw('interface.quickmenu').getAttribute('aria-checked') === 'false' && app.rangeGestureEnabled);
  tab('quickmenu').click(); press('Restore QuickMenu defaults');
  check('Restore QuickMenu defaults waits for Apply', sw('interface.quickmenu').getAttribute('aria-checked') === 'true' && !quick.showButton);
  press('Cancel');
  check('Cancel discards every restored page', app.fingerPaint && !app.quickShape && app.rangeGestureEnabled && !quick.showButton);

  // WCAG 2.1.4: one-character shortcuts can be turned off
  const key = (code: string, k: string, more: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, bubbles: true, cancelable: true, ...more }));
  app.setTool('brush'); key('KeyE', 'e');
  check('Single-key shortcuts are on by default', app.tool === 'eraser');
  settings.show(); tab('keyboard').click(); sw('keyboard.singleKeys').click(); press('Cancel');
  key('KeyB', 'b');
  check('Cancel leaves single-key shortcuts on', app.tool === 'brush' && localStorage.getItem('2dope.keys.single') === null);
  settings.show(); tab('keyboard').click(); sw('keyboard.singleKeys').click(); press('Apply settings'); await settle();
  key('KeyE', 'e');
  check('Turned off, a letter does nothing and the choice is kept', app.tool === 'brush' && localStorage.getItem('2dope.keys.single') === 'off');
  key('Space', ' '); document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }));
  check('Space still plays', app.playing); if (app.playing) app.togglePlay();
  setKeyMap({ eraser: { code: 'KeyE', key: 'e', mod: true } }); key('KeyE', 'e', { ctrlKey: true });
  check('A shortcut chosen with Ctrl still works', app.tool === 'eraser');
  setKeyMap({ brush: { code: 'KeyK', key: 'k' } }); key('KeyK', 'k');
  check('A chosen single key is off too', app.tool === 'eraser');
  setKeyMap({}); setSingleKeys(true); key('KeyB', 'b');
  check('Turned back on, letters work again', app.tool === 'brush' && localStorage.getItem('2dope.keys.single') === null);

  // a profile made from settings on several pages comes back exactly
  settings.show();
  tab('interface').click(); select('interface.level').value = 'full';
  tab('drawing').click(); sw('drawing.quickShape').click();
  tab('quickmenu').click(); select('quickmenu.edge').value = 'left';
  tab('tools').click(); at('tools.tool.eraser').querySelector('input')!.checked = false;
  tab('profiles').click(); dialog().querySelector<HTMLInputElement>('[aria-label="Profile name"]')!.value = 'Pages';
  press('Save as new profile'); press('Apply settings'); await settle();
  const profile = readStudentProfiles(JSON.parse(localStorage.getItem(STUDENT_PROFILES_KEY) ?? 'null')).profiles[0];
  check('Apply takes the draft from every page', !dialog() && profile?.setup.level === 'full' && profile.setup.quickShape === true && profile.setup.quickMenu.edge === 'left' && profile.setup.ui.tools.eraser === false && app.interfaceLevel === 'full');
  settings.show(); tab('profiles').click();
  const chooser = dialog().querySelector<HTMLSelectElement>('[aria-label="Student profile"]')!;
  check('The saved profile is shown as active after reopening', chooser.value === profile!.id);
  chooser.value = ''; chooser.dispatchEvent(new Event('change')); chooser.value = profile!.id; chooser.dispatchEvent(new Event('change'));
  check('Choosing it fills the same values on every page', select('interface.level').value === 'full' && select('quickmenu.edge').value === 'left' && sw('drawing.quickShape').getAttribute('aria-checked') === 'true' && !at('tools.tool.eraser').querySelector('input')!.checked);
  press('Cancel');
} catch (e) {
  check(`No error: ${(e as Error).message}`, false);
} finally {
  document.querySelector('.app-settings')?.remove();
  wipe();
  for (const [k, v] of saved) localStorage.setItem(k, v);
  document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
}
