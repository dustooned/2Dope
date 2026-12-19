import { makeCanvas } from '../brush/raster';
import { activeEffects, effectAt, effectDef, effectsKey, effectsPad, effectTick, isPaperFinish, param, temporalEffect, type LayerEffect, type PaperFinish } from '../core/effects';
import { applyBlur } from '../core/adjust';
import { ditherPixels, ditherPulse, ORDERED } from '../core/dither';
import { hash01 } from '../core/rng';
import { blindsEffect, fillEffect, kaleidoEffect, outlineEffect, soundwaveEffect } from './fxextra';
import { duotoneEffect, glitchEffect, longShadowEffect, rgbSplitEffect, shakeEffect, wipeEffect } from './fxmotion';
import { gradientEffect, halftoneEffect, spotBlurEffect, starglowEffect } from './fxlight';
import { timecodeEffect } from './fxtimecode';
export { setOutlinePictureSource, setSoundPreload, setSoundSource, soundReady } from './fxextra';

/**
 * Drawing a layer with its effects: the Fill and the Line are painted on their own so an effect can
 * aim at one of them, then they are put together and the whole-layer effects run last.
 */

/** A painted part: Ink, Colour, or for captions the balloon ink alone and the letters alone. */
type Part = 'line' | 'fill' | 'ink' | 'text';

const scratch = new Map<string, HTMLCanvasElement>();
function canvasFor(tag: string, w: number, h: number): HTMLCanvasElement {
  let c = scratch.get(tag);
  if (!c) { c = makeCanvas(w, h); scratch.set(tag, c); }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  // read back on every frame: a CPU-side canvas makes that cheap
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, w, h);
  return c;
}

/** Free the effect canvases and the cache (after an export). */
export function releaseEffectScratch(): void {
  for (const c of scratch.values()) { c.width = 0; c.height = 0; }
  scratch.clear();
  for (const c of cache.values()) { c.width = 0; c.height = 0; }
  cache.clear();
  cacheBytes = 0;
  tiles.clear();
}

// Finished frames, newest last: a loop or a scrub back draws them again without the work.
const cache = new Map<string, HTMLCanvasElement>();
let cacheBytes = 0;
/** Memory the cache may use (set lower on Lite devices). */
export let effectCacheBudget = 96 * 1024 * 1024;
export function setEffectCacheBudget(bytes: number): void {
  effectCacheBudget = bytes;
  trim();
}
function trim(): void {
  for (const [k, c] of cache) {
    if (cacheBytes <= effectCacheBudget) break;
    cacheBytes -= c.width * c.height * 4;
    c.width = 0;
    cache.delete(k);
  }
}

/**
 * The layer flattened with its effects, on a page-size canvas grown by `effectsPad(l)` on every
 * side (draw it at -pad, -pad); null when it has none. `paint(g, part)` paints the layer's drawing
 * (one part, or both) the usual way.
 */
export function drawEffected(
  l: { id: string; effects?: LayerEffect[] },
  frame: number,
  w: number,
  h: number,
  planes: 'all' | Part,
  depth: number,
  paint: (g: CanvasRenderingContext2D, part: 'all' | Part) => void,
  /** What the painted drawing is (id, revision, part settings): with it, results are cached. */
  content?: string,
  /** The comp's frame rate (moving effects such as Wave warp run in seconds). */
  fps = 24,
  /** Work at this fraction of the size (Fast preview); the result is that much smaller, so draw it scaled up. */
  scale = 1,
  /** Adjustment and group inputs have already been flattened, so targets refer to one image. */
  flattened = false,
): HTMLCanvasElement | null {
  // keyframed settings take their value at this frame (and, in Fast preview, pixel sizes shrink with the page)
  const fx = activeEffects(l).filter(e => !temporalEffect(e.type)).map((e) => scaled(effectAt(flattened ? { ...e, target: 'layer' } : e, frame), scale));
  if (!fx.length) return null;
  // where the layer starts in its shot (Timecode counts shot time)
  const start = (l as { start?: number }).start ?? 0;
  // shadows and glows reach past the art: work on a page grown by the pad
  const full = effectsPad(l), pad = full * scale;
  w = Math.max(1, Math.round((w + 2 * full) * scale));
  h = Math.max(1, Math.round((h + 2 * full) * scale));
  const key = content ? `${l.id}|${content}|${planes}|${w}x${h}|${fps}|${flattened}|${effectsKey(l, frame)}` : '';
  const hit = key ? cache.get(key) : undefined;
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const out = canvasFor(`o${depth}`, w, h);
  const og = out.getContext('2d')!;
  const per = (t: Part) => fx.filter((e) => e.target === t);
  // on a caption, Ink is the balloon's ink and Text is the letters: each has its own effects
  const split = per('text').length > 0 || (!!(l as { caption?: unknown }).caption && per('line').length > 0);
  if (!per('line').length && !per('fill').length && !split) {
    og.setTransform(scale, 0, 0, scale, pad, pad);
    paint(og, planes);
    og.setTransform(1, 0, 0, 1, 0, 0);
  } else {
    for (const part of split ? (['fill', 'ink', 'text'] as const) : (['fill', 'line'] as const)) {
      const plane = part === 'ink' || part === 'text' ? 'line' : part;
      if (planes !== 'all' && planes !== plane && planes !== part) continue;
      const c = canvasFor(`${part}${depth}`, w, h);
      const pg = c.getContext('2d')!;
      pg.setTransform(scale, 0, 0, scale, pad, pad);
      paint(pg, part);
      pg.setTransform(1, 0, 0, 1, 0, 0);
      for (const e of per(part === 'ink' ? 'line' : part)) applyEffect(c, e, frame, pad, fps, l.id, start);
      og.drawImage(c, 0, 0);
    }
  }
  for (const e of fx.filter((e) => e.target === 'layer')) applyEffect(out, e, frame, pad, fps, l.id, start);
  if (!key || w * h * 4 > effectCacheBudget / 4) return out;
  const keep = makeCanvas(w, h);
  keep.getContext('2d')!.drawImage(out, 0, 0);
  cache.set(key, keep);
  cacheBytes += w * h * 4;
  trim();
  return keep;
}

/** How effects show while you work: Full, Fast (half size) or Off. Exports always render in full. */
export let fxPreview: 'full' | 'fast' | 'off' = 'full';
export function setFxPreview(q: 'full' | 'fast' | 'off'): void {
  fxPreview = q;
}
/** True while the timeline plays: Full preview then works at half size too, so playback keeps up. */
let fxPlaying = false;
export function setFxPlaying(on: boolean): void {
  fxPlaying = on;
}
/** The size effects work at while you work (1 = full); exports always use 1. */
export function fxPreviewScale(): number {
  return fxPreview === 'fast' || fxPlaying ? 0.5 : 1;
}

/** An effect with its pixel-sized settings shrunk by `s` (for a page drawn at that scale). */
function scaled(e: LayerEffect, s: number): LayerEffect {
  if (s === 1) return e;
  const d = effectDef(e.type), px = (u: string) => u.trim() === 'px';
  const out: LayerEffect = { ...e, params: { ...e.params } };
  if (px(d.amountUnit)) out.amount = e.amount * s;
  if (px(d.sizeUnit)) out.size = e.size * s;
  for (const x of d.extras ?? []) if (x.kind === 'range' && px(x.unit)) out.params![x.key] = Number(param<number>(e, x.key)) * s;
  return out;
}

