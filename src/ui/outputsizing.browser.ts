import { App } from '../app';
import { Project } from '../core/project';
import { ShareView } from './share';
import { SoundBank } from '../io/sound';
import { exportSpriteSheet } from '../io/spritesheet';
import { exportSequence } from '../io/exportseq';
import { DEFAULT_EXPORT } from '../io/exportplan';
import { exportApng } from '../io/apng';
import { readZip } from '../io/zip';
const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const p = new Project(64, 32); app.loadProject(p); p.comp.duration = 2; p.exposures[0]!.length = 2;
const art = p.drawing(p.exposures[0]!.drawing), g = art.line.getContext('2d')!;
for (let x = 0; x < 64; x++) { g.fillStyle = x % 2 ? '#0000ff' : '#ff0000'; g.fillRect(x, 0, 1, 16); } art.rev++;
const share = new ShareView(app, { sounds: new SoundBank(() => false), backup() {}, onOpenChange() {} });
const assert = (v: unknown, text: string) => { if (!v) throw new Error(text); };
const wait = () => new Promise(r => setTimeout(r, 120));
const pixels = async (bytes: Uint8Array | Blob) => { const b = await createImageBitmap(bytes instanceof Blob ? bytes : new Blob([bytes as BlobPart])); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d')!.drawImage(b, 0, 0); b.close(); return { w: c.width, h: c.height, px: c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data }; };
const field = (label: string, value: string) => { const e = document.querySelector<HTMLInputElement | HTMLSelectElement>(`.share [aria-label="${label}"]`)!; assert(e, `missing ${label}`); e.value = value; e.dispatchEvent(new Event('change')); };
let passed = 0, failed = 0;
async function check(name: string, run: () => void | Promise<void>) { try { await run(); passed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `PASS: ${name}` })); } catch(e) { failed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `FAIL: ${name}: ${e}` })); } }
const sprite = { name: 'scale', range: 'all' as const, start: 0, end: 2, columns: 2, pivot: 'bottom-center' as const, loop: true, output: { width: 32, height: 16 } };
await check('Sprite cells resample independently; metadata uses output pivots, cells and original source size', async () => {
  const crisp = await exportSpriteSheet(p, { ...sprite, resampling: 'pixel' }, false, new AbortController().signal, app.residency, () => {});
  const smooth = await exportSpriteSheet(p, { ...sprite, resampling: 'smooth' }, false, new AbortController().signal, app.residency, () => {});
  const a = await pixels(crisp.png), b = await pixels(smooth.png);
  assert(a.w === 64 && a.h === 16 && crisp.manifest.pivot.y === 16 && crisp.manifest.sourceCanvas.width === 64, 'dimensions/pivot/source metadata wrong');
  assert(a.px[0] === 0 || a.px[0] === 255, 'crisp produced blended pixels'); assert(b.px[0]! > 20 && b.px[0]! < 235, 'smooth did not blend stripes');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) for (let ch = 0; ch < 4; ch++) assert(a.px[(y*64+x)*4+ch] === a.px[(y*64+x+32)*4+ch], 'adjacent cell differs or bleeds');
  assert(a.px[(12*64)*4+3] === 0, 'transparent bottom lost');
});
await check('PNG sequences write exact odd dimensions and record actual scaling', async () => {
  const result = await exportSequence(p, { ...DEFAULT_EXPORT, output: { width: 17, height: 9 }, resampling: 'pixel' }, [], () => {}, undefined, app.residency);
  const zip = await readZip(result.zip), png = [...zip].find(([name]) => name.endsWith('.png'))![1]; const image = await pixels(png);
  const meta = JSON.parse(new TextDecoder().decode([...zip].find(([name]) => name.endsWith('export.json'))![1]));
  assert(image.w === 17 && image.h === 9 && meta.size.width === 17 && meta.scale === 17/64 && meta.scaleY === 9/32, 'sequence dimensions/metadata wrong');
});
await check('Animated PNG encodes requested dimensions with crisp sampling', async () => {
  const blob = await exportApng(p, { size: 0, background: 'transparent', output: { width: 32, height: 16 }, resampling: 'pixel' }, false, new AbortController().signal, app.residency, () => {});
  const image = await pixels(blob); assert(image.w === 32 && image.h === 16 && (image.px[0] === 0 || image.px[0] === 255), 'APNG size/sampling mismatch');
});
await check('UI locks proportions, renders final resolution and matches the downloaded PNG', async () => {
  share.show('picture'); await wait(); field('Output width', '32'); field('Scaling', 'pixel'); await wait();
  assert((document.querySelector('[aria-label="Output height"]') as HTMLInputElement).value === '16', 'ratio lock failed');
  const cv = document.querySelector<HTMLCanvasElement>('.share-canvas')!; assert(cv.width === 32 && cv.height === 16, 'preview is not output resolution');
  field('Preview', 'actual'); await wait(); assert(Math.abs(cv.getBoundingClientRect().width - 32) < 1, 'actual pixels not 1:1');
  const expected = cv.getContext('2d')!.getImageData(0, 0, 32, 16).data;
  document.querySelector<HTMLButtonElement>('.share-go')!.click();
  for (let i = 0; i < 100 && !document.querySelector('.share-save'); i++) await wait();
  const save = document.querySelector<HTMLAnchorElement>('.share-save')!; assert(save, 'no PNG result');
  const image = await pixels(await (await fetch(save.href)).blob()); assert(image.w === 32 && image.h === 16 && image.px.every((v,i) => v === expected[i]), 'preview differs from PNG'); share.close();
});
await check('Invalid sizes block Make and recover; unlocked dimensions allow a deliberate aspect change', async () => {
  share.show('frames'); await wait(); const lock = document.querySelector<HTMLInputElement>('[aria-label="Keep output proportions"]')!; lock.checked = false; lock.dispatchEvent(new Event('change'));
  field('Output width', '31'); field('Output height', '11'); await wait();
  assert(document.querySelector<HTMLCanvasElement>('.share-canvas')!.height === 11, 'unlocked height not applied');
  field('Output width', '99999'); await wait(); assert(document.querySelector<HTMLButtonElement>('.share-go')!.disabled, 'oversized output accepted');
  field('Output width', '31'); await wait(); assert(!document.querySelector<HTMLButtonElement>('.share-go')!.disabled, 'valid size did not recover'); share.close();
});
await check('Sprite zoom changes display size only; light/dark backgrounds preserve pixels and export transparency', async () => {
  share.show('sprite'); await wait();
  const cv = document.querySelector<HTMLCanvasElement>('.share-canvas')!;
  const before = JSON.stringify([...p.comps]);
  const original = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
  const guide = document.querySelector<HTMLElement>('.sprite-ground-guide')!;
  const toggle = document.querySelector<HTMLInputElement>('[aria-label="Show ground guide"]')!;
  assert(guide.hidden && !toggle.checked, 'guide should start off');
  toggle.click();
  for (const zoom of ['1', '2', '4']) {
    field('Preview zoom', zoom); await wait();
    assert(cv.width === 64 && cv.height === 32, 'zoom resized rendering buffer');
    assert(Math.abs(cv.getBoundingClientRect().width - 64 * Number(zoom)) < 1 && Math.abs(cv.getBoundingClientRect().height - 32 * Number(zoom)) < 1, 'incorrect displayed zoom');
    assert(cv.style.imageRendering === 'pixelated', 'zoom blurs output pixels');
    const rect = cv.getBoundingClientRect(), line = guide.getBoundingClientRect();
    assert(!guide.hidden && Math.abs(line.top + 1 - rect.bottom) < 1 && Math.abs(line.width - rect.width) < 1, 'bottom guide missed fixed pivot');
  }
  field('Fixed pivot', 'center'); await wait();
  assert(Math.abs(guide.getBoundingClientRect().top + 1 - (cv.getBoundingClientRect().top + cv.getBoundingClientRect().height / 2)) < 1, 'center guide missed pivot');
  const scrub = document.querySelector<HTMLInputElement>('.share-scrub')!;
  scrub.value = '1'; scrub.dispatchEvent(new Event('input')); await wait();
  assert(guide.style.top === '50%' && !guide.hidden, 'scrubbing moved guide');
  field('Fixed pivot', 'bottom-center');
  toggle.click(); assert(guide.hidden, 'toggle did not hide guide'); toggle.click();
  for (const [background, expected] of [['light', 'rgb(244, 244, 247)'], ['dark', 'rgb(32, 32, 36)'], ['checker', '']]) {
    field('Preview background', background!); await wait();
    if (background === 'checker') assert(cv.style.background.includes('gradient'), 'checkerboard missing');
    else assert(getComputedStyle(cv).backgroundColor === expected, 'background not displayed');
    const current = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
    assert(current.every((v, i) => v === original[i]), 'preview background changed artwork pixels');
  }
  field('Preview background', 'dark');
  document.querySelector<HTMLButtonElement>('.share-go')!.click();
  for (let i = 0; i < 100 && !document.querySelector('.share-save'); i++) await wait();
  const save = document.querySelector<HTMLAnchorElement>('.share-save')!; assert(save, 'no sprite ZIP result');
  const zip = await readZip(new Uint8Array(await (await fetch(save.href)).arrayBuffer()));
  const image = await pixels([...zip].find(([name]) => name.endsWith('.png'))![1]);
  const meta = JSON.parse(new TextDecoder().decode([...zip].find(([name]) => name.endsWith('.json'))![1]));
  assert(meta.grid.cellWidth === 64 && meta.grid.cellHeight === 32, 'preview zoom changed exported cell size');
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) for (let ch = 0; ch < 4; ch++) assert(image.px[(y * image.w + x) * 4 + ch] === original[(y * 64 + x) * 4 + ch], 'export differs from preview artwork');
  assert(JSON.stringify([...p.comps]) === before, 'preview changed document'); share.close();
});
await check('Large fixed-zoom sprites scroll; Fit and other formats retain their own preview controls', async () => {
  share.show('sprite'); await wait(); field('Output width', '640'); field('Preview zoom', '4'); await wait();
  const host = document.querySelector<HTMLElement>('.share-stage')!;
  assert(host.scrollWidth > host.clientWidth && getComputedStyle(host).overflowX === 'auto', 'large sprite cannot scroll');
  field('Preview zoom', 'fit'); await wait();
  assert(!host.classList.contains('actual-pixels'), 'Fit still uses fixed sizing');
  share.close(); share.show('picture'); await wait();
  assert(!document.querySelector('[aria-label="Preview background"]') && !!document.querySelector('[aria-label="Preview"]'), 'sprite controls leaked to pictures'); share.close();
  assert(document.querySelector<HTMLElement>('.sprite-ground-guide')!.hidden, 'guide leaked to Picture');
});
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
