import { anySelected, maskCanvas } from './clip';
import { WetReservoir, WetSource } from './wet';
import { symmetryCopies } from '../core/adjust';
import type { StrokeRecord } from '../core/stroke';
import { dualSettings, type BrushSettings } from '../core/brush';
import { hash01 } from '../core/rng';
import { grainBoilShift } from '../core/grainboil';
import { jitterColor, mixColor } from '../core/color';
import { strokeLength } from '../core/stroke';
import { DabWalker, dabBounds, dabsForStroke, type Dab } from './dabs';
import { protectMask, type RGB } from '../core/recolour';

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return ctx;
}

/** Integer pixel rectangle. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Hard pixel edges: alpha at or above half becomes solid, below half becomes empty (no anti-aliasing). */
export function hardenAlpha(g: CanvasRenderingContext2D, r: Rect): void {
  const img = g.getImageData(r.x, r.y, r.w, r.h);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i]! >= 128 ? 255 : 0;
  g.putImageData(img, r.x, r.y);
}

export function putPixels(canvas: HTMLCanvasElement, rect: Rect, data: ImageData): void {
  ctx2d(canvas).putImageData(data, rect.x, rect.y);
}

// ---------------------------------------------------------------------------------------------
// Brush tip sprites (cached by hardness and color)

const tipCache = new Map<string, HTMLCanvasElement>();
const TIP = 128;

export function tipSprite(hardness: number, color: string): HTMLCanvasElement {
  const h = Math.round(Math.min(0.98, Math.max(0, hardness)) * 20) / 20;
  const key = `${h}|${color}`;
  const hit = tipCache.get(key);
  if (hit) return hit;
  if (tipCache.size > 600) tipCache.clear();
  const c = makeCanvas(TIP, TIP);
  const g = ctx2d(c);
  const r = TIP / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  // Solid core up to `h`, then a smooth (smoothstep) falloff to the edge.
  grad.addColorStop(0, withAlpha(color, 1));
  const steps = 10;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const a = 1 - t * t * (3 - 2 * t);
    grad.addColorStop(h + (1 - h) * t, withAlpha(color, a));
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, TIP, TIP);
  tipCache.set(key, c);
  return c;
}

// Image tips: a picture as the dab (white or opaque paints). Decoded once into an alpha mask, then
// coloured per stroke colour. Decoding is asynchronous, so a tip is loaded before it is drawn with;
// until then the round tip stands in.
const tipMasks = new Map<string, HTMLCanvasElement | 'loading' | 'failed'>();
const tipColored = new Map<string, HTMLCanvasElement>();
const tipIds = new WeakMap<HTMLCanvasElement, number>();
let nextTipId = 0;

/** Decode an image tip (cached). Resolves when it can be drawn with. */
export function loadTip(url: string): Promise<void> {
  const have = tipMasks.get(url);
  if (have && have !== 'loading') return Promise.resolve();
  tipMasks.set(url, 'loading');
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      // Inspect the source without transparent letterboxing: an opaque rectangular grayscale
      // tip still uses brightness, even though its final square sprite has transparent margins.
      const res = Math.min(256, Math.max(TIP, img.width, img.height));
      const scale = Math.min(res / img.width, res / img.height);
      const c = makeCanvas(Math.max(1, Math.round(img.width * scale)), Math.max(1, Math.round(img.height * scale)));
      const g = ctx2d(c);
      g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height);
      // no transparency in the picture: brightness is the paint (white paints, black does not)
      let opaque = true;
      for (let i = 3; i < d.data.length; i += 4) if (d.data[i]! < 250) { opaque = false; break; }
      for (let i = 0; i < d.data.length; i += 4) {
        const a = opaque ? (d.data[i]! * 0.3 + d.data[i + 1]! * 0.59 + d.data[i + 2]! * 0.11) : d.data[i + 3]!;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
        d.data[i + 3] = a;
      }
      g.putImageData(d, 0, 0);
      const mask = makeCanvas(res, res);
      ctx2d(mask).drawImage(c, (res - c.width) / 2, (res - c.height) / 2);
      tipMasks.set(url, mask);
      resolve();
    };
    img.onerror = () => { tipMasks.set(url, 'failed'); resolve(); };
    img.src = url;
  });
}

/** The image tip in a colour, or null while it is not loaded (the round tip is used then). */
export function imageTipSprite(url: string, color: string): HTMLCanvasElement | null {
  const mask = tipMasks.get(url);
  if (!mask || mask === 'loading' || mask === 'failed') {
    if (!mask) void loadTip(url);
    return null;
  }
  let id = tipIds.get(mask);
  if (id === undefined) { id = ++nextTipId; tipIds.set(mask, id); }
  const key = `${id}|${color}`;
  const hit = tipColored.get(key);
  if (hit) return hit;
  if (tipColored.size >= 240) tipColored.clear();
  const c = makeCanvas(mask.width, mask.height);
  const g = ctx2d(c);
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  tipColored.set(key, c);
  return c;
}

/** The dabs and their symmetry copies (Drawing Guide), or the dabs as they are. */
function mirrored(dabs: Dab[], record: StrokeRecord | null): Dab[] {
  const sym = record?.sym;
  if (!sym || sym.mode === 'off') return dabs;
  const out: Dab[] = [];
  for (const d of dabs) for (const c of symmetryCopies(sym.mode, sym.cx, sym.cy, d.x, d.y, d.angle)) out.push({ ...d, x: c.x, y: c.y, angle: c.angle });
  return out;
}