function applyEffect(c: HTMLCanvasElement, e: LayerEffect, frame: number, pad = 0, fps = 24, layerId = '', start = 0): void {
  const tick = effectTick(e, frame);
  if (e.type === 'boil') displace(c, e, tick, 1);
  else if (e.type === 'roughen') roughen(c, e, tick);
  else if (e.type === 'turbulence') displace(c, e, tick, 3);
  else if (e.type === 'grain') grain(c, e, tick);
  else if (e.type === 'blur') blurLayer(c, e);
  else if (e.type === 'texture') texture(c, e);
  else if (e.type === 'dither') dither(c, e, pad, frame);
  else if (e.type === 'shadow') dropShadow(c, e);
  else if (e.type === 'glow') glow(c, e);
  else if (e.type === 'dirblur') directionalBlur(c, e);
  else if (e.type === 'radialblur') radialBlur(c, e, pad);
  else if (e.type === 'posterize') perPixel(c, posterizer(e));
  else if (e.type === 'threshold') perPixel(c, thresholder(e));
  else if (e.type === 'mosaic') mosaic(c, e, pad);
  else if (e.type === 'edges') findEdges(c, e);
  else if (e.type === 'twirl') twirl(c, e, pad);
  else if (e.type === 'mirror') mirror(c, e, pad);
  else if (e.type === 'offset') offset(c, e, pad);
  else if (e.type === 'fringe') fringe(c, e);
  else if (e.type === 'tv') retroTv(c, e, tick);
  else if (e.type === 'vignette') vignette(c, e, pad);
  else if (e.type === 'wave') waveWarp(c, e, pad, (tick * Math.max(1, Math.round(e.hold))) / fps);
  else if (e.type === 'fill') fillEffect(c, e);
  else if (e.type === 'outline') outlineEffect(c, e, frame, fps, pad);
  else if (e.type === 'blinds') blindsEffect(c, e, pad);
  else if (e.type === 'glitch') glitchEffect(c, e, tick);
  else if (e.type === 'rgbsplit') rgbSplitEffect(c, e);
  else if (e.type === 'shake') shakeEffect(c, e, tick, pad);
  else if (e.type === 'longshadow') longShadowEffect(c, e);
  else if (e.type === 'duotone') duotoneEffect(c, e);
  else if (e.type === 'wipe') wipeEffect(c, e, pad);
  else if (e.type === 'halftone') halftoneEffect(c, e);
  else if (e.type === 'gradient') gradientEffect(c, e, pad);
  else if (e.type === 'starglow') starglowEffect(c, e);
  else if (e.type === 'spotblur') spotBlurEffect(c, e);
  else if (e.type === 'kaleido') kaleidoEffect(c, e, frame, fps, pad, (cv, from) => warp(cv, from));
  else if (e.type === 'soundwave') soundwaveEffect(c, e, frame, fps, pad, layerId, blurCanvas);
  else if (e.type === 'timecode') timecodeEffect(c, e, param<string>(e, 'from') === 'layer' ? frame : frame + start, fps, pad);
}

/** Change every painted pixel's colour in place (straight RGBA; alpha kept). */
function perPixel(c: HTMLCanvasElement, f: (px: Uint8ClampedArray, i: number) => void): void {
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) f(d, i);
  g.putImageData(img, 0, 0);
}

/** Posterize: each channel snapped to Levels evenly spaced values. */
function posterizer(e: LayerEffect): (d: Uint8ClampedArray, i: number) => void {
  const n = Math.max(2, Math.round(e.amount)) - 1;
  const mix = Math.max(0, Math.min(1, Number(param<number>(e, 'mix')) / 100));
  return (d, i) => { for (let k = 0; k < 3; k++) { const flat = Math.round((Math.round((d[i + k]! / 255) * n) / n) * 255); d[i + k] = Math.round(d[i + k]! + (flat - d[i + k]!) * mix); } };
}

/** Threshold: brightness at or over Level is white, under it black. */
function thresholder(e: LayerEffect): (d: Uint8ClampedArray, i: number) => void {
  const [dr, dg, db] = rgbOf(param<string>(e, 'dark')), [lr, lg, lb] = rgbOf(param<string>(e, 'light'));
  const band = (Number(param<number>(e, 'softness')) / 100) * 128;
  return (d, i) => {
    const l = 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
    // a soft edge blends across the Level instead of cutting at it
    const v = band > 0 ? Math.min(1, Math.max(0, (l - e.amount) / (2 * band) + 0.5)) : l >= e.amount ? 1 : 0;
    d[i] = dr + (lr - dr) * v; d[i + 1] = dg + (lg - dg) * v; d[i + 2] = db + (lb - db) * v;
  };
}

/** #rrggbb as [r, g, b] (black when it is not a colour). */
function rgbOf(h: string): [number, number, number] {
  const v = /^#([0-9a-f]{6})$/i.exec(h)?.[1] ?? '000000';
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

/** Mosaic: the page in Blocks across × Blocks down, each block one colour (its average, or its middle pixel when sharp). */
function mosaic(c: HTMLCanvasElement, e: LayerEffect, pad: number): void {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const bw = Math.max(1, (w - 2 * pad) / Math.max(1, Math.round(e.amount))), bh = Math.max(1, (h - 2 * pad) / Math.max(1, Math.round(e.size)));
  const sharp = param<boolean>(e, 'sharp'), hard = param<boolean>(e, 'hard');
  for (let by = pad - Math.ceil(pad / bh) * bh; by < h; by += bh) {
    for (let bx = pad - Math.ceil(pad / bw) * bw; bx < w; bx += bw) {
      const x0 = Math.max(0, Math.round(bx)), y0 = Math.max(0, Math.round(by)), x1 = Math.min(w, Math.round(bx + bw)), y1 = Math.min(h, Math.round(by + bh));
      if (x1 <= x0 || y1 <= y0) continue;
      let r = 0, gg = 0, b = 0, a = 0, n = 0;
      if (sharp) {
        const j = ((Math.min(h - 1, Math.floor((y0 + y1) / 2)) * w) + Math.min(w - 1, Math.floor((x0 + x1) / 2))) * 4;
        r = d[j]!; gg = d[j + 1]!; b = d[j + 2]!; a = d[j + 3]!;
      } else {
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const j = (y * w + x) * 4, al = d[j + 3]!;
          r += d[j]! * al; gg += d[j + 1]! * al; b += d[j + 2]! * al; a += al; n++;
        }
        if (a) { r /= a; gg /= a; b /= a; }
        a /= n;
      }
      // Hard edges: a block is solid or empty, so the outline turns into blocks too
      if (hard) a = a >= 128 ? 255 : 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const j = (y * w + x) * 4;
        d[j] = r; d[j + 1] = gg; d[j + 2] = b; d[j + 3] = a;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

/** Find edges: dark outlines on white where the picture changes (Invert: light lines on black), mixed with the original. */
function findEdges(c: HTMLCanvasElement, e: LayerEffect): void {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h), d = img.data;
  // the picture over white, so the outline of the art counts as an edge too
  const lum = new Float32Array(w * h);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const a = d[i + 3]! / 255;
    lum[p] = (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) * a + 255 * (1 - a);
  }
  const inv = param<boolean>(e, 'invert'), mix = e.amount / 100, clear = param<boolean>(e, 'clear');
  const k = Math.max(1, Math.round(Number(param<number>(e, 'width')) || 1));
  const line = rgbOf(param<string>(e, 'color')), paper = rgbOf(param<string>(e, 'bg'));
  // Swap exchanges the two, so the defaults keep the old look (dark lines on white; white on black)
  const A = inv ? line : paper, B = inv ? paper : line;
  const at = (x: number, y: number) => lum[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!d[i + 3]) continue;
      const gx = at(x + k, y - k) + 2 * at(x + k, y) + at(x + k, y + k) - at(x - k, y - k) - 2 * at(x - k, y) - at(x - k, y + k);
      const gy = at(x - k, y + k) + 2 * at(x, y + k) + at(x + k, y + k) - at(x - k, y - k) - 2 * at(x, y - k) - at(x + k, y - k);
      const m = Math.min(255, Math.hypot(gx, gy) / 4) / 255;
      if (clear) {
        // lines only: the line colour, as strong as the edge; nothing where there is no edge
        for (let j = 0; j < 3; j++) d[i + j] = line[j]! * (1 - mix) + d[i + j]! * mix;
        d[i + 3] = Math.round(d[i + 3]! * (m * (1 - mix) + mix));
        continue;
      }
      for (let j = 0; j < 3; j++) d[i + j] = (A[j]! + (B[j]! - A[j]!) * m) * (1 - mix) + d[i + j]! * mix;
    }
  }
  g.putImageData(img, 0, 0);
}

