import { compLength, exportComp, frameContent } from '../core/comp';
import { outputSize, sampling, type RasterOutput } from './outputsize';
import type { Project, Drawing } from '../core/project';
import { playbackBounds } from '../core/playback';
import { residentBytes } from '../core/residency';
import { bundleRenderBytes } from './bundle';
import { sanitizeName } from './exportplan';
import { makeCanvas, encodePng } from './codec';
import { writeZip } from './zip';
import { drawComp, releaseScratch } from '../view/composite';
import { videoFramesReady } from '../view/videoframes';
import { captionFontsReady } from '../view/captionfonts';
import { soundReady, effectCacheBudget, setEffectCacheBudget } from '../view/effects';

export interface SpriteOptions extends RasterOutput {
  name: string;
  range: 'all' | 'playback' | 'explicit';
  /** Zero-based start, exclusive end. UI presents inclusive, one-based frame numbers. */
  start: number;
  end: number;
  columns: number;
  pivot: 'center' | 'bottom-center';
  loop: boolean;
}
const tooLarge = 'This sprite sheet exceeds the device limit. Shorten the range, change the columns, or use a smaller composition.';
export function planSpriteSheet(project: Project, opts: SpriteOptions, lite: boolean, budget = (lite ? 120 : 300) * 1024 * 1024) {
  const comp = exportComp(project) ?? project.comp, length = compLength(comp, project.comps);
  if (!opts.name.trim() || opts.name.trim().length > 60) throw new Error('Name the animation (1–60 characters).');
  if (!['all', 'playback', 'explicit'].includes(opts.range) || !['center', 'bottom-center'].includes(opts.pivot) || typeof opts.loop !== 'boolean') throw new Error('Invalid sprite sheet options.');
  const { start, end } = opts.range === 'all' ? { start: 0, end: length } : opts.range === 'playback' ? playbackBounds(comp.playbackRange, length) : opts;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > length) throw new Error('Choose a nonempty frame range inside this composition.');
  if (!Number.isInteger(opts.columns) || opts.columns < 1 || opts.columns > 256) throw new Error('Choose 1–256 columns.');
  if (![comp.width, comp.height].every(n => Number.isInteger(n) && n > 0) || !Number.isFinite(comp.fps) || comp.fps < 1 || comp.fps > 120) throw new Error('Invalid composition size or FPS.');
  const frames = end - start, columns = opts.columns, rows = Math.ceil(frames / columns);
  const cell = outputSize(comp.width, comp.height, opts, 1, lite);
  const width = columns * cell.width, height = rows * cell.height;
  if (frames > 36000 || width > (lite ? 4096 : 8192) || height > (lite ? 4096 : 8192)) throw new Error(tooLarge);
  // Sheet surface + encoder readback + retained PNG + ZIP and Blob copies, plus compositor scratch.
  const cap = Math.min(budget, (lite ? 64 : 256) * 1024 * 1024);
  const live = [...project.drawings.values()].reduce((n, d) => n + residentBytes(d), 0);
  const scratch = bundleRenderBytes(project, comp.id, comp.width, comp.height);
  const reserved = live + scratch + comp.width * comp.height * 4 + width * height * 4 + 65536;
  const packedLimit = Math.floor((cap - reserved) / 4);
  if (packedLimit < width * height * 4 + 65536) throw new Error(tooLarge);
  return { comp: comp.id, sourceWidth: comp.width, sourceHeight: comp.height, resampling: opts.resampling ?? 'smooth', start, end, frames, columns, rows, width, height, cellWidth: cell.width, cellHeight: cell.height, fps: comp.fps, cap, reserved, live, packedLimit,
    name: opts.name.trim(), file: sanitizeName(opts.name), loop: opts.loop,
    pivot: { preset: opts.pivot, x: cell.width / 2, y: opts.pivot === 'center' ? cell.height / 2 : cell.height, units: 'cell-edge-pixels' as const } };
}
export type SpritePlan = ReturnType<typeof planSpriteSheet>;
export function spriteManifest(p: SpritePlan) {
  return { format: '2dope-sprite-sheet', version: 1, clip: p.name, image: `${p.file}.png`, fps: p.fps, loop: p.loop,
    sourceCanvas: { width: p.sourceWidth, height: p.sourceHeight }, resampling: p.resampling,
    sourceRange: { start: p.start + 1, end: p.end, convention: 'one-based-inclusive' },
    grid: { columns: p.columns, rows: p.rows, width: p.width, height: p.height, cellWidth: p.cellWidth, cellHeight: p.cellHeight, order: 'row-major', frameCount: p.frames }, pivot: p.pivot,
    frames: Array.from({ length: p.frames }, (_, i) => ({ cell: i, sourceFrame: p.start + i + 1, column: i % p.columns, row: Math.floor(i / p.columns), ticks: 1 })) };
}

