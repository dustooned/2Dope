import { App } from '../app';
import { captionFromDrawing } from '../captionconvert';
import { stripMarkup } from '../lettering/markup';
const stripWords = (lay: { fit: { lines: { text: string }[] } }) => stripMarkup(lay.fit.lines.map(x => x.text).join(' '));
import { newEffect } from '../core/effects';
import { apply, frameContent } from '../core/comp';
import { Project } from '../core/project';
import { valueAt, type Prop } from '../core/anim';
import { captureProject, loadProjectFile } from '../io/projectio';
import { minimumDrawingSchema, validateProjectFile } from '../io/schema';
import { drawComp } from '../view/composite';
import { captionFontReady, captionFontsReady, setCaptionFontHooks } from '../view/captionfonts';
import { captionBalloon, captionLayout, captionSize } from '../view/caption';
import { CAPTION_KEYS, defaultCaption, type CaptionSpec } from '../lettering/spec';
import { CaptionEditor, readSavedStyles, svgOutline, writeSavedStyles } from './captioneditor';
import { captureStyle } from '../lettering/styles';
import { inside, normalizeOutline } from '../lettering/geometry';
import { MotionPanel } from './motion';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const motion = new MotionPanel(app, document.querySelector<HTMLElement>('#motion')!);
const editor = new CaptionEditor(app);
setCaptionFontHooks({ redraw: () => app.requestRender(), source: async () => null, project: () => app.project });
app.letters.onEdit = (id, isNew) => editor.open(id, isNew);
app.history.onChange = () => editor.refresh();
const errors: string[] = [];
const notices: string[] = [];
app.onNotice = m => { notices.push(m); };
addEventListener('error', e => errors.push(e.message));
addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
app.loadProject(new Project(640, 360)); app.project.comp.duration = 96; app.setWorkspace('draw');
// a 1:1 view, so hit sizes (tail tips, taps) are the on-screen sizes
app.view.zoom = 1;

type Pt = { x: number; y: number };
const wait = (ms = 60) => new Promise<void>(r => setTimeout(r, ms));
const expect = (ok: unknown, reason: string) => { if (!ok) throw new Error(reason); };
const dialog = () => document.querySelector<HTMLElement>('.caption-panel');
const inDialog = <T extends HTMLElement>(label: string) => { const f = dialog()?.querySelector<T>(`[aria-label="${label}"]`); if (!f) throw new Error(`Missing ${label}`); return f; };
const button = (name: string) => { const b = [...dialog()!.querySelectorAll<HTMLButtonElement>('button')].find(x => x.textContent === name || x.title.startsWith(name)); if (!b) throw new Error(`Missing ${name}`); return b; };
const footer = (name: string) => button(name === 'Apply' || name === 'Cancel' ? 'Done' : name);
const captions = () => app.project.comp.layers.filter(l => l.kind === 'drawings' && !!l.caption);
const cap = (id: string): CaptionSpec => { const l = app.project.comp.layers.find(x => x.id === id); if (l?.kind !== 'drawings' || !l.caption) throw new Error('caption gone'); return l.caption; };
const tap = (x: number, y: number) => { app.letters.down(1, { x, y }); app.letters.up(1, false); };
const stroke = (pts: Pt[]) => { app.letters.down(2, pts[0]!); for (const p of pts.slice(1)) app.letters.move(2, p); app.letters.up(2, false); };
const look = document.querySelector<HTMLCanvasElement>('#look')!, lg = look.getContext('2d', { willReadFrequently: true })!;
const render = (frame: number) => {
  lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, 640, 360); drawComp(lg, app.project, app.project.comp, frame);
  return (x: number, y: number) => [...lg.getImageData(x, y, 1, 1).data];
};
/** Dark, opaque pixels in a box (letters and ink). */
const inkIn = (x0: number, y0: number, w: number, h: number) => { const d = lg.getImageData(x0, y0, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 200 && d[i]! < 90) n++; return n; };
let passed = 0, failed = 0;
const check = async (name: string, fn: () => void | Promise<void>) => {
  const li = document.createElement('li');
  try { await fn(); passed++; li.textContent = `PASS: ${name}`; } catch (e) { failed++; li.textContent = `FAIL: ${name}: ${(e as Error).message}`; console.error(e); editor.close(); }
  document.querySelector('#results')!.append(li);
};

let first = '';
await check('A tap with the Letter tool adds a caption, opens the editor, and Apply is one Undo step', async () => {
  app.setLettering(true); app.setFrame(4); app.history.clear();
  expect(app.lettering, 'Letter tool did not turn on');
  tap(320, 140);
  expect(captions().length === 1 && !!dialog(), 'no caption or no editor');
  first = captions()[0]!.id;
  expect(app.editor.open.has(first), 'a new caption is not opened in Motion');
  const l = app.project.comp.layers.find(x => x.id === first)!;
  expect(l.start === 4 && l.kind === 'drawings' && l.still, 'caption does not start at the playhead as a still');
  const t = inDialog<HTMLTextAreaElement>('Caption words');
  t.value = 'Hey! Wait for me, I have the map.'; t.dispatchEvent(new Event('input'));
  expect(cap(first).text.startsWith('Hey!'), 'typing did not preview live');
  footer('Apply').click();
  expect(!dialog() && app.history.peekUndo()?.label === 'Add caption', 'not one Add caption step: ' + app.history.peekUndo()?.label);
  app.undo(); await wait();
  expect(!captions().length, 'Undo left the caption');
  app.redo(); await wait();
  expect(cap(first).text.startsWith('Hey!'), 'Redo lost the words');
});

await check('Cancel on a brand-new caption with no words removes it', async () => {
  tap(120, 300);
  expect(captions().length === 2 && !!dialog(), 'second caption not made');
  footer('Cancel').click(); await wait();
  expect(captions().length === 1 && app.history.peekUndo()?.label === 'Add caption', 'empty caption stayed');
});

await check('The caption paints fill, ink and letters in the shared renderer, with a loaded comic font', async () => {
  await captionFontsReady(app.project);
  expect(captionFontReady(cap(first)), 'Comic Neue did not load');
  const c = cap(first), lay = captionLayout(c, 6, 640, 360);
  expect(lay.fit.lines.length >= 2, 'words did not wrap into lines');
  const at = render(10);
  const edge = at(Math.round(c.x), Math.round(c.y - lay.fit.b * 0.85));
  expect(edge[0]! > 240 && edge[3]! > 240, 'balloon fill missing inside its top ' + edge);
  expect(inkIn(Math.round(c.x - lay.fit.a * 0.7), Math.round(c.y - lay.fit.b * 0.6), Math.round(lay.fit.a * 1.4), Math.round(lay.fit.b * 1.2)) > 40, 'no letters inside the balloon');
  const tail = c.tails[0]!, tip = at(Math.round(tail.x + (c.x - tail.x) * 0.1), Math.round(tail.y + (c.y - tail.y) * 0.1));
  expect(tip[3]! > 100, 'tail not painted near its tip');
});

await check('Letter sizes follow the page height and stay the same for every caption of a size', () => {
  const c = cap(first);
  expect(Math.abs(captionSize(c, 360) - 360 * 0.034) < 1e-9 && Math.abs(captionSize(c, 720) / captionSize(c, 360) - 2) < 1e-9, 'size not tied to page height');
  const a = captionLayout({ ...c, text: 'Hi' }, 0, 640, 360);
  const b = captionLayout({ ...c, text: 'A much longer line of words that has to wrap more than once in its balloon' }, 0, 640, 360);
  expect(a.size === b.size, 'letter size changed with the amount of text');
  expect(b.fit.lines.length >= 2 && b.fit.lines.length <= 6, 'long text did not wrap into a sensible shape ' + b.fit.lines.length);
});

await check('Changing the font is live and changes the measured letters', async () => {
  const before = captionLayout(cap(first), 0, 640, 360);
  app.letters.onEdit!(first, false);
  button('Bangers').click();
  await captionFontsReady(app.project); await wait();
  expect(cap(first).font === 'bangers' && app.history.peekUndo()?.label === 'Change caption font', 'font change not applied');
  expect(dialog()!.querySelector('[role=radio][aria-checked=true]')?.textContent?.includes('Bangers'), 'panel did not show the new font');
  footer('Apply').click();
  expect(captionFontReady(cap(first)), 'Bangers did not load');
  const after = captionLayout(cap(first), 0, 640, 360);
  expect(JSON.stringify(after.fit.lines) !== JSON.stringify(before.fit.lines), 'measurement ignored the new font');
});

await check('The panel previews the caption and its sliders commit one Undo step each', async () => {
  app.focusLayer(first); app.letters.onEdit!(first, false);
  const pv = dialog()!.querySelector<HTMLCanvasElement>('.cap-preview canvas')!, pg = pv.getContext('2d')!;
  const dark = () => { const d = pg.getImageData(0, 0, pv.width, pv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i]! < 80) n++; return n; };
  expect(dark() > 200, 'preview shows no lettering');
  const lines = captionLayout(cap(first), 0, 640, 360).fit.lines.length;
  const width = inDialog<HTMLInputElement>('Width'); width.value = '220'; width.dispatchEvent(new Event('input'));
  expect(cap(first).shape === 2.2 && app.history.peekUndo()?.label !== 'Change balloon width', 'width did not preview live');
  width.dispatchEvent(new Event('change'));
  expect(app.history.peekUndo()?.label === 'Change balloon width' && captionLayout(cap(first), 0, 640, 360).fit.lines.length < lines, 'wider balloon did not give fewer lines');
  const ink = inDialog<HTMLInputElement>('Ink width'); ink.value = '20'; ink.dispatchEvent(new Event('input')); ink.dispatchEvent(new Event('change'));
  expect(cap(first).inkWidth === 0.2 && app.history.peekUndo()?.label === 'Balloon ink width', 'ink width not kept');
  const track = inDialog<HTMLInputElement>('Tracking'); track.value = '40'; track.dispatchEvent(new Event('input')); track.dispatchEvent(new Event('change'));
  expect(cap(first).values?.tracking === 40, 'tracking slider did not set the value');
  app.undo(); await wait(); app.undo(); await wait(); app.undo(); await wait();
  expect(!cap(first).shape && cap(first).inkWidth === 0.09 && !cap(first).values?.tracking, 'three Undo steps did not restore the caption');
  expect(inDialog<HTMLInputElement>('Width').value === '100', 'panel did not follow Undo');
  // tabs: one group at a time, and the panel keeps its place after a change
  const tabs = [...dialog()!.querySelectorAll<HTMLButtonElement>('[role=tab]')].map(t => t.textContent);
  expect(JSON.stringify(tabs) === JSON.stringify(['AaLetters', 'Balloon', 'Tails', 'Animate', 'Place', 'Styles']), 'tabs wrong: ' + tabs.join());
  const tab = (name: string) => [...dialog()!.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(t => t.textContent?.endsWith(name))!;
  tab('Balloon').click();
  const panes = [...dialog()!.querySelectorAll<HTMLElement>('.cap-pane')].filter(x => !x.hidden);
  expect(panes.length === 1 && panes[0]!.getAttribute('aria-label') === 'Balloon', 'Balloon tab did not show its pane alone');
  const body = dialog()!.querySelector<HTMLElement>('.cap-body')!;
  body.style.maxHeight = '120px'; body.scrollTop = 60; const top = body.scrollTop;
  const ink2 = inDialog<HTMLInputElement>('Ink width'); ink2.value = '12'; ink2.dispatchEvent(new Event('input')); ink2.dispatchEvent(new Event('change'));
  const body2 = dialog()!.querySelector<HTMLElement>('.cap-body')!;
  expect(top > 0 && body2.scrollTop === top && !dialog()!.querySelector<HTMLElement>('.cap-pane[aria-label=Balloon]')!.hidden, `panel jumped after a change: ${top} → ${body2.scrollTop}`);
  app.undo(); await wait();
  tab('Tails').click();
  button('Add tail').click();
  expect(cap(first).tails.length === 2 && app.history.peekUndo()?.label === 'Add caption tail', 'Add tail failed');
  expect(dialog()!.querySelectorAll('.cap-tail').length === 2, 'panel did not list the new tail');
  app.undo(); await wait();
  footer('Apply').click();
});

