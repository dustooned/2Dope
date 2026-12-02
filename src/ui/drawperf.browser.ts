/**
 * Drawing performance: boots the real app (index.html, with every panel listening) in an iframe on
 * this test origin and times strokes the way a student draws them, one pen move per animation
 * frame: pen down, each redraw, the gap between frames, pen up (and what in it costs), and the
 * long tasks in the pause after (autosave, time-lapse). Prints "Measured:" lines.
 *
 * Query: ?only=a,b (scenario letters), ?brushes=0 (skip the brush round).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export {};
const q = new URLSearchParams(location.search);
const ONLY = q.get('only')?.split(',');
let passed = 0, failed = 0;
const li = (t: string) => { const e = document.createElement('li'); e.textContent = t; document.querySelector('#results')!.append(e); };
const check = (name: string, ok: boolean, detail = '') => { li(`${ok ? 'PASS' : 'FAIL'}: ${name}${detail ? ` (${detail})` : ''}`); if (ok) passed++; else failed++; };
const report = (t: string) => { li(`Measured: ${t}`); console.log(t); };
const sleep = (n: number) => new Promise<void>((r) => setTimeout(r, n));
const pct = (a: number[], p: number) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]!; };
const ms = (n: number) => n.toFixed(1);

try { localStorage.setItem('2dope.firstrun.done', '1'); } catch { /* optional */ }
const frame = document.querySelector<HTMLIFrameElement>('#app')!;
frame.src = '/index.html';
await new Promise((r) => frame.addEventListener('load', r, { once: true }));
const w = frame.contentWindow as any;
for (let i = 0; i < 200 && !w.__2dope; i++) await sleep(50);
const app = w.__2dope;
const errors: string[] = [];
w.addEventListener('error', (e: ErrorEvent) => { if (!/ResizeObserver loop/.test(e.message)) errors.push(e.message); });
w.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => errors.push(String(e.reason)));
const mod = (path: string): Promise<any> => w.eval(`import(${JSON.stringify(path)})`);
const { Project } = await mod('/src/core/project.ts');
const { drawingsLayer } = await mod('/src/core/comp.ts');
const { PRESETS, cloneBrush } = await mod('/src/core/brush.ts');
const raf = () => new Promise<number>((r) => w.requestAnimationFrame(r));

// --- instrumentation --------------------------------------------------------------------------
const spent: Record<string, number[]> = {};
const timed = (target: any, key: string, label: string) => {
  const fn = target[key];
  target[key] = function (this: unknown, ...args: unknown[]) {
    const t = performance.now();
    try { return fn.apply(this === undefined ? target : this, args); }
    finally { (spent[label] ??= []).push(performance.now() - t); }
  };
};
// main.ts chains its handlers before files.start(), so wait for the app to be fully wired
for (let i = 0; i < 200 && !w.__files; i++) await sleep(50);
// FileUI.start() may still be restoring a prior fixture's workspace or waiting in New project.
// Do not benchmark against a half-started app or let startup replace a measured project later.
for (let i = 0; i < 200 && !w.__files?.current; i++) {
  for (const dialog of w.document.querySelectorAll('dialog[open]') as NodeListOf<HTMLDialogElement>) {
    const cancel = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.trim() === 'Cancel');
    cancel?.click();
  }
  await sleep(50);
}
if (!w.__files?.current) throw new Error('Drawing benchmark startup did not finish');
await sleep(100);
timed(app, 'render', 'render');
timed(app, 'beginStroke', 'down');
timed(app, 'onMove', 'move');
timed(app, 'endStroke', 'up');
timed(app, 'onFrameChange', 'up:panels(frame)');
timed(app, 'onDocChanged', 'up:doc');
timed(app.history, 'onChange', 'up:panels(undo)');
timed(app.residency, 'updateThumb', 'up:thumb');
timed(app.raster, 'commit', 'up:commit');
// inside the commit: reading pixels back for Undo, and re-laying the stroke for its end taper
let committing = false;
{
  const commit = app.raster.commit;
  app.raster.commit = function (this: unknown, ...args: unknown[]) { committing = true; try { return commit.apply(app.raster, args); } finally { committing = false; } };
  const proto = w.CanvasRenderingContext2D.prototype, read = proto.getImageData;
  proto.getImageData = function (this: unknown, ...args: unknown[]) { const t = performance.now(); try { return read.apply(this, args); } finally { (spent[committing ? 'up:readback' : 'other readback'] ??= []).push(performance.now() - t); } };
  const add = app.raster.addDabs;
  app.raster.addDabs = function (this: unknown, ...args: unknown[]) { const t = performance.now(); try { return add.apply(app.raster, args); } finally { if (committing) (spent['up:relay'] ??= []).push(performance.now() - t); } };
}
const longTasks: number[] = [];
new w.PerformanceObserver((l: any) => { for (const e of l.getEntries()) longTasks.push(e.duration); }).observe({ entryTypes: ['longtask'] });
const clear = () => { for (const k of Object.keys(spent)) delete spent[k]; longTasks.length = 0; };

