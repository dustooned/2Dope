/** Menus, layer cards, brushes, effects and Ask: names and roles, arrow keys, and where the keyboard goes back to. */
import { App } from '../app';
import { openAsk } from './ask';
import { BrushLibrary } from './brushlib';
import { showContextMenu } from './contextmenu';
import { confirmBox } from './dialogs';
import { EffectsPanel } from './effectspanel';
import { LayerCards } from './layercards';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const opener = document.querySelector<HTMLButtonElement>('#opener')!;
const expect = (ok: unknown, reason: string) => { if (!ok) throw new Error(reason); };
const settle = (ms = 120) => new Promise<void>((r) => setTimeout(r, ms));
let passed = 0, failed = 0;
async function check(name: string, test: () => unknown | Promise<unknown>) {
  const li = document.createElement('li');
  try { await test(); passed++; li.textContent = `PASS: ${name}`; } catch (e) { failed++; li.textContent = `FAIL: ${name}: ${e}`; }
  document.querySelector('#results')!.append(li);
}
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const at = () => document.activeElement as HTMLElement;
const key = (k: string, init: KeyboardEventInit = {}) => at().dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true, ...init }));

await check('A menu has a name, proper items and arrow keys', async () => {
  const ran: string[] = [];
  opener.focus();
  showContextMenu(20, 20, [{ title: 'Frame' }, { chips: [{ label: '1', on: true, run: () => ran.push('1') }, { label: '2', on: false, run: () => ran.push('2') }] }, { label: 'Duplicate', run: () => ran.push('dup') }, { label: 'Off', disabled: true, run() {} }, { label: 'Delete', run: () => ran.push('del') }]);
  await settle();
  const menu = $('.ctxmenu');
  expect(menu.getAttribute('aria-label') === 'Frame', 'no name');
  expect([...menu.querySelectorAll('button')].every((b) => /^menuitem/.test(b.getAttribute('role') ?? '')), 'a button is not a menu item');
  expect(menu.querySelector('button')!.getAttribute('aria-checked') === 'true', 'the chosen chip is not announced');
  expect(at().textContent === '1', 'focus did not enter'); key('ArrowDown'); expect(at().textContent === '2', 'down'); key('ArrowDown'); key('ArrowDown'); expect(at().textContent === 'Delete', 'a disabled item was not skipped');
  key('ArrowDown'); expect(at().textContent === '1', 'no wrap'); key('End'); expect(at().textContent === 'Delete', 'End');
  key('Escape'); expect(!document.querySelector('.ctxmenu') && at() === opener && !ran.length, 'Escape did not give the keyboard back');
});
await check('A menu item gives the keyboard back before it runs; Tab leaves the menu', async () => {
  let seen: Element | null = null;
  showContextMenu(20, 20, [{ label: 'Go', run: () => { seen = at(); } }]); await settle(); at().click();
  expect(seen === opener, 'the item ran with the keyboard nowhere');
  showContextMenu(20, 20, [{ label: 'Go', run() {} }]); await settle(); key('Tab'); expect(!$('.ctxmenu') && at() === opener, 'Tab');
  showContextMenu(20, 20, [{ label: 'Nothing yet', disabled: true, run() {} }]); await settle(); expect(at() === $('.ctxmenu'), 'a menu with nothing to choose lost the keyboard'); key('Escape');
});
await check('Question boxes are announced by their title', async () => {
  void confirmBox('Delete this?', 'You can undo it.', 'Delete'); await settle();
  const d = $<HTMLDialogElement>('dialog[open]');
  expect(document.getElementById(d.getAttribute('aria-labelledby') ?? '')?.textContent === 'Delete this?', 'no name'); d.close(); await settle();
});