await check('Canvas handles: bend a tail, straighten it, and widen the balloon', async () => {
  app.focusLayer(first); app.setFrame(10);
  const l = app.project.comp.layers.find(x => x.id === first)!;
  if (l.kind !== 'drawings') throw new Error('not drawings');
  const h = app.letters.handles(l)!;
  expect(h.tips.length === 1 && h.bends.length === 1 && !!h.width, 'handles missing');
  const b = h.bends[0]!;
  app.letters.down(5, b); app.letters.move(5, { x: b.x + 40, y: b.y }); app.letters.up(5, false);
  expect(cap(first).tails[0]!.bend && Math.abs(cap(first).tails[0]!.bend![0] - (b.x + 40)) < 1 && app.history.peekUndo()?.label === 'Bend caption tail', 'bend handle failed');
  const nb = app.letters.handles(l)!.bends[0]!;
  expect(Math.abs(nb.x - (b.x + 40)) < 1, 'bend handle not at the bend');
  app.letters.down(6, nb); app.letters.up(6, false); app.letters.down(6, nb); app.letters.up(6, false);
  expect(!cap(first).tails[0]!.bend && app.history.peekUndo()?.label === 'Straighten caption tail', 'double-tap did not straighten');
  const w = h.width!, a0 = w.x - cap(first).x;
  app.letters.down(7, w); app.letters.move(7, { x: w.x + a0 * 0.5, y: w.y }); app.letters.up(7, false);
  expect(Math.abs((cap(first).shape ?? 1) - 1.5) < 0.05 && app.history.peekUndo()?.label === 'Change balloon width', 'width grip failed: ' + cap(first).shape);
  app.undo(); await wait();
});

await check('Balloon looks: presets, spikes, and an imported SVG shape that the words fit inside', async () => {
  // the reference balloon from the owner (an SVG export with nested group transforms)
  const svg = '<svg width="944px" height="433px" version="1.1" xmlns="http://www.w3.org/2000/svg"><g transform="matrix(1,0,0,1,-627.125518,-358.125518)"><g transform="matrix(4.166667,0,0,4.166667,1464.321929,440.921296)"><path d="M0,64.003C21.343,51.227 24.604,6.013 -16.604,-4.319C-47.953,-12.179 -146.645,-11.544 -171.203,-2.887C-195.562,5.7 -201.469,55.698 -164.718,65.592C-125.379,76.182 -41.396,76.162 -9.79,67.818L0,64.003Z" style="fill:white;stroke:rgb(35,31,32);stroke-width:2px;"/></g></g></svg>';
  const pts = svgOutline(svg)!;
  expect(pts && pts.length > 100, 'SVG outline not read');
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  // the curve spans about 207 × 84 units inside a ×4.17 group: about 860 × 350 once transformed
  expect(w > 800 && w < 960 && Math.abs(w / h - 2.46) < 0.2, `group transforms not applied (${w.toFixed()} × ${h.toFixed()})`);
  expect(svgOutline('<svg xmlns="http://www.w3.org/2000/svg"></svg>') === null && svgOutline('not svg') === null, 'empty or broken SVG accepted');
  app.focusLayer(first); app.letters.onEdit!(first, false);
  const outline = normalizeOutline(pts);
  app.editor.edit('Balloon shape from SVG', c => { const l = c.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, look: { outline } }; });
  await wait();
  const c = cap(first), { lay, shapes } = captionBalloon(c, 0, 640, 360);
  for (const l of lay.fit.lines) for (const sx of [-1, 1]) for (const sy of [-1, 1]) expect(inside(shapes.outline, { x: c.x + (sx * l.width) / 2, y: c.y + l.y + (sy * lay.size) / 2 }), 'a line pokes out of the SVG balloon');
  expect(button('Clear shape'), 'no Clear shape for a custom outline');
  button('Clear shape').click();
  expect(!cap(first).look?.outline && app.history.peekUndo()?.label === 'Clear balloon shape', 'Clear shape failed');
  button('Oval').click();
  expect(cap(first).look?.round === 2 && app.history.peekUndo()?.label === 'Balloon look: oval', 'Oval preset failed');
  const round = inDialog<HTMLInputElement>('Roundness'); round.value = '45'; round.dispatchEvent(new Event('input')); round.dispatchEvent(new Event('change'));
  expect(cap(first).look?.round === 4.5, 'Roundness slider failed');
  button('Classic').click();
  expect(!cap(first).look, 'Classic did not return to the default look');
  button('Shout').click();
  const spikes = inDialog<HTMLInputElement>('Spikes'); spikes.value = '8'; spikes.dispatchEvent(new Event('input')); spikes.dispatchEvent(new Event('change'));
  expect(cap(first).look?.spikes === 8 && captionBalloon(cap(first), 0, 640, 360).shapes.outline.length >= 16, 'spikes not applied');
  for (let i = 0; i < 7; i++) { app.undo(); await wait(30); }
  expect(cap(first).style === 'speech' && !cap(first).look, 'Undo did not return to the plain balloon: ' + JSON.stringify(cap(first).look) + cap(first).style);
  footer('Apply').click();
});

await check('Draw shape redraws a balloon from a loop; Edit shape reshapes it with handles; Turn and Mirror', async () => {
  app.focusLayer(first); app.letters.onEdit!(first, false); app.setFrame(10);
  const tab = (name: string) => [...dialog()!.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(t => t.textContent?.endsWith(name))!;
  tab('Balloon').click();
  button('Draw shape').click();
  expect(app.letters.shapeTarget === first && app.lettering, 'Draw shape did not arm the tool');
  // a tilted, lopsided loop drawn somewhere else on the canvas
  const loop: Pt[] = [];
  for (let i = 0; i <= 80; i++) { const t = (i / 80) * Math.PI * 2, x = Math.cos(t) * (Math.cos(t) < 0 ? 110 : 70), y = Math.sin(t) * 40; loop.push({ x: 480 + x * Math.cos(0.5) - y * Math.sin(0.5), y: 260 + x * Math.sin(0.5) + y * Math.cos(0.5) }); }
  const before = captions().length;
  stroke(loop);
  expect(captions().length === before && !!cap(first).look?.outline && app.history.peekUndo()?.label === 'Draw balloon shape' && !app.letters.shapeTarget, 'loop did not become the balloon shape');
  const o = cap(first).look!.outline!, mid = o.filter(([, y]) => Math.abs(y) < 0.06).map(([x]) => x);
  expect(Math.max(...mid) > 0.6 && Math.min(...mid) < -0.6, 'tilted shape was not turned to run with the words');
  await wait();
  button('Edit shape').click();
  const l = app.project.comp.layers.find(x => x.id === first)!;
  if (l.kind !== 'drawings') throw new Error('not drawings');
  const hs = app.letters.shapeHandles(l);
  expect(hs.length === 16, 'no reshape handles');
  // the top handle, pulled up a little (handles near the sides would hit the shape's limits)
  const h0 = hs[4]!, { fit } = captionLayout(cap(first), 0, 640, 360);
  app.letters.down(8, h0.p); app.letters.move(8, { x: h0.p.x, y: h0.p.y - 12 }); app.letters.up(8, false);
  const moved = cap(first).look!.outline![h0.index]!;
  expect(Math.abs(moved[1] - (o[h0.index]![1] - 12 / fit.b)) < 0.02 && app.history.peekUndo()?.label === 'Reshape balloon', 'reshape handle failed');
  await wait();
  button('Turn 90°').click();
  expect(app.history.peekUndo()?.label === 'Turn balloon shape', 'Turn failed');
  button('Mirror').click();
  expect(app.history.peekUndo()?.label === 'Mirror balloon shape', 'Mirror failed');
  for (let i = 0; i < 4; i++) { app.undo(); await wait(30); }
  expect(!cap(first).look?.outline, 'Undo did not restore the balloon');
  footer('Apply').click();
  expect(!app.letters.shapeEditing && !app.letters.shapeTarget, 'closing the panel left shape editing on');
});

await check('Each tail style shows its own settings in the Tails tab', async () => {
  app.focusLayer(first); app.letters.onEdit!(first, false);
  const tab = (name: string) => [...dialog()!.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(t => t.textContent?.endsWith(name))!;
  tab('Tails').click();
  const pane = () => dialog()!.querySelector<HTMLElement>('.cap-pane[aria-label=Tails]')!;
  const labels = () => [...pane().querySelectorAll('input[type=range]')].map(i => i.getAttribute('aria-label'));
  expect(JSON.stringify(labels()) === '["Base width","Taper","Tip"]', 'joined tail settings: ' + labels().join());
  [...pane().querySelectorAll<HTMLButtonElement>('[role=radio]')].find(b => b.textContent === 'Bubbles')!.click();
  expect(JSON.stringify(labels()) === '["Spread","Bubble count","Bubble size","Shrink"]', 'bubble settings: ' + labels().join());
  const count = inDialog<HTMLInputElement>('Bubble count'); count.value = '5'; count.dispatchEvent(new Event('input')); count.dispatchEvent(new Event('change'));
  expect(cap(first).tails[0]!.count === 5 && captionBalloon(cap(first), 0, 640, 360).shapes.bubbles.length === 5, 'bubble count not applied');
  [...pane().querySelectorAll<HTMLButtonElement>('[role=radio]')].find(b => b.textContent === 'Lightning')!.click();
  expect(JSON.stringify(labels()) === '["Base width","Zigs","Zig width","Thickness"]', 'lightning settings: ' + labels().join());
  for (let i = 0; i < 3; i++) { app.undo(); await wait(30); }
  expect(cap(first).tails[0]!.join === 'merged' && !cap(first).tails[0]!.count, 'Undo did not restore the tail');
  footer('Apply').click();
});

await check('Effects can target a caption’s text, balloon ink or fill separately', async () => {
  app.setFrame(10);
  const l = app.project.comp.layers.find(x => x.id === first)!;
  const c = cap(first), lay = captionLayout(c, 6, 640, 360), line = lay.fit.lines[0]!;
  const recolour = (target: 'text' | 'line', color: string) => { const e = newEffect('fill', 'fx1', 1); e.target = target; e.params = { ...e.params, color, mode: 'replace' }; return e; };
  // count red letter pixels and green ink pixels in the frame
  const census = () => {
    render(10);
    const d = lg.getImageData(0, 0, 640, 360).data; let red = 0, green = 0, dark = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3]! < 200) continue; if (d[i]! > 180 && d[i + 1]! < 90 && d[i + 2]! < 90) red++; else if (d[i + 1]! > 150 && d[i]! < 90) green++; else if (d[i]! < 70 && d[i + 1]! < 70 && d[i + 2]! < 70) dark++; }
    return { red, green, dark };
  };
  try {
  const plain = census();
  expect(plain.dark > 200 && plain.red === 0, 'plain caption not as expected');
  l.effects = [recolour('text', '#e00000')];
  const text = census();
  // the letters turn red; the balloon's ink stays dark; the fill stays white
  expect(text.red > 100 && text.dark > 40 && text.dark < plain.dark, `Text target did not recolour only the letters: ${JSON.stringify(text)}`);
  const fillPx = lg.getImageData(Math.round(c.x), Math.round(c.y + lay.fit.b * 0.8), 1, 1).data;
  expect(fillPx[0]! > 240 && fillPx[1]! > 240, 'balloon fill changed');
  l.effects = [recolour('line', '#00c000')];
  const ink = census();
  expect(ink.green > 100 && ink.dark > 100 && ink.red === 0, `Balloon ink target changed the letters too: ${JSON.stringify(ink)}`);
  expect(line.width > 0, 'no line');
  } finally { delete l.effects; }
});