// --- projects ---------------------------------------------------------------------------------
async function png(width: number, height: number, i: number): Promise<Uint8Array> {
  const c = w.document.createElement('canvas'); c.width = width; c.height = height;
  const g = c.getContext('2d')!;
  g.strokeStyle = `hsl(${i * 37 % 360} 60% 35%)`; g.lineWidth = 8; g.beginPath();
  for (let k = 0; k < 60; k++) g.lineTo(width / 2 + Math.sin(k * 1.7 + i) * width * 0.3, height / 2 + Math.cos(k * 2.3 + i) * height * 0.3);
  g.stroke();
  const blob = await new Promise<Blob>((r) => c.toBlob((b: Blob) => r(b), 'image/png'));
  c.width = c.height = 0;
  return new Uint8Array(await blob.arrayBuffer());
}
async function shot(frames: number, layers: number, width = 1920, height = 1080): Promise<any> {
  const pool = await Promise.all(Array.from({ length: 8 }, (_, i) => png(width, height, i)));
  const p = new Project(width, height);
  p.name = `Draw perf ${frames}f ${layers}L`;
  const comp = p.comp; comp.fps = 12; comp.duration = frames;
  comp.layers.length = 0;
  for (const d of [...p.drawings.keys()]) p.drawings.delete(d);
  let num = 1;
  for (let L = 0; L < layers; L++) {
    const ex: { drawing: string; length: number }[] = [];
    for (let f = 0; f < frames; f++) {
      const d = p.adopt(`d${num}`, num, [], null, { rev: 0, line: { key: null, bytes: pool[(f + L * 3) % pool.length]! }, fill: null });
      num++;
      ex.push({ drawing: d.id, length: 1 });
    }
    comp.layers.push(drawingsLayer(`L${L + 1}`, `Layer ${L + 1}`, ex, width, height));
  }
  p.activeLayer = 'L1';
  return p;
}
async function open(p: any, at = 0): Promise<void> {
  app.loadProject(p);
  app.setFrame(at);
  await raf(); await raf();
  await app.residency.settle();
  await sleep(2500); // let the opening autosave and time-lapse picture finish
}

// --- one stroke, a pen move per animation frame -----------------------------------------------
const canvas = w.document.querySelector('#canvas') as HTMLCanvasElement;
function pen(type: string, x: number, y: number, pressure: number) {
  const r = canvas.getBoundingClientRect(), s = app.view.docToScreen(x, y);
  canvas.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 31, pointerType: 'pen', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, pressure, clientX: r.left + s.x, clientY: r.top + s.y }));
}
async function stroke(moves = 60, row = 0): Promise<number[]> {
  const W = app.docW, H = app.docH, gaps: number[] = [];
  const at = (i: number) => [W * (0.15 + 0.7 * i / moves), H * (0.3 + 0.1 * row) + Math.sin(i / 6) * H * 0.18] as const;
  pen('pointerdown', ...at(0), 0.5);
  let last = await raf();
  for (let i = 1; i <= moves; i++) {
    pen('pointermove', ...at(i), 0.3 + 0.6 * Math.sin(Math.PI * i / moves));
    const now = await raf();
    gaps.push(now - last); last = now;
  }
  pen('pointerup', ...at(moves), 0);
  return gaps;
}
async function measure(label: string, strokes = 3): Promise<{ gap: number; up: number }> {
  clear();
  const gaps: number[] = [], after: number[] = [];
  const history = app.history.peekUndo();
  for (let k = 0; k < strokes; k++) {
    gaps.push(...await stroke(60, k % 3));
    const before = longTasks.length;
    await sleep(2200);
    after.push(...longTasks.slice(before));
  }
  const m = (key: string) => spent[key] ?? [];
  const one = (key: string) => `${ms(pct(m(key), 0.5))}`;
  const sum = (key: string) => ms(m(key).reduce((a, b) => a + b, 0) / strokes);
  report(`${label}: frame gap p50 ${ms(pct(gaps, 0.5))} p95 ${ms(pct(gaps, 0.95))} · redraw p50 ${one('render')} p95 ${ms(pct(m('render'), 0.95))} · move ${one('move')} · down ${one('down')} · up ${one('up')} [commit ${sum('up:commit')} (readback ${sum('up:readback')}, taper re-lay ${sum('up:relay')}), panels-frame ${sum('up:panels(frame)')}, panels-undo ${sum('up:panels(undo)')}, doc ${sum('up:doc')}, thumb ${sum('up:thumb')}] · long tasks in the pause ${after.length} (max ${ms(Math.max(0, ...after))})`);
  if (app.history.peekUndo() === history) check(`${label}: the strokes were drawn`, false);
  return { gap: pct(gaps, 0.5), up: pct(m('up'), 0.5) };
}
// This measures drawing, not navigation. Hidden/changed toolbar selectors must not leave it in Motion.
const ws = (name: string) => app.setWorkspace(name);
const brush = (name: string, size?: number) => {
  const b = cloneBrush(PRESETS.find((x: any) => x.name === name));
  if (size) b.size = size;
  app.brush = b; app.setTool('brush'); app.onBrushChange?.();
};