/** Where a pixel comes from: `from(x, y, to)` writes the source position into to[0], to[1]. */
type Mapping = (x: number, y: number, to: Float64Array) => void;

/** Colour premultiplied by alpha (so resampling does not darken edges), from `src`. */
function premultiplied(src: Uint8ClampedArray): Float32Array {
  const pm = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3]!;
    if (!a) continue;
    const k = a / 255;
    pm[i] = src[i]! * k; pm[i + 1] = src[i + 1]! * k; pm[i + 2] = src[i + 2]! * k; pm[i + 3] = a;
  }
  return pm;
}

/**
 * Resample `c` through `from` (where each pixel comes from), bilinear on premultiplied colour. When
 * no pixel moves further than `reach`, only the paint's neighbourhood is worked on.
 */
function warp(c: HTMLCanvasElement, from: Mapping, reach = Infinity): void {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h);
  const box = Number.isFinite(reach) ? paintedBox(new Uint32Array(img.data.buffer), w, h, Math.ceil(reach) + 2) : { x0: 0, y0: 0, x1: w - 1, y1: h - 1 };
  if (!box) return;
  const pm = premultiplied(img.data);
  const out = new Uint8ClampedArray(pm.length), to = new Float64Array(2);
  // this runs for every pixel: no arrays or closures inside the loop
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      from(x, y, to);
      const sx = to[0]!, sy = to[1]!;
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      if (x0 < -1 || y0 < -1 || x0 >= w || y0 >= h) continue;
      const tx = sx - x0, ty = sy - y0;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      let r = 0, gg = 0, b = 0, a = 0;
      const inX0 = x0 >= 0, inX1 = x0 + 1 < w;
      if (y0 >= 0) {
        const row = y0 * w;
        if (inX0) { const j = (row + x0) * 4; r += pm[j]! * w00; gg += pm[j + 1]! * w00; b += pm[j + 2]! * w00; a += pm[j + 3]! * w00; }
        if (inX1) { const j = (row + x0 + 1) * 4; r += pm[j]! * w10; gg += pm[j + 1]! * w10; b += pm[j + 2]! * w10; a += pm[j + 3]! * w10; }
      }
      if (y0 + 1 < h) {
        const row = (y0 + 1) * w;
        if (inX0) { const j = (row + x0) * 4; r += pm[j]! * w01; gg += pm[j + 1]! * w01; b += pm[j + 2]! * w01; a += pm[j + 3]! * w01; }
        if (inX1) { const j = (row + x0 + 1) * 4; r += pm[j]! * w11; gg += pm[j + 1]! * w11; b += pm[j + 2]! * w11; a += pm[j + 3]! * w11; }
      }
      if (a <= 0) continue;
      const i = (y * w + x) * 4, k = 255 / a;
      out[i] = r * k; out[i + 1] = gg * k; out[i + 2] = b * k; out[i + 3] = a;
    }
  }
  g.putImageData(new ImageData(out, w, h), 0, 0);
}

/** A centre given in % of the page, on the padded canvas. */
const centre = (c: HTMLCanvasElement, e: LayerEffect, pad: number): [number, number] => [pad + ((c.width - 2 * pad) * param<number>(e, 'cx')) / 100, pad + ((c.height - 2 * pad) * param<number>(e, 'cy')) / 100];

/** Twirl: turns the picture by Angle at the centre, less and less out to Radius (% of the page's half-size). */
function twirl(c: HTMLCanvasElement, e: LayerEffect, pad: number): void {
  if (!e.amount) return;
  const [cx, cy] = centre(c, e, pad), R = (Math.min(c.width, c.height) - 2 * pad) * 0.5 * (e.size / 50), turn = (e.amount * Math.PI) / 180;
  warp(c, (x, y, to) => {
    const dx = x - cx, dy = y - cy, r = Math.sqrt(dx * dx + dy * dy);
    if (r >= R) { to[0] = x; to[1] = y; return; }
    const t = turn * (1 - r / R) ** 2, cs = Math.cos(-t), sn = Math.sin(-t);
    to[0] = cx + dx * cs - dy * sn; to[1] = cy + dx * sn + dy * cs;
  });
}

/** Mirror: a line through the centre at Angle; the side the line faces is replaced by the reflection of the other. */
function mirror(c: HTMLCanvasElement, e: LayerEffect, pad: number): void {
  const [cx, cy] = centre(c, e, pad), a = (e.amount * Math.PI) / 180, nx = Math.cos(a), ny = Math.sin(a);
  warp(c, (x, y, to) => {
    const s = Math.max(0, (x - cx) * nx + (y - cy) * ny);
    to[0] = x - 2 * s * nx; to[1] = y - 2 * s * ny;
  });
}

/** Offset: slide the page so Shift across/down lands in the middle, wrapping round the edges. */
function offset(c: HTMLCanvasElement, e: LayerEffect, pad: number): void {
  const w = c.width - 2 * pad, h = c.height - 2 * pad;
  const dx = ((param<number>(e, 'x') - 50) / 100) * w, dy = ((param<number>(e, 'y') - 50) / 100) * h;
  if (!dx && !dy) return;
  const mix = e.amount / 100;
  const before = mix > 0 ? canvasFor('offsetMix', c.width, c.height) : null;
  before?.getContext('2d')!.drawImage(c, 0, 0);
  // wrap inside the page (not the pad)
  warp(c, (x, y, to) => { to[0] = pad + ((((x - pad + dx) % w) + w) % w); to[1] = pad + ((((y - pad + dy) % h) + h) % h); });
  if (before) {
    const g = c.getContext('2d')!;
    g.save();
    g.globalAlpha = mix;
    g.drawImage(before, 0, 0);
    g.restore();
  }
}

/** Wave warp: waves of Height and Width travel along Direction at Speed (waves a second), pushing the picture sideways. */
function waveWarp(c: HTMLCanvasElement, e: LayerEffect, pad: number, seconds: number): void {
  const H = e.amount, W = Math.max(1, e.size);
  if (!H) return;
  const a = (param<number>(e, 'angle') * Math.PI) / 180, tx = Math.sin(a), ty = -Math.cos(a), nx = -ty, ny = tx;
  const phase = param<number>(e, 'phase') / 360 + param<number>(e, 'speed') * seconds, shape = param<string>(e, 'shape');
  const wave = (u: number) => {
    const f = u - Math.floor(u);
    if (shape === 'triangle') return 1 - 4 * Math.abs(f - 0.5);
    if (shape === 'square') return f < 0.5 ? 1 : -1;
    if (shape === 'saw') return 2 * f - 1;
    return Math.sin(2 * Math.PI * f);
  };
  const pin = param<boolean>(e, 'pin'), pw = c.width - 2 * pad, ph = c.height - 2 * pad, edge = Math.min(pw, ph) * 0.15;
  warp(c, (x, y, to) => {
    let k = H * wave((x * tx + y * ty) / W - phase);
    if (pin) k *= Math.min(1, Math.max(0, Math.min(x - pad, y - pad, pad + pw - x, pad + ph - y) / edge));
    to[0] = x - nx * k; to[1] = y - ny * k;
  }, Math.abs(H));
}