await check('Strokes painted on a caption layer show in the composite (Motion, exports)', () => {
  const l = app.project.comp.layers.find(x => x.id === first)!;
  if (l.kind !== 'drawings') throw new Error('not drawings');
  const d = app.project.drawings.get(l.exposures[0]!.drawing!)!;
  const g = d.line.getContext('2d')!; g.fillStyle = '#0000ff'; g.fillRect(20, 300, 30, 30); d.rev++;
  const at = render(10);
  const px = at(35, 315);
  expect(px[2]! > 200 && px[0]! < 60 && px[3]! > 200, 'the stroke on the caption layer did not render: ' + px);
  g.clearRect(20, 300, 30, 30); d.rev++;
});

await check('Turn and scale a caption with its handles, around the balloon, one Undo each', async () => {
  app.setLettering(true); app.focusLayer(first); app.setFrame(10);
  const l = app.project.comp.layers.find(x => x.id === first)!;
  if (l.kind !== 'drawings') throw new Error('not drawings');
  const c = cap(first), centre = () => apply(app.editor.matrixOf(l), [cap(first).x, cap(first).y]);
  const before = centre(), h = app.letters.handles(l)!;
  const turn = apply(app.editor.matrixOf(l), [h.turn.x, h.turn.y]);
  // drag the turn handle a quarter turn clockwise around the centre
  const r = Math.hypot(turn[0] - before[0], turn[1] - before[1]);
  app.letters.down(9, { x: turn[0], y: turn[1] }); app.letters.move(9, { x: before[0] + r * 0.7, y: before[1] - r * 0.7 }); app.letters.move(9, { x: before[0] + r, y: before[1] }); app.letters.up(9, false);
  const live = app.project.comp.layers.find(x => x.id === first)!;
  expect(Math.abs(live.transform.rotation.value - 90) < 0.5 && app.history.peekUndo()?.label === 'Turn caption', 'turn failed: ' + live.transform.rotation.value);
  const after = apply(app.editor.matrixOf(live), [c.x, c.y]);
  expect(Math.hypot(after[0] - before[0], after[1] - before[1]) < 0.5, 'the balloon moved while turning');
  const h2 = app.letters.handles(live as typeof l)!, sq = apply(app.editor.matrixOf(live), [h2.scale.x, h2.scale.y]);
  app.letters.down(10, { x: sq[0], y: sq[1] }); app.letters.move(10, { x: before[0] + (sq[0] - before[0]) * 1.5, y: before[1] + (sq[1] - before[1]) * 1.5 }); app.letters.up(10, false);
  const sized = app.project.comp.layers.find(x => x.id === first)!;
  expect(Math.abs(sized.transform.scale.value[0] - 150) < 1 && app.history.peekUndo()?.label === 'Scale caption', 'scale failed: ' + sized.transform.scale.value);
  app.undo(); await wait(); app.undo(); await wait();
  const back = app.project.comp.layers.find(x => x.id === first)!;
  expect(back.transform.rotation.value === 0 && back.transform.scale.value[0] === 100, 'Undo did not restore the caption');
  // Transform on a caption switches to these handles
  app.setTool('brush'); app.toggleDrawTransform();
  expect(app.lettering && !app.transforming, 'Transform on a caption did not hand over to the Letter tool');
});

await check('Caption styles: apply a ready-made one, save your own, and import one that brings its font', async () => {
  writeSavedStyles([]);
  app.focusLayer(first); app.letters.onEdit!(first, false);
  const tab = (name: string) => [...dialog()!.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(t => t.textContent?.endsWith(name))!;
  tab('Styles').click();
  const cards = () => [...dialog()!.querySelectorAll<HTMLButtonElement>('.cap-style-use')];
  expect(cards().length === 6, 'ready-made styles missing: ' + cards().length);
  const words = cap(first).text, where = [cap(first).x, cap(first).y], tip = { ...cap(first).tails[0]! };
  cards().find(b => b.textContent === 'Big shout')!.click();
  const c = cap(first);
  expect(c.style === 'shout' && c.font === 'bangers' && c.fill === '#fff36b' && app.history.peekUndo()?.label === 'Caption style: Big shout', 'Big shout not applied');
  expect(c.text === words && c.x === where[0] && c.tails[0]!.x === tip.x && c.tails[0]!.y === tip.y, 'style changed the words, place or tail tip');
  // save this look under a name (the name dialog)
  button('Save this style…').click(); await wait();
  const ask = document.querySelector<HTMLDialogElement>('dialog[open]:not(.caption-editor)')!;
  const input = ask.querySelector<HTMLInputElement>('input')!; input.value = 'Our shout'; input.dispatchEvent(new Event('input'));
  [...ask.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === 'Save')!.click(); await wait();
  expect(readSavedStyles().length === 1 && readSavedStyles()[0]!.name === 'Our shout', 'style not saved');
  expect(cards().length === 7 && cards()[0]!.textContent === 'Our shout', 'saved style not listed first');
  app.undo(); await wait();
  expect(cap(first).style === 'speech', 'Undo did not restore the look');
  // a shared file that carries its own font: using it adds the font to the project
  const bytes = new Uint8Array(await (await fetch('/fonts/IndieFlower-Regular.ttf')).arrayBuffer());
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const shared = { ...captureStyle({ ...cap(first), font: 'custom:theirs' }, 'shared1', 'From a friend'), font: { name: 'Friend Hand', ext: 'ttf', data: btoa(bin) } };
  const fontsBefore = app.project.fonts.size;
  (editor as unknown as { useStyle(s: unknown): void }).useStyle(JSON.parse(JSON.stringify(shared)));
  expect(app.project.fonts.size === fontsBefore + 1 && cap(first).font.startsWith('custom:') && cap(first).font !== 'custom:theirs', 'the style’s font was not added');
  await captionFontsReady(app.project);
  expect(captionFontReady(cap(first)), 'the imported style font did not load');
  app.undo(); await wait();
  writeSavedStyles([]);
  footer('Apply').click();
});

await check('Pick-whip a tail onto a character: the tip follows it as it moves (one Undo)', async () => {
  app.setWorkspace('draw'); app.setLettering(true); app.setFrame(10);
  // a character: a drawing layer with a red blob at the lower right
  app.editor.addLayer('drawings');
  const hero = app.editor.primary!;
  if (hero.kind !== 'drawings') throw new Error('no drawing layer');
  hero.name = 'Hero';
  const hd = app.project.drawings.get(hero.exposures[0]!.drawing!)!, hg = hd.line.getContext('2d')!;
  hg.fillStyle = '#c03030'; hg.beginPath(); hg.arc(520, 290, 40, 0, Math.PI * 2); hg.fill(); hd.rev++;
  app.focusLayer(first); app.letters.onEdit!(first, false);
  const l = app.project.comp.layers.find(x => x.id === first)!;
  if (l.kind !== 'drawings') throw new Error('not drawings');
  const h = app.letters.handles(l)!;
  expect(h.whips.length === cap(first).tails.length && h.whips.length > 0, 'no whip handles');
  const w = apply(app.editor.matrixOf(l), [h.whips[0]!.x, h.whips[0]!.y]);
  app.letters.down(11, { x: w[0], y: w[1] }); app.letters.move(11, { x: 515, y: 285 }); app.letters.up(11, false);
  const t = cap(first).tails[0]!;
  expect(t.follow?.layer === hero.id && app.history.peekUndo()?.label === 'Tail follows layer', 'whip did not attach the tail: ' + JSON.stringify(t.follow));
  // move the hero 60 px left: the tail tip goes with it
  const before = app.letters.shown(l).tails[0]!;
  app.editor.edit('Move hero', c => { const x = c.layers.find(y => y.id === hero.id)!; x.transform.position = { ...x.transform.position, value: [x.transform.position.value[0] - 60, x.transform.position.value[1]] }; });
  const after = app.letters.shown(app.project.comp.layers.find(x => x.id === first) as typeof l).tails[0]!;
  expect(Math.abs(after.x - (before.x - 60)) < 0.5 && Math.abs(after.y - before.y) < 0.5, `tip did not follow: ${before.x},${before.y} → ${after.x},${after.y}`);
  // rendered: the tail reaches the moved hero
  // rendered: the tail runs toward the moved hero (sampled just short of the tip, which the hero covers)
  render(10);
  const cc = cap(first), sx = Math.round(after.x + (cc.x - after.x) * 0.2), sy = Math.round(after.y + (cc.y - after.y) * 0.2);
  const px = lg.getImageData(sx - 4, sy - 4, 9, 9).data;
  let ink = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3]! > 150 && px[i]! < 90 && px[i + 1]! < 90) ink++;
  expect(ink > 0, 'the drawn tail does not run toward the moved hero');
  // the Tails tab shows who it follows; choosing Nothing stops it where it is
  const tab = (name: string) => [...dialog()!.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(x => x.textContent?.endsWith(name))!;
  tab('Tails').click();
  const sel = inDialog<HTMLSelectElement>('Tail 1 follows');
  expect(sel.value === hero.id, 'Follows menu does not show the hero');
  sel.value = ''; sel.dispatchEvent(new Event('change'));
  const stopped = cap(first).tails[0]!;
  expect(!stopped.follow && Math.abs(stopped.x - after.x) < 0.5 && app.history.peekUndo()?.label === 'Tail stops following', 'stop following failed');
  for (let i = 0; i < 4; i++) { app.undo(); await wait(30); }
  expect(!app.project.comp.layers.some(x => x.id === hero.id) || !cap(first).tails[0]!.follow, 'Undo did not restore');
  app.project.comp.layers = app.project.comp.layers.filter(x => x.id !== hero.id);
  footer('Apply').click(); app.focusLayer(first);
});