const cards = new LayerCards(app);
app.setWorkspace('draw'); app.editor.addLayer('drawings'); await settle();
await check('Layers can be chosen, opened and hidden from the keyboard', async () => {
  opener.focus(); cards.toggle(opener); await settle();
  const all = () => [...document.querySelectorAll<HTMLElement>('.lc-card')];
  expect(all().every((c) => c.getAttribute('role') === 'group' && !c.hasAttribute('tabindex') && c.querySelector('.lc-info')!.getAttribute('role') === 'button'), 'a card is a control with controls inside');
  expect(at().classList.contains('lc-info') && at().getAttribute('aria-pressed') === 'true', `focus went to ${at().className}`);
  const id = at().closest<HTMLElement>('.lc-card')!.dataset.id!;
  key('Enter'); expect($('.lc-options') && at().closest<HTMLElement>('.lc-card')?.dataset.id === id && at().getAttribute('aria-expanded') === 'true', 'Enter did not open the options in place'); key('Enter'); expect(!$('.lc-options'), 'options stayed');
  $('.lc-card.on .lc-eye').focus(); at().click(); expect(at().classList.contains('lc-eye') && /^Show/.test(at().getAttribute('aria-label')!), 'the eye lost the keyboard'); at().click();
  app.editor.addLayer('drawings'); await settle(); const other = [...document.querySelectorAll<HTMLElement>('.lc-other-name')][0];
  if (other) { other.focus(); other.click(); await settle(); }
  expect($('.layercards').contains(at()), 'choosing a layer lost the keyboard');
  key('Escape'); expect(!cards.open && at() === opener, 'Escape');
});

const brushes = new BrushLibrary(app, () => {});
await check('Brush collections are one Tab stop with arrow keys, and say how many brushes they hold', async () => {
  brushes.toggle(opener); await settle();
  const tabs = () => [...document.querySelectorAll<HTMLElement>('.bl-tabs > [role="tab"]')];
  expect($('.bl-tabs').getAttribute('role') === 'tablist' && $('.bl-tabs').children.length === tabs().length, 'something else is in the tab list');
  expect(tabs().filter((t) => t.tabIndex === 0).length === 1 && tabs().every((t) => /\d+$/.test(t.getAttribute('aria-label')!)), 'tab stops or counts');
  $('.bl-tabs [aria-selected="true"]').focus(); key('Home'); expect(at() === tabs()[0], 'Home'); key('ArrowDown'); expect(at() === tabs()[1] && at().getAttribute('aria-selected') === 'true', 'ArrowDown');
  brushes.close();
});

const effects = new EffectsPanel(app);
await check('Effects takes the keyboard from a button, keeps it, and gives it back', async () => {
  opener.focus(); effects.show(app.project.activeLayer); await settle();
  expect(at().getAttribute('role') === 'tab', `focus went to ${at().tagName}`);
  const adv = [...document.querySelectorAll<HTMLButtonElement>('.fx-mode button')].find((b) => b.textContent === 'Advanced')!; adv.focus(); adv.click(); expect(at().textContent === 'Advanced', 'a redraw lost the keyboard');
  key('Escape'); expect(!effects.open && at() === opener, 'Escape');
  app.focusCanvas(); effects.show(app.project.activeLayer); expect(at() === document.querySelector('#canvas'), 'opening it from the canvas took the drawing keys'); effects.close();
});
await check('Ask says how many results there are', async () => {
  openAsk(app, { showManual() {}, showSettings() {} } as Parameters<typeof openAsk>[1]); await settle();
  const list = $('.ask-results'), status = $('.ask [role="status"]'), input = $<HTMLInputElement>('.ask-input');
  expect(!list.hasAttribute('role'), 'an empty list'); input.value = 'brush'; input.dispatchEvent(new Event('input'));
  expect(list.getAttribute('role') === 'list' && /^\d+ results?\. First: /.test(status.textContent!), status.textContent!);
  input.value = 'zzzzqqq'; input.dispatchEvent(new Event('input')); expect(status.textContent === 'No results' && !list.hasAttribute('role'), 'no results'); $<HTMLDialogElement>('dialog[open]').close();
});
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