/** A copy of `c` in one colour (its alpha kept), on a scratch canvas. */
function silhouette(c: HTMLCanvasElement, tag: string, colour: string): HTMLCanvasElement {
  const s = canvasFor(tag, c.width, c.height), g = s.getContext('2d')!;
  g.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = colour;
  g.fillRect(0, 0, s.width, s.height);
  g.globalCompositeOperation = 'source-over';
  return s;
}

export function blurCanvas(c: HTMLCanvasElement, radius: number): void {
  if (radius < 1) return;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, c.width, c.height);
  blurPainted(img.data, c.width, c.height, radius);
  g.putImageData(img, 0, 0);
}

/**
 * Blur `d` (w × h, in place) only around the paint: the blur reaches at most three boxes from it,
 * and everything further out stays empty, so the result is the same as blurring the whole page.
 */
function blurPainted(d: Uint8ClampedArray, w: number, h: number, radius: number): void {
  const r = Math.round(radius);
  if (r < 1) return;
  const reach = 3 * Math.max(1, Math.round(r / 1.7)) + 1;
  const box = paintedBox(new Uint32Array(d.buffer, d.byteOffset, w * h), w, h, reach);
  if (!box) return;
  const bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
  if (bw === w && bh === h) { applyBlur(d, d, w, h, radius); return; }
  const part = new Uint8ClampedArray(bw * bh * 4);
  for (let y = 0; y < bh; y++) part.set(d.subarray(((box.y0 + y) * w + box.x0) * 4, ((box.y0 + y) * w + box.x1 + 1) * 4), y * bw * 4);
  applyBlur(part, part, bw, bh, radius);
  for (let y = 0; y < bh; y++) d.set(part.subarray(y * bw * 4, (y + 1) * bw * 4), ((box.y0 + y) * w + box.x0) * 4);
}

/**
 * Drop shadow: the art's silhouette in the shadow colour, moved
 * `amount` px towards Direction (0° = up, 135° = down-right), softened by Softness, behind the art.
 */
function dropShadow(c: HTMLCanvasElement, e: LayerEffect): void {
  const a = (param<number>(e, 'angle') * Math.PI) / 180, dist = e.amount;
  const sh = silhouette(c, 'shadow', param<string>(e, 'color'));
  blurCanvas(sh, e.size / 2);
  const g = c.getContext('2d')!;
  g.save();
  if (param<boolean>(e, 'only')) g.clearRect(0, 0, c.width, c.height);
  else g.globalCompositeOperation = 'destination-over';
  g.globalAlpha = param<number>(e, 'opacity') / 100;
  g.drawImage(sh, Math.sin(a) * dist, -Math.cos(a) * dist);
  g.restore();
}

/**
 * Glow: the parts brighter than Threshold (brightness × coverage), blurred by Radius, made
 * stronger by Intensity and added to the picture (original on top, behind, or glow only).
 */
function glow(c: HTMLCanvasElement, e: LayerEffect): void {
  const w = c.width, h = c.height;
  const src = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
  const bright = canvasFor('glow', w, h), bg = bright.getContext('2d', { willReadFrequently: true })!;
  const img = bg.createImageData(w, h), s = src.data, d = img.data;
  const t = param<number>(e, 'threshold') / 100, knee = 0.1, gain = param<number>(e, 'intensity');
  const tint = Math.max(0, Math.min(1, Number(param<number>(e, 'tint')) / 100)), [tr, tg, tb] = rgbOf(param<string>(e, 'tintColor'));
  for (let i = 0; i < s.length; i += 4) {
    const a = s[i + 3]! / 255;
    if (!a) continue;
    // brightness as the brightest channel (HSV value): a vivid red or blue glows, not only near-white
    const lum = Math.max(s[i]!, s[i + 1]!, s[i + 2]!) / 255;
    // a soft knee so the edge of the glowing area does not band
    const k = Math.min(1, Math.max(0, (lum - t + knee) / (2 * knee)));
    if (!k) continue;
    d[i] = s[i]! + (tr - s[i]!) * tint; d[i + 1] = s[i + 1]! + (tg - s[i + 1]!) * tint; d[i + 2] = s[i + 2]! + (tb - s[i + 2]!) * tint; d[i + 3] = Math.round(s[i + 3]! * k);
  }
  blurPainted(d, w, h, e.amount);
  if (gain !== 1) for (let i = 3; i < d.length; i += 4) d[i] = Math.min(255, d[i]! * gain);
  bg.putImageData(img, 0, 0);
  const g = c.getContext('2d')!, mode = param<string>(e, 'composite');
  g.save();
  if (mode === 'none') {
    g.clearRect(0, 0, w, h);
    g.drawImage(bright, 0, 0);
  } else if (mode === 'behind') {
    g.globalCompositeOperation = 'lighter';
    g.drawImage(bright, 0, 0);
  } else {
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(bright, 0, 0);
  }
  g.restore();
}

/**
 * Average premultiplied samples at `n` positions per pixel (nearest pixel), into `c`. `at(x, y, k, to)`
 * writes sample k's position. Only pixels within `reach` of the paint can pick any up, so the rest
 * of the page is skipped (leave it out when samples can come from anywhere).
 */
function smear(c: HTMLCanvasElement, at: (x: number, y: number, k: number, to: Float64Array) => void, n: number, reach = Infinity): void {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h);
  const box = paintedBox(new Uint32Array(img.data.buffer), w, h, Number.isFinite(reach) ? Math.ceil(reach) + 1 : Math.max(w, h));
  if (!box) return;
  const pm = premultiplied(img.data);
  const out = new Uint8ClampedArray(pm.length), to = new Float64Array(2);
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      let r = 0, gg = 0, b = 0, a = 0;
      for (let k = 0; k < n; k++) {
        at(x, y, k, to);
        const X = Math.round(to[0]!), Y = Math.round(to[1]!);
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = (Y * w + X) * 4, al = pm[j + 3]!;
        if (!al) continue;
        r += pm[j]!; gg += pm[j + 1]!; b += pm[j + 2]!; a += al;
      }
      if (!a) continue;
      // back to straight colour (alpha is the average coverage)
      const i = (y * w + x) * 4, k = 255 / a;
      out[i] = r * k; out[i + 1] = gg * k; out[i + 2] = b * k; out[i + 3] = a / n;
    }
  }
  g.putImageData(new ImageData(out, w, h), 0, 0);
}