await check('Make caption from a drawing: a vector balloon with a tail, and a painted one', async () => {
  app.setWorkspace('draw'); app.setFrame(10);
  const before = captions().length;
  // a vector balloon drawn as one outline with a spike for its tail
  app.editor.addLayer('drawings');
  const art = app.editor.primary!;
  if (art.kind !== 'drawings') throw new Error('no drawing layer');
  art.name = 'Drawn balloon';
  const d = app.project.drawings.get(art.exposures[0]!.drawing!)!;
  const n = 120, pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; pts.push({ x: 300 + Math.cos(t) * 140, y: 120 + Math.sin(t) * 60 }); }
  const k = Math.round(n * 0.3); // lower left (y grows downward)
  for (let i = -4; i <= 4; i++) { const p = pts[k + i]!, f = 1 + 1.5 * (1 - Math.abs(i) / 5); pts[k + i] = { x: 300 + (p.x - 300) * f, y: 120 + (p.y - 120) * f }; }
  pts.push({ ...pts[0]! });
  d.vectors = [{ id: 'vb', tool: 'pen', brush: { ...app.brush }, color: '#111111', seed: 1, points: pts.map((p, i) => ({ ...p, pressure: 1, tiltX: 0, tiltY: 0, t: i })) } as unknown as typeof d.vectors[number]];
  d.rev++;
  app.focusLayer(art.id); app.history.clear();
  const id = captionFromDrawing(app)!;
  expect(id && captions().length === before + 1, 'no caption made');
  const c = cap(id), src = app.project.comp.layers.find(x => x.id === art.id)!;
  expect(c.style === 'speech' && c.tails.length === 1 && c.tails[0]!.y > 150 && c.tails[0]!.x < 280, 'balloon or tail not read: ' + JSON.stringify({ style: c.style, tails: c.tails }));
  expect(Math.abs(c.x - 300) < 12 && Math.abs(c.y - 120) < 8 && c.minSize && Math.abs(c.minSize[0] - 140) < 10 && Math.abs(c.minSize[1] - 60) < 8, 'place or drawn size not kept: ' + JSON.stringify({ x: c.x, y: c.y, min: c.minSize }));
  expect(!src.visible && app.history.peekUndo()?.label === 'Make caption from drawing' && !!dialog(), 'original not hidden, not one Undo step, or no panel');
  const { fit } = captionBalloon(c, 0, 640, 360).lay;
  expect(fit.a >= 139 && fit.b >= 59, 'the balloon is smaller than the drawing');
  button('Fit to words');
  footer('Apply').click();
  app.undo(); await wait();
  expect(captions().length === before && app.project.comp.layers.find(x => x.id === art.id)!.visible, 'Undo did not restore the drawing');
  // a painted balloon (pixels): traced, read as a box
  d.vectors = []; const g = d.line.getContext('2d')!; g.fillStyle = '#222'; g.fillRect(80, 220, 220, 90); g.clearRect(90, 230, 200, 70); d.rev++;
  const id2 = captionFromDrawing(app, art.id)!;
  expect(id2, 'the painted box was not converted: ' + notices.at(-1));
  const c2 = cap(id2);
  expect(c2.style === 'box' && c2.tails.length === 0 && Math.abs(c2.x - 190) < 6, 'painted box not read: ' + JSON.stringify({ style: c2.style, x: c2.x, y: c2.y }));
  footer('Apply').click();
  app.undo(); await wait();
  // nothing closed: a clear message, no caption
  g.clearRect(0, 0, d.line.width, d.line.height); d.rev++;
  expect(captionFromDrawing(app, art.id) === null && captions().length === before, 'an empty drawing made a caption');
  app.project.comp.layers = app.project.comp.layers.filter(x => x.id !== art.id);
  app.focusLayer(first);
});

const captionsBefore = new Set<string>();
await check('A style chip adds a caption in a free spot with the panel ready; empty and closed means gone', async () => {
  app.setWorkspace('draw'); app.setFrame(10); app.history.clear();
  const before = captions().length;
  for (const l of captions()) captionsBefore.add(l.id);
  // what tapping the Shout chip does with no caption selected
  const id = app.letters.createInFreeSpot('shout')!; app.letters.onEdit!(id, true); await wait();
  expect(id && captions().length === before + 1 && !!dialog(), 'the chip did not add a caption and open it');
  const c = cap(id);
  expect(c.style === 'shout' && app.history.peekUndo()?.label === 'Add caption', 'not a shout, or not one Add caption step: ' + app.history.peekUndo()?.label);
  const t = inDialog<HTMLTextAreaElement>('Caption words'); t.value = 'BOOM!'; t.dispatchEvent(new Event('input'));
  footer('Apply').click(); await wait();
  expect(cap(id).text === 'BOOM!' && app.history.peekUndo()?.label === 'Add caption', 'words not kept in the same step');
  // the next one goes to another free spot, and a narration box to a corner
  const second = app.letters.createInFreeSpot('speech')!; app.letters.onEdit!(second, true); await wait();
  expect(Math.hypot(cap(second).x - c.x, cap(second).y - c.y) > 60, 'the second caption landed on the first');
  footer('Apply').click(); await wait();
  expect(!captions().some(l => l.id === second), 'an empty new caption was kept');
  const box = app.letters.createInFreeSpot('box')!;
  const bx = cap(box).x / 640, by = cap(box).y / 360;
  expect((bx < 0.3 || bx > 0.7) && (by < 0.2 || by > 0.8) && cap(box).tails.length === 0, `the narration box is not in a corner: ${bx.toFixed(2)}, ${by.toFixed(2)}`);
  app.undo(); await wait(); app.undo(); await wait();
  expect(!captions().some(l => l.id === id || l.id === box), 'Undo did not remove the added captions');
});

await check('A press just past a tail tip still grabs the tip, not the pick whip beside it', () => {
  app.setLettering(true); app.focusLayer(first); app.setFrame(10);
  const l = app.project.comp.layers.find(x => x.id === first)!;
  if (l.kind !== 'drawings') throw new Error('not drawings');
  const h = app.letters.handles(l)!, tip = h.tips[0]!, w = h.whips[0]!, d = Math.hypot(w.x - tip.x, w.y - tip.y);
  const press = { x: tip.x + ((w.x - tip.x) / d) * 8, y: tip.y + ((w.y - tip.y) / d) * 8 };
  app.letters.down(12, press); app.letters.move(12, { x: press.x - 30, y: press.y }); app.letters.up(12, false);
  expect(app.history.peekUndo()?.label === 'Aim caption tail', 'the press went to: ' + app.history.peekUndo()?.label);
  app.undo();
});

await check('Re-edit a caption with one tap (or from Layers and Motion), and fine-tune its letter size', async () => {
  app.setWorkspace('draw'); app.setLettering(true); app.setFrame(10);
  editor.close();
  const c = cap(first), l = app.project.comp.layers.find(x => x.id === first)!;
  const at = apply(app.editor.matrixOf(l), [c.x, c.y]);
  app.letters.down(13, { x: at[0], y: at[1] }); app.letters.up(13, false); await wait();
  expect(!!dialog() && editor.openLayer === first, 'one tap on the balloon did not open it');
  footer('Apply').click();
  // from anywhere else (the Layers panel card, Motion's layer menu)
  app.focusLayer(app.project.comp.layers.find(x => x.id !== first && !(x.kind === 'drawings' && x.caption))?.id ?? first);
  app.setLettering(false);
  app.editCaption(first); await wait();
  expect(app.project.activeLayer === first && app.lettering && editor.openLayer === first, 'editCaption did not select, show handles and open the panel');
  // letter size: finer than Small / Body / Big, still tied to the picture height
  const before = captionLayout(cap(first), 0, 640, 360).size;
  const s = inDialog<HTMLInputElement>('Letter size'); s.value = '150'; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change'));
  const after = captionLayout(cap(first), 0, 640, 360).size;
  expect(cap(first).scale === 1.5 && Math.abs(after / before - 1.5) < 1e-6 && app.history.peekUndo()?.label === 'Change letter size', 'letter size not applied: ' + JSON.stringify({ before, after, scale: cap(first).scale }));
  expect(Math.abs(captionSize(cap(first), 720) / captionSize(cap(first), 360) - 2) < 1e-9, 'letter size no longer follows the picture height');
  app.undo(); await wait();
  expect(!cap(first).scale, 'Undo did not restore the letter size');
  footer('Apply').click();
});

