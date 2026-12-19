import { makeCanvas } from '../brush/raster';
import { paintDrawing, type Drawing } from '../core/project';

export interface OnionSettings {
  enabled: boolean;
  /** Distinct previous drawings to show. */
  before: number;
  /** Distinct next drawings to show. */
  after: number;
  /** Opacity of the nearest ghost (0..1). */
  opacity: number;
  /** Each further ghost is this fraction of the one before it. */
  falloff: number;
  tint: boolean;
  beforeColor: string;
  afterColor: string;
  /** Keep onion skins visible while scrubbing or playing. */
  whileScrubbing: boolean;
  /** Only ghost drawings marked as key poses. */
  keysOnly: boolean;
}

export const DEFAULT_ONION: OnionSettings = {
  enabled: true,
  before: 2,
  after: 1,
  opacity: 0.4,
  falloff: 0.55,
  tint: true,
  beforeColor: '#2f7bff',
  afterColor: '#ff3b5c',
  whileScrubbing: true,
  keysOnly: false,
};

const MAX_CACHE = 6;

/**
 * Tinted ghost images, cached by drawing, revision and color so a render frame is just a few
 * drawImage calls. The oldest entries are dropped past MAX_CACHE (each is one full-size canvas).
 */
export class OnionCache {
  private readonly map = new Map<string, HTMLCanvasElement>();
  /** Every ghost on show, already laid over each other: a redraw is one drawImage. */
  private sheet: HTMLCanvasElement | null = null;
  private sheetKey = '';

  constructor(
    private w: number,
    private h: number,
  ) {}

  /** A project of another size was opened: old ghosts no longer fit. */
  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.clear();
  }

  clear(): void {
    for (const c of this.map.values()) free(c);
    this.map.clear();
    if (this.sheet) free(this.sheet);
    this.sheet = null;
    this.sheetKey = '';
  }

  /**
   * The ghosts, bottom first, as one picture, or null when none can be shown. It is rebuilt only
   * when what is on show changes (not while you draw, pan or zoom), so the redraw costs the same
   * for one ghost or twenty. Without this, more ghosts than `MAX_CACHE` were all re-tinted on
   * every frame. Parked drawings are left out and join once their pixels are back.
   */
  composite(list: readonly { d: Drawing; color: string | null; alpha: number }[]): HTMLCanvasElement | null {
    const shown = list.filter((x) => !x.d.parked);
    if (!shown.length) return null;
    const key = shown.map((x) => `${x.d.id}|${x.d.rev}|${x.color ?? '-'}|${x.alpha}`).join(',');
    if (this.sheet && key === this.sheetKey) return this.sheet;
    const sheet = (this.sheet ??= makeCanvas(this.w, this.h));
    const g = sheet.getContext('2d');
    if (!g) throw new Error('2D canvas unavailable');
    g.globalAlpha = 1;
    g.clearRect(0, 0, this.w, this.h);
    for (const x of shown) {
      const ghost = this.ghost(x.d, x.color);
      if (!ghost) continue;
      g.globalAlpha = x.alpha;
      g.drawImage(ghost, 0, 0);
    }
    g.globalAlpha = 1;
    this.sheetKey = key;
    return sheet;
  }

  /** The tinted ghost of a drawing, or null while its pixels are parked. */
  ghost(d: Drawing, color: string | null): HTMLCanvasElement | null {
    if (d.parked) return null;
    const key = `${d.id}|${d.rev}|${color ?? '-'}`;
    const hit = this.map.get(key);
    if (hit) {
      // refresh recency
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const c = makeCanvas(this.w, this.h);
    const g = c.getContext('2d');
    if (!g) throw new Error('2D canvas unavailable');
    paintDrawing(g, d);
    if (color) {
      // Recolor everything drawn, keeping its alpha.
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, this.w, this.h);
    }
    this.map.set(key, c);
    while (this.map.size > MAX_CACHE) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      const c = this.map.get(oldest);
      if (c) free(c);
      this.map.delete(oldest);
    }
    return c;
  }
}

/** Give a canvas's memory back now instead of whenever the garbage collector runs (matters on iPad). */
function free(c: HTMLCanvasElement): void {
  c.width = 0;
  c.height = 0;
}