/** Directional blur: each pixel averages the picture along Direction over Length. */
function directionalBlur(c: HTMLCanvasElement, e: LayerEffect): void {
  const len = e.amount;
  if (len < 1) return;
  const a = (param<number>(e, 'angle') * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
  const n = Math.min(48, Math.max(2, Math.ceil(len)));
  const ox = new Float64Array(n), oy = new Float64Array(n);
  for (let k = 0; k < n; k++) { const t = (k / (n - 1) - 0.5) * len; ox[k] = dx * t; oy[k] = dy * t; }
  smear(c, (x, y, k, to) => { to[0] = x + ox[k]!; to[1] = y + oy[k]!; }, n, len / 2);
}

/** Radial blur: spin around the centre (Amount = degrees) or zoom out from it (Amount = % of the distance). */
function radialBlur(c: HTMLCanvasElement, e: LayerEffect, pad: number): void {
  const amt = e.amount;
  if (amt <= 0) return;
  const cx = pad + ((c.width - 2 * pad) * param<number>(e, 'cx')) / 100, cy = pad + ((c.height - 2 * pad) * param<number>(e, 'cy')) / 100;
  const n = 24;
  if (param<string>(e, 'mode') === 'zoom') {
    const sc = new Float64Array(n);
    for (let k = 0; k < n; k++) sc[k] = 1 - (amt / 100) * 0.5 * (k / (n - 1));
    smear(c, (x, y, k, to) => { to[0] = cx + (x - cx) * sc[k]!; to[1] = cy + (y - cy) * sc[k]!; }, n);
    return;
  }
  const span = (amt * Math.PI) / 180;
  const cos = new Float64Array(n), sin = new Float64Array(n);
  for (let k = 0; k < n; k++) { const t = (k / (n - 1) - 0.5) * span; cos[k] = Math.cos(t); sin[k] = Math.sin(t); }
  smear(c, (x, y, k, to) => { const ox = x - cx, oy = y - cy; to[0] = cx + ox * cos[k]! - oy * sin[k]!; to[1] = cy + ox * sin[k]! + oy * cos[k]!; }, n);
}

/**
 * Dither: the picture is cut into `size`-pixel cells (the chunky retro pixel), each cell takes the
 * average colour of what is in it, and the cells are dithered to the palette. Alpha stays smooth.
 */
function dither(c: HTMLCanvasElement, e: LayerEffect, pad: number, frame: number): void {
  const w = c.width, h = c.height;
  const p = Math.max(1, Math.round(e.size));
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h);
  const src = new Uint32Array(img.data.buffer);
  const box = paintedBox(src, w, h, 0);
  if (!box) return;
  // cells line up with the page (not with the drawing), so the pattern does not swim when it moves
  const anchored = param<boolean>(e, 'pageAnchor') && !!ORDERED[e.method ?? 'bayer4'];
  const offset = anchored ? Math.round(pad) : 0;
  const cx0 = Math.floor((box.x0 - offset) / p), cy0 = Math.floor((box.y0 - offset) / p);
  const cw = Math.floor((box.x1 - offset) / p) - cx0 + 1, ch = Math.floor((box.y1 - offset) / p) - cy0 + 1;
  const cells = new Uint8ClampedArray(cw * ch * 4);
  const d = img.data;
  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < cw; cx++) {
      let r = 0, gg = 0, b = 0, a = 0, n = 0;
      const xs = (cx0 + cx) * p + offset, ys = (cy0 + cy) * p + offset;
      for (let y = Math.max(0, ys); y < Math.min(h, ys + p); y++) {
        for (let x = Math.max(0, xs); x < Math.min(w, xs + p); x++) {
          const i = (y * w + x) * 4;
          const al = d[i + 3]!;
          r += d[i]! * al; gg += d[i + 1]! * al; b += d[i + 2]! * al; a += al; n++;
        }
      }
      const o = (cy * cw + cx) * 4;
      if (a > 0) { cells[o] = r / a; cells[o + 1] = gg / a; cells[o + 2] = b / a; cells[o + 3] = Math.max(1, Math.round(a / n)); }
    }
  }
  const pulse = param<string>(e, 'motion') === 'pulse' ? ditherPulse(frame, Number(param(e, 'cycle')), Number(param(e, 'motionAmount')) * 2.55) : 0;
  ditherPixels(cells, cw, ch, { customColors: e.customColors, threshold: Number(param(e, 'threshold')) * 2.55 + pulse, patternStrength: Number(param(e, 'patternStrength')) / 100, patternScale: Number(param(e, 'patternScale')), origin: anchored ? [cx0, cy0] : undefined, palette: e.palette ?? 'pico8', method: e.method ?? 'bayer4', gray: e.gray, strength: e.amount / 100, bias: [param<number>(e, 'tr') * 1.28, param<number>(e, 'tg') * 1.28, param<number>(e, 'tb') * 1.28] });
  // paint the cells back as blocks, keeping each pixel's own alpha so edges stay smooth; with Hard
  // edges a block is all paint (at least half covered) or none, so the outline is pixelated too
  const hard = param<boolean>(e, 'hard');
  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < cw; cx++) {
      const o = (cy * cw + cx) * 4;
      if (!cells[o + 3]) continue;
      const solid = cells[o + 3]! >= 128;
      const xs = (cx0 + cx) * p + offset, ys = (cy0 + cy) * p + offset;
      for (let y = Math.max(0, ys); y < Math.min(h, ys + p); y++) {
        for (let x = Math.max(0, xs); x < Math.min(w, xs + p); x++) {
          const i = (y * w + x) * 4;
          if (hard) { d[i] = cells[o]!; d[i + 1] = cells[o + 1]!; d[i + 2] = cells[o + 2]!; d[i + 3] = solid ? 255 : 0; continue; }
          if (!d[i + 3]) continue;
          d[i] = cells[o]!; d[i + 1] = cells[o + 1]!; d[i + 2] = cells[o + 2]!;
        }
      }
    }
  }
  g.putImageData(img, 0, 0);
}

/** The area that holds paint, padded: what a displacing effect needs to work on. */
function paintedBox(src: Uint32Array, w: number, h: number, pad: number): { x0: number; y0: number; x1: number; y1: number } | null {
  let y0 = 0, y1 = h - 1;
  const rowEmpty = (y: number) => { const r = y * w; for (let x = 0; x < w; x++) if (src[r + x]! >>> 24) return false; return true; };
  while (y0 < h && rowEmpty(y0)) y0++;
  if (y0 >= h) return null;
  while (y1 > y0 && rowEmpty(y1)) y1--;
  const colEmpty = (x: number) => { for (let y = y0; y <= y1; y++) if (src[y * w + x]! >>> 24) return false; return true; };
  let x0 = 0, x1 = w - 1;
  while (x0 < w && colEmpty(x0)) x0++;
  while (x1 > x0 && colEmpty(x1)) x1--;
  return { x0: Math.max(0, x0 - pad), y0: Math.max(0, y0 - pad), x1: Math.min(w - 1, x1 + pad), y1: Math.min(h - 1, y1 + pad) };
}

/**
 * Displacement: every pixel moves along smooth random fields (value noise for x and y), a new
 * field every `hold` frames. One octave is line boil; three (each half the size and amplitude)
 * make turbulence. Only the drawn area (padded by the amount) is worked on.
 */