// --- scenarios --------------------------------------------------------------------------------
const scenarios: Record<string, () => Promise<void>> = {
  a: async () => { ws('draw'); await open(new Project(1920, 1080)); brush(PRESETS[0].name); await measure('A. blank page, 1 layer'); },
  b: async () => { ws('draw'); await open(await shot(120, 1), 60); app.onion.enabled = false; app.onionChanged(); await measure('B. 120 frames, 1 layer, onion off'); },
  c: async () => { ws('draw'); await open(await shot(120, 1), 60); app.onion.enabled = true; app.onion.before = 2; app.onion.after = 1; app.onionChanged(); await measure('C. 120 frames, onion 2+1'); },
  d: async () => { ws('draw'); await open(await shot(120, 1), 60); app.onion.enabled = true; app.onion.before = 4; app.onion.after = 4; app.onionChanged(); await measure(`D. 120 frames, onion ${app.onion.before}+${app.onion.after}`, 2); app.onion.before = 2; app.onion.after = 1; app.onionChanged(); },
  e: async () => { ws('draw'); await open(await shot(48, 8), 24); await measure('E. 48 frames, 8 layers'); },
  f: async () => { ws('animate'); await open(await shot(240, 3), 100); await measure('F. Animate, 240 frames, 3 layers'); },
  h: async () => { ws('draw'); await open(await shot(1000, 1, 960, 540), 500); await measure('H. Draw, 1000 frames (960×540)'); },
};
try {
  report(`app window ${w.innerWidth}×${w.innerHeight}, dpr ${w.devicePixelRatio}, stage ${canvas.width}×${canvas.height}`);
  for (const [key, run] of Object.entries(scenarios)) if (!ONLY || ONLY.includes(key)) await run();
  if (q.get('brushes') !== '0' && (!ONLY || ONLY.includes('g'))) {
    ws('draw'); await open(new Project(1920, 1080)); app.onion.enabled = false; app.onionChanged();
    report(`brushes available: ${PRESETS.map((p: any) => p.name).join(', ')}`);
    for (const p of PRESETS as any[]) { brush(p.name); await measure(`G. brush ${p.name} ${p.size}px`, 1); }
  }
  if (!ONLY || ONLY.includes('u')) {
    // Undo and Redo in the real app, straight after the strokes and again once their pixels are read
    ws('draw'); await open(new Project(640, 360)); app.onion.enabled = false; app.onionChanged(); brush('Ink');
    const pixels = () => new Uint32Array(app.drawing.line.getContext('2d').getImageData(0, 0, 640, 360).data.buffer);
    // Alpha must come back exactly. Colour may differ by the canvas's own rounding, which also
    // differs between two reads of one canvas: with the graphics card on, reading every stroke at
    // once (the way it was) measured 1.91 of 255 here, so 2 is the limit.
    let worstAlpha = 0, worstColour = 0;
    const same = (a: Uint32Array, b: Uint32Array) => {
      const x = new Uint8Array(a.buffer), y = new Uint8Array(b.buffer);
      let alpha = 0, colour = 0;
      for (let i = 0; i < x.length; i += 4) {
        alpha = Math.max(alpha, Math.abs(x[i + 3]! - y[i + 3]!));
        for (let k = 0; k < 3; k++) colour = Math.max(colour, Math.abs(x[i + k]! * x[i + 3]! - y[i + k]! * y[i + 3]!) / 255);
      }
      return { ok: alpha === 0 && colour <= 2, alpha, colour };
    };
    const restored = (a: Uint32Array, b: Uint32Array) => { const r = same(a, b); worstAlpha = Math.max(worstAlpha, r.alpha); worstColour = Math.max(worstColour, r.colour); return r.ok; };
    for (const pause of [0, 600]) {
      worstAlpha = worstColour = 0;
      app.history.clear();
      const blank = pixels();
      await stroke(12, 0); const one = pixels();
      await stroke(12, 2); const two = pixels();
      await sleep(pause);
      app.undo(); await raf(); const back1 = pixels();
      app.undo(); await raf(); const back0 = pixels();
      app.redo(); await raf(); const again1 = pixels();
      app.redo(); await raf(); const again2 = pixels();
      const changed = !same(blank, one).ok && !same(one, two).ok;
      const ok = [restored(back1, one), restored(back0, blank), restored(again1, one), restored(again2, two)].every(Boolean);
      check(`Undo and Redo restore each stroke (${pause ? 'after a pause' : 'at once'})`, changed && ok, `worst difference: alpha ${worstAlpha}, colour ${worstColour.toFixed(2)}`);
      app.undo(); app.undo(); await raf();
    }
  }
  check('No page errors', !errors.length, errors.join(' | '));
} catch (e) { check('ran to the end', false, String((e as Error).stack ?? e)); }
document.querySelector('#summary')!.textContent = `${failed ? 'FAILED' : 'PASSED'}: ${passed} passed, ${failed} failed`;
