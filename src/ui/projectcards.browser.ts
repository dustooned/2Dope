/** Project and folder cards: one named button each (no button inside a button), keyboard, selection, menu and drag. */
import { App } from '../app';
import { MemoryStore } from '../io/persist';
import { FileUI } from './files';
import { Gallery } from './gallery';
import { NewProjectUI } from './newdialog';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const root = document.querySelector<HTMLElement>('#gallery')!;
const store = new MemoryStore(), files = new FileUI(app, store, false), gallery = new Gallery(files, new NewProjectUI(), root);
const expect = (ok: unknown, reason: string) => { if (!ok) throw new Error(reason); };
const settle = (ms = 150) => new Promise<void>((r) => setTimeout(r, ms));
let passed = 0, failed = 0;
async function check(name: string, test: () => unknown | Promise<unknown>) {
  const li = document.createElement('li');
  try { await test(); passed++; li.textContent = `PASS: ${name}`; } catch (e) { failed++; li.textContent = `FAIL: ${name}: ${e}`; }
  document.querySelector('#results')!.append(li);
}
const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
const card = (name: string) => [...root.querySelectorAll<HTMLElement>('.gcard:not(.ghost)')].find((c) => c.querySelector('strong')!.textContent!.startsWith(name))!;
const opener = (name: string) => card(name).querySelector<HTMLButtonElement>('.gopen')!;
const more = (name: string) => card(name).querySelector<HTMLButtonElement>('.more')!;
const key = (k: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const pointer = (type: string, at: Element, x: number, y: number) => at.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'mouse', clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1 }));
const middle = (e: Element) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] as const; };

await files.newProject({ name: 'Walk cycle', width: 64, height: 64, frames: 12 });
await files.newProject({ name: 'Bouncing ball', width: 64, height: 64, frames: 12 });
const folder = await files.newFolder('Homework');
await gallery.open(); await settle();

await check('Each card is a plain box with two separate buttons', () => {
  for (const c of root.querySelectorAll<HTMLElement>('.gcard')) {
    expect(!c.hasAttribute('role') && !c.hasAttribute('tabindex'), 'the card is still a control');
    expect(c.querySelectorAll('button').length === 2 && !c.querySelector('button button'), 'buttons are nested or missing');
  }
});
await check('The name, the open project and the details are read out', () => {
  const b = opener('Bouncing ball'), details = b.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)!.textContent).join(' ');
  expect(b.textContent === 'Bouncing ball · open', b.textContent!);
  expect(/12 frames · 64×64/.test(details) && /now|ago/i.test(details), details);
  expect(card('Homework').querySelector('.gopen')!.textContent === 'Folder Homework', 'folder name');
});
await check('The whole card is the button, except its ⋯', () => {
  const r = card('Walk cycle').getBoundingClientRect();
  for (const [x, y] of [[r.x + 8, r.y + 8], [r.right - 8, r.y + 20], [r.x + r.width / 2, r.bottom - 5]] as const) expect(document.elementFromPoint(x, y) === opener('Walk cycle'), `gap at ${x},${y}`);
  expect(document.elementFromPoint(...middle(more('Walk cycle'))) === more('Walk cycle'), 'the ⋯ is covered');
});
await check('The menu takes the keyboard, and Escape gives it back without leaving Projects', () => {
  more('Walk cycle').focus(); more('Walk cycle').click();
  expect(more('Walk cycle').getAttribute('aria-expanded') === 'true' && document.activeElement?.textContent === 'Open', 'focus did not enter the menu');
  key('ArrowDown'); expect(document.activeElement?.textContent === 'Rename', 'ArrowDown'); key('End'); expect(document.activeElement?.textContent === 'Delete', 'End');
  key('Escape'); expect(!$('.gmenu') && document.activeElement === more('Walk cycle') && gallery.visible && more('Walk cycle').getAttribute('aria-expanded') === 'false', 'Escape');
});
await check('Select says which projects are picked and keeps the keyboard in place', async () => {
  const select = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Select')!; select.focus(); select.click(); await settle();
  expect(document.activeElement?.textContent === 'Done', `focus went to ${document.activeElement?.textContent}`);
  const b = opener('Walk cycle'); expect(b.getAttribute('aria-pressed') === 'false', 'not a toggle'); b.focus(); b.click();
  expect(b.getAttribute('aria-pressed') === 'true' && card('Walk cycle').classList.contains('picked') && gallery.visible, 'not picked');
  (document.activeElement as HTMLElement).blur(); [...root.querySelectorAll('button')].find((x) => x.textContent === 'Done')!.click(); await settle();
});
await check('Dragging a project onto a folder files it and does not open it', async () => {
  const b = opener('Walk cycle'), id = card('Walk cycle').dataset.id!, [x, y] = middle(b.closest('.gcard')!), [fx, fy] = middle(card('Homework'));
  pointer('pointerdown', b, x, y); pointer('pointermove', b, x + 12, y); pointer('pointermove', b, fx, fy);
  expect($('.ghost') && !$('.ghost [id]'), 'no ghost, or it repeats ids');
  pointer('pointerup', b, fx, fy); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); await settle();
  expect((await store.getProject(id))!.folder === folder.id && gallery.visible && !$('.ghost'), 'not filed, or it opened');
});
await check('A click with no pointer, as screen readers send, opens the folder and then the project', async () => {
  card('Homework').querySelector<HTMLButtonElement>('.gopen')!.click(); await settle();
  expect(gallery.currentFolder === folder.id, 'folder did not open');
  opener('Walk cycle').click(); await settle(600);
  expect(!gallery.visible && files.current?.name === 'Walk cycle', 'project did not open');
});
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
