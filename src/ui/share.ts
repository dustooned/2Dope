import { playbackBounds } from '../core/playback';
import { importStudioIcon, paintStudioTag, readStudioTag, studioIcon, studioTagSize } from '../io/studiotag';
import { exportMultiClip, planMultiClip } from '../io/multiclip';
import { EXPORT_TARGETS, PURPOSE_EXPORTS, type ExportKind } from '../core/projectstarter';
import { exportSpriteSheet, exportSpriteFrames, planSpriteSheet, type SpriteOptions, type SpritePlan } from '../io/spritesheet';
import { soundReady } from '../view/effects';
import { captionFontsReady } from '../view/captionfonts';
import type { App, Workspace } from '../app';
import { compLength, deliverySize, frameContent, exportComp } from '../core/comp';
import { soundStart } from '../core/audio';
import type { Drawing } from '../core/project';
import { boardCues, toSrt } from '../core/dialogue';
import { animaticLength, animaticOptions, animaticPicture, boardOf, paintAnimatic, type AnimaticOptions } from '../io/animatic';
import { DEFAULT_APNG, exportApng, planApng, type ApngOptions } from '../io/apng';
import { planBlender } from '../io/blender';
import { exportGif, planGif } from '../io/exportgif';
import { readGifOptions, type GifOptions } from '../io/gifpalette';
import { DEFAULT_EXPORT, PASSES, sanitizeName, type ExportOptions, type Pass } from '../io/exportplan';
import { exportSequence } from '../io/exportseq';
import { exportVideo, videoSupport } from '../io/exportvideo';
import type { SoundBank } from '../io/sound';
import { planVideo, videoOptions, videoPresetOf, VIDEO_LITE_MAX_BYTES, VIDEO_MAX_BYTES, VIDEO_PRESETS, type VideoOptions } from '../io/videoplan';
import { DEFAULT_STORYBOARD, type StoryboardOptions } from '../io/storyboard';
import { storyboardPdf, storyboardPngs } from '../io/storyboardexport';
import { drawComp, releaseScratch, setExportStamp } from '../view/composite';
import { decorate } from './icons';
import { el } from './dom';
import { exportArt } from './starterart';
import { outputSize, sampling, type RasterOutput } from '../io/outputsize';
import { holdModal, type ModalHold } from './modalpanel';
import { setCalmEffects, strobeWarnings } from '../core/effects';

const VIDEO_KEY = '2dope.video-export';
const KIND_KEY = '2dope.share.kind';
const GIF_ALPHA_KEY = '2dope.gif.alpha';
const GIF_KEY = '2dope.gif.options';
const APNG_KEY = '2dope.share.apng';
const FRAMES_KEY = '2dope.share.frames';
const PICTURE_KEY = '2dope.share.picture';
const STAMP_KEY = '2dope.share.stamp';
const STUDIO_KEY = '2dope.share.studio-tag';
const ANIMATIC_KEY = '2dope.share.animatic';
/** The storyboard sheet settings (the key the Story export dialog used, so earlier choices carry over). */
const BOARD_KEY = '2dope.board.export';
const BLENDER_KEY = '2dope.share.blender';

/** "1 frame", "2 frames". */
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fileSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
function load<T>(key: string, fallback: T): T {
  try { const v = JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; return v && typeof v === 'object' ? { ...fallback, ...v } : fallback; } catch { return fallback; }
}
function save(key: string, v: unknown): void {
  try { localStorage.setItem(key, typeof v === 'string' ? v : JSON.stringify(v)); } catch { /* optional */ }
}

export type ShareKind = ExportKind;
type Kind = ShareKind;
const KINDS: { id: Kind; label: string; hint: string; icon: string }[] = [
  { id: 'video', label: 'Video', hint: 'MP4 or WebM, with sound', icon: 'play' },
  { id: 'animatic', label: 'Animatic', hint: 'board panels on their timing, with sound', icon: 'board' },
  { id: 'gif', label: 'GIF', hint: 'looping, plays anywhere', icon: 'flipbook' },
  { id: 'apng', label: 'Animated PNG', hint: 'looping, see-through, full colour', icon: 'layers' },
  { id: 'sprite', label: 'Sprite Sheet', hint: 'one animation as a PNG grid + JSON', icon: 'layers' },
  { id: 'frames', label: 'PNG frames', hint: 'a ZIP of numbered pictures', icon: 'copy' },
  { id: 'picture', label: 'Picture', hint: 'this frame as a PNG', icon: 'gallery' },
  { id: 'board', label: 'Storyboard', hint: 'PDF sheets or panel images', icon: 'board' },
  { id: 'blender', label: 'Blender', hint: 'an editable scene package', icon: 'motion' },
  { id: 'backup', label: 'Project file', hint: 'a .2dope backup to keep', icon: 'export' },
];

interface FrameOpts extends RasterOutput { passes: Pass[]; scale: number; background: 'transparent' | 'white'; start: number; name: string }
interface PictureOpts extends RasterOutput { scale: number; background: 'transparent' | 'white' }
interface BoardOpts extends StoryboardOptions { format: 'pdf' | 'png' }

function boardOpts(raw: unknown): BoardOpts {
  const r = raw && typeof raw === 'object' ? (raw as Partial<BoardOpts>) : {};
  return {
    format: r.format === 'png' ? 'png' : 'pdf',
    paper: r.paper === 'a4' ? 'a4' : DEFAULT_STORYBOARD.paper,
    perPage: r.perPage === 2 || r.perPage === 6 ? r.perPage : 4,
    captions: r.captions !== false,
    picture: r.picture === 'shot' ? 'shot' : 'board',
  };
}

export interface ShareHooks {
  sounds: SoundBank;
  backup(): void;
  onOpenChange(open: boolean): void;
  /** Replay this session's time-lapse. */
  timelapse?(): void;
}

/**
 * Share (the last mode): watch the whole shot as it will come out, pick a format (every export is
 * here), set its one main choice, with the rest under Advanced, check for surprises, make it, look
 * at the result, then save it or send it (the system share sheet on iPad).
 */
export class ShareView {
  onBundle: ((comp: string) => void) | null = null;
  private readonly root = el('div', { class: 'share', role: 'dialog', 'aria-label': 'Share', hidden: '', 'data-own-keys': '' });
  private readonly canvas = el('canvas', { class: 'share-canvas', 'aria-label': 'Preview of the shot' });
  private readonly tileCanvas = el('canvas', { class: 'share-canvas share-tile-repeat', 'aria-label': '3 by 3 repeated tile preview', hidden: '' });
  private readonly preview = el('div', { class: 'share-preview' });
  private readonly groundGuide = el('div', { class: 'sprite-ground-guide', 'aria-hidden': 'true', hidden: '' });
  private readonly side = el('div', { class: 'share-side' });
  private readonly scrub = el('input', { type: 'range', min: '0', max: '0', step: '1', 'aria-label': 'Preview position', class: 'share-scrub' });
  private readonly time = el('span', { class: 'share-time' });
  private readonly playBtn = el('button', { type: 'button', class: 'share-play', 'aria-label': 'Play' }, 'Play');
  private kind: Kind = (() => { try { const k = localStorage.getItem(KIND_KEY); return KINDS.some((x) => x.id === k) ? (k as Kind) : 'video'; } catch { return 'video'; } })();
  private opts: VideoOptions = (() => { try { return videoOptions(JSON.parse(localStorage.getItem(VIDEO_KEY) ?? 'null')); } catch { return videoOptions(null); } })();
  private gifAlpha = (() => { try { return localStorage.getItem(GIF_ALPHA_KEY) === '1'; } catch { return false; } })();
  /** Colours, loop, dither, palette and resampling for GIFs (remembered on this device). */
  private gif: GifOptions = readGifOptions((() => { try { return JSON.parse(localStorage.getItem(GIF_KEY) ?? 'null'); } catch { return null; } })());
  private apng: ApngOptions = load(APNG_KEY, DEFAULT_APNG);
  /** The assignment label (burned into video, GIF, animated PNG and pictures when on). */
  private stamp: { on: boolean; name: string; klass: string } = load(STAMP_KEY, { on: false, name: '', klass: '' });
  private get stampText(): string | null {
    const s = this.stamp;
    if (!s.on || !(s.name.trim() || s.klass.trim())) return null;
    const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    return [s.name.trim(), s.klass.trim(), date].filter(Boolean).join(' \u00b7 ');
  }
  private frames: FrameOpts = load(FRAMES_KEY, { passes: ['combined'] as Pass[], scale: 1, background: 'transparent' as const, start: 1, name: '' });
  private picture: PictureOpts = load(PICTURE_KEY, { scale: 1, background: 'transparent' as const });
  private studioTag = readStudioTag(load(STUDIO_KEY, null));
  private studioImage: HTMLImageElement | null = null;
  private studioSource = '';
  private studioImport = 0;
  /** One set of animatic and storyboard choices, whichever mode Share was opened from. */
  private animatic: AnimaticOptions = (() => { try { return animaticOptions(JSON.parse(localStorage.getItem(ANIMATIC_KEY) ?? 'null')); } catch { return animaticOptions(null); } })();
  /** Blender: planes the size of their art (default) or the whole page. */
  private blender: { trim: boolean } = load(BLENDER_KEY, { trim: true });
  private sheets: BoardOpts =(() => { try { return boardOpts(JSON.parse(localStorage.getItem(BOARD_KEY) ?? 'null')); } catch { return boardOpts(null); } })();
  private sprite: SpriteOptions = { name: 'walk', range: 'all', start: 0, end: 1, columns: 4, pivot: 'bottom-center', loop: true };
  private spritePreviewPlan: SpritePlan | null = null;
  private spriteClock: { time: number; frame: number } | null = null;
  private extraUrl: string | null = null;
  private advancedOpen = false;
  private formatsOpen = false;
  private target = 'all';
  private keepOutputRatio = true;
  private actualPixels = false;
  private spriteZoom = 'fit';
  private spriteBackground = 'checker';
  private spriteGroundGuide = false;
  private tileRepeat = false;
  private batchClips = new Set<string>();
  private batchOwner: object | null = null;
  private savedAnimation: { project: object; comp: string; id: string } | null = null;
  private previewKey = '';
  private previewProject: object | null = null;
  private targetProject: object | null = null;
  private prevWs: Workspace | null = null;
  private abort: AbortController | null = null;
  private url: string | null = null;
  private raf = 0;
  private checkId = 0;
  private modal: ModalHold | null = null;
  private readonly back: HTMLButtonElement;