await check('Transform on a caption: a box to move, scale and turn it whole (one Undo each); Esc finishes', async () => {
  app.setWorkspace('draw'); app.setLettering(false); app.focusLayer(first); app.setFrame(10); editor.close();
  app.toggleDrawTransform();
  expect(app.lettering && app.letters.transforming === first, 'Transform did not give the caption a box');
  const l = () => app.project.comp.layers.find(x => x.id === first)! as Extract<ReturnType<typeof app.project.comp.layers.find>, { kind: 'drawings' }>;
  const box = app.letters.transformBox(l())!;
  expect(box && box.corners.length === 4, 'no box');
  // the box holds the whole caption: the balloon centre and its tail tip are inside
  const tip = apply(app.editor.matrixOf(l()), [app.letters.shown(l()).tails[0]!.x, app.letters.shown(l()).tails[0]!.y]);
  expect(inside(box.corners, box.centre) && inside(box.corners, { x: tip[0], y: tip[1] }), 'the box does not hold the caption');
  // move: drag inside
  const p0 = valueAt(l().transform.position, 0);
  app.letters.down(20, box.centre); app.letters.move(20, { x: box.centre.x + 40, y: box.centre.y + 25 }); app.letters.up(20, false);
  const p1 = valueAt(l().transform.position, 0);
  expect(Math.abs(p1[0] - p0[0] - 40) < 0.6 && Math.abs(p1[1] - p0[1] - 25) < 0.6 && app.history.peekUndo()?.label === 'Move caption', 'move failed: ' + JSON.stringify({ p0, p1, undo: app.history.peekUndo()?.label }));
  // scale: drag a corner out to 1.5× its distance from the centre
  const b2 = app.letters.transformBox(l())!, cnr = b2.corners[2]!;
  app.letters.down(21, cnr); app.letters.move(21, { x: b2.centre.x + (cnr.x - b2.centre.x) * 1.5, y: b2.centre.y + (cnr.y - b2.centre.y) * 1.5 }); app.letters.up(21, false);
  expect(Math.abs(l().transform.scale.value[0] - 150) < 1 && app.history.peekUndo()?.label === 'Scale caption', 'scale failed: ' + l().transform.scale.value);
  // the balloon stays where it was while scaling (pivot on the balloon)
  const b3 = app.letters.transformBox(l())!;
  expect(Math.hypot(b3.centre.x - b2.centre.x, b3.centre.y - b2.centre.y) < 0.6, 'the caption jumped while scaling');
  // turn: the handle above, a quarter turn
  const r = Math.hypot(b3.turn.x - b3.centre.x, b3.turn.y - b3.centre.y);
  app.letters.down(22, b3.turn); app.letters.move(22, { x: b3.centre.x + r * 0.7, y: b3.centre.y - r * 0.7 }); app.letters.move(22, { x: b3.centre.x + r, y: b3.centre.y }); app.letters.up(22, false);
  expect(Math.abs(l().transform.rotation.value - 90) < 0.5 && app.history.peekUndo()?.label === 'Turn caption', 'turn failed: ' + l().transform.rotation.value);
  // rendered where the box says (the balloon's centre is white after the move)
  render(10);
  const c = app.letters.transformBox(l())!.centre, px = lg.getImageData(Math.round(c.x), Math.round(c.y), 1, 1).data;
  expect(px[3]! > 200, 'the moved caption is not drawn at its new place');
  // Esc finishes; three Undo steps put it back
  document.querySelector<HTMLElement>('#canvas')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(!app.letters.transforming, 'Esc did not finish the box');
  for (let i = 0; i < 3; i++) { app.undo(); await wait(40); }
  const back = l().transform;
  expect(back.rotation.value === 0 && back.scale.value[0] === 100 && Math.abs(valueAt(back.position, 0)[0] - p0[0]) < 0.01, 'Undo did not restore the caption');
  // a press outside the box ends it too, and picking a drawing tool does
  app.toggleDrawTransform(); app.letters.down(23, { x: 2, y: 2 }); app.letters.up(23, true);
  expect(!app.letters.transforming, 'a press outside did not end the box');
  app.toggleDrawTransform(); app.setTool('brush');
  expect(!app.letters.transforming && !app.lettering, 'picking Brush did not end the box');
});

await check('Touch and pen: finger-sized reach and handles spread apart; a mouse keeps its precise reach', async () => {
  app.setWorkspace('draw'); app.setLettering(true); app.focusLayer(first); app.setFrame(10); editor.close();
  const l = app.project.comp.layers.find(x => x.id === first)!;
  if (l.kind !== 'drawings') throw new Error('not drawings');
  const tipNow = () => app.letters.shown(l).tails[0]!;
  // only this caption on screen, so the check measures reach, not other captions' edges nearby
  const hidden = app.project.comp.layers.filter(x => x.id !== first && x.kind === 'drawings' && x.caption && x.visible);
  for (const x of hidden) x.visible = false;
  // a press 30 px off the tip, away from the balloon and to the side of the whip
  const press = (kind: string, id: number) => {
    const t = tipNow(), c = cap(first), dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy) || 1;
    const side = { x: -dy / d, y: dx / d }, off = 30 / app.view.zoom, p = { x: t.x + side.x * off, y: t.y + side.y * off };
    // what the press picks up (then let go without changing anything)
    app.letters.down(id, p, kind);
    const drag = (app.letters as unknown as { drag: { kind: string } | null }).drag;
    const grabbed = drag?.kind === 'tip';
    app.letters.up(id, true);
    return grabbed;
  };
  expect(press('touch', 30), 'a finger 30 px from the tip did not grab it');
  await wait();
  expect(app.letters.handleScale === 1.5, 'touch handles are not bigger');
  const ht = app.letters.handles(l)!, gapTouch = Math.hypot(ht.whips[0]!.x - ht.tips[0]!.x, ht.whips[0]!.y - ht.tips[0]!.y);
  expect(!press('mouse', 31), 'a mouse 30 px away grabbed the tip (it should stay precise)');
  await wait();
  const hm = app.letters.handles(l)!, gapMouse = Math.hypot(hm.whips[0]!.x - hm.tips[0]!.x, hm.whips[0]!.y - hm.tips[0]!.y);
  expect(gapTouch > gapMouse * 1.4, `handles do not spread for fingers: ${gapTouch.toFixed(1)} vs ${gapMouse.toFixed(1)}`);
  // a pen sits in between
  app.letters.down(32, { x: -999, y: -999 }, 'pen'); app.letters.up(32, true);
  expect(app.letters.handleScale === 1.15, 'pen handle size wrong');
  app.letters.down(33, { x: -999, y: -999 }, 'mouse'); app.letters.up(33, true);
  for (const x of hidden) { const live = app.project.comp.layers.find(y => y.id === x.id); if (live) live.visible = true; }
  app.setLettering(false);
});

await check('Under-fill, Ink start, joined balloons and per-word styling', async () => {
  app.setWorkspace('draw'); app.setLettering(true); app.focusLayer(first); app.setFrame(10); editor.close();
  const hidden = app.project.comp.layers.filter(x => x.id !== first && x.kind === 'drawings' && x.caption && x.visible);
  for (const x of hidden) x.visible = false;
  const saved = structuredClone(app.project.comp.layers.find(x => x.id === first)!);
  try {
    const set = (label: string, patch: Partial<CaptionSpec>) => app.editor.edit(label, cc => { const l = cc.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, ...patch }; });
    const count = (test: (r: number, g: number, b: number) => boolean) => { const d = lg.getImageData(0, 0, 640, 360).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 200 && test(d[i]!, d[i + 1]!, d[i + 2]!)) n++; return n; };
    // under-fill: a blue block shows down and right of the balloon
    render(10); const noBlue = count((r, g, b) => b > 150 && r < 80);
    set('Add under-fill', { underFill: { color: '#2040e0', dx: 0.5, dy: 0.5 } });
    render(10); const blue = count((r, g, b) => b > 150 && r < 80);
    expect(noBlue === 0 && blue > 100, 'under-fill not drawn: ' + blue);
    // ink start: starting the outline half way round leaves less ink
    set('Plain', { underFill: undefined, text: '' });
    render(10); const fullInk = count((r, g, b) => r < 80 && g < 80 && b < 80);
    app.editor.setValue(first, 'cap:inkStart', 50, 'Change ink start');
    render(10); const halfInk = count((r, g, b) => r < 80 && g < 80 && b < 80);
    expect(cap(first).values?.inkStart === 50 && halfInk < fullInk * 0.7 && halfInk > fullInk * 0.3, `ink start not applied: ${fullInk} → ${halfInk}`);
    app.undo(); app.undo(); app.undo(); await wait();
    // joined balloon from the panel: its own words, one shared outline (no ink inside where they meet)
    app.letters.onEdit!(first, false);
    button('Joined balloon').click(); await wait();
    expect(cap(first).links?.length === 1 && app.history.peekUndo()?.label === 'Add joined balloon', 'no joined balloon added');
    const t2 = inDialog<HTMLTextAreaElement>('Joined balloon 2 words'); t2.value = 'AND FAST!'; t2.dispatchEvent(new Event('input')); t2.dispatchEvent(new Event('change'));
    expect(cap(first).links![0]!.text === 'AND FAST!', 'joined balloon words not kept');
    footer('Apply').click();
    const c = cap(first), k = c.links![0]!;
    render(10);
    // halfway between the two centres lies inside the neck: fill, not ink
    const mid = lg.getImageData(Math.round((c.x + k.x) / 2), Math.round((c.y + k.y) / 2), 1, 1).data;
    expect(mid[0]! > 240 && mid[1]! > 240 && mid[3]! > 240, 'the joined balloons do not share one outline: ' + [...mid]);
    // a press inside the joined balloon moves only it; moving the main balloon takes it along
    const l = app.project.comp.layers.find(x => x.id === first)!;
    app.letters.down(50, { x: k.x, y: k.y }, 'mouse'); app.letters.move(50, { x: k.x + 30, y: k.y }); app.letters.up(50, false);
    expect(Math.abs(cap(first).links![0]!.x - (k.x + 30)) < 0.5 && Math.abs(cap(first).x - c.x) < 0.5 && app.history.peekUndo()?.label === 'Move joined balloon', 'joined balloon did not move alone: ' + JSON.stringify({ label: app.history.peekUndo()?.label, link: [cap(first).links![0]!.x - k.x, cap(first).links![0]!.y - k.y], main: [cap(first).x - c.x, cap(first).y - c.y] }));
    app.letters.down(51, { x: c.x, y: c.y }, 'mouse'); app.letters.move(51, { x: c.x - 20, y: c.y }); app.letters.up(51, false);
    expect(Math.abs(cap(first).x - (c.x - 20)) < 0.5 && Math.abs(cap(first).links![0]!.x - (k.x + 10)) < 0.5, 'the joined balloon did not come along');
    void l;
    // per-word styling: select a word, tap Colour words; the word renders in that colour
    app.letters.onEdit!(first, false);
    const words = () => inDialog<HTMLTextAreaElement>('Caption words');
    const t = words(); t.value = 'RUN NOW'; t.dispatchEvent(new Event('input')); t.dispatchEvent(new Event('change')); await wait();
    // the panel rebuilt after that change: work with the words box as it is now
    words().focus(); words().setSelectionRange(4, 7);
    inDialog<HTMLInputElement>('Colour for selected words').value = '#e02020';
    button('Colour words').click(); await wait();
    expect(cap(first).text === 'RUN [#e02020]NOW[/]', 'colour markup not added: ' + cap(first).text);
    // the rebuilt box keeps the cursor on the coloured word
    expect(document.activeElement === words() && words().selectionStart! > 4, 'the words box lost its selection after styling');
    words().focus(); words().setSelectionRange(0, 3); button('Bold words').click(); await wait();
    expect(cap(first).text === '*RUN* [#e02020]NOW[/]', 'bold markup not added: ' + cap(first).text);
    footer('Apply').click();
    render(10);
    expect(count((r, g, b) => r > 180 && g < 70 && b < 70) > 30, 'the coloured word is not drawn in colour');
    const lay = captionLayout(cap(first), 0, 640, 360);
    expect(lay.fit.lines.map(x => x.text).join(' ').includes('*RUN*') && stripWords(lay) === 'RUN NOW', 'markup leaked into the words');
  } finally {
    editor.close();
    // put the caption back as it was (later checks use it)
    app.editor.edit('Restore test caption', cc => { const i = cc.layers.findIndex(x => x.id === first); if (i >= 0) cc.layers[i] = structuredClone(saved); });
    for (const x of hidden) { const live = app.project.comp.layers.find(y => y.id === x.id); if (live) live.visible = true; }
  }
});