function displace(c: HTMLCanvasElement, e: LayerEffect, tick: number, octaves: number): void {
  const amount = e.amount;
  if (amount <= 0) return;
  const w = c.width, h = c.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h);
  const src = new Uint32Array(img.data.buffer);
  const box = paintedBox(src, w, h, Math.ceil(amount) + 1);
  if (!box) return;
  const { x0, y0, x1, y1 } = box;
  const seed = (e.seed ^ Math.imul(tick + 1, 0x9e3779b1)) >>> 0;
  const way = param<string>(e, 'direction'), kx = way === 'vertical' ? 0 : 1, ky = way === 'horizontal' ? 0 : 1;
  // the octaves' amplitudes add up to 1, so a pixel never moves further than `amount`
  let norm = 0;
  for (let o = 0; o < octaves; o++) norm += 0.5 ** o;
  const oct: { size: number; gw: number; gx: Float32Array; gy: Float32Array; cx: Int32Array; wx: Float32Array; amp: number }[] = [];
  for (let o = 0; o < octaves; o++) {
    const size = Math.max(2, e.size / 2 ** o);
    const gw = Math.ceil(w / size) + 2, gh = Math.ceil(h / size) + 2;
    const gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
    for (let i = 0; i < gx.length; i++) { gx[i] = hash01(seed, i, 1 + 2 * o) * 2 - 1; gy[i] = hash01(seed, i, 2 + 2 * o) * 2 - 1; }
    // smoothstep weights per column, computed once
    const cx = new Int32Array(x1 - x0 + 1), wx = new Float32Array(x1 - x0 + 1);
    for (let x = x0; x <= x1; x++) { const f = x / size; const i = Math.floor(f); const t = f - i; cx[x - x0] = i; wx[x - x0] = t * t * (3 - 2 * t); }
    oct.push({ size, gw, gx, gy, cx, wx, amp: 0.5 ** o / norm });
  }
  // only the worked area is written back
  const ow = x1 - x0 + 1, oh = y1 - y0 + 1;
  const outImg = g.createImageData(ow, oh);
  const out = new Uint32Array(outImg.data.buffer);
  const rowJ = new Int32Array(octaves), rowS = new Float32Array(octaves);
  for (let y = y0; y <= y1; y++) {
    for (let o = 0; o < octaves; o++) {
      const fy = y / oct[o]!.size; const j = Math.floor(fy); const ty = fy - j;
      rowJ[o] = j; rowS[o] = ty * ty * (3 - 2 * ty);
    }
    for (let x = x0; x <= x1; x++) {
      let dx = 0, dy = 0;
      for (let o = 0; o < octaves; o++) {
        const q = oct[o]!;
        const i = q.cx[x - x0]!, sx = q.wx[x - x0]!, sy = rowS[o]!;
        const a = rowJ[o]! * q.gw + i, b = a + q.gw;
        dx += q.amp * ((q.gx[a]! * (1 - sx) + q.gx[a + 1]! * sx) * (1 - sy) + (q.gx[b]! * (1 - sx) + q.gx[b + 1]! * sx) * sy);
        dy += q.amp * ((q.gy[a]! * (1 - sx) + q.gy[a + 1]! * sx) * (1 - sy) + (q.gy[b]! * (1 - sx) + q.gy[b + 1]! * sx) * sy);
      }
      const sxp = Math.round(x + dx * amount * kx), syp = Math.round(y + dy * amount * ky);
      if (sxp < 0 || syp < 0 || sxp >= w || syp >= h) continue;
      out[(y - y0) * ow + (x - x0)] = src[syp * w + sxp]!;
    }
  }
  // outside the worked area stays as it was (it is empty)
  g.putImageData(outImg, x0, y0);
}

/**
 * Roughen edges: the layer's alpha is pulled in and out by a seeded noise field, so the rim
 * crumbles and wobbles like dry ink or a photocopy. Only alpha moves: colour never smears, thin ink
 * keeps its colour, and nothing is added outside the artwork.
 */
function roughen(c: HTMLCanvasElement, e: LayerEffect, tick: number): void {
  const amount = e.amount;
  if (amount <= 0) return;
  const w = c.width, h = c.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h);
  const px = new Uint32Array(img.data.buffer);
  // the box that holds paint
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    const r = y * w;
    for (let x = 0; x < w; x++) {
      if (px[r + x]! >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) return;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const alpha = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) alpha[y * bw + x] = (px[(y + y0) * w + x + x0]! >>> 24) / 255;
  }
  // how much paint is around each pixel (a box of the roughness radius): thin lines have little,
  // so they roughen less instead of breaking apart; rims of thick strokes and shapes get the full amount
  const local = boxMean(alpha, bw, bh, Math.max(1, Math.ceil(amount)));
  // a seeded noise field, two octaves, a new pattern every `hold` frames
  const seed = (e.seed ^ Math.imul(tick + 1, 0x9e3779b1)) >>> 0;
  const base = Math.max(4, e.size);
  const octaves = 2;
  let norm = 0;
  for (let o = 0; o < octaves; o++) norm += 0.5 ** o;
  const oct: { size: number; gw: number; gx: Float32Array; gy: Float32Array; amp: number }[] = [];
  for (let o = 0; o < octaves; o++) {
    const size = Math.max(2, base / 2 ** o);
    const gw = Math.ceil(bw / size) + 2, gh = Math.ceil(bh / size) + 2;
    const gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
    for (let i = 0; i < gx.length; i++) { gx[i] = hash01(seed, i, 1 + 2 * o) * 2 - 1; gy[i] = hash01(seed, i, 2 + 2 * o) * 2 - 1; }
    oct.push({ size, gw, gx, gy, amp: 0.5 ** o / norm });
  }
  const offset = (x: number, y: number): [number, number] => {
    let dx = 0, dy = 0;
    for (const q of oct) {
      const fx = x / q.size, fy = y / q.size;
      const i = Math.floor(fx), j = Math.floor(fy);
      const tx = fx - i, ty = fy - j;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = j * q.gw + i, b = a + q.gw;
      dx += q.amp * ((q.gx[a]! * (1 - sx) + q.gx[a + 1]! * sx) * (1 - sy) + (q.gx[b]! * (1 - sx) + q.gx[b + 1]! * sx) * sy);
      dy += q.amp * ((q.gy[a]! * (1 - sx) + q.gy[a + 1]! * sx) * (1 - sy) + (q.gy[b]! * (1 - sx) + q.gy[b + 1]! * sx) * sy);
    }
    return [dx, dy];
  };
  // the alpha where the noise points (bilinear; past the artwork there is nothing to keep)
  const alphaAt = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x > bw - 1 || y > bh - 1) return 0;
    const cx = Math.min(bw - 1, Math.max(0, x)), cy = Math.min(bh - 1, Math.max(0, y));
    const i = Math.floor(cx), j = Math.floor(cy);
    const tx = cx - i, ty = cy - j;
    const i1 = Math.min(bw - 1, i + 1), j1 = Math.min(bh - 1, j + 1);
    const top = alpha[j * bw + i]! * (1 - tx) + alpha[j * bw + i1]! * tx;
    const bot = alpha[j1 * bw + i]! * (1 - tx) + alpha[j1 * bw + i1]! * tx;
    return top * (1 - ty) + bot * ty;
  };
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const v = px[(y + y0) * w + x + x0]!;
      const al = v >>> 24;
      if (!al) continue;
      const [dx, dy] = offset(x, y);
      const k = Math.min(1, local[y * bw + x]! / 0.5) ** 2, amt = amount * k;
      // outward pulls erase, inward pulls thicken: the rim breaks up but never grows new paint
      const a = Math.round(al * alphaAt(x + dx * amt, y + dy * amt));
      if (a !== al) px[(y + y0) * w + x + x0] = ((v & 0x00ffffff) | (a << 24)) >>> 0;
    }
  }
  g.putImageData(img, 0, 0);
}

/** Mean of `v` over a (2r+1)² box at each cell (two separable passes; edges count as empty). */
function boxMean(v: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(v.length), out = new Float32Array(v.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x <= r; x++) if (x >= 0 && x < w) sum += v[y * w + x]!;
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / n;
      const add = x + r + 1, drop = x - r;
      if (add < w) sum += v[y * w + add]!;
      if (drop >= 0) sum -= v[y * w + drop]!;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) if (y >= 0 && y < h) sum += tmp[y * w + x]!;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / n;
      const add = y + r + 1, drop = y - r;
      if (add < h) sum += tmp[add * w + x]!;
      if (drop >= 0) sum -= tmp[drop * w + x]!;
    }
  }
  return out;
}