function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

export function drawDab(ctx: CanvasRenderingContext2D, dab: Dab, tip: HTMLCanvasElement, alphaScale = 1): void {
  const r = dab.size / 2;
  ctx.globalAlpha = Math.min(1, dab.alpha * alphaScale);
  if (dab.roundness >= 0.999 && Math.abs(dab.angle % (Math.PI * 2)) < 1e-6) {
    ctx.drawImage(tip, dab.x - r, dab.y - r, dab.size, dab.size);
    return;
  }
  ctx.save();
  ctx.translate(dab.x, dab.y);
  ctx.rotate(dab.angle);
  ctx.scale(1, dab.roundness);
  ctx.drawImage(tip, -r, -r, dab.size, dab.size);
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Paper grain: a tiling value-noise texture aligned to the canvas (not to the stroke)

let grainTile: HTMLCanvasElement | null = null;

function grainCanvas(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const N = 256;
  const c = makeCanvas(N, N);
  const g = ctx2d(c);
  const img = g.createImageData(N, N);
  const cell = 8;
  const grid = N / cell;
  const val = (gx: number, gy: number) => hash01(1234, ((gy % grid) * grid + (gx % grid)) | 0, 7);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const gx = Math.floor(x / cell);
      const gy = Math.floor(y / cell);
      const fx = (x % cell) / cell;
      const fy = (y % cell) / cell;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const top = val(gx, gy) * (1 - sx) + val(gx + 1, gy) * sx;
      const bot = val(gx, gy + 1) * (1 - sx) + val(gx + 1, gy + 1) * sx;
      const coarse = top * (1 - sy) + bot * sy;
      const fine = hash01(99, y * N + x, 3);
      const v = Math.pow(coarse * 0.6 + fine * 0.4, 1.6);
      const i = (y * N + x) * 4;
      img.data[i + 3] = Math.round(v * 255);
    }
  }
  g.putImageData(img, 0, 0);
  grainTile = c;
  return c;
}

// Grain pictures: decoded once into a "hold back" mask, black = most.
const grainMasks = new Map<string, HTMLCanvasElement | 'failed'>();
const loadingGrains = new Map<string, Promise<void>>();
const MAX_GRAIN_CACHE_PIXELS = 16 * 1024 * 1024;
let grainCachePixels = 0;

/** Decode a grain picture (cached). Resolves when it can be used; the built-in grain stands in until then. */
export function loadGrain(url: string): Promise<void> {
  if (grainMasks.has(url)) return Promise.resolve();
  const pending = loadingGrains.get(url);
  if (pending) return pending;
  const result = new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = Math.max(1, Math.min(512, img.width)), h = Math.max(1, Math.min(512, img.height));
        const c = makeCanvas(w, h);
        const g = ctx2d(c);
        g.drawImage(img, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h);
        for (let i = 0; i < d.data.length; i += 4) {
          // light paper takes paint, dark paper holds it back (see-through counts as dark)
          const lum = (d.data[i]! * 0.3 + d.data[i + 1]! * 0.59 + d.data[i + 2]! * 0.11) * (d.data[i + 3]! / 255);
          d.data[i] = d.data[i + 1] = d.data[i + 2] = 0;
          d.data[i + 3] = 255 - lum;
        }
        g.putImageData(d, 0, 0);
        grainMasks.set(url, c);
        grainCachePixels += w * h;
        for (const [key, saved] of grainMasks) {
          if (grainCachePixels <= MAX_GRAIN_CACHE_PIXELS) break;
          if (saved === 'failed') continue;
          grainMasks.delete(key);
          grainCachePixels -= saved.width * saved.height;
        }
      } catch {
        grainMasks.set(url, 'failed');
      }
      resolve();
    };
    img.onerror = () => { grainMasks.set(url, 'failed'); resolve(); };
    img.src = url;
  }).finally(() => loadingGrains.delete(url));
  loadingGrains.set(url, result);
  return result;
}

function grainFor(url: string | undefined): HTMLCanvasElement {
  if (!url) return grainCanvas();
  const m = grainMasks.get(url);
  if (m && m !== 'failed') {
    grainMasks.delete(url);
    grainMasks.set(url, m);
    return m;
  }
  if (!m) void loadGrain(url);
  return grainCanvas();
}

// Height grain: the mask becomes a threshold at the depth, soft-edged.
const heightMasks = new Map<string, HTMLCanvasElement>();

function heightFor(url: string | undefined, depth: number): HTMLCanvasElement {
  const src = grainFor(url);
  const level = Math.round(Math.min(1, Math.max(0, depth)) * 50) / 50;
  // the built-in grain stands in while a picture loads: key it apart so the picture replaces it
  const key = `${src === grainTile ? '' : url}|${level}`;
  const have = heightMasks.get(key);
  if (have) return have;
  const c = makeCanvas(src.width, src.height);
  const g = ctx2d(c);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const t = 1 - level;
  for (let i = 3; i < d.data.length; i += 4) {
    const x = Math.min(1, Math.max(0, (d.data[i]! / 255 - (t - 0.12)) / 0.24));
    d.data[i] = Math.round(x * x * (3 - 2 * x) * 255);
  }
  g.putImageData(d, 0, 0);
  if (heightMasks.size > 64) heightMasks.clear();
  heightMasks.set(key, c);
  return c;
}

