import { App } from '../app';
import { Project } from '../core/project';
import { XSheet } from './xsheet';
import { Strip } from './strip';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const sheet = new XSheet(app, document.querySelector<HTMLElement>('#sheet')!);
const strip = new Strip(app, document.querySelector<HTMLElement>('#strip')!);
const refresh = () => { sheet.update(); strip.update(); };
app.onFrameChange = refresh; app.history.onChange = refresh;
app.setWorkspace('time'); sheet.show(true);
const wait = () => new Promise<void>(r => setTimeout(r, 70));
const expect = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };
const holds = () => app.project.exposures.map(e => e.length).join(',');
const selected = () => app.selection.join(',');
function reset(lengths = [2, 3, 4, 5]) {
  const p = new Project(320, 180);
  p.exposures = lengths.map(length => ({ drawing: p.newDrawing().id, length }));
  app.loadProject(p); app.setSelection([]); sheet.reset(); refresh();
}
const row = (index: number) => document.querySelector<HTMLElement>(`.xs-row[data-exp="${index}"][data-start="1"]`)!;
function pointer(target: Element, type: string, extra: PointerEventInit = {}) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, clientX: 50, clientY: 100, ...extra }));
}
function pick(index: number, extra: PointerEventInit = {}) {
  pointer(row(index).querySelector('.xs-fno')!, 'pointerdown', extra);
  pointer(document.querySelector('.xs-body')!, 'pointerup', extra);
}
function edit(index: number) {
  row(index).querySelector<HTMLButtonElement>('.xs-hold')!.click();
  return document.querySelector<HTMLInputElement>('.xs-holdedit input')!;
}
function key(input: HTMLElement, value: string) { input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: value })); }
function number(input: HTMLInputElement, value: string) { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); key(input, 'Enter'); }
let passed = 0, failed = 0;
async function check(name: string, run: () => unknown | Promise<unknown>) {
  const li = document.createElement('li');
  try { reset(); await run(); passed++; li.textContent = `PASS: ${name}`; }
  catch (e) { failed++; li.textContent = `FAIL: ${name}: ${e}`; }
  document.querySelector('#results')!.append(li);
}
await check('Shift selects a range; Ctrl and Cmd toggle specific drawings without opening editors', () => {
  pick(0); pick(2, { shiftKey: true }); expect(selected() === '0,1,2', selected());
  pick(1, { ctrlKey: true }); expect(selected() === '0,2', selected());
  pick(3, { metaKey: true }); expect(selected() === '0,2,3', selected());
  pointer(row(2).querySelector('.xs-hold')!, 'pointerdown', { ctrlKey: true });
  expect(selected() === '0,3' && !document.querySelector('.xs-holdedit'), 'Ctrl on Hold edited instead of toggled');
});
await check('Mouse drag selects a range', () => {
  const first = row(0).getBoundingClientRect(), last = row(2).getBoundingClientRect();
  pointer(row(0).querySelector('.xs-fno')!, 'pointerdown', { clientY: first.top + 3 });
  pointer(document.querySelector('.xs-body')!, 'pointermove', { clientY: last.top + 3 });
  pointer(document.querySelector('.xs-body')!, 'pointerup', { clientY: last.top + 3 });
  expect(selected() === '0,1,2', selected());
});
await check('Typed duration applies to the selected range and one Undo restores each hold', async () => {
  pick(0); pick(2, { shiftKey: true }); const input = edit(0);
  expect(input.placeholder === 'Mixed' && input.value === '', 'mixed holds not shown');
  number(input, '6'); expect(holds() === '6,6,6,5' && selected() === '0,1,2', holds());
  app.undo(); await wait(); expect(holds() === '2,3,4,5' && selected() === '0,1,2', 'Undo lost holds or selection');
  app.redo(); await wait(); expect(holds() === '6,6,6,5', 'Redo failed');
});
await check('A typed duration matching the clicked hold still updates other selected holds', () => {
  pick(0); pick(2, { ctrlKey: true }); number(edit(0), '2');
  expect(holds() === '2,3,2,5' && selected() === '0,2', holds());
});
await check('Hold −/+ buttons preserve different holds and apply only to separate selected drawings', () => {
  pick(0); pick(2, { ctrlKey: true }); const input = edit(0);
  document.querySelector<HTMLButtonElement>('[aria-label="One frame longer"]')!.click();
  document.querySelector<HTMLButtonElement>('[aria-label="One frame longer"]')!.click();
  document.querySelector<HTMLButtonElement>('[aria-label="One frame shorter"]')!.click();
  key(input, 'Enter'); expect(holds() === '3,3,5,5' && selected() === '0,2', holds());
});
await check('Left/right in the Hold editor adjusts each selected hold; each clamps at one frame', () => {
  reset([1, 3, 4, 5]); pick(0); pick(2, { ctrlKey: true }); const input = edit(0);
  key(input, 'ArrowLeft'); key(input, 'ArrowLeft'); key(input, 'ArrowRight'); key(input, 'Enter');
  expect(holds() === '1,3,3,5', holds());
});
await check('Sliding left/right adjusts the selection together and remains one Undo step', async () => {
  pick(0); pick(2, { ctrlKey: true });
  pointer(row(2).querySelector('.xs-hold')!, 'pointerdown');
  pointer(document.querySelector('.xs-body')!, 'pointermove', { clientX: 78 });
  pointer(document.querySelector('.xs-body')!, 'pointerup', { clientX: 78 });
  expect(holds() === '4,3,6,5' && selected() === '0,2', holds());
  app.undo(); await wait(); expect(holds() === '2,3,4,5', 'slide Undo failed');
});
await check('Touch tap opens the same multi-hold editor; tapping away commits', async () => {
  pick(0); pick(2, { ctrlKey: true });
  pointer(row(2).querySelector('.xs-hold')!, 'pointerdown', { pointerType: 'touch' });
  pointer(document.querySelector('.xs-body')!, 'pointerup', { pointerType: 'touch' });
  const input = document.querySelector<HTMLInputElement>('.xs-holdedit input')!;
  input.value = '7'; input.dispatchEvent(new Event('input', { bubbles: true })); input.blur(); await wait();
  expect(holds() === '7,3,7,5', holds());
});
await check('Escape cancels and editing an unselected Hold changes that drawing only', () => {
  pick(0); pick(2, { ctrlKey: true }); const input = edit(0); key(input, 'ArrowRight'); key(input, 'Escape');
  expect(holds() === '2,3,4,5' && selected() === '0,2', 'Escape changed holds');
  number(edit(1), '8'); expect(holds() === '2,8,4,5' && selected() === '1', holds());
});
await check('Ctrl/Cmd-click toggles separate timeline blocks too', () => {
  app.setSelection([0]);
  pointer(document.querySelector('.block[data-index="2"]')!, 'pointerdown', { ctrlKey: true });
  expect(selected() === '0,2', selected());
  pointer(document.querySelector('.block[data-index="0"]')!, 'pointerdown', { metaKey: true });
  expect(selected() === '2', selected());
});
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
Object.assign(window, { timingProof: { app, reset, pick, edit } });