await check('Sound effects on a path: an arc lifts the middle letters; Draw path follows a drawn line; Straight goes back', async () => {
  app.setWorkspace('draw'); app.setLettering(true); app.setFrame(10); editor.close();
  const hidden = app.project.comp.layers.filter(x => x.kind === 'drawings' && x.caption && x.visible);
  for (const x of hidden) x.visible = false;
  let id = '';
  try {
    id = app.letters.createInFreeSpot('sfx')!;
    app.editor.edit('sfx words', cc => { const l = cc.layers.find(x => x.id === id); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, text: 'KABOOOOM', x: 320, y: 180 }; });
    await captionFontsReady(app.project);
    // where the letters are: the top of the ink in a narrow column at the first letter, the middle and the last letter
    const tops = () => {
      render(10);
      const d = lg.getImageData(0, 0, 640, 360).data, half = captionLayout(cap(id), 0, 640, 360).fit.lines[0]!.width / 2;
      return [320 - half + 6, 320, 320 + half - 6].map(cx => { for (let y = 0; y < 360; y++) for (let x = Math.round(cx) - 2; x <= Math.round(cx) + 2; x++) if (d[(y * 640 + x) * 4 + 3]! > 200) return y; return 999; });
    };
    const flat = tops();
    expect(Math.abs(flat[0]! - flat[1]!) < 4, 'straight letters are not level: ' + flat);
    app.letters.onEdit!(id, false);
    const pathChip = (name: string) => [...dialog()!.querySelectorAll<HTMLButtonElement>('[role=radiogroup][aria-label="Text path"] button')].find(b => b.textContent?.includes(name))!;
    pathChip('Arc').click(); await wait();
    expect(cap(id).curve?.kind === 'arc' && app.history.peekUndo()?.label === 'Letters on an arc', 'Arc not applied');
    const arc = tops();
    expect(arc[1]! < arc[0]! - 8 && arc[1]! < arc[2]! - 8, 'the arc does not lift the middle letters: ' + arc);
    // Draw path: a line drawn on the canvas, falling to the right
    button('Draw path').click();
    expect(app.letters.pathTarget === id, 'Draw path did not arm');
    const line = Array.from({ length: 30 }, (_, i) => ({ x: 200 + i * 8, y: 120 + i * 4 }));
    stroke(line);
    const c = cap(id);
    expect(c.curve?.kind === 'drawn' && Math.abs(c.x - 316) < 4 && Math.abs(c.y - 178) < 4 && app.history.peekUndo()?.label === 'Draw text path', 'the drawn line did not become the path: ' + JSON.stringify({ x: c.x, y: c.y, kind: c.curve?.kind }));
    // the letters now fall to the right: the first third sits higher than the last
    render(10);
    const d = lg.getImageData(0, 0, 640, 360).data, inkAt = (x0: number) => { for (let y = 0; y < 360; y++) for (let x = x0 - 6; x < x0 + 6; x++) if (d[(y * 640 + x) * 4 + 3]! > 200) return y; return 999; };
    expect(inkAt(292) < inkAt(340) - 12 && inkAt(340) < 999, `letters do not follow the drawn line: ${inkAt(292)} vs ${inkAt(340)}`);
    // the caption's area follows the path: a press on a letter selects and moves it
    const h = app.letters.handles(app.project.comp.layers.find(x => x.id === id) as Extract<ReturnType<typeof app.project.comp.layers.find>, { kind: 'drawings' }>)!;
    expect(inside(h.outline, { x: 316, y: 178 }), 'the caption’s area does not follow its path');
    await wait();
    pathChip('Straight').click(); await wait();
    expect(!cap(id).curve, 'Straight did not go back');
    footer('Apply').click();
  } finally {
    editor.close();
    if (id) app.editor.edit('Remove sfx test', cc => { cc.layers = cc.layers.filter(x => x.id !== id); });
    for (const x of hidden) { const live = app.project.comp.layers.find(y => y.id === x.id); if (live) live.visible = true; }
  }
});

await check('Shake, Wave and Jitter move the letters over frames, the same each time; still settings change nothing', async () => {
  app.setWorkspace('draw'); app.setFrame(10); editor.close();
  const hidden = app.project.comp.layers.filter(x => x.id !== first && x.kind === 'drawings' && x.caption && x.visible);
  for (const x of hidden) x.visible = false;
  const saved = structuredClone(app.project.comp.layers.find(x => x.id === first)!);
  try {
    const set = (values: Record<string, number>) => app.editor.edit('motion', cc => { const l = cc.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, text: 'WAVY WORDS', values: { ...values } }; });
    // the whole picture (the letters sit on an opaque balloon, so their colour is what changes)
    const ink = (f: number) => { render(f); return lg.getImageData(0, 0, 640, 360).data.reduce((h, v, i) => (Math.imul(h, 31) + v * ((i % 7) + 1)) >>> 0, 7); };
    set({});
    expect(ink(10) === ink(12), 'still letters changed between frames');
    for (const k of ['wave', 'shake', 'jitter']) {
      set({ [k]: 100 });
      const a = ink(10), b = ink(13), again = ink(10);
      expect(a !== b, `${k} did not move the letters between frames`);
      expect(a === again, `${k} is not the same when a frame is drawn again`);
    }
    // the frame cache knows moving letters change every frame
    set({ wave: 60 });
    const l = app.project.comp.layers.find(x => x.id === first)!;
    expect(frameContent(app.project.comps, app.project.comp, 10).key !== frameContent(app.project.comps, app.project.comp, 11).key, 'the frame cache would freeze the wave');
    void l;
    expect(app.editor.rowsOf(app.project.comp.layers.find(x => x.id === first)!).includes('cap:wave'), 'no Wave row in Motion');
  } finally {
    app.editor.edit('Restore test caption', cc => { const i = cc.layers.findIndex(x => x.id === first); if (i >= 0) cc.layers[i] = structuredClone(saved); });
    for (const x of hidden) { const live = app.project.comp.layers.find(y => y.id === x.id); if (live) live.visible = true; }
  }
});

await check('Write on draws each letter outline then fills it, in order; the SVG export has the balloon and every letter as a shape', async () => {
  app.setWorkspace('draw'); app.setFrame(10); editor.close();
  const hidden = app.project.comp.layers.filter(x => x.id !== first && x.kind === 'drawings' && x.caption && x.visible);
  for (const x of hidden) x.visible = false;
  const saved = structuredClone(app.project.comp.layers.find(x => x.id === first)!);
  try {
    const set = (values: Record<string, number>) => app.editor.edit('write', cc => { const l = cc.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, font: 'comic-neue', text: 'WRITE ON', tails: l.caption.tails.map(t => ({ ...t, join: 'seam' as const })), values: { ...values } }; });
    set({ writeOn: 50 });
    const cap = () => { const l = app.project.comp.layers.find(x => x.id === first)!; return l.kind === 'drawings' ? l.caption! : null!; };
    await captionFontsReady(app.project);
    // the letters' darkness: none written, half written, all written
    const dark = (w: number) => { set({ writeOn: w }); render(10); let n = 0; const d = lg.getImageData(0, 0, 640, 360).data; for (let i = 0; i < d.length; i += 4) if (d[i]! < 90 && d[i + 3]! > 200) n++; return n; };
    const none = dark(0), half = dark(50), all = dark(100);
    expect(half > none && half < all, `write on did not draw part of the words (${none} / ${half} / ${all})`);
    // the cache knows when outlines arrive and when Write on moves
    set({ writeOn: 50 });
    expect(frameContent(app.project.comps, app.project.comp, 10).key.includes('~'), 'the frame key does not follow letter outlines');
    expect(app.editor.rowsOf(app.project.comp.layers.find(x => x.id === first)!).includes('cap:writeOn'), 'no Write on row in Motion');
    const { captionSvg } = await import('../io/captionsvg');
    const svg = await captionSvg(app.project, { ...cap(), values: {} }, 10);
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    expect(!doc.querySelector('parsererror'), 'the SVG does not parse');
    expect(doc.querySelectorAll('#letters > path').length === 7, `letters as shapes: ${doc.querySelectorAll('#letters > path').length}`);
    expect(doc.querySelector('#balloon') && doc.querySelector('mask'), 'no balloon or no closed-tail mask');
    expect(!doc.querySelector('text'), 'letters fell back to text');
  } finally {
    app.editor.edit('Restore test caption', cc => { const i = cc.layers.findIndex(x => x.id === first); if (i >= 0) cc.layers[i] = structuredClone(saved); });
    for (const x of hidden) { const live = app.project.comp.layers.find(y => y.id === x.id); if (live) live.visible = true; }
  }
});