/** The grain scale a brush paints with: `grainScale`, following the brush size by `grainFollow`. */
export function grainScaleOf(b: BrushSettings): number {
  const follow = b.grainFollow ?? 0;
  return follow > 0 ? b.grainScale * (1 + follow * (b.size / (b.grainRef ?? b.size) - 1)) : b.grainScale;
}

/** A boiling grain's shift, as fractions of the grain tile (`core/grainboil.ts`); none = fixed. */
type TileShift = { x: number; y: number };

/**
 * The pattern's placement: scaled and rotated about the document origin. A boiling grain also
 * slides the tile by `shift` (fractions of the tile `w` × `h`), in the tile's own space, so the
 * texture changes but keeps its scale and rotation.
 */
function paperMatrix(scale: number, rotation = 0, shift?: TileShift, w = 0, h = 0): DOMMatrix {
  const m = new DOMMatrix();
  if (rotation) m.rotateSelf(rotation);
  m.scaleSelf(Math.max(0.05, scale));
  if (shift && (shift.x || shift.y)) m.translateSelf(-shift.x * w, -shift.y * h);
  return m;
}

/** One paper-aligned pattern per stroke, reused by all its stamps. `height` = the depth of a height grain. */
function paperPattern(g: CanvasRenderingContext2D, scale: number, image?: string, height?: number, rotation = 0, shift?: TileShift): { pattern: CanvasPattern | null; place: DOMMatrix } {
  const src = height === undefined ? grainFor(image) : heightFor(image, height);
  const pattern = g.createPattern(src, 'repeat');
  const place = paperMatrix(scale, rotation, shift, src.width, src.height);
  pattern?.setTransform(place);
  return { pattern, place };
}

// ---------------------------------------------------------------------------------------------

/**
 * Side of the sheet grained dabs are prepared on: hundreds of pencil-sized dabs per batch, one
 * for a large brush (larger dabs take the one-at-a-time path). A bigger sheet shifted the paper
 * grain's sub-pixel sampling in Chrome's software canvas (brushperformance reference check).
 */
const ATLAS = 256;

/**
 * What a stroke changed, for Undo. For a brush stroke with no selection, `before` and `after` are
 * read into memory when first asked for (or shortly after the stroke): see `PixelSnapshot`.
 */
export interface StrokeCommit {
  readonly rect: Rect;
  readonly before: ImageData;
  readonly after: ImageData;
}

/**
 * Part of a canvas as it was, kept for Undo. Copying it to a small canvas does not make anyone
 * wait; reading it into memory does, until the graphics card has finished drawing. Reading at pen
 * lift cost 20 to 50 ms a stroke on a desktop, so it is done afterwards.
 */
class PixelSnapshot {
  private copy: HTMLCanvasElement | null;
  private data: ImageData | null = null;

  constructor(source: HTMLCanvasElement, r: Rect) {
    this.copy = makeCanvas(r.w, r.h);
    const g = ctx2d(this.copy);
    g.imageSmoothingEnabled = false;
    g.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  }

  get pixels(): number {
    return this.copy ? this.copy.width * this.copy.height : 0;
  }

  read(): ImageData {
    if (!this.data) {
      const c = this.copy!;
      this.data = ctx2d(c).getImageData(0, 0, c.width, c.height);
      // give the canvas memory back at once (iPad Safari keeps it until the size changes)
      c.width = c.height = 0;
      this.copy = null;
    }
    return this.data;
  }
}

/** How long after a stroke its Undo pixels are read, and how many copies may wait. */
const READ_AFTER_MS = 100;
const MAX_UNREAD = 8;

/**
 * Raster painting onto one bound canvas (the current drawing). A stroke renders its dabs into
 * buffers (textured coverage builds up per dab with flow), then composites once onto the canvas at the stroke
 * opacity (Opacity vs Flow). Tilt-shaded dabs go to a second buffer with a soft
 * tip and their own, stronger grain. While a stroke is live, `displaySource()` returns what the
 * screen should show for the bound canvas.
 */