/** Gaussian blur of the whole layer (premultiplied, so soft edges keep their colour). */
function blurLayer(c: HTMLCanvasElement, e: LayerEffect): void {
  const radius = e.amount;
  if (radius < 1) return;
  const mix = Math.max(0, Math.min(1, Number(param<number>(e, 'mix')) / 100));
  if (mix <= 0) return;
  const way = param<string>(e, 'direction');
  const g = c.getContext('2d', { willReadFrequently: true })!;
  // with part of the blur, the picture before it is kept to blend back in
  const before = mix < 1 ? canvasFor('blurkeep', c.width, c.height) : null;
  before?.getContext('2d')!.drawImage(c, 0, 0);
  if (way === 'horizontal' || way === 'vertical') {
    // one way only: a straight smear, about as soft as a round blur of the same radius
    const len = radius * 2, n = Math.min(48, Math.max(2, Math.ceil(len)));
    const off = new Float64Array(n);
    for (let k = 0; k < n; k++) off[k] = (k / (n - 1) - 0.5) * len;
    smear(c, (x, y, k, to) => { to[0] = way === 'horizontal' ? x + off[k]! : x; to[1] = way === 'vertical' ? y + off[k]! : y; }, n, len / 2);
  } else {
    const img = g.getImageData(0, 0, c.width, c.height);
    blurPainted(img.data, c.width, c.height, radius);
    g.putImageData(img, 0, 0);
  }
  if (before) {
    // premultiplied blend: the old picture at 1 - mix plus the blurred one at mix
    const blurred = canvasFor('blurnew', c.width, c.height);
    blurred.getContext('2d')!.drawImage(c, 0, 0);
    const og = c.getContext('2d')!;
    og.save(); og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, c.width, c.height);
    og.globalAlpha = 1 - mix; og.drawImage(before, 0, 0);
    og.globalCompositeOperation = 'lighter'; og.globalAlpha = mix; og.drawImage(blurred, 0, 0);
    og.restore();
  }
}

/** Scale the alpha of every painted pixel by keep(x, y), 0..1. */
function eatAlpha(c: HTMLCanvasElement, keep: (x: number, y: number) => number): void {
  const w = c.width, h = c.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h);
  const px = new Uint32Array(img.data.buffer);
  for (let y = 0; y < h; y++) {
    const r = y * w;
    for (let x = 0; x < w; x++) {
      const v = px[r + x]!;
      const a = v >>> 24;
      if (!a) continue;
      px[r + x] = ((v & 0x00ffffff) | (Math.round(a * keep(x, y)) << 24)) >>> 0;
    }
  }
  g.putImageData(img, 0, 0);
}

/** Film grain: random specks (`size` px square) that eat into the paint; new specks each pattern. */
function grain(c: HTMLCanvasElement, e: LayerEffect, tick: number): void {
  const amt = e.amount / 100;
  if (amt <= 0) return;
  const size = Math.max(1, Math.round(e.size));
  const cols = Math.ceil(c.width / size) + 1;
  const seed = (e.seed ^ Math.imul(tick + 1, 0x9e3779b1)) >>> 0;
  if (param<string>(e, 'look') === 'speckle') {
    // light and dark specks: the paint's own colours pushed up or down (grey, or one push per colour)
    const mono = param<boolean>(e, 'mono'), w = c.width, h = c.height;
    const g = c.getContext('2d', { willReadFrequently: true })!, img = g.getImageData(0, 0, w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!d[i + 3]) continue;
      const cell = Math.floor(y / size) * cols + Math.floor(x / size);
      for (let j = 0; j < 3; j++) {
        const v = (hash01(seed, cell, mono ? 7 : 7 + j * 13) * 2 - 1) * amt * 128;
        d[i + j] = Math.min(255, Math.max(0, d[i + j]! + v));
      }
    }
    g.putImageData(img, 0, 0);
    return;
  }
  eatAlpha(c, (x, y) => 1 - amt * hash01(seed, Math.floor(y / size) * cols + Math.floor(x / size), 7));
}

// Paper tiles are made once per look: a periodic value-noise tile (256 px) repeats without seams.
const TILE = 256;
const tiles = new Map<string, Float32Array>();
const TILE_MASK = TILE - 1;
const soft = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const tileIndex = (x: number, y: number) => (y & TILE_MASK) * TILE + (x & TILE_MASK);

function rememberTile(key: string, tile: Float32Array): Float32Array {
  if (tiles.size >= 10) tiles.delete(tiles.keys().next().value!);
  tiles.set(key, tile);
  return tile;
}

function paperTile(size: number, seed: number, aspect = 1): Float32Array {
  const key = `${size}|${seed}|${aspect}`;
  const hit = tiles.get(key);
  if (hit) return hit;
  const t = new Float32Array(TILE * TILE);
  const octs = [1, 0.5, 0.25];
  const norm = octs.reduce((a, b) => a + b, 0);
  octs.forEach((amp, o) => {
    // whole cells per tile, so the noise repeats exactly at the tile's edge
    const width = Math.max(1, Math.round(TILE / (Math.max(2, size * aspect) / 2 ** o)));
    const height = Math.max(1, Math.round(TILE / (Math.max(2, size) / 2 ** o)));
    const lat = new Float32Array(width * height);
    for (let i = 0; i < lat.length; i++) lat[i] = hash01(seed, i, 11 + o);
    for (let y = 0; y < TILE; y++) {
      const fy = (y / TILE) * height; const j = Math.floor(fy); const ty = fy - j; const sy = ty * ty * (3 - 2 * ty);
      const j0 = (j % height) * width, j1 = ((j + 1) % height) * width;
      for (let x = 0; x < TILE; x++) {
        const fx = (x / TILE) * width; const i = Math.floor(fx); const tx = fx - i; const sx = tx * tx * (3 - 2 * tx);
        const i0 = i % width, i1 = (i + 1) % width;
        const v = (lat[j0 + i0]! * (1 - sx) + lat[j0 + i1]! * sx) * (1 - sy) + (lat[j1 + i0]! * (1 - sx) + lat[j1 + i1]! * sx) * sy;
        t[y * TILE + x] = t[y * TILE + x]! + (v * amp) / norm;
      }
    }
  });
  // noise bunches around the middle: spread it so the paper has real tooth
  for (let i = 0; i < t.length; i++) t[i] = Math.min(1, Math.max(0, 0.5 + (t[i]! - 0.5) * 2.4));
  return rememberTile(key, t);
}

/** Short, irregular pulp fibers on a wrapping tile. All marks are generated from the seed. */
function fiberTile(size: number, seed: number): Float32Array {
  const tile = new Float32Array(TILE * TILE);
  const length = Math.max(2, Math.min(28, size * 0.65));
  for (let i = 0; i < 420; i++) {
    const x = hash01(seed, i, 31) * TILE, y = hash01(seed, i, 32) * TILE;
    const angle = hash01(seed, i, 33) * 2 * Math.PI;
    const span = Math.ceil(length * (0.25 + 0.75 * hash01(seed, i, 34)));
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const weight = 0.35 + 0.6 * hash01(seed, i, 35);
    for (let j = 0; j <= span; j++) {
      const px = x + j * dx, py = y + j * dy + Math.sin(j * 0.55) * 0.65;
      const left = Math.floor(px), top = Math.floor(py);
      const strength = weight * Math.sin(Math.PI * (j + 1) / (span + 2));
      for (let iy = top; iy <= top + 1; iy++) for (let ix = left; ix <= left + 1; ix++) {
        const at = tileIndex(ix, iy);
        const coverage = (1 - Math.abs(px - ix)) * (1 - Math.abs(py - iy));
        tile[at] = Math.max(tile[at]!, coverage * strength);
      }
    }
  }
  return tile;
}