await check('WOFF2 fonts give letter outlines; faked italic slants them; a caption converts to vector shapes in one Undo step', async () => {
  app.setWorkspace('draw'); app.setFrame(10); editor.close();
  const saved = structuredClone(app.project.comp.layers.find(x => x.id === first)!);
  const bytes = new Uint8Array(await (await fetch('./fixtures/bangers-subset.woff2')).arrayBuffer());
  app.project.fonts.set('w2test', { name: 'Bangers WOFF2', path: 'fonts/w2test.woff2', bytes });
  const { glyphFontReady, glyphOf } = await import('../view/captionglyphs');
  try {
    const set = (patch: Record<string, unknown>) => app.editor.edit('vec', cc => { const l = cc.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, text: 'BOOM', values: {}, ...patch }; });
    set({ font: 'custom:w2test', italic: false, bold: false });
    const f = await glyphFontReady(app.project, 'custom:w2test', false, false);
    expect(f, 'the WOFF2 font gave no outlines');
    const b = glyphOf(f!, 'w2', 'B', 40);
    expect(b.contours.length >= 2 && b.length > 100 && b.advance > 10, `B outline looks wrong (${b.contours.length} contours, ${b.length.toFixed(0)} long)`);
    // a faked italic leans right as it rises (the top of the letter moves right of the upright one)
    const lean = glyphOf(f!, 'w2', 'B', 40, 0.25);
    const top = (g: typeof b) => g.contours.flat().reduce((m, p) => (p.y < m.y ? p : m));
    expect(top(lean).x > top(b).x + 5, 'faked italic does not slant');
    const { syntheticFace } = await import('../view/captionglyphs');
    expect(syntheticFace('custom:w2test', true, true).skew === 0.25 && syntheticFace('custom:w2test', true, false).embolden === 1, 'a project font is not faked for bold and italic');
    expect(syntheticFace('comic-neue', true, true).skew === 0 && syntheticFace('bangers', false, true).skew === 0.25, 'bundled faces faked wrongly');
    // to vectors: the caption goes, the drawing gains the balloon and each letter, Undo brings it back
    const layer = () => app.project.comp.layers.find(x => x.id === first)!;
    app.focusLayer(first);
    const before = app.drawing.vectors.length;
    app.history.clear();
    expect(await app.convertCaptionToVectors(first), 'conversion refused');
    const l = layer();
    expect(l.kind === 'drawings' && !l.caption, 'still a caption after converting');
    const added = app.drawing.vectors.length - before;
    expect(added >= 5 && app.drawing.vectors.slice(before).every(v => v.shape), `vector shapes added: ${added}`);
    expect(app.history.peekUndo()?.label === 'Convert caption to vector lines', 'not one undo step');
    app.undo(); await wait();
    const back = layer();
    expect(back.kind === 'drawings' && back.caption?.text === 'BOOM' && app.drawing.vectors.length === before, 'Undo did not bring the caption back');
  } finally {
    app.editor.edit('Restore test caption', cc => { const i = cc.layers.findIndex(x => x.id === first); if (i >= 0) cc.layers[i] = structuredClone(saved); });
    app.project.fonts.delete('w2test');
  }
});

await check('To vectors: a whisper keeps its dashes as pieces; an animated caption asks first', async () => {
  app.setWorkspace('draw'); app.setFrame(10); editor.close();
  const saved = structuredClone(app.project.comp.layers.find(x => x.id === first)!);
  try {
    const set = (patch: Record<string, unknown>) => app.editor.edit('t', cc => { const l = cc.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, text: 'psst', font: 'comic-neue', bold: false, italic: false, values: {}, keys: {}, ...patch }; });
    set({ style: 'whisper' });
    const { captionSvg } = await import('../io/captionsvg');
    const c = app.project.comp.layers.find(x => x.id === first);
    const svg = await captionSvg(app.project, c?.kind === 'drawings' ? c.caption! : null!, 10, { forVectors: true });
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const inked = [...doc.querySelectorAll('#balloon path[stroke]')];
    expect(!svg.includes('stroke-dasharray') && inked.length >= 6 && inked.every(p => !p.getAttribute('d')!.endsWith('Z')), `whisper ink not cut into dashes (${inked.length})`);
    const { importVectorDocument } = await import('../io/vectorimport');
    expect(importVectorDocument(svg).strokes.length > inked.length, 'the dashed whisper does not import');
    // an animated caption: Convert asks first, and Cancel leaves it a caption
    set({ style: 'speech', values: { shake: 40 } });
    const pending = app.convertCaptionToVectors(first);
    await wait(150);
    const cancel = [...document.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === 'Cancel' && b.closest('dialog, [role=dialog], .dialog'));
    expect(cancel, 'no question before converting an animated caption');
    cancel!.click();
    expect((await pending) === false, 'converted after Cancel');
    const still = app.project.comp.layers.find(x => x.id === first);
    expect(still?.kind === 'drawings' && still.caption, 'not a caption after Cancel');
  } finally {
    app.editor.edit('Restore test caption', cc => { const i = cc.layers.findIndex(x => x.id === first); if (i >= 0) cc.layers[i] = structuredClone(saved); });
  }
});

await check('A caption past its page edge is not cut off with an effect or layer opacity, and stays sharp scaled up', async () => {
  app.setWorkspace('draw'); app.setFrame(10); editor.close();
  const hidden = app.project.comp.layers.filter(x => x.id !== first && x.visible);
  for (const x of hidden) x.visible = false;
  const saved = structuredClone(app.project.comp.layers.find(x => x.id === first)!);
  try {
    const set = (fn: (l: import('../core/comp').DrawingsLayer) => void) => app.editor.edit('edge', cc => { const l = cc.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) fn(l); });
    // the balloon's centre 10 px inside the page's right edge, the layer moved 200 px left so all of it is on screen
    set(l => { l.caption = { ...l.caption!, x: 630, y: 100, text: 'EDGE', values: {}, keys: {}, tails: [] }; l.transform.position = { value: [120, 180], keys: [] }; l.transform.anchor = { value: [320, 180], keys: [] }; l.transform.scale = { value: [100, 100], keys: [] }; l.transform.rotation = { value: 0, keys: [] }; });
    const inkRight = () => { render(10); return inkIn(440, 40, 80, 120); };
    const plain = inkRight();
    expect(plain > 20, `no ink past the page edge even without effects (${plain})`);
    set(l => { l.effects = [newEffect('shadow', 'edge-fx', 1)]; });
    const withFx = inkRight();
    set(l => { delete l.effects; l.transform.opacity = { value: 70, keys: [] }; });
    const faded = (() => { render(10); const d = lg.getImageData(440, 40, 80, 120).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 100 && d[i]! < 150) n++; return n; })();
    expect(withFx > plain * 0.6, `the effect cut the caption at the page edge (${withFx} vs ${plain})`);
    expect(faded > plain * 0.6, `layer opacity cut the caption at the page edge (${faded} vs ${plain})`);
  } finally {
    app.editor.edit('Restore test caption', cc => { const i = cc.layers.findIndex(x => x.id === first); if (i >= 0) cc.layers[i] = structuredClone(saved); });
    for (const x of hidden) { const live = app.project.comp.layers.find(y => y.id === x.id); if (live) live.visible = true; }
  }
});

await check('Captions after transforming: Motion selects and sizes them; scaled and turned ones keep their handles; Delete works', async () => {
  app.setWorkspace('draw'); app.setFrame(10); editor.close();
  const saved = structuredClone(app.project.comp.layers.find(x => x.id === first)!);
  const L = () => app.project.comp.layers.find(x => x.id === first)! as Extract<ReturnType<typeof app.project.comp.layers.find>, { kind: 'drawings' }>;
  try {
    // Motion: the caption's box is its balloon, not its empty drawing
    const c = cap(first), b = app.editor.bounds(L()), lay = captionLayout(c, 0, 640, 360);
    expect(b.w > lay.fit.a * 1.8 && b.h > lay.fit.b * 1.8 && b.x < c.x - lay.fit.a && b.x + b.w > c.x + lay.fit.a, 'Motion’s box does not fit the caption: ' + JSON.stringify(b));
    const centre = apply(app.editor.matrixOf(L()), [c.x, c.y]);
    expect(app.editor.hitLayer(centre)?.id === first, 'a click on the caption does not select it in Motion');
    // scale it to 50% and turn it: the tail tip is still grabbed from the same screen distance
    app.editor.edit('Scale and turn', cc => { const x = cc.layers.find(y => y.id === first)!; x.transform.anchor = { ...x.transform.anchor, value: [c.x, c.y] }; x.transform.position = { ...x.transform.position, value: [c.x, c.y] }; x.transform.scale = { ...x.transform.scale, value: [50, 50] }; x.transform.rotation = { ...x.transform.rotation, value: 30 }; });
    app.setLettering(true); app.focusLayer(first);
    const m = app.editor.matrixOf(L()), tipLocal = app.letters.shown(L()).tails[0]!, tip = apply(m, [tipLocal.x, tipLocal.y]);
    // 16 px from the tip, on the side away from the bend handle (nearest handle wins)
    const hb = app.letters.handles(L())!.bends[0]!, bend = apply(m, [hb.x, hb.y]), away = Math.hypot(tip[0] - bend[0], tip[1] - bend[1]) || 1;
    const off = 16 / app.view.zoom, press = { x: tip[0] + ((tip[0] - bend[0]) / away) * off, y: tip[1] + ((tip[1] - bend[1]) / away) * off };
    app.letters.down(60, press, 'mouse');
    const kind = (app.letters as unknown as { drag: { kind: string } | null }).drag?.kind;
    app.letters.up(60, true);
    expect(kind === 'tip', 'a press 16 px from a scaled caption’s tail tip did not grab it: ' + kind);
    // moving it by dragging inside still works, in the caption’s own space
    const at = apply(m, [c.x, c.y]), before = cap(first).x;
    app.letters.down(61, { x: at[0], y: at[1] }, 'mouse'); app.letters.move(61, { x: at[0] + 20, y: at[1] }); app.letters.up(61, false);
    expect(app.history.peekUndo()?.label === 'Move caption' && Math.abs(Math.hypot(cap(first).x - before, cap(first).y - c.y) - 40) < 1, 'dragging a scaled caption did not move it by the dragged distance in its own space: ' + JSON.stringify({ label: app.history.peekUndo()?.label, moved: Math.hypot(cap(first).x - before, cap(first).y - c.y), x: cap(first).x, before, y: cap(first).y, cy: c.y }));
    // the Transform box still fits it
    app.toggleDrawTransform();
    const box = app.letters.transformBox(L())!;
    expect(inside(box.corners, box.centre) && app.letters.transforming === first, 'no Transform box on the turned caption');
    app.letters.setTransforming(null);
    // Delete: from the panel, the Letter row and the key; each one Undo step
    app.letters.onEdit!(first, false);
    [...dialog()!.querySelectorAll<HTMLButtonElement>('.cap-head button')].find(x => x.getAttribute('aria-label') === 'Delete caption')!.click();
    expect(!captions().some(x => x.id === first) && !dialog() && app.history.peekUndo()?.label === 'Delete layer', 'the panel’s Delete did not remove the caption');
    app.undo(); await wait();
    expect(captions().some(x => x.id === first), 'Undo did not bring the caption back');
    app.focusLayer(first); app.setLettering(true);
    document.querySelector<HTMLElement>('#canvas')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', code: 'Delete', bubbles: true }));
    expect(!captions().some(x => x.id === first), 'the Delete key did not remove the caption');
    app.undo(); await wait();
  } finally {
    editor.close();
    app.editor.edit('Restore test caption', cc => { const i = cc.layers.findIndex(x => x.id === first); if (i >= 0) cc.layers[i] = structuredClone(saved); else cc.layers.unshift(structuredClone(saved)); });
  }
});