export class RasterEngine {
  private target: HTMLCanvasElement;
  private readonly buffer: HTMLCanvasElement;
  private readonly shadeBuffer: HTMLCanvasElement;
  private readonly grained: HTMLCanvasElement;
  private readonly scratch: HTMLCanvasElement;
  private readonly work: HTMLCanvasElement;
  private readonly bctx: CanvasRenderingContext2D;
  private readonly sctx: CanvasRenderingContext2D;
  private record: StrokeRecord | null = null;
  private tip: HTMLCanvasElement | null = null;
  private shadeTip: HTMLCanvasElement | null = null;
  private hasShade = false;
  /**
   * Dual brush: the second brush's walker follows the main dabs; in 'mask' mode its coverage goes
   * to `dualBuffer` (made when first needed) and cuts the stroke; in 'add' mode it paints into the stroke.
   */
  private dual: { walker: DabWalker; brush: BrushSettings; mode: 'add' | 'mask'; tip: HTMLCanvasElement | null; seed: number } | null = null;
  private dualBuffer: HTMLCanvasElement | null = null;
  private hasDual = false;
  private bbox: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Colour dynamics / wet mix: each dab has its own colour (seeded by the stroke and dab index). */
  private dabColour = false;
  private strokeColour = '#000000';
  private dabIndex = 0;
  /** Wet mix: the canvas as the stroke began (the colour the brush picks up). */
  private pullFrom: Uint8ClampedArray | null = null;
  private wetSource: WetSource | null = null;
  private wetPaths = new Map<number, { reservoir: WetReservoir; x: number; y: number }>();
  private paper: CanvasPattern | null = null;
  private shadePaper: CanvasPattern | null = null;
  /** The brush grain: strength, strength at the firmest press, and how much it rolls with the stroke. */
  private paperDepth = 0;
  private paperMin = 0;
  private paperRoll = 0;
  private paperPlace = new DOMMatrix();
  private rollFrom: { x: number; y: number } | null = null;
  /** The selection the stroke is clipped to (document pixels, 1 = selected), fixed at pen-down. */
  private clipMask: Uint8Array | null = null;
  /** Draw behind: the stroke goes under what is already painted (brush only). Set before a stroke. */
  behind = false;
  /** Protected colour: strokes (brush and eraser) leave these pixels alone. Set before a stroke. */
  protect: RGB | null = null;
  /** The protected pixels of the bound canvas, found once per stroke (the canvas does not change during it). */
  private protectCanvas: HTMLCanvasElement | null = null;
  private protectReady = false;
  /** `clipMask` as an alpha canvas, built once per stroke when first needed. */
  private readonly clipImageCanvas: HTMLCanvasElement;
  private clipReady = false;
  /** The stroke image masked by the selection (the shared buffers are never masked in place). */
  private readonly stencil: HTMLCanvasElement;
  /**
   * Grained dabs are cut out of the paper one at a time on this sheet, each in its own slot, then
   * copied to their buffer in order. Switching a surface between drawing and being read stalls
   * the GPU, so a whole batch is written first and read once (one stall per batch, not per dab).
   */
  private readonly atlas: HTMLCanvasElement;
  private readonly actx: CanvasRenderingContext2D;
  private readonly pending: { ctx: CanvasRenderingContext2D; sx: number; sy: number; r: Rect }[] = [];
  private shelfX = 0;
  private shelfY = 0;
  private shelfH = 0;
  /** `work` already holds the bound canvas outside the stroke's rectangle. */
  private workReady = false;
  /** A pixel brush: where dabs landed since `grained` was last hardened. */
  private unhardened: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** Undo pixels not read into memory yet, oldest first. */
  private readonly unread: PixelSnapshot[] = [];
  private readTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    public width: number,
    public height: number,
  ) {
    this.target = makeCanvas(width, height);
    this.buffer = makeCanvas(width, height);
    this.shadeBuffer = makeCanvas(width, height);
    this.grained = makeCanvas(width, height);
    // Grain compositing alternates write/read surfaces for every dab. A document-sized
    // source forces expensive full-surface resolves even when drawImage crops a tiny stamp.
    this.scratch = makeCanvas(1, 1);
    this.work = makeCanvas(width, height);
    this.clipImageCanvas = makeCanvas(width, height);
    this.stencil = makeCanvas(width, height);
    this.bctx = ctx2d(this.buffer);
    this.sctx = ctx2d(this.shadeBuffer);
    this.atlas = makeCanvas(ATLAS, ATLAS);
    this.actx = ctx2d(this.atlas);
    // a hidden tab may lose its canvases (iPad): bring the Undo pixels into memory first
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.readSnapshots(); });
  }

  /** Read every waiting Undo copy into memory now. */
  readSnapshots(): void {
    for (const s of this.unread.splice(0)) s.read();
  }

  private readLater(...copies: PixelSnapshot[]): void {
    this.unread.push(...copies);
    // quick strokes keep coming: never let more than a few (or two pages' worth) pile up
    while (this.unread.length > MAX_UNREAD || this.unread.reduce((n, s) => n + s.pixels, 0) > 2 * this.width * this.height) this.unread.shift()!.read();
    this.scheduleRead();
  }

  /** One copy at a time, between strokes. */
  private scheduleRead(): void {
    if (this.readTimer !== null || !this.unread.length) return;
    this.readTimer = setTimeout(() => {
      this.readTimer = null;
      if (!this.record) this.unread.shift()?.read();
      this.scheduleRead();
    }, READ_AFTER_MS);
  }

  /** Match another document size (a different project was opened). Only call between strokes. */
  resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    if (this.dualBuffer) this.dualBuffer.width = this.dualBuffer.height = 0;
    this.dualBuffer = null;
    for (const c of [this.buffer, this.shadeBuffer, this.grained, this.work, this.clipImageCanvas, this.stencil]) {
      c.width = width;
      c.height = height;
    }
    this.scratch.width=this.scratch.height=1;
    this.clipReady = false;
    this.workReady = false;
  }

  /** The canvas strokes paint onto. */
  get bound(): HTMLCanvasElement {
    return this.target;
  }

  bind(canvas: HTMLCanvasElement): void {
    if (this.record) return;
    this.target = canvas;
    this.workReady = false;
  }

  get active(): StrokeRecord | null {
    return this.record;
  }

  /** The tip in a colour (the picture tip when it has decoded, the round one otherwise). */
  private tipIn(color: string): HTMLCanvasElement {
    const b = this.record!.brush;
    return (b.tipImage ? imageTipSprite(b.tipImage, color) : null) ?? tipSprite(b.hardness, color);
  }

  /**
   * Start a stroke. `clip` is the selection it paints inside: an array sets it, `null` clears it,
   * and leaving it out keeps the current one (a QuickShape re-render of the same live stroke).
   */
  begin(record: StrokeRecord, clip?: Uint8Array | null): void {
    this.record = record;
    this.workReady = false;
    this.pending.length = 0;
    this.shelfX = this.shelfY = this.shelfH = 0;
    // A large brush on the previous stroke must not leave Pencil using a page-sized source.
    this.scratch.width=this.scratch.height=1;
    if (clip !== undefined) {
      this.clipMask = clip && clip.length === this.width * this.height ? clip : null;
      this.clipReady = false;
    }
    const b = record.brush;
    let color = record.tool === 'eraser' ? '#000000' : record.color;
    const jit = { hue: b.hueJitter ?? 0, sat: b.satJitter ?? 0, bright: b.brightJitter ?? 0 };
    const varies = record.tool !== 'eraser' && (jit.hue > 0 || jit.sat > 0 || jit.bright > 0);
    // colour dynamics per stroke: one shift for the whole stroke
    if (varies && b.strokeColor) color = jitterColor(color, jit, hash01(record.seed, 0, 71), hash01(record.seed, 0, 72), hash01(record.seed, 0, 73));
    this.strokeColour = color;
    this.dabIndex = 0;
    const pull = record.tool === 'eraser' ? 0 : (b.wetPull ?? 0);
    const live = record.tool !== 'eraser' && b.wetLive === true;
    this.dabColour = (varies && !b.strokeColor) || pull > 0 || live;
    this.pullFrom = pull > 0 && !live ? ctx2d(this.target).getImageData(0, 0, this.width, this.height).data : null;
    this.wetSource = live ? new WetSource(ctx2d(this.target), this.width, this.height, this.clipMask) : null;
    this.wetPaths.clear();
    const scratch = ctx2d(this.scratch);
    const height = b.grainMode === 'height' ? b.grain : undefined;
    // a boiling grain moves with the frame the stroke is painted on (fixed: no shift)
    const shift = grainBoilShift(b.grainBoil, record.grainFrame ?? 0);
    const paper = b.grain > 0 ? paperPattern(scratch, grainScaleOf(b), b.grainImage, height, b.grainRotation ?? 0, shift) : null;
    this.paperPlace = paper?.place ?? new DOMMatrix();
    this.paper = paper?.pattern ?? null;
    // a height grain holds the valleys back fully; its depth is already in the mask
    this.paperDepth = Math.min(0.95, height === undefined ? b.grain : 0.95);
    this.paperMin = Math.min(this.paperDepth, b.grainMin ?? 0);
    this.paperRoll = 1 - (b.grainMovement ?? 1);
    this.rollFrom = null;
    this.shadePaper = b.tiltShade.enabled && b.tiltShade.grain > 0 ? paperPattern(scratch, b.grainScale, undefined, undefined, 0, shift).pattern : null;
    this.tip = this.tipIn(color);
    this.shadeTip = tipSprite(record.brush.tiltShade.hardness, color);
    this.hasShade = false;
    this.startDual(record, color);
    this.bbox = null;
    this.bctx.clearRect(0, 0, this.width, this.height);
    this.sctx.clearRect(0, 0, this.width, this.height);
    this.resetHard();
  }

  /** Set up (or clear) the dual brush's walker and buffer for this stroke. */
  private startDual(record: StrokeRecord, color: string): void {
    const brush = dualSettings(record.brush), mode = record.brush.dual?.mode ?? 'add';
    this.hasDual = false;
    if (!brush) { this.dual = null; return; }
    const tip = (brush.tipImage ? imageTipSprite(brush.tipImage, mode === 'mask' ? '#000000' : color) : null) ?? tipSprite(brush.hardness, mode === 'mask' ? '#000000' : color);
    this.dual = { walker: new DabWalker(brush, record.seed ^ 0x5bd1, undefined), brush, mode, tip, seed: record.seed };
    if (mode === 'mask') {
      if (!this.dualBuffer) this.dualBuffer = makeCanvas(this.width, this.height);
      ctx2d(this.dualBuffer).clearRect(0, 0, this.width, this.height);
    }
  }

  /** The dual brush's dabs along the main dabs just laid: painted (add) or kept as the mask. */
  private addDualDabs(dabs: Dab[]): void {
    const d = this.dual;
    if (!d || !d.tip || !dabs.length) return;
    const out: Dab[] = [];
    for (const m of dabs) out.push(...d.walker.push({ x: m.x, y: m.y, pressure: m.pressure, tiltX: 0, tiltY: 0, t: 0 }));
    if (!out.length) return;
    this.hasDual = true;
    if (d.mode === 'mask') {
      const g = ctx2d(this.dualBuffer!);
      for (const x of mirrored(out, this.record)) drawDab(g, x, d.tip, 1);
      g.globalAlpha = 1;
      return;
    }
    for (const x of mirrored(out, this.record)) { this.stamp(this.bctx, x, d.tip, 0, null, d.brush.opacity); this.grow(x); }
  }

  /** Forget the hardened picture (a new stroke, or the same one laid again). */
  private resetHard(): void {
    this.unhardened = null;
    if (this.record?.brush.antiAlias === false) ctx2d(this.grained).clearRect(0, 0, this.width, this.height);
  }

  addDabs(dabs: Dab[]): void {
    if (!this.tip || !this.shadeTip) return;
    const rec = this.record!;
    const b = rec.brush;
    const copies = rec.sym && rec.sym.mode !== 'off' ? symmetryCopies(rec.sym.mode,rec.sym.cx,rec.sym.cy,0,0,0).length : 1;
    let copyIndex=0;
    for (let d of mirrored(dabs, this.record)) {
      const pathIndex=copyIndex++ % copies;
      let tip = this.tip;
      if (this.dabColour) {
        const i = ++this.dabIndex;
        let c = b.strokeColor ? this.strokeColour : jitterColor(this.strokeColour, { hue: b.hueJitter ?? 0, sat: b.satJitter ?? 0, bright: b.brightJitter ?? 0 }, hash01(rec.seed, i, 81), hash01(rec.seed, i, 82), hash01(rec.seed, i, 83));
        const src = this.pullFrom;
        if (src) {
          // wet mix: pick up the colour under the dab, as much as there is paint there
          const x = Math.max(0, Math.min(this.width - 1, Math.round(d.x))), y = Math.max(0, Math.min(this.height - 1, Math.round(d.y)));
          const k = (y * this.width + x) * 4;
          const a = src[k + 3]! / 255;
          if (a > 0) c = mixColor(c, [src[k]!, src[k + 1]!, src[k + 2]!], (b.wetPull ?? 0) * a);
        }
        if (this.wetSource) {
          const old=this.wetPaths.get(pathIndex);
          const reservoir=old?.reservoir ?? new WetReservoir(this.strokeColour,b.wetLoad ?? 1,b.wetWater ?? 0,b.wetPull ?? 0);
          const travel=old ? Math.hypot(d.x-old.x,d.y-old.y)/Math.max(1,d.size) : .15;
          const sample=this.wetSource.sample(d.x,d.y,Math.min(32,d.size*.2));
          const wet=reservoir.step(sample.rgb,sample.alpha,travel);
          this.wetPaths.set(pathIndex,{reservoir,x:d.x,y:d.y});
          c=b.strokeColor ? wet.color : jitterColor(wet.color,{hue:b.hueJitter ?? 0,sat:b.satJitter ?? 0,bright:b.brightJitter ?? 0},hash01(rec.seed,i,81),hash01(rec.seed,i,82),hash01(rec.seed,i,83));
          d={...d,alpha:d.alpha*wet.alpha};
        }
        tip = this.tipIn(c);
      }
      if (d.shade < 1) this.stamp(this.bctx, d, tip, b.grain, this.paper, 1 - d.shade);
      if (d.shade > 0) {
        this.stamp(this.sctx, d, this.shadeTip, b.tiltShade.grain, this.shadePaper, d.shade);
        this.hasShade = true;
      }
      this.grow(d);
    }
    this.flushStamps();
    this.addDualDabs(dabs);
    this.bctx.globalAlpha = 1;
    this.sctx.globalAlpha = 1;
  }

  /** Deposit textured paint per dab, so overlap can fill the paper valleys within a stroke.
   * A firmer press lays down more paint; even the darkest grain can gradually take pigment.
   * Reuse a stamp-sized scratch tile and retain document-aligned paper coordinates. */
  private stamp(ctx: CanvasRenderingContext2D, d: Dab, tip: HTMLCanvasElement, grain: number, paper: CanvasPattern | null, alphaScale = 1): void {
    if (grain <= 0 || !paper) {
      if (this.pending.some((p) => p.ctx === ctx)) this.flushStamps();
      drawDab(ctx, d, tip, alphaScale);
      return;
    }
    let depth = Math.min(0.95, grain) * (1 - 0.25 * d.pressure);
    if (paper === this.paper) {
      depth = this.paperMin + (this.paperDepth - this.paperMin) * (1 - 0.25 * d.pressure);
      if (this.paperRoll > 0) {
        // a rolling grain travels with the dab instead of staying on the paper
        this.rollFrom ??= { x: d.x, y: d.y };
        paper.setTransform(new DOMMatrix().translateSelf((d.x - this.rollFrom.x) * this.paperRoll, (d.y - this.rollFrom.y) * this.paperRoll).multiplySelf(this.paperPlace));
      }
    }
    const r = this.clip(dabBounds(d));
    if (!r) return;
    if (r.w < ATLAS && r.h < ATLAS) {
      // the next free slot on the sheet (rows of slots, a 1 px gap so neighbours never bleed)
      if (this.shelfX + r.w > ATLAS) { this.shelfX = 0; this.shelfY += this.shelfH; this.shelfH = 0; }
      if (this.shelfY + r.h > ATLAS) this.flushStamps();
      const sx = this.shelfX, sy = this.shelfY, a = this.actx;
      this.shelfX += r.w + 1;
      this.shelfH = Math.max(this.shelfH, r.h + 1);
      a.save();
      a.setTransform(1, 0, 0, 1, 0, 0);
      a.beginPath();
      a.rect(sx, sy, r.w, r.h);
      a.clip();
      a.clearRect(sx, sy, r.w, r.h);
      // document coordinates map onto the slot, so the paper grain keeps its phase
      a.setTransform(1, 0, 0, 1, sx - r.x, sy - r.y);
      drawDab(a, d, tip, alphaScale);
      a.globalCompositeOperation = 'destination-out';
      a.globalAlpha = depth;
      a.fillStyle = paper;
      a.fillRect(r.x, r.y, r.w, r.h);
      a.restore();
      this.pending.push({ ctx, sx, sy, r });
      return;
    }
    this.flushStamps();
    const width=Math.min(this.width,Math.max(32,2**Math.ceil(Math.log2(r.w))));
    const height=Math.min(this.height,Math.max(32,2**Math.ceil(Math.log2(r.h))));
    if(this.scratch.width<width)this.scratch.width=width;
    if(this.scratch.height<height)this.scratch.height=height;
    const s = ctx2d(this.scratch);
    s.setTransform(1,0,0,1,0,0);
    s.clearRect(0,0,r.w,r.h);
    // Keep brush and paper coordinates in document space. Translating the tiny target
    // preserves grain phase, rotated-tip sampling and the original pressure/flow behavior.
    s.setTransform(1,0,0,1,-r.x,-r.y);
    drawDab(s, d, tip, alphaScale);
    s.save();
    s.globalCompositeOperation = 'destination-out';
    s.globalAlpha = depth;
    s.fillStyle = paper;
    s.fillRect(r.x, r.y, r.w, r.h);
    s.restore();
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.drawImage(this.scratch, 0, 0, r.w, r.h, r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  /** Copy the prepared grained dabs to their buffers, in the order they were laid. */
  private flushStamps(): void {
    for (const { ctx, sx, sy, r } of this.pending) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.drawImage(this.atlas, sx, sy, r.w, r.h, r.x, r.y, r.w, r.h);
      ctx.restore();
    }
    this.pending.length = 0;
    this.shelfX = this.shelfY = this.shelfH = 0;
  }

  /** Draw extra, temporary dabs (predicted input) straight onto a display context. */
  drawGhost(ctx: CanvasRenderingContext2D, dabs: Dab[]): void {
    if (!this.tip || !this.shadeTip || !this.record || this.record.tool === 'eraser') return;
    const b = this.record.brush;
    // a clipped stroke previews its predicted dabs through the selection too
    const out = this.clipMask ? ctx2d(this.stencil) : ctx;
    if (this.clipMask) out.clearRect(0, 0, this.width, this.height);
    for (const d of mirrored(dabs, this.record)) {
      if (d.shade < 1) this.stamp(out, d, this.tip, b.grain, this.paper, (1 - d.shade) * b.opacity);
      if (d.shade > 0) this.stamp(out, d, this.shadeTip, b.tiltShade.grain, this.shadePaper, d.shade * b.opacity);
    }
    this.flushStamps();
    out.globalAlpha = 1;
    if (out !== ctx) {
      this.maskTo(out, { x: 0, y: 0, w: this.width, h: this.height });
      ctx.drawImage(this.stencil, 0, 0);
    }
  }

  /** Keep only the selected pixels of `r` on a canvas (the stencil). */
  private maskTo(g: CanvasRenderingContext2D, r: Rect): void {
    if (!this.clipReady) {
      maskCanvas(this.clipMask!, this.width, this.height, this.clipImageCanvas);
      this.clipReady = true;
    }
    g.save();
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(this.clipImageCanvas, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    g.restore();
  }

  private grow(d: Dab): void {
    const area = dabBounds(d);
    this.bbox = union(this.bbox, area);
    if (this.record?.brush.antiAlias === false) this.unhardened = union(this.unhardened, area);
  }

  rect(): Rect | null {
    return this.bbox ? this.clip(this.bbox) : null;
  }

  private clip(b: { x0: number; y0: number; x1: number; y1: number }): Rect | null {
    const x = Math.max(0, Math.floor(b.x0));
    const y = Math.max(0, Math.floor(b.y0));
    const x1 = Math.min(this.width, Math.ceil(b.x1));
    const y1 = Math.min(this.height, Math.ceil(b.y1));
    if (x1 <= x || y1 <= y) return null;
    return { x, y, w: x1 - x, h: y1 - y };
  }

  /**
   * Combine the textured normal/shading buffers, hardening only for explicit pixel brushes.
   * Hardening reads pixels back, so it covers only what changed since last time: `grained` keeps
   * the rest of the stroke. (Redoing the whole stroke every frame made long pixel lines lag.)
   */
  private strokeImage(r: Rect): HTMLCanvasElement {
    if (this.record?.brush.antiAlias !== false) return this.softImage(r);
    const d = this.unhardened && this.clip(this.unhardened);
    if (d) {
      const g = ctx2d(this.grained);
      g.clearRect(d.x, d.y, d.w, d.h);
      g.drawImage(this.buffer, d.x, d.y, d.w, d.h, d.x, d.y, d.w, d.h);
      if (this.hasShade) g.drawImage(this.shadeBuffer, d.x, d.y, d.w, d.h, d.x, d.y, d.w, d.h);
      this.cutDual(g, d);
      hardenAlpha(g, d);
    }
    this.unhardened = null;
    return this.grained;
  }

  private softImage(r: Rect): HTMLCanvasElement {
    const b = this.record?.brush;
    if (!b) return this.buffer;
    const masked = this.dual?.mode === 'mask';
    if (!this.hasShade && !masked) return this.buffer;
    const g = ctx2d(this.grained);
    g.clearRect(r.x, r.y, r.w, r.h);
    g.drawImage(this.buffer, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    if (this.hasShade) g.drawImage(this.shadeBuffer, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    this.cutDual(g, r);
    return this.grained;
  }

  /** Mask dual brush: keep the stroke only where the second brush touched (nothing before it has). */
  private cutDual(g: CanvasRenderingContext2D, r: Rect): void {
    if (this.dual?.mode !== 'mask' || !this.dualBuffer) return;
    g.save();
    g.globalCompositeOperation = 'destination-in';
    if (this.hasDual) g.drawImage(this.dualBuffer, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    else g.clearRect(r.x, r.y, r.w, r.h);
    g.restore();
  }

  private apply(target: CanvasRenderingContext2D, r: Rect): void {
    const rec = this.record;
    if (!rec) return;
    let img = this.strokeImage(r);
    const guard = this.protectedPixels();
    if (this.clipMask || guard) {
      if (this.clipMask && !anySelected(this.clipMask, this.width, r)) return;
      const st = ctx2d(this.stencil);
      st.clearRect(r.x, r.y, r.w, r.h);
      st.drawImage(img, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
      if (this.clipMask) this.maskTo(st, r);
      if (guard) { st.save(); st.globalCompositeOperation = 'destination-out'; st.drawImage(guard, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h); st.restore(); }
      img = this.stencil;
    }
    target.save();
    target.globalAlpha = rec.brush.opacity;
    target.globalCompositeOperation = rec.tool === 'eraser' ? 'destination-out' : this.behind ? 'destination-over' : 'source-over';
    target.drawImage(img, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    target.restore();
  }

  /** The protected colour's pixels on the bound canvas (null when nothing is protected). */
  private protectedPixels(): HTMLCanvasElement | null {
    if (!this.protect) return null;
    if (!this.protectReady) {
      this.protectReady = true;
      const src = ctx2d(this.target).getImageData(0, 0, this.width, this.height);
      const mask = protectMask(src.data, this.protect);
      if (!mask.some((v, i) => (i & 3) === 3 && v)) { this.protectCanvas = null; return null; }
      this.protectCanvas ??= makeCanvas(this.width, this.height);
      if (this.protectCanvas.width !== this.width || this.protectCanvas.height !== this.height) { this.protectCanvas.width = this.width; this.protectCanvas.height = this.height; }
      ctx2d(this.protectCanvas).putImageData(new ImageData(mask, this.width, this.height), 0, 0);
      return this.protectCanvas;
    }
    return this.protectReady && this.protectCanvas && this.protect ? this.protectCanvas : null;
  }

  /**
   * What to draw for the bound canvas right now. With no live stroke: the canvas itself. With a
   * live stroke: a work canvas holding canvas + stroke (so the eraser previews correctly).
   */
  displaySource(): HTMLCanvasElement {
    const r = this.rect();
    if (!this.record || !r) return this.target;
    const w = ctx2d(this.work);
    // the canvas does not change during a stroke and the stroke's box only grows: after the first
    // full copy, only the box is restored and repainted (not the whole page every frame)
    if (!this.workReady) {
      w.clearRect(0, 0, this.width, this.height);
      w.drawImage(this.target, 0, 0);
      this.workReady = true;
    } else {
      w.clearRect(r.x, r.y, r.w, r.h);
      w.drawImage(this.target, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    }
    this.apply(w, r);
    return this.work;
  }

  /**
   * Finish the stroke: re-render it from data (now the length is known, the end taper applies;
   * `rerender` also after post-correction moved the points), composite onto the bound canvas,
   * and return before/after pixels for undo (null when there is nothing to undo).
   */
  commit(rerender = false): StrokeCommit | null {
    const rec = this.record;
    if (!rec) return null;
    if (rerender || rec.brush.taperStart > 0 || rec.brush.taperEnd > 0) {
      this.bctx.clearRect(0, 0, this.width, this.height);
      this.sctx.clearRect(0, 0, this.width, this.height);
      this.bbox = null;
      this.hasShade = false;
      this.dabIndex = 0;
      this.resetHard();
      // the dual brush walks the stroke again from its start
      this.startDual(rec, this.strokeColour);
      this.addDabs(dabsForStroke(rec.brush, rec.seed, rec.points, strokeLength(rec.points)));
    }
    const r = this.rect();
    let result: StrokeCommit | null = null;
    if (r) {
      const tctx = ctx2d(this.target);
      if (rec.tool === 'eraser' || this.clipMask) {
        // an eraser over empty paper, or paint outside the selection, changes nothing and must
        // leave no Undo step, so these two look at the pixels now
        const before = tctx.getImageData(r.x, r.y, r.w, r.h);
        this.apply(tctx, r);
        const after = tctx.getImageData(r.x, r.y, r.w, r.h);
        if (!samePixels(before.data, after.data)) result = { rect: r, before, after };
      } else {
        const before = new PixelSnapshot(this.target, r);
        this.apply(tctx, r);
        const after = new PixelSnapshot(this.target, r);
        this.readLater(before, after);
        result = { rect: r, get before() { return before.read(); }, get after() { return after.read(); } };
      }
    }
    this.cancel();
    return result;
  }

  cancel(): void {
    this.record = null;
    this.workReady = false;
    this.pending.length = 0;
    this.shelfX = this.shelfY = this.shelfH = 0;
    this.clipMask = null;
    this.clipReady = false;
    this.protectReady = false;
    this.bbox = null;
    this.hasShade = false;
    this.dual = null;
    this.hasDual = false;
    this.paper = this.shadePaper = null;
    this.pullFrom = null;
    this.wetSource = null;
    this.wetPaths.clear();
    this.bctx.clearRect(0, 0, this.width, this.height);
    this.sctx.clearRect(0, 0, this.width, this.height);
  }
}

type Box = { x0: number; y0: number; x1: number; y1: number };

/** The box covering both (`a` is grown in place when there is one). */
function union(a: Box | null, b: Box): Box {
  if (!a) return { ...b };
  a.x0 = Math.min(a.x0, b.x0);
  a.y0 = Math.min(a.y0, b.y0);
  a.x1 = Math.max(a.x1, b.x1);
  a.y1 = Math.max(a.y1, b.y1);
  return a;
}

function samePixels(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