function finishTile(style: PaperFinish, size: number, seed: number): Float32Array {
  const key = `${style}|${size}|${seed}`;
  const hit = tiles.get(key);
  if (hit) return hit;
  const broad = paperTile(size * 0.9, seed);
  const aspect = style === 'gesso' ? 4.5 : style === 'riso-paper' ? 1.5 : 1;
  const fine = paperTile(size * 0.22, seed ^ 0x352ab, aspect);
  const fibers = style === 'recycled-kraft' ? fiberTile(size, seed) : null;
  const tile = new Float32Array(TILE * TILE);
  for (let i = 0; i < tile.length; i++) {
    const tooth = broad[i]!, detail = fine[i]!, speck = hash01(seed, i, 38);
    const pits = soft((speck - 0.89) * 9);
    switch (style) {
      case 'newsprint':
        tile[i] = 0.99 - 0.09 * tooth - 0.16 * detail - 0.5 * pits * (0.3 + 0.7 * tooth);
        break;
      case 'cold-press':
        tile[i] = 0.98 - 0.12 * speck - 0.78 * soft((0.49 - detail) * 2.7) * (0.38 + 0.62 * tooth);
        break;
      case 'recycled-kraft':
        tile[i] = Math.max(0, 0.98 - 0.16 * detail - 0.13 * tooth - 0.11 * pits - 0.69 * fibers![i]!);
        break;
      case 'gesso':
        tile[i] = 0.98 - 0.7 * soft((detail - 0.23) * 1.8) * (0.32 + 0.68 * tooth) - 0.1 * speck;
        break;
      case 'riso-paper':
        tile[i] = 0.99 - 0.11 * tooth - 0.25 * detail ** 1.5 - 0.12 * speck;
        break;
      case 'riso-dry':
        tile[i] = 0.97 - 0.14 * detail - 0.66 * soft((speck - (0.77 - 0.29 * tooth)) * 4);
        break;
    }
  }
  return rememberTile(key, tile);
}

/** Texture: a pattern that eats into the paint. Static: the same on every frame. */
function texture(c: HTMLCanvasElement, e: LayerEffect): void {
  const amt = e.amount / 100;
  if (amt <= 0) return;
  const s = Math.max(2, e.size);
  const style = e.style ?? 'paper';
  let level: (x: number, y: number) => number; // 1 keeps the paint, 0 removes it
  if (style === 'paper' || isPaperFinish(style)) {
    const t = style === 'paper' ? paperTile(s, e.seed) : finishTile(style, s, e.seed);
    level = (x, y) => t[tileIndex(x, y)]!;
  } else if (style === 'hatch') {
    level = (x, y) => { const f = (((x + y) % s) + s) % s / s; return soft((0.5 - Math.abs(f - 0.3)) * 6); };
  } else if (style === 'dots') {
    level = (x, y) => {
      const fx = (((x % s) + s) % s) - s / 2, fy = (((y % s) + s) % s) - s / 2;
      return soft((0.42 - Math.hypot(fx, fy) / s) * 8);
    };
  } else {
    const k = (Math.PI * 2) / s;
    level = (x, y) => 0.5 + 0.5 * Math.sin(x * k) * Math.sin(y * k);
  }
  eatAlpha(c, (x, y) => 1 - amt * (1 - level(x, y)));
}

/** Fringe: Copies of the art trail behind it towards Direction, out to Offset, each fainter (Falloff). */
function fringe(c: HTMLCanvasElement, e: LayerEffect): void {
  const n = Math.max(1, Math.round(e.size)), dist = e.amount;
  if (dist <= 0) return;
  const a = (Number(param<string>(e, 'dir')) * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), fall = param<number>(e, 'falloff') / 100;
  const src = canvasFor('fringe', c.width, c.height);
  src.getContext('2d')!.drawImage(c, 0, 0);
  const g = c.getContext('2d')!;
  g.save();
  g.globalCompositeOperation = 'destination-over';
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    g.globalAlpha = Math.max(0, 1 - fall * t);
    g.drawImage(src, Math.round(dx * dist * t), Math.round(dy * dist * t));
  }
  g.restore();
}

/**
 * Retro TV: an analog-signal look without a signal model. The picture rolls (Roll rows a frame),
 * red and blue slip sideways on alternate scanlines (Chroma shift, Phase offset), rows soften
 * (Scanline blur), colour fades towards grey (Chroma loss) and seeded static streaks in
 * Noise-size dashes that change with Distortion speed. Strength mixes it with the original.
 */
function retroTv(c: HTMLCanvasElement, e: LayerEffect, tick: number): void {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h), src = img.data, orig = Uint8ClampedArray.from(src);
  const roll = Math.round(param<number>(e, 'roll') * tick * Math.max(1, Math.round(e.hold))), shift = param<number>(e, 'chromaShift'), ph = (param<number>(e, 'phase') * Math.PI) / 180;
  const blur = Math.round(param<number>(e, 'scanBlur')), loss = param<number>(e, 'chromaLoss') / 100, stat = param<number>(e, 'static') / 100, mix = e.amount / 100;
  const noiseTick = Math.floor(tick * param<number>(e, 'speed')), seed = (e.seed ^ Math.imul(noiseTick + 1, 0x9e3779b1)) >>> 0, dash = Math.max(1, Math.round(e.size / 6));
  const row = (y: number) => ((((y - roll) % h) + h) % h) * w;
  const get = (x: number, r: number, k: number) => orig[(r + Math.min(w - 1, Math.max(0, Math.round(x)))) * 4 + k]!;
  for (let y = 0; y < h; y++) {
    // scanline phase: red and blue move opposite ways, the amount swinging over four lines
    const s = shift * Math.cos(ph + (y % 4) * (Math.PI / 2));
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let r = 0, gg = 0, b = 0, a = 0, n = 0;
      for (let dy = -blur; dy <= blur; dy++) {
        const rr = row(Math.min(h - 1, Math.max(0, y + dy)));
        r += get(x + s, rr, 0); gg += get(x, rr, 1); b += get(x - s, rr, 2); a += get(x, rr, 3); n++;
      }
      r /= n; gg /= n; b /= n; a /= n;
      if (!a && !orig[i + 3]) continue;
      const lum = 0.299 * r + 0.587 * gg + 0.114 * b;
      r += (lum - r) * loss; gg += (lum - gg) * loss; b += (lum - b) * loss;
      if (stat > 0) {
        const v = (hash01(seed, y * Math.ceil(w / dash) + Math.floor(x / dash), 41) * 2 - 1) * stat * 96;
        r += v; gg += v; b += v;
      }
      src[i] = orig[i]! + (r - orig[i]!) * mix;
      src[i + 1] = orig[i + 1]! + (gg - orig[i + 1]!) * mix;
      src[i + 2] = orig[i + 2]! + (b - orig[i + 2]!) * mix;
      src[i + 3] = orig[i + 3]! + (a - orig[i + 3]!) * mix;
    }
  }
  g.putImageData(img, 0, 0);
}

/**
 * Vignette: colours fade darker (Amount > 0) or lighter (< 0) towards the frame's edges. Size is
 * how far the clear middle reaches, Softness how gradual the fall-off is, Roundness from the
 * frame's own shape (0) to a circle (100); alpha is kept, so on an adjustment layer it frames the shot.
 */
function vignette(c: HTMLCanvasElement, e: LayerEffect, pad: number): void {
  const amt = e.amount / 100;
  if (!amt) return;
  const w = c.width, h = c.height, pw = w - 2 * pad, ph = h - 2 * pad;
  const cx = pad + (pw * param<number>(e, 'cx')) / 100, cy = pad + (ph * param<number>(e, 'cy')) / 100;
  const round = param<number>(e, 'round') / 100, inner = e.size / 100, soft = Math.max(0.01, param<number>(e, 'softness') / 100);
  // half-axes: the frame's own proportions, pulled towards a circle by Roundness
  const r = Math.min(pw, ph) / 2, ax = (pw / 2) * (1 - round) + r * round, ay = (ph / 2) * (1 - round) + r * round;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, w, h), d = img.data, edge = rgbOf(param<string>(e, 'color'));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!d[i + 3]) continue;
      const dist = Math.hypot((x - cx) / ax, (y - cy) / ay); // 1 at the frame's edge
      const t = Math.min(1, Math.max(0, (dist - inner) / soft));
      const k = t * t * (3 - 2 * t) * Math.abs(amt);
      for (let j = 0; j < 3; j++) d[i + j] = amt > 0 ? d[i + j]! + (edge[j]! - d[i + j]!) * k : d[i + j]! + (255 - d[i + j]!) * k;
    }
  }
  g.putImageData(img, 0, 0);
}