/** Every tick is rendered on its own native-size page before integer packing. Never dither a sheet. */
export async function exportSpriteSheet(project: Project, opts: SpriteOptions, lite: boolean, signal: AbortSignal,
  hold: { pin(d: Drawing): Promise<void>; unpin(d: Drawing): void }, progress: (done: number, total: number) => void, budget?: number): Promise<{ blob: Blob; png: Uint8Array; manifest: ReturnType<typeof spriteManifest> }> {
  const p = planSpriteSheet(project, opts, lite, budget), cacheBudget = effectCacheBudget;
  const check = () => { if (signal.aborted) throw new DOMException('Sprite sheet cancelled', 'AbortError'); };
  check();
  const requireFrameSpace = (ids: ReadonlySet<string>) => {
    const missing = [...ids].reduce((n, id) => { const d = project.drawings.get(id); return n + (d?.parked ? project.width * project.height * 4 * (d.parked.fill ? 2 : 1) : 0); }, 0);
    const live = [...project.drawings.values()].reduce((n, d) => n + residentBytes(d), 0);
    if (p.reserved - p.live + live + missing + p.width * p.height * 16 > p.cap) throw new Error(tooLarge);
  };
  // Check every reachable source frame before allocating the sheet or decoding parked planes.
  for (let f = p.start; f < p.end; f++) {
    check(); requireFrameSpace(frameContent(project.comps, p.comp, f).drawings);
    if ((f - p.start) % 128 === 127) await new Promise<void>(r => setTimeout(r, 0));
  }
  check();
  let sheet: HTMLCanvasElement | undefined, frame: HTMLCanvasElement | undefined;
  setEffectCacheBudget(0);
  try {
    sheet = makeCanvas(p.width, p.height); frame = makeCanvas(p.sourceWidth, p.sourceHeight);
    const g = frame.getContext('2d'), out = sheet.getContext('2d');
    if (!g || !out) throw new Error('2D canvas unavailable.');
    sampling(out, p.resampling);
    await soundReady(); await captionFontsReady(project); check();
    for (let f = p.start; f < p.end; f++) {
      check();
      const content = frameContent(project.comps, p.comp, f), pinned: Drawing[] = [];
      // Residency may have changed since preflight; recheck before decoding this frame.
      requireFrameSpace(content.drawings);
      try {
        for (const id of content.drawings) {
          check(); const d = project.drawings.get(id); if (!d) continue;
          pinned.push(d); await hold.pin(d);
        }
        await videoFramesReady(project, content.videos); check();
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, frame.width, frame.height);
        drawComp(g, project, p.comp, f, { export: true, backgrounds: false });
        const i = f - p.start;
        // Each frame is resampled independently so neighboring cells cannot bleed together.
        out.drawImage(frame, (i % p.columns) * p.cellWidth, Math.floor(i / p.columns) * p.cellHeight, p.cellWidth, p.cellHeight);
      } finally { for (const d of pinned) hold.unpin(d); }
      progress(f - p.start + 1, p.frames);
      await new Promise<void>(resolve => { const ch = new MessageChannel(); ch.port1.onmessage = () => { ch.port1.close(); ch.port2.close(); resolve(); }; ch.port2.postMessage(0); });
    }
    check(); const png = await encodePng(sheet); check();
    if (png.byteLength > p.packedLimit) throw new Error(tooLarge);
    const manifest = spriteManifest(p), json = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
    if (png.byteLength + json.byteLength > p.packedLimit) throw new Error(tooLarge);
    const zip = writeZip([{ name: `${p.file}.png`, data: png }, { name: `${p.file}.json`, data: json }]); check();
    return { blob: new Blob([zip as BlobPart], { type: 'application/zip' }), png, manifest };
  } finally { if (sheet) sheet.width = sheet.height = 0; if (frame) frame.width = frame.height = 0; releaseScratch(); setEffectCacheBudget(cacheBudget); }
}
