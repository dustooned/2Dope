/**
 * Draws a layer's shape masks (core/shapemask.ts) into a coverage picture and cuts a flattened
 * layer picture with it. The masks combine top to bottom: the first visible mask in Add mode starts
 * from nothing, in Subtract or Intersect mode from the whole page. Grow/shrink widens or narrows
 * the outline with a round-joined stroke, Feather blurs it across the edge, Invert flips one mask
 * before it is combined, Opacity sets how strongly it counts.
 */
import { tracePath, type MaskNow } from '../core/shapemask';
import { makeCanvas } from '../brush/raster';
import { blurCanvas } from './effects';

/** How layer (page) pixels map onto the picture being cut: scale, then offset. */
export interface MaskSpace { scale: number; x: number; y: number }

const scratch = new Map<string, HTMLCanvasElement>();
function canvas(tag: string, w: number, h: number): HTMLCanvasElement {
  let c = scratch.get(tag);
  if (!c || c.width !== w || c.height !== h) { c = makeCanvas(w, h) as HTMLCanvasElement; scratch.set(tag, c); }
  const g = c.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, w, h);
  return c;
}

// the last few coverage pictures, so a still mask on a playing layer is drawn once
const cache = new Map<string, HTMLCanvasElement>();
const CACHE_SIZE = 6;

function oneMask(m: MaskNow, w: number, h: number, s: MaskSpace): HTMLCanvasElement {
  const c = canvas('one', w, h), g = c.getContext('2d')!;
  g.setTransform(s.scale, 0, 0, s.scale, s.x, s.y);
  g.beginPath();
  tracePath(g, m.path);
  g.fillStyle = '#000';
  g.fill('nonzero');
  if (m.expansion) {
    g.lineJoin = 'round';
    g.lineWidth = Math.abs(m.expansion) * 2;
    g.strokeStyle = '#000';
    if (m.expansion < 0) g.globalCompositeOperation = 'destination-out';
    g.stroke();
    g.globalCompositeOperation = 'source-over';
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (m.feather > 0) blurCanvas(c, (m.feather * s.scale) / 2);
  if (m.inverted) {
    // xor with a full page leaves 1 − coverage
    g.globalCompositeOperation = 'xor';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  return c;
}

/** The combined coverage of the masks on a w × h picture (alpha only). */
export function maskCoverage(masks: readonly MaskNow[], w: number, h: number, s: MaskSpace, key?: string): HTMLCanvasElement {
  const id = key ? `${w}x${h}@${s.scale},${s.x},${s.y}|${key}` : '';
  const hit = id ? cache.get(id) : undefined;
  if (hit) { cache.delete(id); cache.set(id, hit); return hit; }
  const out = id ? (makeCanvas(w, h) as HTMLCanvasElement) : canvas('acc', w, h);
  const acc = out.getContext('2d')!;
  acc.clearRect(0, 0, w, h);
  if (masks[0] && masks[0].mode !== 'add') { acc.fillStyle = '#000'; acc.fillRect(0, 0, w, h); }
  for (const m of masks) {
    const one = oneMask(m, w, h, s), o = m.opacity / 100;
    if (m.mode === 'add') {
      acc.globalAlpha = o; acc.globalCompositeOperation = 'source-over'; acc.drawImage(one, 0, 0);
    } else if (m.mode === 'subtract') {
      acc.globalAlpha = o; acc.globalCompositeOperation = 'destination-out'; acc.drawImage(one, 0, 0);
    } else {
      // intersect at opacity o keeps 1 − o + o × coverage
      let keep: HTMLCanvasElement = one;
      if (o < 1) {
        keep = canvas('keep', w, h);
        const k = keep.getContext('2d')!;
        k.globalAlpha = 1 - o; k.fillStyle = '#000'; k.fillRect(0, 0, w, h);
        k.globalAlpha = o; k.globalCompositeOperation = 'lighter'; k.drawImage(one, 0, 0);
        k.globalAlpha = 1; k.globalCompositeOperation = 'source-over';
      }
      acc.globalAlpha = 1; acc.globalCompositeOperation = 'destination-in'; acc.drawImage(keep, 0, 0);
    }
    acc.globalAlpha = 1; acc.globalCompositeOperation = 'source-over';
  }
  if (id) {
    cache.set(id, out);
    while (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
  }
  return out;
}

/** Cut a flattened layer picture with its masks (keeps only what the masks cover). */
export function cutWithMasks(target: HTMLCanvasElement, masks: readonly MaskNow[], s: MaskSpace, key?: string): void {
  if (!masks.length) return;
  const cover = maskCoverage(masks, target.width, target.height, s, key);
  const g = target.getContext('2d')!;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(cover, 0, 0);
  g.restore();
}