await check('Motion shows the caption settings as rows, ready to key', () => {
  const l = app.project.comp.layers.find(x => x.id === first)!;
  const rows = app.editor.rowsOf(l).filter(r => r.startsWith('cap:'));
  expect(rows.length === CAPTION_KEYS.length, 'caption rows missing: ' + rows.join());
  app.setLettering(false); app.setWorkspace('motion'); app.editor.select(first); app.editor.open.add(first); motion.update();
  const names = [...document.querySelectorAll('#motion .pname.fx')].map(n => n.textContent ?? '');
  expect(names.some(n => n.includes('Reveal')), 'Motion did not list caption rows: ' + names.join('|'));
  const sc = document.querySelector<HTMLElement>('#motion .mscroll')!;
  document.querySelector<HTMLElement>('#motion')!.style.cssText = 'position:fixed;left:0;bottom:0;width:600px;height:160px;display:flex;flex-direction:column;z-index:300'; sc.style.height = '120px'; sc.style.flex = 'none'; sc.style.overflow = 'auto'; motion.update();
  sc.scrollTop = 80; const before = sc.scrollTop;
  app.editor.setValue(first, 'cap:tracking', 12, 'Change tracking');
  motion.update();
  expect(before > 0 && sc.scrollTop === before, `Motion jumped to the top after an edit: ${before} → ${sc.scrollTop}`);
  expect(cap(first).values?.tracking === 12, 'row edit did not reach the caption');
  app.undo();
  app.setWorkspace('draw'); app.setLettering(true);
});

await check('Fade in and Type on presets key the caption at the playhead and render over time', async () => {
  app.focusLayer(first); app.setFrame(4);
  app.captionPreset('fadeIn'); app.captionPreset('typeOn');
  const c = cap(first), op = c.keys!.textOpacity as unknown as Prop<number>, rev = c.keys!.reveal as unknown as Prop<number>;
  expect(valueAt(op, 0) === 0 && valueAt(op, 8) === 100 && valueAt(rev, 0) === 0, 'preset keys wrong');
  const lay = captionLayout(c, 60, 640, 360), box = [Math.round(c.x - lay.fit.a * 0.7), Math.round(c.y - lay.fit.b * 0.6), Math.round(lay.fit.a * 1.4), Math.round(lay.fit.b * 1.2)] as const;
  render(4);
  expect(inkIn(...box) < 5, 'faded-in caption visible on its first frame');
  render(60);
  expect(inkIn(...box) > 40, 'caption not fully shown later');
  app.undo(); await wait(); app.undo(); await wait();
  expect(!cap(first).keys?.textOpacity && !cap(first).keys?.reveal, 'Undo kept preset keys');
});

let speechId = '';
await check('A drawn loop becomes a recognised balloon; a line out of it becomes its tail', async () => {
  const write = (words: string) => { const t = inDialog<HTMLTextAreaElement>('Caption words'); t.value = words; t.dispatchEvent(new Event('input')); footer('Apply').click(); };
  app.setFrame(0); const n = captions().length;
  const box: Pt[] = [];
  for (let i = 0; i <= 40; i++) box.push({ x: 380 + i * 5, y: 40 });
  for (let i = 1; i <= 20; i++) box.push({ x: 580, y: 40 + i * 5 });
  for (let i = 1; i <= 40; i++) box.push({ x: 580 - i * 5, y: 140 });
  for (let i = 1; i <= 20; i++) box.push({ x: 380, y: 140 - i * 5 });
  stroke(box);
  expect(!!dialog(), 'drawn balloon did not open the editor'); write('Meanwhile, at the lab...');
  expect(captions().length === n + 1, 'loop did not make a caption');
  const made = cap(captions().find(l => l.id !== first && Math.abs(cap(l.id).x - 480) < 5)!.id);
  expect(made.style === 'box', 'box not recognised: ' + made.style);
  const oval: Pt[] = [];
  for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; oval.push({ x: 160 + Math.cos(a) * 90, y: 90 + Math.sin(a) * 50 }); }
  stroke(oval);
  write('Over here!'); await wait();
  const speech = captions().find(l => Math.abs(cap(l.id).x - 160) < 5);
  expect(speech && cap(speech.id).style === 'speech', 'oval not recognised as speech: ' + (speech ? cap(speech.id).style : 'none'));
  speechId = speech!.id;
  // press inside (not on the edge) moves the balloon; nothing is drawn
  app.letters.down(4, { x: 160, y: 90 }); app.letters.move(4, { x: 170, y: 95 }); app.letters.up(4, true);
  expect(cap(speechId).x === 160 || Math.abs(cap(speechId).x - 160) < 5, 'cancelled move changed the balloon');
  const edge = captionBalloon(cap(speechId), 0, 640, 360).shapes.outline.reduce((m, p) => (p.y > m.y ? p : m));
  const line: Pt[] = []; for (let i = 0; i <= 20; i++) line.push({ x: edge.x + i * ((220 - edge.x) / 20), y: edge.y + i * ((220 - edge.y) / 20) });
  stroke(line);
  const t = cap(speechId).tails;
  expect(t.length === 1 && Math.abs(t[0]!.x - 220) < 2 && Math.abs(t[0]!.y - 220) < 2, 'tail not drawn to the line end ' + JSON.stringify(t));
  expect(app.history.peekUndo()?.label === 'Draw caption tail', 'tail not one Undo step');
});

await check('Dragging a tail tip re-aims it in one Undo step', () => {
  const tip = cap(speechId).tails[0]!;
  app.letters.down(3, { x: tip.x, y: tip.y }); app.letters.move(3, { x: tip.x - 60, y: tip.y + 10 }); app.letters.up(3, false);
  const now = cap(speechId).tails[0]!;
  expect(Math.abs(now.x - (tip.x - 60)) < 1 && app.history.peekUndo()?.label === 'Aim caption tail', 'tail tip not re-aimed');
});

await check('Story: a dialogue line becomes a caption timed to the animatic', () => {
  app.setLettering(false); app.setWorkspace('board'); app.createBoard();
  const b = app.board!; b.exposures[0]!.length = 48; b.exposures[0]!.dialogue = 'Mia: Run!\nLeo: Where to?';
  const id = app.captionFromDialogue(0, 'Leo', 'Where to?');
  expect(id, 'no caption from the line');
  const l = app.project.comp.layers.find(x => x.id === id)!, c = cap(id!);
  expect(c.text === 'Where to?' && l.start > b.start && l.name.includes('Leo'), 'caption words, start or name wrong ' + JSON.stringify({ start: l.start, name: l.name }));
  const op = c.keys!.balloonOpacity as unknown as Prop<number>, last = op.keys.at(-1)!;
  expect(valueAt(op, 0) === 0 && valueAt(op, 6) > 50 && last.v === 0 && l.start + last.f <= b.start + 48, 'caption not timed to its line');
  expect(app.history.peekUndo()?.label === 'Caption from dialogue', 'not one Undo step: ' + app.history.peekUndo()?.label);
  expect(app.captionFromDialogue(0, 'Leo', 'Not on the board') === null, 'unknown line accepted');
  app.setWorkspace('draw');
});

await check('Archives keep captions and imported fonts and need reader 10; plain projects stay older', async () => {
  const bytes = new Uint8Array(await (await fetch('/fonts/PatrickHand-Regular.ttf')).arrayBuffer());
  expect(bytes.length > 1000, 'test font not served');
  app.project.fonts.set('ftest', { name: 'Test Hand', path: 'assets/testhand.ttf', bytes });
  app.editor.edit('Use imported font', c => { const l = c.layers.find(x => x.id === first); if (l?.kind === 'drawings' && l.caption) l.caption = { ...l.caption, font: 'custom:ftest' }; });
  await captionFontsReady(app.project);
  expect(captionFontReady(cap(first)), 'imported font did not load');
  const saved = await captureProject(app.project, { mode: 'archive' }).settle();
  expect(saved.file.schema === 20, 'caption project with a storyboard needs reader 20: ' + saved.file.schema);
  const captionsOnly = structuredClone(saved.file.comps);
  for (const c of Object.values(captionsOnly)) c.layers = c.layers.filter(l => !l.guide);
  expect(minimumDrawingSchema(saved.file.drawings, captionsOnly) === 10, 'captions without a storyboard still need reader 10');
  const back = loadProjectFile(validateProjectFile(saved.file)).project;
  const bl = back.comp.layers.find(x => x.id === first);
  expect(bl?.kind === 'drawings' && bl.caption?.font === 'custom:ftest' && bl.caption.text.startsWith('Hey!'), 'caption lost on reload');
  expect(back.fonts.get('ftest')?.name === 'Test Hand', 'imported font not kept');
  const plain = await captureProject(new Project(320, 180), { mode: 'archive' }).settle();
  expect(minimumDrawingSchema(plain.file.drawings, plain.file.comps) < 10, 'plain project needs reader 10');
  const bad = structuredClone(saved.file);
  const badCap = (bad.comps[bad.main]!.layers.find(l => l.id === first) as unknown as { caption: { size: string; v: number } }).caption;
  badCap.size = 'huge';
  const read = validateProjectFile(structuredClone(bad)).comps[bad.main]!.layers.find(l => l.id === first)!.caption!;
  expect(read.size === 'body', 'an unknown size was not read as Body');
  badCap.v = 2;
  expect((() => { try { validateProjectFile(bad); return false; } catch { return true; } })(), 'a newer caption format was accepted');
});

await check('Two hundred caption layouts stay fast', () => {
  const t0 = performance.now();
  for (let i = 0; i < 200; i++) captionLayout({ ...defaultCaption(100, 100), text: `Line ${i} with a few words to wrap` }, 0, 640, 360);
  const ms = performance.now() - t0;
  const li = document.createElement('li'); li.textContent = `Measured: 200 caption layouts ${ms.toFixed(1)} ms`; document.querySelector('#results')!.append(li);
  expect(ms < 1500, `200 layouts took ${ms.toFixed()}ms`);
});

await check('No page errors', () => { expect(!errors.length, errors.join(' | ')); });
document.querySelector('#summary')!.textContent = `${failed ? 'FAILED' : 'PASSED'}: ${passed} passed, ${failed} failed`;
