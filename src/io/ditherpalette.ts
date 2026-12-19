import { Project, type Drawing } from '../core/project';
import { compLength, frameContent } from '../core/comp';
import { paletteFromPixels } from '../core/color';
import { effectPreview } from '../core/effects';
import { residentBytes } from '../core/residency';
import { bundleRenderBytes } from './bundle';
import { drawComp, releaseScratch } from '../view/composite';
import { videoFramesReady } from '../view/videoframes';
import { captionFontsReady } from '../view/captionfonts';
import { effectCacheBudget, setEffectCacheBudget, soundReady } from '../view/effects';

// Effects and Inspector can both be open; only one job may own shared render/cache resources.
let extracting = false;

/** At most twelve evenly spaced samples, including both ends; one palette for the entire range. */
export function paletteSampleFrames(start: number, end: number): number[] {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) throw new Error('Choose a nonempty frame range.');
  const count = Math.min(12, end - start);
  return Array.from({ length: count }, (_, i) => count === 1 ? start : start + Math.round(i * (end - start - 1) / (count - 1)));
}
/** Borrow source planes under their owning Residency, never install the borrowed project there. */
export async function extractDitherPalette(source: Project, compId: string, layerId: string, effectId: string,
  start: number, end: number, colors: number, hold: { pin(d: Drawing): Promise<void>; unpin(d: Drawing): void }, signal: AbortSignal,
  progress: (done: number, total: number) => void, budget: number): Promise<string[]> {
  if (extracting) throw new Error('A palette extraction is already running. Finish or cancel it first.');
  const comp = source.comps.get(compId);
  if (!comp || end > compLength(comp, source.comps) || !Number.isInteger(colors) || colors < 1 || colors > 60) throw new Error('Choose a valid range and 1–60 colors.');
  const frames = paletteSampleFrames(start, end), check = () => { if (signal.aborted) throw new DOMException('Palette extraction cancelled', 'AbortError'); };
  check();
  const project = new Project(source.width, source.height, false); project.main = project.activeComp = compId;
  for (const [id, c] of source.comps) project.comps.set(id, structuredClone(c));
  const layer = project.comps.get(compId)?.layers.find(l => l.id === layerId);
  if (!layer || !('effects' in layer) || !layer.effects?.some(e => e.id === effectId && e.type === 'dither')) throw new Error('This Retro pixels effect is no longer available.');
  layer.effects = layer.effects.filter(e => e.id !== effectId);
  for (const [id, d] of source.drawings) project.drawings.set(id, d);
  for (const [id, v] of source.videos) project.videos.set(id, v);
  for (const [id, v] of source.fonts) project.fonts.set(id, v);
  for (const [id, v] of source.sounds) project.sounds.set(id, v);
  const scale = Math.min(1, 96 / Math.max(comp.width, comp.height)), w = Math.max(1, Math.round(comp.width * scale)), h = Math.max(1, Math.round(comp.height * scale));
  const samples = new Uint8ClampedArray(w * h * 4 * frames.length), scratch = bundleRenderBytes(project, compId, w, h);
  const space = (ids: ReadonlySet<string>) => {
    const live = [...source.drawings.values()].reduce((n,d) => n + residentBytes(d), 0);
    const missing = [...ids].reduce((n,id) => { const d = source.drawings.get(id); return n + (d?.parked ? source.width * source.height * 4 * (d.parked.fill ? 2 : 1) : 0); }, 0);
    if (live + missing + scratch + samples.byteLength * 32 > budget) throw new Error('This range needs more render memory. Use a smaller composition or fewer layers.');
  };
  for (const frame of frames) space(frameContent(project.comps, compId, frame).drawings);
  const canvas = document.createElement('canvas'), oldBudget = effectCacheBudget; extracting = true; setEffectCacheBudget(0);
  try {
    canvas.width = w; canvas.height = h; const g = canvas.getContext('2d', { willReadFrequently: true }); if (!g) throw new Error('2D canvas unavailable.');
    await soundReady(); await captionFontsReady(project); check();
    for (let i = 0; i < frames.length; i++) {
      check(); const frame = frames[i]!, content = frameContent(project.comps, compId, frame), pinned: Drawing[] = []; space(content.drawings);
      try {
        for (const id of content.drawings) { check(); const d = project.drawings.get(id); if (d) { pinned.push(d); await hold.pin(d); } }
        await videoFramesReady(project, content.videos); check();
        const preview = effectPreview.get(layerId); effectPreview.delete(layerId);
        try {
          g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); g.setTransform(w / comp.width,0,0,h / comp.height,0,0);
          drawComp(g, project, compId, frame, { export: true, backgrounds: false });
        } finally { if (preview) effectPreview.set(layerId, preview); }
        samples.set(g.getImageData(0,0,w,h).data, i * w * h * 4);
      } finally { for (const d of pinned) hold.unpin(d); }
      progress(i + 1, frames.length); await new Promise<void>(r => setTimeout(r, 0));
    }
    check(); const result = paletteFromPixels(samples, colors); if (!result.length) throw new Error('No sufficiently opaque pixels were found in this range.'); return result;
  } finally { canvas.width = canvas.height = 0; releaseScratch(); setEffectCacheBudget(oldBudget); extracting = false; }
}
