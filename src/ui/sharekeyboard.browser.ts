import { App } from '../app';
import { Project } from '../core/project';
import { SoundBank } from '../io/sound';
import { ShareView } from './share';
import { openModal } from './modal';
import { TimeLapse } from './timelapse';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
app.loadProject(new Project(64, 64));
const share = new ShareView(app, { sounds: new SoundBank(() => false), backup() {}, onOpenChange() {} });
const opener = document.querySelector<HTMLButtonElement>('#opener')!;
let passed = 0, failed = 0;
const expect = (ok: unknown, message: string) => { if (!ok) throw new Error(message); };
const key = (node: Element, value: string, shiftKey = false) => {
  const event = new KeyboardEvent('keydown', { key: value, shiftKey, bubbles: true, cancelable: true }); node.dispatchEvent(event); return event;
};
const root = () => document.querySelector<HTMLElement>('.share')!;
const controls = () => [...root().querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex]')].filter(n => n.tabIndex >= 0 && !n.matches(':disabled') && n.getClientRects().length);
async function check(name: string, run: () => void | Promise<void>) {
  try { await run(); passed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `PASS: ${name}` })); }
  catch (e) { failed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `FAIL: ${name}: ${e}` })); }
}
opener.focus(); share.show('picture');
await check('Share opens on Back and both Tab boundaries wrap', () => {
  expect(document.activeElement === root().querySelector('.share-back'), 'initial focus');
  let nodes = controls(); nodes[0]!.focus(); key(nodes[0]!, 'Tab', true);
  expect(document.activeElement === nodes.at(-1), 'reverse Tab escaped');
  nodes = controls(); nodes.at(-1)!.focus(); key(nodes.at(-1)!, 'Tab');
  expect(document.activeElement === nodes[0], 'forward Tab escaped');
});
await check('Space remains available to buttons, summary and text fields', () => {
  for (const node of root().querySelectorAll('button, summary, input, select')) expect(!key(node, ' ').defaultPrevented, 'Share intercepted control Space');
  expect(!app.playing, 'control Space started playback');
});
await check('Arrow keys select visible export formats and keep focus after rerender', () => {
  const selected = root().querySelector<HTMLButtonElement>('[role=radio][aria-checked=true]')!;
  selected.focus(); key(selected, 'ArrowRight');
  const next = root().querySelector<HTMLButtonElement>('[role=radio][aria-checked=true]')!;
  expect(next.dataset.shareKind !== selected.dataset.shareKind && document.activeElement === next, 'arrow selection/focus');
  expect([...root().querySelectorAll<HTMLElement>('[role=radio]')].filter(n => n.tabIndex === 0).length === 1, 'multiple format tab stops');
});
await check('Nested dialog keys do not close Share or start playback', () => {
  const nested = openModal({ title: 'Export help', ariaLabel: 'Export help', actions: [{ id: 'close', label: 'Close' }], ownKeys: true });
  key(nested.buttons.close, ' '); key(nested.buttons.close, 'Escape');
  expect(share.open && !app.playing, 'nested key reached Share');
  nested.dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(nested.closed && share.open, 'cancel closed Share');
});
await check('Escape closes Share and returns focus to its opener', () => {
  root().querySelector<HTMLButtonElement>('.share-back')!.focus(); key(document.activeElement!, 'Escape');
  expect(!share.open && document.activeElement === opener, 'close/focus return');
});
opener.focus(); share.show('picture');
await check('Escape in assignment text fields still reaches Share', () => {
  const name = root().querySelector<HTMLInputElement>('[aria-label="Name"]')!;
  expect(name, 'missing name field');
  key(name, 'Escape');
  expect(!share.open && document.activeElement === opener, 'text field swallowed Escape');
});
share.close();
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
for (const kind of ['video', 'sprite'] as const) await check(`Share ${kind} preview pauses the playhead`, async () => {
  app.project.exposures[0]!.length = 60; app.setFrame(0);
  share.show(kind);
  try {
    const play = root().querySelector<HTMLButtonElement>('.share-transport button[aria-label="Play"]')!;
    play.click(); await wait(220);
    expect(app.frame > 0 && play.getAttribute('aria-label') === 'Pause', 'preview did not start');
    play.click(); const frame = app.frame; await wait(180);
    expect(app.frame === frame && play.getAttribute('aria-label') === 'Play', 'preview advanced after Pause');
  } finally { share.close(); }
});
await check('Time-lapse ignores a pending decode after Pause', async () => {
  const replay = new TimeLapse(app);
  await replay.capture(); await replay.capture(); await replay.capture(); replay.show();
  const dialog = document.querySelector<HTMLDialogElement>('.timelapse')!;
  const play = dialog.querySelector<HTMLButtonElement>('.tl-bar button')!;
  const scrub = dialog.querySelector<HTMLInputElement>('.tl-bar input')!;
  await wait(100);
  expect(scrub.value === '2', 'initial image did not decode');
  const decode = window.createImageBitmap;
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  let requested = 0;
  window.createImageBitmap = async image => { requested++; await pending; return decode(image); };
  try {
    play.click();
    for (let i = 0; i < 30 && !requested; i++) await wait(10);
    expect(requested > 0 && play.textContent === 'Pause', 'no picture decoding during playback');
    play.click(); release(); await wait(100);
    expect(scrub.value === '2' && play.textContent === 'Play', 'late decode advanced the paused picture');
  } finally { window.createImageBitmap = decode; release(); dialog.dispatchEvent(new Event('cancel', { cancelable: true })); }
});
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
