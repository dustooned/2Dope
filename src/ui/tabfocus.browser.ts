/** Tab moves focus for keyboard users (WCAG 2.1.1) and stays the Quick Animate shortcut after pointer use. */
import { App } from '../app';
import { Project } from '../core/project';

const KEY = '2dope.keyboard.tabMovesFocus';
const saved = Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).map((k) => [k, localStorage.getItem(k)!] as const);
const wipe = () => Object.keys(localStorage).filter((k) => k.startsWith('2dope.')).forEach((k) => localStorage.removeItem(k));
wipe();
let passed = 0, failed = 0;
function check(name: string, ok: boolean) {
  const li = document.createElement('li'); li.textContent = `${ok ? 'PASS' : 'FAIL'}: ${name}`;
  document.querySelector('#results')!.append(li); if (ok) passed++; else failed++;
}
function note(text: string) { const li = document.createElement('li'); li.textContent = text; document.querySelector('#results')!.append(li); }
try {
  const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!, stage = document.querySelector<HTMLElement>('#stage')!;
  const app = new App(canvas, stage);
  app.loadProject(new Project(256, 128)); app.setWorkspace('draw'); app.fit();
  let quick = 0; app.onToggleQuick = () => { quick++; };
  const said: string[] = []; app.onNotice = (m) => said.push(m);
  const button = document.querySelector<HTMLButtonElement>('#undo')!, field = document.querySelector<HTMLInputElement>('#name')!;
  const tab = (target: Element, shift = false) => {
    const e = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', shiftKey: shift, bubbles: true, cancelable: true });
    target.dispatchEvent(e); return e.defaultPrevented;
  };
  const press = () => canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, pointerType: 'mouse', button: 0, buttons: 1 }));

  check('The setting starts off and is not saved', app.tabMovesFocus === false && localStorage.getItem(KEY) === null);
  button.focus();
  check('Before any mouse, pen or touch, Tab from a button moves focus', !tab(button) && quick === 0);
  check('Before any pointer use, Shift+Tab moves focus and leaves the interface shown', !tab(button, true) && !app.uiHidden);
  check('Before any pointer use, Tab from the page moves focus too', !tab(document.body) && quick === 0);

  press(); canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, pointerType: 'mouse', button: 0 }));
  check('After drawing or clicking, Tab on the page opens Quick Animate', tab(document.body) && quick === 1);
  const before = app.uiHidden;
  check('After drawing or clicking, Shift+Tab still hides the interface', tab(document.body, true) && app.uiHidden !== before);
  app.toggleUI();
  check('Tab in a text field is left to the field', !tab(field) && quick === 1);
  check('Ctrl+Tab is not taken', (() => { const e = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', ctrlKey: true, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return !e.defaultPrevented && quick === 1; })());

  // A control showing its keyboard focus ring keeps Tab for focus movement, even after pointer use.
  button.blur(); (button.focus as (o: FocusOptions & { focusVisible?: boolean }) => void)({ focusVisible: true });
  if (button.matches(':focus-visible')) {
    check('After pointer use, Tab from a control with a focus ring moves focus', !tab(button) && quick === 1);
    // tabbed to a button, then drew on the canvas: the click leaves focus on the button
    press();
    check('Drawing after tabbing makes Tab the Quick Animate shortcut again', tab(button) && quick === 2);
    check('That shortcut lets go of the stale button focus, so Tab again closes Quick Animate', document.activeElement !== button && tab(document.body) && quick === 3);
    // the same with the canvas: reached by Tab, then drawn on
    canvas.blur(); (canvas.focus as (o: FocusOptions & { focusVisible?: boolean }) => void)({ focusVisible: true }); press();
    const opened = tab(canvas), afterOpen = quick, released = document.activeElement !== canvas, closed = tab(document.body);
    check('Drawing on a canvas reached by Tab: Tab opens and Tab again closes Quick Animate', opened && afterOpen === 4 && released && closed && quick === 5);
    quick = 1;
  } else note('Skipped: this browser cannot force :focus-visible from a script (focus({ focusVisible: true })).');

  app.setTabMovesFocus(true);
  check('Turning the setting on saves it and says so', app.tabMovesFocus && localStorage.getItem(KEY) === 'true' && /always moves between controls/.test(said.at(-1) ?? ''));
  check('With the setting on, Tab on the page moves focus after pointer use', !tab(document.body) && quick === 1);
  check('With the setting on, Shift+Tab does not hide the interface', !tab(document.body, true) && !app.uiHidden);
  const reloaded = new App(document.createElement('canvas'), document.createElement('div'));
  check('The setting is read back on the next start', reloaded.tabMovesFocus === true);
  app.setTabMovesFocus(false);
  check('Turning it off restores the Quick Animate shortcut', localStorage.getItem(KEY) === 'false' && tab(document.body) && quick === 2);
} catch (err) {
  check(`No error (${(err as Error).message})`, false);
} finally {
  wipe(); for (const [k, v] of saved) localStorage.setItem(k, v);
  document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
}