  constructor(private readonly app: App, private readonly hooks: ShareHooks) {
    const head = el('div', { class: 'share-head' });
    const back = el('button', { type: 'button', class: 'share-back', title: 'Back to your work (Esc)' }, 'Back'); this.back = back;
    decorate(back, 'close');
    back.addEventListener('click', () => this.close());
    head.append(back, el('span', { class: 'share-title' }, 'Share'), el('span', { class: 'share-sub' }, 'Choose a destination, check the preview, then export'));
    const help = el('button', { type: 'button', class: 'panel-help', 'aria-label': 'Share help', title: 'Open Share in the manual' }, '?');
    help.addEventListener('click', () => this.app.onOpenManual('export')); head.append(help);
    const bundle = el('button', { type: 'button', class: 'share-bundle' }, 'Hand-in bundle'); bundle.onclick = () => { if (this.abort) return; const comp = (exportComp(this.app.project) ?? this.app.project.comp).id; this.close(); this.onBundle?.(comp); }; head.append(bundle);
    if (hooks.timelapse) {
      const tl = el('button', { type: 'button', class: 'share-timelapse', title: 'Watch how this project was made, and save it as a GIF' }, '⏱ Time-lapse');
      tl.addEventListener('click', () => {
        this.spriteClock = null;
        this.app.pausePlayback();
        this.syncTransport();
        this.hooks.timelapse?.();
      });
      head.append(tl);
    }

    const stage = el('div', { class: 'share-stage' });
    const transport = el('div', { class: 'share-transport' });
    decorate(this.playBtn, 'play');
    this.playBtn.addEventListener('click', () => this.togglePlay());
    const first = el('button', { type: 'button', class: 'share-first', 'aria-label': 'Back to the start', title: 'Back to the start' }, 'Start');
    decorate(first, 'first');
    first.addEventListener('click', () => { this.spriteClock = null; this.app.setFrame(Number(this.scrub.min)); });
    this.scrub.addEventListener('input', () => { this.spriteClock = null; if (this.app.playing) this.app.togglePlay(); this.app.setFrame(Number(this.scrub.value)); });
    transport.append(first, this.playBtn, this.scrub, this.time);
    this.groundGuide.append(el('span', { class: 'sprite-ground-pivot' }));
    this.preview.append(this.canvas, this.tileCanvas, this.groundGuide);
    stage.append(this.preview, transport);

    const body = el('div', { class: 'share-body' });
    body.append(stage, this.side);
    this.root.append(head, body);
    document.body.append(this.root);

    this.root.addEventListener('keydown', (e) => {
      if (this.root.hidden) return;
      if (e.key === 'Tab') {
        const controls = [...this.root.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex]')]
          .filter(n => n.tabIndex >= 0 && !n.matches(':disabled') && n.getClientRects().length > 0);
        const edge = e.shiftKey ? controls[0] : controls.at(-1);
        if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? controls.at(-1) : controls[0])?.focus(); }
      }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (this.abort) this.abort.abort(); else this.close(); }
      else if (e.key === ' ' && e.target instanceof Element && !e.target.closest('button, a, input, select, textarea, summary, [contenteditable]')) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.togglePlay(); }
    });
    window.addEventListener('resize', () => { if (!this.root.hidden) this.draw(); });
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  /** The format picked last (Story opens on its own formats: Storyboard or Animatic). */
  get lastKind(): ShareKind {
    return this.kind;
  }

  show(kind?: ShareKind): void {
    if (this.open || this.app.strokeActive) return;
    if (this.targetProject !== this.app.project) {
      this.targetProject = this.app.project;
      const purpose = this.app.project.purpose;
      this.target = purpose === 'game' ? 'games' : purpose === 'board' ? 'story' : purpose === 'animation' || purpose === 'comic' ? 'web' : purpose === 'motion' ? 'editing' : 'all';
      if (!kind && purpose) this.kind = PURPOSE_EXPORTS[purpose][0]!;
    }
    if (kind && kind !== this.kind) { this.kind = kind; save(KIND_KEY, kind); }
    const app = this.app;
    // the whole shot: step out of any group in it, and let Motion keep the shot's drawings loaded.
    // A timeline that is not part of the shot (an asset opened on its own) stays open: that is what
    // Share shows and exports (exportComp); leaving it would switch the open timeline to the shot.
    const p = app.project;
    if (exportComp(p) === p.comps.get(p.main)) while (app.editor.crumbs().length > 1) if (!app.editor.exit()) break;
    if (this.kind === 'sprite' && app.playing) app.togglePlay();
    this.prevWs = app.workspace;
    if (app.workspace !== 'motion') app.setWorkspace('motion');
    this.root.hidden = false;
    document.body.classList.add('share-open');
    this.renderSide();
    this.loop();
    // a modal for keyboard and screen readers: the work behind is out of reach until Back
    this.modal = holdModal(this.root, this.back);
    this.hooks.onOpenChange(true);
  }

  close(): void {
    if (!this.open) return;
    this.spriteClock = null;
    this.abort?.abort();
    if (this.app.playing) this.app.togglePlay();
    cancelAnimationFrame(this.raf);
    this.root.hidden = true;
    document.body.classList.remove('share-open');
    this.releaseUrl();
    if (this.prevWs && this.prevWs !== this.app.workspace) this.app.setWorkspace(this.prevWs);
    this.prevWs = null;
    this.modal?.release(document.querySelector<HTMLElement>('#canvas')); this.modal = null;
    this.hooks.onOpenChange(false);
  }

  private releaseUrl(): void {
    if (this.url) URL.revokeObjectURL(this.url);
    if (this.extraUrl) URL.revokeObjectURL(this.extraUrl);
    this.url = this.extraUrl = null;
  }

  /** The shot's storyboard (the main comp's guide layer), or null. */
  private get board() {
    return boardOf(this.comp);
  }

  /** The animatic's video settings: the Video choices, never see-through (the panels sit on paper). */
  private get animaticVideo(): VideoOptions {
    return videoOptions({ ...this.opts, background: this.opts.background === 'transparent' ? 'white' : this.opts.background });
  }

  private togglePlay(): void {
    if (this.abort) return;
    if (this.kind === 'sprite') {
      if (this.spriteClock) { const frame = this.spriteFrame; this.spriteClock = null; this.app.setFrame(frame); }
      else { try { const p = this.spritePlan; const f = this.app.frame >= p.start && this.app.frame < p.end - 1 ? this.app.frame : p.start; this.spriteClock = { time: performance.now(), frame: f }; } catch { return; } }
    } else this.app.togglePlay();
    this.syncTransport();
  }

  private get spritePlan() { return planSpriteSheet(this.app.project, this.sprite, this.app.device.lite, this.app.device.limits.budget); }

  private get spriteFrame(): number {
    try {
      const p = this.spritePreviewPlan, clock = this.spriteClock;
      if (!p) return this.app.frame;
      if (!clock) return Math.max(p.start, Math.min(p.end - 1, this.app.frame));
      const f = clock.frame - p.start + Math.floor((performance.now() - clock.time) * p.fps / 1000);
      if (!p.loop && f >= p.frames) { this.spriteClock = null; this.app.setFrame(p.end - 1); return p.end - 1; }
      return p.start + f % p.frames;
    } catch { return this.app.frame; }
  }

  private get comp() {
    const p = this.app.project;
    // the storyboard and animatic belong to the shot; the rest is what Motion shows (exportComp)
    if (this.kind === 'board' || this.kind === 'animatic') return p.comps.get(p.main) ?? p.comp;
    return exportComp(p) ?? p.comp;
  }

  /** What a final render delivers: a camera box's window, or the page (sprites and boards keep the page). */
  private get delivered(): { width: number; height: number } {
    const c = this.comp;
    return this.kind === 'sprite' || this.kind === 'board' || this.kind === 'animatic' ? { width: c.width, height: c.height } : deliverySize(c);
  }

  /** Does the chosen format keep see-through areas? (The preview shows a checkerboard then.) */
  private get seeThrough(): boolean {
    switch (this.kind) {
      case 'video': return this.opts.background === 'transparent';
      case 'gif': return this.gifAlpha;
      case 'apng': return this.apng.background === 'transparent';
      case 'sprite': return true;
      case 'frames': return this.frames.background === 'transparent';
      case 'picture': return this.picture.background === 'transparent';
      default: return false;
    }
  }

  /** Redraw while open (the shot's drawings may still be coming back from storage). */
  private loop(): void {
    cancelAnimationFrame(this.raf);
    const tick = () => {
      if (this.root.hidden) return;
      if (this.kind === 'sprite' && this.spriteClock && !this.abort) { const f = this.spriteFrame; if (f !== this.app.frame) this.app.setFrame(f); }
      // Display → Calm flashing effects holds the preview's random patterns too; the export itself is unchanged
      setCalmEffects(this.app.display.flashing === 'calm' ? Math.ceil(this.app.project.fps / 2) : 0);
      try { this.draw(); } finally { setCalmEffects(0); }
      this.syncTransport();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private draw(): void {
    const c = this.comp;
    const image = this.kind === 'sprite' || this.kind === 'picture' || this.kind === 'frames' || this.kind === 'apng';
    const frameSize = this.delivered;
    let target = { ...frameSize };
    try { if (image) target = this.outputDimensions; } catch { return; }
    if (target.width !== target.height) this.tileRepeat = false;
    const repeat = this.kind === 'sprite' && this.tileRepeat;
    const repeatToggle = this.side.querySelector<HTMLInputElement>('[aria-label="Repeat tile 3 by 3"]');
    if (repeatToggle) { repeatToggle.disabled = target.width !== target.height; repeatToggle.checked = this.tileRepeat; }
    const artHeight = target.height;
    if (this.kind === 'picture') {
      try { target = studioTagSize(target.width, target.height, this.studioTag, this.app.device.lite); } catch { return; }
      if (this.studioSource !== this.studioTag.icon) {
        const source = this.studioSource = this.studioTag.icon; this.studioImage = null;
        void studioIcon(source).then(image => { if (source === this.studioSource) { this.studioImage = image; this.previewKey = ''; this.draw(); } }).catch(() => {});
      }
    }
    const display = { width: target.width * (repeat ? 3 : 1), height: target.height * (repeat ? 3 : 1) };
    const host = this.preview.parentElement!;
    const availW = Math.max(80, host.clientWidth - 24);
    const availH = Math.max(80, host.clientHeight - 80);
    const fixedZoom = this.kind === 'sprite' ? (this.spriteZoom === 'fit' ? 0 : Number(this.spriteZoom)) : image && this.actualPixels ? 1 : 0;
    const k = fixedZoom || Math.min(availW / display.width, availH / display.height);
    const cssW = Math.max(1, Math.round(display.width * k)), cssH = Math.max(1, Math.round(display.height * k));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = image ? target.width : Math.round(cssW * dpr), h = image ? target.height : Math.round(cssH * dpr);
    host.classList.toggle('actual-pixels', !!fixedZoom);
    const resized = this.canvas.width !== w || this.canvas.height !== h;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.hidden = repeat; this.tileCanvas.hidden = !repeat;
    if (!repeat && this.tileCanvas.width) this.tileCanvas.width = this.tileCanvas.height = 0;
    this.tileCanvas.style.width = `${cssW}px`; this.tileCanvas.style.height = `${cssH}px`;
    this.preview.style.width = `${cssW}px`; this.preview.style.height = `${cssH}px`;
    this.groundGuide.hidden = this.kind !== 'sprite' || !this.spriteGroundGuide || repeat;
    this.groundGuide.style.top = this.sprite.pivot === 'center' ? '50%' : '100%';
    this.canvas.style.background = this.kind === 'sprite' && this.spriteBackground !== 'checker'
      ? this.spriteBackground === 'light' ? '#f4f4f7' : '#202024'
      : image && this.seeThrough ? 'conic-gradient(#c6c7cf 25%, #e4e5eb 0 50%, #c6c7cf 0 75%, #e4e5eb 0) 0 0 / 16px 16px' : '';
    this.canvas.style.imageRendering = this.kind === 'sprite' && fixedZoom || this.rasterSettings.resampling === 'pixel' ? 'pixelated' : 'auto';
    this.tileCanvas.style.background = this.canvas.style.background;
    this.tileCanvas.style.imageRendering = this.canvas.style.imageRendering;
    if (image) {
      const frame = this.kind === 'sprite' ? this.spriteFrame : this.app.frame;
      const content = frameContent(this.app.project.comps, c.id, frame);
      const residency = [...content.drawings].map(id => !!this.app.project.drawings.get(id)?.parked);
      const key = JSON.stringify([this.kind, w, h, frame, content.key, residency, this.rasterSettings, this.stampText, repeat, this.kind === 'picture' ? this.studioTag : null]);
      const settledMedia = !content.videos.length && !this.app.project.fonts.size && !this.app.project.sounds.size;
      if (settledMedia && !resized && key === this.previewKey && this.previewProject === this.app.project) return;
      this.previewKey = key; this.previewProject = this.app.project;
    } else this.previewKey = '';
    const g = this.canvas.getContext('2d')!;
    sampling(g, this.rasterSettings.resampling);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (image && this.seeThrough) {
      g.clearRect(0, 0, w, h);
    } else if (this.seeThrough) {
      // a checkerboard shows what will be see-through
      const s = Math.max(8, Math.round(12 * dpr));
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = ((x + y) / s) % 2 ? '#d7d7de' : '#f4f4f7'; g.fillRect(x, y, s, s); }
    } else {
      const black = ((this.kind === 'video' || this.kind === 'animatic') && this.opts.background === 'black') || (this.kind === 'apng' && this.apng.background === 'black');
      g.fillStyle = black ? '#000' : '#fff';
      g.fillRect(0, 0, w, h);
    }
    g.setTransform(w / frameSize.width, 0, 0, (this.kind === 'picture' ? artHeight : h) / frameSize.height, 0, 0);
    const stamped = this.kind === 'video' || this.kind === 'animatic' || this.kind === 'gif' || this.kind === 'apng' || this.kind === 'picture';
    setExportStamp(stamped ? this.stampText : null);
    const board = this.board;
    try {
      if (this.kind === 'sprite') {
        const native = document.createElement('canvas'); native.width = c.width; native.height = c.height;
        try {
          drawComp(native.getContext('2d')!, this.app.project, c.id, this.spriteFrame, { camera: true, export: true, backgrounds: false });
          g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(native, 0, 0, w, h);
          if (repeat) {
            const size = Math.min(512, w), out = this.tileCanvas;
            if (out.width !== size * 3 || out.height !== size * 3) { out.width = out.height = size * 3; }
            const tiled = out.getContext('2d')!; tiled.clearRect(0,0,out.width,out.height); sampling(tiled,this.rasterSettings.resampling);
            for (let row=0;row<3;row++) for (let col=0;col<3;col++) tiled.drawImage(this.canvas,0,0,w,h,col*size,row*size,size,size);
          }
        } finally { native.width = native.height = 0; }
        return;
      }
      if ((this.kind === 'animatic' || this.kind === 'board') && board) {
        // what the animatic (or a sheet's picture) shows at this frame, subtitles included
        g.setTransform(1, 0, 0, 1, 0, 0);
        const o = this.kind === 'animatic' ? this.animatic : { picture: this.sheets.picture, burn: false, srt: false };
        const frame = Math.min(this.app.frame, Math.max(0, animaticLength(board) - 1));
        paintAnimatic(g, this.app.project, c, board, frame, o, boardCues(board.exposures, board.start), w, h);
        return;
      }
      drawComp(g, this.app.project, c.id, Math.min(this.app.frame, compLength(c, this.app.project.comps) - 1), { camera: true, export: true, backgrounds: true, frame: frameSize });
      if (this.kind === 'picture') paintStudioTag(g, w, artHeight, this.studioTag, this.studioImage);
    } finally {
      setExportStamp(null);
    }
  }

  private get rasterSettings(): RasterOutput {
    return this.kind === 'sprite' ? this.sprite : this.kind === 'frames' ? this.frames : this.kind === 'picture' ? this.picture : this.kind === 'apng' ? this.apng : {};
  }

  private get outputDimensions(): { width: number; height: number } {
    const c = this.delivered;
    if (this.kind === 'apng') { const p = planApng(this.app.project, this.apng, this.app.device.lite); return { width: p.width, height: p.height }; }
    return outputSize(c.width, c.height, this.rasterSettings, this.kind === 'frames' ? this.frames.scale : this.kind === 'picture' ? this.picture.scale : 1, this.app.device.lite);
  }

  private syncTransport(): void {
    const c = this.comp;
    const len = Math.max(1, compLength(c, this.app.project.comps));
    let start = 0, end = len;
    if (this.kind === 'sprite' && this.spritePreviewPlan) { start = this.spritePreviewPlan.start; end = this.spritePreviewPlan.end; }
    const frame = this.kind === 'sprite' ? this.spriteFrame : this.app.frame;
    this.scrub.min = String(start);
    this.scrub.max = String(end - 1);
    if (document.activeElement !== this.scrub) this.scrub.value = String(Math.max(start, Math.min(frame, end - 1)));
    const digits = this.kind === 'sprite' ? 2 : 1;
    this.time.textContent = `${((frame - start) / c.fps).toFixed(digits)} s / ${((end - start) / c.fps).toFixed(digits)} s`;
    const playing = this.kind === 'sprite' ? !!this.spriteClock : this.app.playing;
    if (this.playBtn.dataset.state !== String(playing)) {
      this.playBtn.dataset.state = String(playing);
      this.playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      decorate(this.playBtn, playing ? 'pause' : 'play');
    }
  }

  /** What could surprise you in the movie: hidden layers, muted sounds, sound past the end. */
  private checks(): { ok: boolean; text: string }[] {
    if (this.kind === 'blender') return this.blenderChecks();
    const c = this.comp;
    const comps = this.app.project.comps;
    const len = compLength(c, comps);
    const out: { ok: boolean; text: string }[] = [];
    out.push({ ok: len / c.fps >= 1, text: `${count(len, 'frame')} ·${(len / c.fps).toFixed(1)} seconds at ${c.fps} fps${len / c.fps < 1 ? ' (very short)' : ''}` });
    const hidden = c.layers.filter((l) => (l.kind === 'drawings' || l.kind === 'comp') && !l.visible && !(l.kind === 'drawings' && l.guide));
    if (hidden.length) out.push({ ok: false, text: `Hidden, so not included: ${hidden.map((l) => l.name).slice(0, 4).join(', ')}${hidden.length > 4 ? ` and ${hidden.length - 4} more` : ''}` });
    const board = this.board;
    const clips = c.audio ?? [];
    if (this.kind === 'animatic') {
      out.length = 0;
      if (!board) return [{ ok: false, text: 'No storyboard yet: add panels in Story first' }];
      const n = board.exposures.length, end = animaticLength(board);
      out.push({ ok: true, text: `${n} panel${n === 1 ? '' : 's'} · ${(end / c.fps).toFixed(1)} seconds at ${c.fps} fps` });
      const cues = boardCues(board.exposures, board.start);
      const said = new Set(cues.map((q) => q.panel)).size;
      out.push(cues.length ? { ok: true, text: `${cues.length} subtitle line${cues.length === 1 ? '' : 's'} on ${said} of ${n} panels` } : { ok: false, text: 'No dialogue lines yet: type them on the Story cards' });
      if (end < len) out.push({ ok: true, text: `It ends with the last panel (the shot runs ${((len - end) / c.fps).toFixed(1)} s longer)` });
    } else if (board) out.push({ ok: true, text: board.guideExport ? 'The storyboard is included' : 'The storyboard stays out (it is a guide)' });
    if (this.kind === 'video' || this.kind === 'animatic') {
      const muted = clips.filter((s) => s.muted);
      if (muted.length) out.push({ ok: false, text: `Muted sound: ${muted.map((s) => s.name).join(', ')}` });
      const late = clips.filter((s) => { const st = soundStart(s, c); return st !== null && st + (s.trimOut - s.trimIn) * c.fps > len + 1; });
      if (late.length) out.push({ ok: false, text: `Sound runs past the end and is cut: ${late.map((s) => s.name).join(', ')}` });
      if (!clips.length) out.push({ ok: true, text: 'No sound' });
      if (this.kind === 'video' && this.opts.background === 'transparent') out.push({ ok: true, text: 'See-through video is WebM: it plays in browsers and video editors; for Photos use a background' });
    } else if (clips.some((s) => !s.muted) && (this.kind === 'gif' || this.kind === 'apng' || this.kind === 'frames')) {
      out.push({ ok: false, text: 'This format has no sound: make a video to keep it' });
    }
    return out;
  }

  /** What Blender gets, and what it gets in a simpler form (the planner's notes). */
  private blenderChecks(): { ok: boolean; text: string }[] {
    try {
      const plan = planBlender(this.app.project, '');
      const main = plan.scene.comps[plan.scene.main]!;
      const precomps = Object.keys(plan.scene.comps).length - 1;
      const out = [{ ok: true, text: `${count(main.layers.length, 'layer')}${precomps ? ` and ${count(precomps, 'precomp')}` : ''} · ${count(main.length, 'frame')} at ${main.fps} fps` }];
      if (plan.scene.board) out.push({ ok: true, text: `The storyboard as ${count(plan.scene.board.length, 'timeline marker')}` });
      for (const n of plan.notes) if (!n.startsWith('The storyboard')) out.push({ ok: false, text: n });
      return out;
    } catch (e) {
      return [{ ok: false, text: e instanceof Error ? e.message : String(e) }];
    }
  }

  private renderSide(): void {
    this.releaseUrl();
    const s = this.side;
    s.replaceChildren();
    const target = EXPORT_TARGETS.find(t => t.id === this.target) ?? EXPORT_TARGETS[0]!;
    const targetRow = el('label', { class: 'share-row' });
    const targetPicker = el('select', { 'aria-label': 'Export destination' });
    for (const t of EXPORT_TARGETS) targetPicker.append(el('option', { value: t.id }, t.label));
    targetPicker.value = target.id;
    targetPicker.onchange = () => { this.target = targetPicker.value; this.renderSide(); this.side.querySelector<HTMLSelectElement>('[aria-label="Export destination"]')?.focus(); };
    targetRow.append(el('span', {}, 'Destination'), targetPicker);
    const guide = el('div', { class: 'share-target-guide' });
    guide.append(el('p', { class: 'hint' }, target.hint));
    if (target.url) guide.append(el('a', { href: target.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open import guide ↗'));
    s.append(targetRow, guide);
    // photosensitive safety (WCAG 2.3.1): say which effects can strobe before anything is exported
    const p = this.app.project, strobes = strobeWarnings(p.comps, (exportComp(p) ?? p.comp).id);
    if (strobes.length) {
      const note = el('div', { class: 'share-flash-warning', role: 'note', 'aria-label': 'Flashing warning' });
      note.append(el('strong', {}, '⚠ Flashing warning'), el('p', {}, 'Fast flashing can trigger seizures in some viewers. These effects change more than 3 times a second:'));
      const list = el('ul');
      for (const w of strobes.slice(0, 6)) list.append(el('li', {}, `${w.effect} on “${w.layer}”: ${w.perSecond} times a second.`));
      note.append(list, el('p', { class: 'hint' }, 'Lower its Strength, slow it down with Changes in the effect’s Advanced options, or put a flashing warning at the start of your video when you share it.'));
      s.append(note);
    }
    const primary: Kind[] = target.kinds.length ? target.kinds : this.prevWs === 'board' ? PURPOSE_EXPORTS.board : this.app.project.purpose ? PURPOSE_EXPORTS[this.app.project.purpose] : ['video', 'gif', 'picture', 'backup'];
    const formats = el('div', { class: 'share-formats', role: 'radiogroup', 'aria-label': 'Export format' });
    const grid = el('div', { class: 'share-kinds' });
    const more = el('details', { class: 'share-more-formats' });
    more.open = this.formatsOpen || !primary.includes(this.kind);
    more.addEventListener('toggle', () => { if (more.isConnected) this.formatsOpen = more.open; });
    const summary = el('summary', {}, 'More formats · all outputs');
    decorate(summary, 'more');
    const others = el('div', { class: 'share-kinds' });
    more.append(summary, others);
    const buttons = new Map<Kind, HTMLButtonElement>();
    for (const k of KINDS) {
      const b = el('button', { type: 'button', role: 'radio', 'aria-label': k.label, 'aria-checked': String(this.kind === k.id), 'data-share-kind': k.id, title: k.hint });
      b.tabIndex = this.kind === k.id ? 0 : -1;
      b.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        const visible = [...formats.querySelectorAll<HTMLButtonElement>('[role="radio"]')].filter(n => n.getClientRects().length > 0);
        const i = visible.indexOf(b), delta = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? visible.length - 1 : (i + delta + visible.length) % visible.length;
        visible[next]?.click();
      });
      b.append(exportArt(k.id));
      b.append(el('strong', {}, k.label), el('span', {}, k.hint));
      b.addEventListener('click', () => {
        this.spriteClock = null;
        if (k.id === 'sprite' && this.app.playing) this.app.togglePlay();
        this.kind = k.id;
        this.formatsOpen = more.open;
        save(KIND_KEY, k.id);
        this.renderSide();
        this.side.querySelector<HTMLButtonElement>(`[data-share-kind="${k.id}"]`)?.focus({ preventScroll: true });
      });
      buttons.set(k.id, b);
      if (!primary.includes(k.id)) others.append(b);
    }
    for (const id of primary) grid.append(buttons.get(id)!);
    formats.append(grid, more);
    s.append(el('h3', {}, 'Export format'), formats);

    const main = el('div', { class: 'share-settings' });
    const adv = el('details', { class: 'share-advanced' });
    if (this.advancedOpen) adv.setAttribute('open', '');
    adv.addEventListener('toggle', () => { this.advancedOpen = adv.open; });
    adv.append(el('summary', {}, 'Advanced'));
    const advBody = el('div', { class: 'share-settings' });
    adv.append(advBody);
    const select = (into: HTMLElement, label: string, value: string, choices: [string, string][], change: (v: string) => void) => {
      const row = el('label', { class: 'share-row' });
      const input = el('select', { 'aria-label': label });
      for (const [v, t] of choices) input.append(el('option', { value: v }, t));
      input.value = value;
      input.addEventListener('change', () => { change(input.value); this.draw(); void this.summary(); });
      row.append(el('span', {}, label), input);
      into.append(row);
      return input;
    };
    const setVideo = (patch: Partial<VideoOptions>) => {
      this.opts = videoOptions({ ...this.opts, ...patch });
      save(VIDEO_KEY, this.opts);
      // an Advanced change can leave a preset: the Preset row follows
      const preset = this.side.querySelector<HTMLSelectElement>('select[aria-label="Preset"]');
      if (preset) preset.value = videoPresetOf(this.opts) ?? 'custom';
    };
    const bg3: [string, string][] = [['transparent', 'See-through'], ['white', 'White'], ['black', 'Black']];
    if (['sprite', 'picture', 'frames', 'apng'].includes(this.kind)) {
      const current = this.rasterSettings;
      const remember = () => { if (this.kind === 'picture') save(PICTURE_KEY, this.picture); else if (this.kind === 'frames') save(FRAMES_KEY, this.frames); else if (this.kind === 'apng') save(APNG_KEY, this.apng); };
      const sizing = el('fieldset', { class: 'share-output-size' });
      sizing.append(el('legend', {}, this.kind === 'sprite' ? 'Size of each sprite cell' : 'Output dimensions'));
      let size: { width: number; height: number };
      try { size = this.outputDimensions; } catch { size = current.output ?? { ...this.delivered }; }
      const width = el('input', { type: 'number', min: '1', max: '8192', step: '1', value: String(size.width), 'aria-label': 'Output width' });
      const height = el('input', { type: 'number', min: '1', max: '8192', step: '1', value: String(size.height), 'aria-label': 'Output height' });
      const change = (axis: 'width' | 'height') => {
        const requested = { width: Number(width.value), height: Number(height.value) };
        if (this.keepOutputRatio) {
          const ratio = this.delivered;
          if (axis === 'width') requested.height = Math.max(1, Math.round(requested.width * ratio.height / ratio.width));
          else requested.width = Math.max(1, Math.round(requested.height * ratio.width / ratio.height));
        }
        this.rasterSettings.output = requested; width.value = String(requested.width); height.value = String(requested.height);
        const preset = this.side.querySelector<HTMLSelectElement>('[aria-label="Size"]'); if (preset) preset.value = 'custom';
        remember(); this.draw(); void this.summary();
      };
      width.onchange = () => change('width'); height.onchange = () => change('height');
      const dims = el('div', { class: 'share-output-fields' });
      for (const [text, input] of [['Width', width], ['Height', height]] as const) { const label = el('label'); label.append(el('span', {}, text), input); dims.append(label); }
      const lock = el('label', { class: 'share-row toggle' }); const box = el('input', { type: 'checkbox', 'aria-label': 'Keep output proportions' }); box.checked = this.keepOutputRatio;
      box.onchange = () => { this.keepOutputRatio = box.checked; }; lock.append(box, el('span', {}, 'Keep proportions'));
      const native = el('button', { type: 'button' }, 'Reset to project size');
      native.onclick = () => { this.rasterSettings.output = undefined; if (this.kind === 'picture') this.picture.scale = 1; if (this.kind === 'frames') this.frames.scale = 1; if (this.kind === 'apng') this.apng.size = 0; remember(); this.renderSide(); this.draw(); };
      sizing.append(dims, lock, native); main.append(sizing);
      select(main, 'Scaling', current.resampling ?? 'smooth', [['smooth', 'Smooth artwork'], ['pixel', 'Crisp pixels']], v => { this.rasterSettings.resampling = v as RasterOutput['resampling']; remember(); });
      if (this.kind === 'sprite') {
        select(main, 'Preview zoom', this.spriteZoom, [['fit', 'Fit to screen'], ['1', '1× · actual output pixels'], ['2', '2×'], ['4', '4×']], v => { this.spriteZoom = v; });
        select(main, 'Preview background', this.spriteBackground, [['checker', 'Checkerboard'], ['light', 'Light'], ['dark', 'Dark']], v => { this.spriteBackground = v; });
        const repeatLabel = el('label', { class: 'share-row toggle' });
        const repeat = el('input', { type: 'checkbox', 'aria-label': 'Repeat tile 3 by 3' }); repeat.checked = this.tileRepeat;
        repeat.disabled = size.width !== size.height;
        repeat.onchange = () => { this.tileRepeat = repeat.checked; this.draw(); };
        repeatLabel.append(repeat, el('span', {}, 'Repeat tile 3×3')); main.append(repeatLabel);
        main.append(el('p', { class: 'hint' }, 'Use square output cells to check tile seams. Repeats hide the ground guide and do not change exports. Large tiles use reduced preview detail; turn repeat off to inspect exact output pixels.'));
        const guideLabel = el('label', { class: 'share-row toggle' });
        const guide = el('input', { type: 'checkbox', 'aria-label': 'Show ground guide' }); guide.checked = this.spriteGroundGuide;
        guide.onchange = () => { this.spriteGroundGuide = guide.checked; this.draw(); };
        guideLabel.append(guide, el('span', {}, 'Show ground guide')); main.append(guideLabel);
        main.append(el('p', { class: 'hint' }, 'The ground guide follows the fixed pivot across every frame and stays out of exports.'));
        main.append(el('p', { class: 'hint' }, 'Zoom and background affect only this preview. Exported sprites stay transparent.'));
      } else select(main, 'Preview', this.actualPixels ? 'actual' : 'fit', [['fit', 'Fit to screen'], ['actual', '100% · actual output pixels']], v => { this.actualPixels = v === 'actual'; });
      main.append(el('p', { class: 'hint' }, 'Preview renders at output resolution. 100% shows one output pixel per screen CSS pixel; scroll to inspect. Fractional scaling can change pixel patterns.'));
    }

    // a Check list (what could surprise you) for the movies and the Blender package
    let checked = true;
    if (this.kind === 'video') {
      select(main, 'Preset', videoPresetOf(this.opts) ?? 'custom', [...VIDEO_PRESETS.map((p): [string, string] => [p.id, `${p.label} · ${p.hint}`]), ['custom', 'Your own settings (Advanced)']], (v) => { const p = VIDEO_PRESETS.find((x) => x.id === v); if (p) setVideo(p.opts); this.renderSide(); });
      select(main, 'Background', this.opts.background, [['white', 'White'], ['black', 'Black'], ['transparent', 'See-through (WebM)']], (v) => { setVideo({ background: v as VideoOptions['background'] }); this.renderSide(); });
      select(advBody, 'Size', this.opts.size, [['720p', '720p · smaller file'], ['1080p', '1080p · full HD'], ['original', 'Original size']], (v) => setVideo({ size: v as VideoOptions['size'] }));
      select(advBody, 'Quality', this.opts.quality, [['standard', 'Standard'], ['high', 'High']], (v) => setVideo({ quality: v as VideoOptions['quality'] }));
      const file = select(advBody, 'File', this.opts.format, [['mp4', 'MP4 · plays everywhere'], ['webm', 'WebM']], (v) => setVideo({ format: v as VideoOptions['format'] }));
      if (this.opts.background === 'transparent') { file.value = 'webm'; file.disabled = true; file.title = 'See-through video is always WebM: MP4 cannot hold transparency'; }
    } else if (this.kind === 'gif') {
      const row = el('label', { class: 'share-row toggle' });
      const box = el('input', { type: 'checkbox' });
      box.checked = this.gifAlpha;
      box.addEventListener('change', () => { this.gifAlpha = box.checked; save(GIF_ALPHA_KEY, box.checked ? '1' : '0'); this.draw(); });
      row.append(box, el('span', {}, 'See-through background (hard edges)'));
      main.append(row);
      const setGif = (patch: Partial<GifOptions>) => { this.gif = readGifOptions({ ...this.gif, ...patch }); save(GIF_KEY, this.gif); };
      select(advBody, 'Colours', String(this.gif.colors), [['256', '256 \u00b7 most'], ['128', '128'], ['64', '64'], ['32', '32'], ['16', '16'], ['8', '8'], ['4', '4'], ['2', '2 \u00b7 fewest']], (v) => setGif({ colors: Number(v) }));
      select(advBody, 'Dither', this.gif.dither === 'ordered' ? `ordered${this.gif.ditherScale}` : this.gif.dither, [['none', 'None \u00b7 flat colours'], ['ordered1', 'Grid dots \u00b7 big'], ['ordered2', 'Grid dots'], ['ordered3', 'Grid dots \u00b7 fine'], ['diffusion', 'Scattered (error diffusion)']], (v) => setGif(v.startsWith('ordered') ? { dither: 'ordered', ditherScale: Number(v.slice(7)) as 1 | 2 | 3 } : { dither: v as GifOptions['dither'] }));
      select(advBody, 'Loop', String(this.gif.loop), [['forever', 'For ever'], ['once', 'Play once'], ['2', 'Twice'], ['3', '3 times'], ['5', '5 times']], (v) => setGif({ loop: v === 'forever' || v === 'once' ? v : Number(v) }));
      select(main, 'Scaling', this.gif.pixelArt ? 'pixel' : 'smooth', [['smooth', 'Smooth artwork'], ['pixel', 'Crisp pixels']], v => setGif({ pixelArt: v === 'pixel' }));
      for (const [key, label, title] of [['better', 'Better colours (slower)', 'Choose the colours from every picture first: no colour flicker, takes twice as long']] as const) {
        const r = el('label', { class: 'share-row toggle', title });
        const b = el('input', { type: 'checkbox' });
        b.checked = this.gif[key];
        b.addEventListener('change', () => { setGif({ [key]: b.checked }); void this.summary(); });
        r.append(b, el('span', {}, label));
        advBody.append(r);
      }
      advBody.append(el('p', { class: 'hint' }, `GIF has up to 256 colours, up to ${this.app.device.lite ? 320 : 480} px and 12 pictures a second. For soft see-through edges, use Animated PNG.`));
    } else if (this.kind === 'apng') {
      select(main, 'Background', this.apng.background, bg3, (v) => { this.apng = { ...this.apng, background: v as ApngOptions['background'] }; save(APNG_KEY, this.apng); });
      select(advBody, 'Size', this.apng.output ? 'custom' : String(this.apng.size), [['custom', 'Custom dimensions above'], ['480', '480 px'], ['720', '720 px'], ['1080', '1080 px'], ['0', 'Original size']], (v) => { if (v === 'custom') return; this.apng = { ...this.apng, output: undefined, size: Number(v) }; save(APNG_KEY, this.apng); this.renderSide(); });
      advBody.append(el('p', { class: 'hint' }, 'Plays in web browsers, Discord and many apps; held drawings become longer frames, so the file stays small.'));
    } else if (this.kind === 'sprite') {
      checked = false;
      const field = (label: string, value: string, type: string, change: (v: string) => void, min = '1', max = '36000') => {
        const row = el('label', { class: 'share-row' });
        const input = el('input', { type, 'aria-label': label, ...(type === 'number' ? { min, max, step: '1' } : { maxlength: '60' }) });
        input.value = value;
        input.addEventListener('input', () => { this.spriteClock = null; change(input.value); void this.summary(); });
        row.append(el('span', {}, label), input); main.append(row); return input;
      };
      const owner = this.app.project, comp = this.comp, ranges = comp.animationRanges ?? [];
      if(this.batchOwner!==comp){this.batchClips.clear();this.batchOwner=comp;}
      for(const id of this.batchClips)if(!ranges.some(r=>r.id===id))this.batchClips.delete(id);
      if(this.sprite.delivery==='frames'){
        const group=el('fieldset');group.append(el('legend',{},'Export saved clips together'));
        for(const range of ranges){const label=el('label',{class:'share-row toggle'}),box=el('input',{type:'checkbox','aria-label':`Export clip ${range.name}`});box.checked=this.batchClips.has(range.id);box.onchange=()=>{if(box.checked)this.batchClips.add(range.id);else this.batchClips.delete(range.id);this.spriteClock=null;void this.summary();};label.append(box,el('span',{},`${range.name} · ${range.start+1}–${range.end}`));group.append(label);}
        group.append(el('p',{class:'hint'},'Check clips to export one ZIP with a folder per animation. Uncheck all to export the current single clip. Output size and pivot apply to every selected clip; names, ranges and loops come from saved settings.'));main.append(group);
      }
      if (this.savedAnimation?.project !== this.app.project || this.savedAnimation.comp !== comp.id || !ranges.some(r=>r.id===this.savedAnimation?.id)) this.savedAnimation = null;
      select(main,'Saved animation',this.savedAnimation?.id ?? '',[['','Custom / unsaved'],...ranges.map(r=>[r.id,`${r.name} · ${r.start+1}–${r.end}`] as [string,string])],id=>{
        const range = ranges.find(r=>r.id===id); this.savedAnimation = range ? { project:this.app.project,comp:comp.id,id } : null;
        if (range) { this.sprite.name=range.name;this.sprite.start=range.start;this.sprite.end=range.end;this.sprite.loop=range.loop;this.sprite.range='explicit'; }
        this.spriteClock=null;this.renderSide();this.side.querySelector<HTMLSelectElement>('[aria-label="Saved animation"]')?.focus();
      });
      field('Animation name', this.sprite.name, 'text', v => { this.sprite.name = v; });
      select(main, 'Sprite output', this.sprite.delivery ?? 'sheet', [['sheet','Sprite sheet PNG + JSON'],['frames','GDevelop · numbered PNG frames']], v => { this.sprite.delivery = v as SpriteOptions['delivery']; this.spriteClock = null; this.renderSide(); this.side.querySelector<HTMLSelectElement>('[aria-label="Sprite output"]')?.focus(); });
      select(main, 'Frame range', this.sprite.range, [['all', 'Whole composition'], ['playback', 'Motion playback range'], ['explicit', 'Explicit frame range']], v => { if (v === 'explicit' && this.sprite.range !== 'explicit') { const c = this.comp, length = compLength(c, this.app.project.comps); const r = this.sprite.range === 'playback' ? playbackBounds(c.playbackRange, length) : { start: 0, end: length }; this.sprite.start = r.start; this.sprite.end = r.end; } this.sprite.range = v as SpriteOptions['range']; this.spriteClock = null; this.renderSide(); });
      if (this.sprite.range === 'explicit') {
        field('Start frame', String(this.sprite.start + 1), 'number', v => { this.sprite.start = Number(v) - 1; });
        field('End frame', String(this.sprite.end), 'number', v => { this.sprite.end = Number(v); });
      }
      if (this.sprite.delivery !== 'frames') field('Columns', String(this.sprite.columns), 'number', v => { this.sprite.columns = Number(v); }, '1', '256');
      select(main, 'Fixed pivot', this.sprite.pivot, [['center', 'Center'], ['bottom-center', 'Bottom-center']], v => { this.sprite.pivot = v as SpriteOptions['pivot']; });
      select(main, 'Loop', String(this.sprite.loop), [['true', 'Loop'], ['false', 'Play once']], v => { this.sprite.loop = v === 'true'; });
      const rangeStatus = el('p'); rangeStatus.setAttribute('role','status');
      const saveRange = el('button', {type:'button'}, this.savedAnimation ? 'Update animation range' : 'Save animation range');
      saveRange.className='sprite-range-action';
      saveRange.onclick=()=>{
        if(this.app.project!==owner||this.comp.id!==comp.id){rangeStatus.textContent='Project changed. Reopen Share.';return;}
        const length=compLength(comp,this.app.project.comps), interval=this.sprite.range==='all'?{start:0,end:length}:this.sprite.range==='playback'?playbackBounds(comp.playbackRange,length):this.sprite;
        const id=this.savedAnimation?.id ?? crypto.randomUUID();
        if (this.app.saveAnimationRange(comp.id,{id,name:this.sprite.name,start:interval.start,end:interval.end,loop:this.sprite.loop})) { this.savedAnimation={project:this.app.project,comp:comp.id,id};this.sprite.name=comp.animationRanges!.find(r=>r.id===id)!.name;this.sprite.range='explicit';this.sprite.start=interval.start;this.sprite.end=interval.end;this.spriteClock=null;this.renderSide();this.side.querySelector<HTMLSelectElement>('[aria-label="Saved animation"]')?.focus(); }
        else rangeStatus.textContent='Could not save. Use a unique name and a valid range inside this composition.';
      };
      const removeRange=el('button',{type:'button'},'Delete animation range'); removeRange.disabled=!this.savedAnimation;
      removeRange.className='sprite-range-action';
      removeRange.onclick=()=>{if(this.app.project===owner&&this.comp.id===comp.id&&this.savedAnimation&&this.app.deleteAnimationRange(comp.id,this.savedAnimation.id)){this.savedAnimation=null;this.spriteClock=null;this.renderSide();this.side.querySelector<HTMLSelectElement>('[aria-label="Saved animation"]')?.focus();}};
      main.append(saveRange,removeRange,rangeStatus,el('p',{class:'hint'},'Saved ranges keep fixed frame numbers and loop settings in this composition. Select one to load it; edit the fields and Update to save changes. Timeline edits do not move these endpoints.'));
      if (this.sprite.delivery !== 'frames') main.append(el('p', { class: 'hint' }, 'Transparent cells, left to right, then down. Each cell is resized separately from its original render. Every timeline tick gets a cell, including holds. Preview the selected range with Play. Save the ZIP for its PNG and JSON.'));
      if (this.sprite.delivery === 'frames') main.append(el('p', { class: 'hint' }, 'One named clip per ZIP: transparent numbered PNGs, clip.json and GDevelop import instructions. Set frame time, loop and Origin in GDevelop from those settings. This is not a native GDevelop project.'));
      main.append(el('canvas', { class: 'sprite-grid checker', width: '280', height: '160', 'aria-label': 'Sprite grid layout and fixed pivot' }));
    } else if (this.kind === 'frames') {
      select(main, 'Background', this.frames.background, [['transparent', 'See-through'], ['white', 'White']], (v) => { this.frames = { ...this.frames, background: v as FrameOpts['background'] }; save(FRAMES_KEY, this.frames); });
      const passes = el('fieldset', { class: 'share-passes' });
      passes.append(el('legend', {}, 'Passes (one folder each)'));
      for (const p of PASSES) {
        const row = el('label', { class: 'share-row toggle', title: p.hint });
        const box = el('input', { type: 'checkbox' });
        box.checked = this.frames.passes.includes(p.id);
        box.addEventListener('change', () => {
          const next = box.checked ? [...new Set([...this.frames.passes, p.id])] : this.frames.passes.filter((x) => x !== p.id);
          this.frames = { ...this.frames, passes: next.length ? next : ['combined'] };
          save(FRAMES_KEY, this.frames);
          if (!next.length) box.checked = p.id === 'combined';
        });
        row.append(box, el('span', {}, `${p.label} · ${p.hint.toLowerCase()}`));
        passes.append(row);
      }
      advBody.append(passes);
      select(advBody, 'Size', this.frames.output ? 'custom' : String(this.frames.scale), [['custom', 'Custom dimensions above'], ['1', 'Full size'], ['0.5', 'Half'], ['0.25', 'Quarter'], ['2', 'Double']], (v) => { if (v === 'custom') return; this.frames = { ...this.frames, output: undefined, scale: Number(v) }; save(FRAMES_KEY, this.frames); this.renderSide(); });
      const numRow = el('label', { class: 'share-row' });
      const num = el('input', { type: 'number', min: '0', max: '99999', step: '1', 'aria-label': 'First file number' });
      num.value = String(this.frames.start);
      num.addEventListener('change', () => { this.frames = { ...this.frames, start: Math.max(0, Math.min(99999, Math.round(Number(num.value) || 0))) }; save(FRAMES_KEY, this.frames); });
      numRow.append(el('span', {}, 'First number (1001 for VFX)'), num);
      const nameRow = el('label', { class: 'share-row' });
      const nm = el('input', { type: 'text', maxlength: '60', placeholder: sanitizeName(this.app.project.name), 'aria-label': 'File name' });
      nm.value = this.frames.name;
      nm.addEventListener('change', () => { this.frames = { ...this.frames, name: nm.value.trim() }; save(FRAMES_KEY, this.frames); });
      nameRow.append(el('span', {}, 'File name'), nm);
      advBody.append(numRow, nameRow);
    } else if (this.kind === 'picture') {
      checked = false;
      select(main, 'Background', this.picture.background, [['transparent', 'See-through'], ['white', 'White']], (v) => { this.picture = { ...this.picture, background: v as PictureOpts['background'] }; save(PICTURE_KEY, this.picture); });
      select(advBody, 'Size', this.picture.output ? 'custom' : String(this.picture.scale), [['custom', 'Custom dimensions above'], ['1', 'Full size'], ['0.5', 'Half'], ['0.25', 'Quarter'], ['2', 'Double']], (v) => { if (v === 'custom') return; this.picture = { ...this.picture, output: undefined, scale: Number(v) }; save(PICTURE_KEY, this.picture); this.renderSide(); });
      main.append(el('p', { class: 'hint' }, 'The frame the preview shows: move the slider under it to pick one.'));
    } else if (this.kind === 'animatic') {
      const setAnim = (patch: Partial<AnimaticOptions>) => { this.animatic = animaticOptions({ ...this.animatic, ...patch }); save(ANIMATIC_KEY, this.animatic); };
      if (!this.board) main.append(el('p', { class: 'hint' }, 'An animatic plays the storyboard panels on their timing. Make some panels in Story first.'));
      select(main, 'Picture', this.animatic.picture, [['board', 'Board panels'], ['shot', 'Board + animation']], (v) => setAnim({ picture: v as AnimaticOptions['picture'] }));
      const subs = el('fieldset', { class: 'share-passes share-subtitles' });
      subs.append(el('legend', {}, 'Subtitles (the dialogue lines)'));
      for (const [key, text] of [['burn', 'Burn into the picture'], ['srt', 'Also save a subtitle file (.srt)']] as const) {
        const row = el('label', { class: 'share-row toggle' });
        const box = el('input', { type: 'checkbox', 'data-sub': key });
        box.checked = this.animatic[key];
        box.addEventListener('change', () => { setAnim({ [key]: box.checked }); this.draw(); });
        row.append(box, el('span', {}, text));
        subs.append(row);
      }
      main.append(subs);
      select(advBody, 'Background', this.animaticVideo.background, [['white', 'White'], ['black', 'Black']], (v) => setVideo({ background: v as VideoOptions['background'] }));
      select(advBody, 'Size', this.opts.size, [['720p', '720p · smaller file'], ['1080p', '1080p · full HD'], ['original', 'Original size']], (v) => setVideo({ size: v as VideoOptions['size'] }));
      select(advBody, 'File', this.animaticVideo.format, [['mp4', 'MP4 · plays everywhere'], ['webm', 'WebM']], (v) => setVideo({ format: v as VideoOptions['format'] }));
      advBody.append(el('p', { class: 'hint' }, 'Size, file and background are the Video settings: changing them here changes them there too.'));
    } else if (this.kind === 'board') {
      checked = false;
      const setSheets = (patch: Partial<BoardOpts>) => { this.sheets = boardOpts({ ...this.sheets, ...patch }); save(BOARD_KEY, this.sheets); };
      if (!this.board) main.append(el('p', { class: 'hint' }, 'No storyboard yet. Make some panels in Story first.'));
      select(main, 'Format', this.sheets.format, [['pdf', 'PDF sheets'], ['png', 'Panel PNGs + captions (ZIP)']], (v) => { setSheets({ format: v as BoardOpts['format'] }); this.renderSide(); });
      select(main, 'Picture', this.sheets.picture, [['board', 'Board drawing'], ['shot', 'Board + animation']], (v) => setSheets({ picture: v as BoardOpts['picture'] }));
      if (this.sheets.format === 'pdf') {
        select(advBody, 'Layout', String(this.sheets.perPage), [['2', '2 per page, captions beside'], ['4', '4 per page'], ['6', '6 per page']], (v) => setSheets({ perPage: Number(v) as BoardOpts['perPage'] }));
        select(advBody, 'Paper', this.sheets.paper, [['letter', 'Letter, landscape'], ['a4', 'A4, landscape']], (v) => setSheets({ paper: v as BoardOpts['paper'] }));
        const row = el('label', { class: 'share-row toggle' });
        const box = el('input', { type: 'checkbox', 'data-captions': '' });
        box.checked = this.sheets.captions;
        box.addEventListener('change', () => setSheets({ captions: box.checked }));
        row.append(box, el('span', {}, 'Captions: shot, camera, dialogue lines, action, timing, notes'));
        main.append(row);
      } else main.append(el('p', { class: 'hint' }, 'Each panel as a PNG, captions.csv for a spreadsheet and, when panels have dialogue, subtitles.srt on the panel timing.'));
    } else if (this.kind === 'blender') {
      main.append(el('p', { class: 'hint' }, 'An editable Blender scene: layers as image planes, the camera, precomps and every keyframe. The add-on that opens it is inside the ZIP.'));
      select(main, 'Layer size', this.blender.trim ? 'art' : 'page', [['art', 'Its art · small planes'], ['page', 'Whole page']], (v) => { this.blender = { trim: v === 'art' }; save(BLENDER_KEY, this.blender); });
    } else {
      checked = false;
      main.append(el('p', { class: 'hint' }, 'The whole project as one .2dope file, to keep or to open on another device.'));
    }
    const board = this.board;
    if (board && (this.kind === 'video' || this.kind === 'gif' || this.kind === 'apng' || this.kind === 'frames' || this.kind === 'picture')) {
      // one project setting (an undo step), so Motion, Blender and every final render follow it
      const row = el('label', { class: 'share-row toggle' });
      const box = el('input', { type: 'checkbox', 'data-include-board': '' });
      box.checked = !!board.guideExport;
      box.addEventListener('change', () => { this.app.setBoardExport(box.checked); this.renderSide(); this.draw(); });
      row.append(box, el('span', {}, 'Put the storyboard in it (for every export, not just this one)'));
      main.append(row);
    }
    if (this.kind === 'picture') {
      const box = el('fieldset', { class: 'share-stamp share-studio' }); box.append(el('legend', {}, 'Studio / reference tag'));
      const remember = () => { save(STUDIO_KEY, this.studioTag); this.draw(); void this.summary(); };
      const guide = this.comp.layers.find(l => l.kind === 'comp' && l.guide && this.app.project.comps.get(l.comp)?.name === 'Template guides');
      if (guide) {
        const row = el('label', { class: 'share-row toggle' }), check = el('input', { type: 'checkbox', 'aria-label': 'Include template guides' }); check.checked = !!guide.guideExport;
        check.onchange = () => {
          this.app.editor.edit('Include template guides in exports', c => { const layer = c.layers.find(l => l.id === guide.id); if (layer) layer.guideExport = check.checked; });
          this.draw();
        };
        row.append(check, el('span', {}, 'Include template guides')); box.append(row);
      }
      const settings = el('div'); settings.hidden = this.studioTag.placement === 'off';
      select(box, 'Reference tag', this.studioTag.placement, [['off', 'Clean image · no tag'], ['footer', 'Footer below artwork'], ['corner', 'Inside bottom-right corner']], v => { this.studioTag.placement = v as typeof this.studioTag.placement; settings.hidden = v === 'off'; remember(); });
      for (const [key, label, hint] of [['studio', 'Studio name', 'Your studio'], ['title', 'Reference title', 'Character / project / version']] as const) {
        const row = el('label', { class: 'share-row' }), input = el('input', { type: 'text', maxlength: key === 'studio' ? '80' : '100', placeholder: hint, 'aria-label': label });
        input.value = this.studioTag[key];
        input.oninput = () => { this.studioTag[key] = input.value; remember(); };
        input.onkeydown = e => { if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); };
        row.append(el('span', {}, label), input); settings.append(row);
      }
      select(settings, 'Tag size', String(this.studioTag.scale), [['0.75', 'Small'], ['1', 'Medium'], ['1.5', 'Large']], v => { this.studioTag.scale = Number(v); remember(); });
      const upload = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', 'aria-label': 'Studio icon' });
      const message = el('p', { class: 'hint', 'aria-live': 'polite' });
      upload.onchange = async () => {
        const file = upload.files?.[0]; if (!file) return;
        const token = ++this.studioImport; message.textContent = 'Preparing icon…';
        try { const icon = await importStudioIcon(file); if (token !== this.studioImport) return; this.studioTag.icon = icon; remember(); message.textContent = 'Studio icon ready.'; }
        catch (error) { if (token === this.studioImport) message.textContent = error instanceof Error ? error.message : 'Could not read that icon.'; }
      };
      const row = el('label', { class: 'share-row' }); row.append(el('span', {}, 'Studio icon'), upload);
      const remove = el('button', { type: 'button', class: 'sprite-range-action' }, 'Remove icon');
      remove.onclick = () => { ++this.studioImport; this.studioTag.icon = ''; this.studioImage = null; upload.value = ''; message.textContent = ''; remember(); };
      settings.append(row, remove, message, el('p', { class: 'hint' }, 'Optional. Remembered on this device, separately from your project. Footer adds image height; corner keeps the artwork dimensions.'));
      box.append(settings);
      main.append(box);
    }
    if (this.kind === 'video' || this.kind === 'animatic' || this.kind === 'gif' || this.kind === 'apng' || this.kind === 'picture') {
      // for handing in: the student's name, class and the date, burned into the corner
      const box = el('fieldset', { class: 'share-stamp' });
      box.append(el('legend', {}, 'Hand in'));
      const on = el('label', { class: 'share-row toggle' });
      const tick = el('input', { type: 'checkbox' });
      tick.checked = this.stamp.on;
      on.append(tick, el('span', {}, 'Put my name, class and the date in the corner'));
      const field = (label: string, key: 'name' | 'klass', hint: string) => {
        const row = el('label', { class: 'share-row' });
        const input = el('input', { type: 'text', maxlength: '50', placeholder: hint, 'aria-label': label });
        input.value = this.stamp[key];
        input.addEventListener('input', () => { this.stamp = { ...this.stamp, [key]: input.value }; save(STAMP_KEY, this.stamp); this.draw(); });
        input.addEventListener('keydown', k => { if (k.key !== 'Escape' && k.key !== 'Tab') k.stopPropagation(); });
        row.append(el('span', {}, label), input);
        return row;
      };
      const name = field('Name', 'name', 'Your name');
      const klass = field('Class', 'klass', 'Class or assignment');
      const sync = () => { name.hidden = klass.hidden = !this.stamp.on; };
      tick.addEventListener('change', () => { this.stamp = { ...this.stamp, on: tick.checked }; save(STAMP_KEY, this.stamp); sync(); this.draw(); });
      sync();
      box.append(on, name, klass);
      main.append(box);
    }
    s.append(main);
    if (advBody.childElementCount) s.append(adv);
    if (checked) {
      const list = el('ul', { class: 'share-checks', 'aria-label': 'Checks' });
      for (const c of this.checks()) list.append(el('li', { class: c.ok ? 'ok' : 'warn' }, c.text));
      s.append(el('h3', {}, 'Check'), list);
    }
    s.append(el('p', { class: 'share-summary', 'aria-live': 'polite' }));
    s.append(el('progress', { class: 'share-progress', hidden: '', max: '1', value: '0', 'aria-label': 'Making progress' }));
    s.append(el('p', { class: 'share-status', role: 'status' }));
    const label = { video: 'Make video', animatic: 'Make animatic', gif: 'Make GIF', apng: 'Make animated PNG', frames: 'Make ZIP of frames', sprite: this.sprite.delivery === 'frames' ? 'Make animation frames' : 'Make Sprite Sheet', picture: 'Make picture', board: this.sheets.format === 'pdf' ? 'Make storyboard PDF' : 'Make panel ZIP', blender: 'Make Blender package', backup: 'Save project file' }[this.kind];
    const go = el('button', { type: 'button', class: 'share-go primary', disabled: '' }, label);
    go.addEventListener('click', () => void this.make());
    const foot = el('div', { class: 'share-foot' });
    foot.append(go);
    s.append(foot);
    void this.summary();
  }

  private async summary(): Promise<void> {
    const id = ++this.checkId;
    const sum = this.side.querySelector<HTMLElement>('.share-summary');
    const status = this.side.querySelector<HTMLElement>('.share-status');
    const go = this.side.querySelector<HTMLButtonElement>('.share-go');
    if (!sum || !status || !go) return;
    go.disabled = true;
    if(this.kind==='sprite')go.textContent=this.sprite.delivery==='frames'?'Make animation frames':'Make Sprite Sheet';
    status.textContent = '';
    sum.textContent = '';
    if (this.kind === 'sprite') { this.spritePreviewPlan = null; const cv = this.side.querySelector<HTMLCanvasElement>('.sprite-grid'); if (cv) cv.getContext('2d')!.clearRect(0, 0, cv.width, cv.height); }
    const c = this.comp;
    try {
      if (this.kind === 'video' || this.kind === 'animatic') {
        const anim = this.kind === 'animatic';
        const board = this.board;
        if (anim && !board) return;
        const plan = planVideo(this.app.project, anim ? this.animaticVideo : this.opts, this.maxBytes, anim && board ? animaticLength(board) : undefined);
        sum.textContent = `${plan.width} × ${plan.height} · ${plan.options.format.toUpperCase()} · about ${fileSize(plan.estimatedBytes)}`;
        status.textContent = 'Checking this device can make it…';
        const support = await videoSupport(plan);
        if (id !== this.checkId) return;
        status.textContent = support.message;
        go.disabled = !support.codec;
      } else if (this.kind === 'gif') {
        const p = planGif(this.app.project, this.app.device.lite);
        const loops = this.gif.loop === 'forever' ? 'loops for ever' : this.gif.loop === 'once' ? 'plays once' : `plays ${this.gif.loop} times`;
        sum.textContent = `${p.width} × ${p.height} · ${count(p.samples, 'picture')} ·${this.gif.colors} colours · ${loops}`;
        go.disabled = false;
      } else if (this.kind === 'apng') {
        const p = planApng(this.app.project, this.apng, this.app.device.lite);
        sum.textContent = `${p.width} × ${p.height} · ${count(p.frames, 'frame')} · loops for ever`;
        go.disabled = false;
      } else if (this.kind === 'sprite') {
        if(this.sprite.delivery==='frames'&&this.batchClips.size){const batch=planMultiClip(this.app.project,[...this.batchClips],this.sprite,this.app.device.lite,this.app.device.limits.budget);sum.textContent=`${batch.clips.length} saved clips · ${batch.frames} PNG frames · one ZIP`;go.textContent='Make selected animations';go.disabled=false;return;}
        const p = this.spritePlan;
        this.spritePreviewPlan = p;
        sum.textContent = p.sequence ? `${p.frames} numbered PNGs · ${p.cellWidth} × ${p.cellHeight} · ${p.fps} FPS · frames ${p.start + 1}–${p.end} · Origin (${p.pivot.x}, ${p.pivot.y})` : `${p.width} × ${p.height} PNG · ${p.columns} × ${p.rows} grid · ${p.frames} ticks at ${p.fps} FPS · frames ${p.start + 1}–${p.end} · pivot (${p.pivot.x}, ${p.pivot.y})`;
        const cv = this.side.querySelector<HTMLCanvasElement>('.sprite-grid');
        if (cv) cv.hidden = p.sequence;
        if (cv && !p.sequence) {
          const g = cv.getContext('2d')!; g.clearRect(0, 0, cv.width, cv.height);
          const k = Math.min(260 / p.width, 140 / p.height), w = p.cellWidth * k, h = p.cellHeight * k;
          g.strokeStyle = '#aaa'; g.fillStyle = '#ddd'; g.font = '10px system-ui';
          for (let i = 0; i < p.columns * p.rows; i++) {
            const x = 10 + i % p.columns * w, y = 10 + Math.floor(i / p.columns) * h;
            g.strokeRect(x, y, w, h);
            if (i < p.frames) { if (w >= 18 && h >= 16) g.fillText(String(i + 1), x + 3, y + 12); g.fillStyle = '#ed7094'; g.fillRect(x + p.pivot.x * k - 2, y + p.pivot.y * k - 2, 4, 4); g.fillStyle = '#ddd'; }
          }
        }
        go.disabled = false;
      } else if (this.kind === 'frames') {
        const len = compLength(c, this.app.project.comps);
        const size = this.outputDimensions;
        sum.textContent = `${count(len, 'frame')} × ${count(this.frames.passes.length, 'pass', 'passes')} · ${size.width} × ${size.height} · one ZIP`;
        go.disabled = false;
      } else if (this.kind === 'board') {
        const board = this.board;
        if (!board) return;
        const n = board.exposures.length, pages = Math.ceil(n / this.sheets.perPage);
        sum.textContent = this.sheets.format === 'pdf' ? `${n} panel${n === 1 ? '' : 's'} on ${pages} page${pages === 1 ? '' : 's'}` : `${n} PNG${n === 1 ? '' : 's'} at ${this.app.project.width} × ${this.app.project.height} and captions.csv, in a ZIP`;
        go.disabled = false;
      } else if (this.kind === 'picture') {
        const art = this.outputDimensions, size = studioTagSize(art.width, art.height, this.studioTag, this.app.device.lite);
        sum.textContent = `Frame ${this.app.frame + 1} · ${size.width} × ${size.height} PNG`;
        go.disabled = false;
      } else if (this.kind === 'blender') {
        const plan = planBlender(this.app.project, '');
        const main = plan.scene.comps[plan.scene.main]!;
        const images = Object.keys(plan.scene.images).length;
        sum.textContent = `${main.width} × ${main.height} scene · ${count(images, 'image')}${this.blender.trim ? ', each the size of its art' : ''} · one ZIP`;
        go.disabled = false;
      } else go.disabled = false;
    } catch (e) {
      if (id !== this.checkId) return;
      status.textContent = e instanceof Error ? e.message : String(e);
    }
  }

  private get maxBytes(): number {
    return this.app.device.lite ? VIDEO_LITE_MAX_BYTES : VIDEO_MAX_BYTES;
  }

  /** The current frame of the shot as a PNG (pinned drawings, the export compositor). */
  private async picturePng(): Promise<Blob> {
    const p = this.app.project, c = this.comp, frame = Math.min(this.app.frame, compLength(c, p.comps) - 1);
    const size = this.outputDimensions, w = size.width, h = size.height;
    const tag = { ...this.studioTag }, tagged = studioTagSize(w, h, tag, this.app.device.lite);
    const icon = await studioIcon(tag.icon);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = tagged.height;
    const g = cv.getContext('2d')!;
    const pinned: Drawing[] = [];
    try {
      for (const id of frameContent(p.comps, c.id, frame).drawings) {
        const d = p.drawings.get(id);
        if (!d) continue;
        pinned.push(d);
        await this.app.residency.pin(d);
      }
      if (this.picture.background === 'white') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
      sampling(g, this.picture.resampling);
      const frameSize = this.delivered;
      g.setTransform(w / frameSize.width, 0, 0, h / frameSize.height, 0, 0);
      drawComp(g, p, c.id, frame, { backgrounds: true, export: true, frame: frameSize });
      paintStudioTag(g, w, h, tag, icon);
      const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'));
      if (!blob) throw new Error('The browser could not make a PNG.');
      return blob;
    } finally {
      for (const d of pinned) this.app.residency.unpin(d);
      cv.width = cv.height = 0;
      releaseScratch();
    }
  }

  private async make(): Promise<void> {
    if (this.abort) return;
    // the format with its own flow
    if (this.kind === 'backup') return this.hooks.backup();
    this.spriteClock = null;
    if (this.app.playing) this.app.togglePlay();
    const s = this.side;
    const status = s.querySelector<HTMLElement>('.share-status')!;
    const bar = s.querySelector<HTMLProgressElement>('.share-progress')!;
    const go = s.querySelector<HTMLButtonElement>('.share-go')!;
    const controller = new AbortController();
    this.abort = controller;
    s.querySelectorAll<HTMLButtonElement | HTMLSelectElement | HTMLInputElement>('.share-kinds button, .sprite-range-action, select, input').forEach((e) => (e.disabled = true));
    go.textContent = 'Cancel';
    go.disabled = false;
    go.onclick = () => controller.abort();
    bar.hidden = false;
    bar.value = 0;
    const name = sanitizeName(this.app.project.name);
    const progress = (n: number, total: number, label: string) => { bar.max = total; bar.value = n; status.textContent = label; };
    // the hand-in label goes on what you watch (not on PNG frames: those are for compositing)
    if (this.kind === 'video' || this.kind === 'animatic' || this.kind === 'gif' || this.kind === 'apng' || this.kind === 'picture') setExportStamp(this.stampText);
    let extra: { blob: Blob; file: string } | undefined;
    let notes: string[] = [];
    let preview: Blob | undefined;
    try {
      // Sound wave effects need their sound decoded before the first frame renders
      await soundReady();
      await captionFontsReady(this.app.project);
      let blob: Blob, file: string;
      if (this.kind === 'animatic') {
        const pic = animaticPicture(this.app.project, this.animatic);
        const r = await exportVideo(this.app.project, this.animaticVideo, (p) => progress(p.done, p.total, p.label), controller.signal, this.app.residency, this.maxBytes, this.hooks.sounds, pic);
        blob = r.blob;
        file = `${name}-animatic.${r.extension}`;
        const board = this.board!;
        const cues = boardCues(board.exposures, board.start);
        if (this.animatic.srt && cues.length) extra = { blob: new Blob([toSrt(cues, this.comp.fps)], { type: 'application/x-subrip' }), file: `${name}-animatic.srt` };
      } else if (this.kind === 'board') {
        const board = this.board;
        if (!board) throw new Error('There is no storyboard yet. Make some panels in Story first.');
        const ctx = {
          project: this.app.project, board, compId: this.comp.id,
          fmt: (f: number) => this.app.fmt(f), fmtDur: (n: number) => this.app.fmtDur(n),
          hold: this.app.residency, signal: controller.signal,
          onProgress: (n: number, t: number) => progress(n, t, `Panel ${n} of ${t}`),
        };
        if (this.sheets.format === 'pdf') {
          const r = await storyboardPdf(ctx, this.sheets, this.app.project.name);
          blob = new Blob([r.pdf as BlobPart], { type: 'application/pdf' });
          file = `${name}-storyboard.pdf`;
        } else {
          const r = await storyboardPngs(ctx, this.sheets, name);
          blob = new Blob([r.zip as BlobPart], { type: 'application/zip' });
          file = `${name}-storyboard.zip`;
        }
      } else if (this.kind === 'video') {
        const r = await exportVideo(this.app.project, this.opts, (p) => progress(p.done, p.total, p.label), controller.signal, this.app.residency, this.maxBytes, this.hooks.sounds);
        blob = r.blob;
        file = `${name}.${r.extension}`;
      } else if (this.kind === 'gif') {
        blob = await exportGif(this.app.project, this.app.device.lite, controller.signal, this.app.residency, (n, t) => progress(n, t, `Making GIF: ${n} of ${t}`), this.gifAlpha, this.gif);
        file = `${name}.gif`;
      } else if (this.kind === 'apng') {
        blob = await exportApng(this.app.project, this.apng, this.app.device.lite, controller.signal, this.app.residency, (n, t) => progress(n, t, `Making animated PNG: ${n} of ${t}`));
        file = `${name}.png`;
      } else if (this.kind === 'blender') {
        const { exportBlender } = await import('../io/blenderpack');
        const r = await exportBlender(this.app.project, this.app.residency, (p) => progress(p.done, p.total, `Making the Blender package: ${p.done} of ${p.total}`), controller.signal, this.blender);
        blob = new Blob([r.zip as BlobPart], { type: 'application/zip' });
        file = `${name}-blender.zip`;
        notes = r.notes;
      } else if (this.kind === 'sprite') {
        if (this.sprite.delivery === 'frames') {
          const r = this.batchClips.size ? await exportMultiClip(this.app.project,[...this.batchClips],{...this.sprite},this.app.device.lite,controller.signal,this.app.residency,(n,t)=>progress(n,t,`Encoding frame ${n} of ${t}`),this.app.device.limits.budget) : await exportSpriteFrames(this.app.project, { ...this.sprite }, this.app.device.lite, controller.signal, this.app.residency, (n,t)=>progress(n,t,`Encoding tick ${n} of ${t}`), this.app.device.limits.budget);
          blob = r.blob; file = this.batchClips.size ? `${sanitizeName(this.app.project.name)}-animations.zip` : `${sanitizeName(this.sprite.name)}-frames.zip`;
        } else {
          const r = await exportSpriteSheet(this.app.project, { ...this.sprite }, this.app.device.lite, controller.signal, this.app.residency, (n, t) => progress(n, t, `Packing tick ${n} of ${t}`), this.app.device.limits.budget);
          blob = r.blob; file = `${sanitizeName(this.sprite.name)}-sprites.zip`;
          preview = new Blob([r.png as BlobPart], { type: 'image/png' });
        }
      } else if (this.kind === 'frames') {
        const opts: ExportOptions = { ...DEFAULT_EXPORT, name: sanitizeName(this.frames.name || this.app.project.name), passes: this.frames.passes, scale: this.frames.scale, background: this.frames.background, range: 'all', start: this.frames.start };
        const r = await exportSequence(this.app.project, opts, [], (p) => progress(p.done, p.total, p.label ?? `Frame ${p.done} of ${p.total}`), controller.signal, this.app.residency);
        blob = new Blob([r.zip as BlobPart], { type: 'application/zip' });
        file = `${opts.name}.zip`;
      } else {
        status.textContent = 'Making the picture…';
        blob = await this.picturePng();
        file = `${name}_${String(this.app.frame + 1).padStart(4, '0')}.png`;
      }
      if (controller.signal.aborted || !this.open) return;
      this.abort = null;
      this.result(blob, file, extra, notes, preview);
    } catch (e) {
      if (!this.open) return;
      const msg = controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError') ? 'Stopped. Change the settings and try again.' : `Could not make it: ${e instanceof Error ? e.message : String(e)}`;
      this.abort = null;
      this.renderSide();
      this.side.querySelector<HTMLElement>('.share-status')!.textContent = msg;
    } finally {
      this.abort = null;
      setExportStamp(null);
    }
  }

  /** The finished file: look at it, then save it or send it. */
  private result(blob: Blob, file: string, extra?: { blob: Blob; file: string }, notes: string[] = [], preview?: Blob): void {
    this.releaseUrl();
    this.url = URL.createObjectURL(blob);
    const s = this.side;
    s.replaceChildren(el('h3', {}, 'Ready'));
    let media: HTMLElement;
    if (this.kind === 'sprite' && preview) { this.extraUrl = URL.createObjectURL(preview); media = el('img', { src: this.extraUrl, class: 'share-result sprite-result checker', alt: 'Exported transparent sprite grid' }); }
    else if (this.kind === 'sprite') media = el('p', { class: 'share-zip' }, 'Numbered transparent frames with clip.json and GDevelop import instructions. Extract the ZIP before adding the images to a Sprite animation.');
    else if (this.kind === 'board') media = el('p', { class: 'share-zip' }, this.sheets.format === 'pdf' ? 'Storyboard sheets: each panel with its number, timing, picture and captions.' : 'A ZIP of panel PNGs with captions.csv (and subtitles.srt when panels have dialogue).');
    else if (this.kind === 'video' || this.kind === 'animatic') media = el('video', { controls: '', playsinline: '', loop: '', src: this.url, class: 'share-result', 'aria-label': 'Your video' });
    else if (this.kind === 'frames') media = el('p', { class: 'share-zip' }, 'A ZIP of numbered PNG frames, one folder per pass.');
    else if (this.kind === 'blender') {
      media = el('div', { class: 'share-zip' });
      const steps = el('ol', { class: 'share-steps' });
      steps.append(
        el('li', {}, 'In Blender 4.2 or newer: Edit › Preferences › Add-ons › Install from Disk, pick 2dope_import.py from the ZIP and tick it (once).'),
        el('li', {}, 'File › Import › 2Dope scene, and pick the ZIP.'),
      );
      media.append(steps);
      if (notes.length) {
        const list = el('ul', { class: 'share-checks', 'aria-label': 'Simplified in Blender' });
        for (const n of notes) list.append(el('li', { class: n.startsWith('The storyboard') ? 'ok' : 'warn' }, n));
        media.append(list);
      }
    }
    else media = el('img', { src: this.url, class: `share-result${this.seeThrough ? ' checker' : ''}`, alt: 'Your file' });
    s.append(media, el('p', { class: 'share-summary' }, `${file} · ${fileSize(blob.size)}`));
    const foot = el('div', { class: 'share-foot' });
    foot.append(el('a', { class: 'share-save primary', href: this.url, download: file }, 'Save'));
    if (extra) {
      this.extraUrl = URL.createObjectURL(extra.blob);
      foot.append(el('a', { class: 'share-save-subs', href: this.extraUrl, download: extra.file, title: 'The dialogue lines as subtitles, timed to the panels' }, 'Save subtitles (.srt)'));
    }
    const type = blob.type || 'application/octet-stream';
    const asFile = new File([blob], file, { type });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [asFile] })) {
      const send = el('button', { type: 'button', class: 'share-send', title: 'Send it with the device’s share sheet (Photos, AirDrop, Classroom…)' }, 'Share…');
      send.addEventListener('click', () => void nav.share({ files: [asFile], title: this.app.project.name }).catch(() => { /* dismissed */ }));
      foot.append(send);
    }
    const again = el('button', { type: 'button' }, 'Make another');
    again.addEventListener('click', () => this.renderSide());
    foot.append(again);
    s.append(foot);
  }
}
