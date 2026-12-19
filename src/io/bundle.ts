import { videoFramesReady } from '../view/videoframes';
import { soundReady } from '../view/effects';
import { captionFontsReady } from '../view/captionfonts';
import { effectsPad } from '../core/effects';
import { effectCacheBudget, setEffectCacheBudget } from '../view/effects';
import { Project, type Drawing } from '../core/project';
import { compLength, deliverySize, exportComp, frameContent } from '../core/comp';
import { Residency, residentBytes, type AssetSource } from '../core/residency';
import { domPlaneOps } from '../view/planeops';
import { drawComp, releaseScratch } from '../view/composite';
import { captureProject, loadProjectFile, type Settled } from './projectio';
import { stringifyProjectFile } from './schema';
import { exportVideo, type VideoPicture } from './exportvideo';
import { planVideo, videoSize, VIDEO_LITE_MAX_BYTES, VIDEO_MAX_BYTES, type VideoOptions, type VideoPlan } from './videoplan';
import { exportGif, planGif } from './exportgif';
import { GIF_DEFAULTS } from './gifpalette';
import { encodePng, makeCanvas } from './codec';
import { sanitizeName } from './exportplan';
import { SoundBank } from './sound';
import { writeZip } from './zip';

export type BundleStep = 'video' | 'poster' | 'gif' | 'project';
export const BUNDLE_STEPS: readonly BundleStep[] = ['video', 'poster', 'gif', 'project'];
/** What the manifest records about the project's assignment when one is handed in. */
export interface BundleAssignment { id: string; title: string; done: number; total: number; open: string[] }
export interface BundleOptions { comp?: string; start: number; end: number; poster: number; outputs: readonly BundleStep[]; video: VideoOptions;
  /** Base name for the ZIP and every file in it; defaults to the project name. */
  name?: string; assignment?: BundleAssignment }
export interface BundlePlan {
  name: string; comp: string; start: number; end: number; fps: number; frames: number; duration: number; cap: number; assignment?: BundleAssignment;
  steps: readonly BundleStep[];
  video: VideoPlan | null;
  poster: { frame: number; width: number; height: number } | null;
  gif: ReturnType<typeof planGif> | null;
}
export function planBundle(project: Project, options: BundleOptions, lite: boolean): BundlePlan {
  const steps = BUNDLE_STEPS.filter(step => options.outputs.includes(step));
  if (!steps.length) throw new Error('Choose at least one file for the bundle.');
  const comp = options.comp ? project.comps.get(options.comp) : exportComp(project) ?? project.comp;
  if (!comp) throw new Error('The selected export shot is no longer available.');
  const length = compLength(comp, project.comps), renders = steps.some(step => step !== 'project');
  const start = renders ? options.start : 0, end = renders ? options.end : length;
  const scope = { main: comp.id, activeComp: comp.id, comp, comps: project.comps };
  if (renders && (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > length)) throw new Error('Choose a nonempty range inside this shot.');
  let video: VideoPlan | null = null;
  if (steps.includes('video')) {
    if (options.video.format !== 'mp4' || options.video.background === 'transparent') throw new Error('The hand-in bundle requires MP4. Use ordinary Share for other video formats.');
    video = planVideo(scope, options.video, lite ? VIDEO_LITE_MAX_BYTES : VIDEO_MAX_BYTES, end - start);
  }
  let poster: BundlePlan['poster'] = null;
  if (steps.includes('poster')) {
    if (!Number.isInteger(options.poster)) throw new Error('Invalid poster frame.');
    const frame = deliverySize(comp), { width, height } = video ?? videoSize(frame.width, frame.height, options.video.size);
    poster = { frame: Math.max(start, Math.min(end - 1, options.poster)), width, height };
  }
  const gifEnd = Math.min(end, start + Math.max(1, Math.floor(comp.fps * 6)));
  const gif = steps.includes('gif') ? planGif(scope, lite, { start, end: gifEnd }) : null;
  return { name: sanitizeName(options.name?.trim() ? options.name : project.name), ...(options.assignment ? { assignment: structuredClone(options.assignment) } : {}), comp: comp.id, start, end, fps: comp.fps, frames: end - start,
    duration: (end - start) / comp.fps, cap: (lite ? 64 : 256) * 1024 * 1024, steps, video, poster, gif };
}
export type BundleWriter = (step: BundleStep, signal: AbortSignal, progress: (done: number, total: number) => void) => Promise<Blob>;
export interface BundleProgress { step: BundleStep | 'zip'; done: number; total: number; completed: BundleStep[] }
const check = (signal: AbortSignal) => { if (signal.aborted) throw new DOMException('Bundle cancelled', 'AbortError'); };
/** Serial coordinator. Completed immutable files survive a failed later step, never a cancellation. */
export class BundleQueue {
  readonly completed = new Map<BundleStep, Blob>();
  private running = false;
  constructor(readonly plan: BundlePlan, private writer: BundleWriter, private reservedBytes = 0) {}
  async run(signal: AbortSignal, progress: (p: BundleProgress) => void): Promise<Blob> {
    if (this.running) throw new Error('A bundle is already being made.'); this.running = true; let stage: BundleStep | 'zip' = 'zip';
    try {
      for (const step of this.plan.steps) {
        check(signal); if (this.completed.has(step)) continue; stage = step;
        progress({ step, done: 0, total: 1, completed: [...this.completed.keys()] });
        const blob = await this.writer(step, signal, (done, total) => progress({ step, done, total, completed: [...this.completed.keys()] })); check(signal);
        if (!blob.size) throw new Error(`The ${step} file is empty.`);
        this.requireSpace([...this.completed.values()].reduce((n, b) => n + b.size, 0) + blob.size);
        this.completed.set(step, blob);
      }
      stage = 'zip'; progress({ step: 'zip', done: 0, total: 1, completed: [...this.completed.keys()] }); const result = await this.archive(false, signal);
      progress({ step: 'zip', done: 1, total: 1, completed: [...this.completed.keys()] }); return result;
    } catch (e) { if (signal.aborted) { this.completed.clear(); throw e; } throw new Error(`${stage === 'zip' ? 'ZIP packaging' : stage[0]!.toUpperCase() + stage.slice(1)} failed: ${(e as Error).message}`); }
    finally { this.running = false; }
  }
  availableBytes(): number { return Math.max(0, Math.floor((this.plan.cap - this.reservedBytes - 65536) / 4) - [...this.completed.values()].reduce((n, b) => n + b.size, 0)); }
  checkAdditional(bytes: number): void { this.requireSpace([...this.completed.values()].reduce((n, b) => n + b.size, 0) + bytes); }
  private requireSpace(bytes: number): void {
    // Retained blobs + arrayBuffer copies + STORE ZIP + final Blob copy + snapshot assets/headroom.
    if (this.reservedBytes + 4 * bytes + 65536 > this.plan.cap) throw new Error('This bundle exceeds the device memory limit. Choose fewer files, reduce the export size or range, or save separate Share files.');
  }
  async archive(incomplete: boolean, signal: AbortSignal): Promise<Blob> {
    check(signal); if (incomplete && this.running) throw new Error('Finish or cancel the current bundle step before saving completed files.');
    const { steps, video, poster, gif, fps, start, end, duration, assignment } = this.plan;
    const missing = steps.filter(step => !this.completed.has(step));
    if (!this.completed.size || !incomplete && missing.length) throw new Error('The bundle is incomplete. Retry the failed step or explicitly save completed files.');
    this.requireSpace([...this.completed.values()].reduce((n, b) => n + b.size, 0));
    const ext = { video: 'mp4', poster: 'png', gif: 'gif', project: '2dope' }, files = [];
    for (const [step, blob] of this.completed) { check(signal); files.push({ name: `${this.plan.name}-${step}.${ext[step]}`, data: new Uint8Array(await blob.arrayBuffer()) }); }
    const manifest = {
      format: '2dope-hand-in', version: 1, complete: !incomplete,
      ...((video || poster || gif) && { fps, range: { start: start + 1, end }, duration }),
      ...(poster && { posterFrame: poster.frame + 1 }),
      ...(video && { video: { width: video.width, height: video.height } }),
      ...(gif && { gif: { start: gif.start + 1, end: gif.start + gif.frames, seconds: gif.duration, width: gif.width, height: gif.height, loop: 'forever', audio: false } }),
      ...(assignment && { assignment }),
      files: files.map(f => f.name), missing,
    };
    files.push({ name: 'manifest.json', data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) }); check(signal);
    await new Promise<void>(r => setTimeout(r, 0)); check(signal); const zip = writeZip(files); check(signal); return new Blob([zip as BlobPart], { type: 'application/zip' });
  }
}

/** Conservative scratch allowance per reachable nesting depth, including padded effect surfaces. */
export function bundleRenderBytes(project: Pick<Project, 'comps' | 'width' | 'height'>, root: string, width: number, height: number): number {
  const depths = new Map<number, number>();
  const walk = (id: string, depth: number, path: Set<string>) => {
    const comp = project.comps.get(id); if (!comp || path.has(id) || depth > 8) throw new Error('This shot has unsupported or cyclic nested artwork.');
    const next = new Set(path); next.add(id); let area = comp.width * comp.height, fx = false;
    for (const l of comp.layers) {
      if (!l.visible || l.guide && !l.guideExport) continue;
      const source = l.kind === 'comp' ? project.comps.get(l.comp) : null, w = source?.width ?? project.width, h = source?.height ?? project.height, pad = effectsPad(l);
      area = Math.max(area, (w + 2 * pad) * (h + 2 * pad)); fx ||= !!l.effects?.some(e => e.on);
      if (l.kind === 'comp') walk(l.comp, depth + 1, next);
    }
    depths.set(depth, Math.max(depths.get(depth) ?? 0, area * 4 * (fx ? 12 : 6)));
  };
  walk(root, 0, new Set()); return [...depths.values()].reduce((n, bytes) => n + bytes, 0) + width * height * 12;
}
export interface BundleSession { queue: BundleQueue; dispose(): void }
/** Freeze metadata and PNGs before making any files. Snapshot residency never touches the editor pool. */
export async function prepareBundle(owner: Project, options: BundleOptions, lite: boolean, budget: number, source: AssetSource, signal: AbortSignal): Promise<BundleSession> {
  const plan = planBundle(owner, options, lite), scope = plan.comp, size = plan.video ?? plan.poster ?? plan.gif;
  if (size) {
    // Sound wave effects need their sound decoded before frames render.
    await soundReady();
    await captionFontsReady(owner);
  }
  check(signal);
  const currentBytes = [...owner.drawings.values()].reduce((n, d) => n + residentBytes(d), 0);
  const initialScratch = size ? bundleRenderBytes(owner, scope, size.width, size.height) : 0;
  const audioBytes = size ? [...owner.sounds.values()].reduce((n, s) => n + s.duration * 48000 * 8, 0) : 0;
  const captureBudget = Math.min(plan.cap, Math.floor((budget - currentBytes - initialScratch - audioBytes) / 2));
  const captureLimit = captureBudget - 65536;
  if (captureLimit < 1) throw new Error('There is not enough memory for this bundle. Reduce the canvas or effects, or export separate files.');
  const captured = await captureProject(owner, { mode: 'archive', source, maxAssetBytes: captureLimit }).settle(); check(signal);
  const reserved = [...captured.assets.values()].reduce((n, a) => n + a.byteLength, 0) + new TextEncoder().encode(stringifyProjectFile(captured.file)).byteLength;
  if (reserved + 65536 >= captureBudget) throw new Error('The project snapshot is too large for a bundle on this device. Use separate Share exports.');
  if (!size) {
    plan.cap = captureBudget;
    return bundleSession(plan, captured, reserved);
  }
  const project = loadProjectFile(captured.file).project; project.main = project.activeComp = scope;
  const scratch = bundleRenderBytes(project, scope, size.width, size.height);
  const audio = [...project.sounds.values()].reduce((n, s) => n + s.duration * 48000 * 8, 0), available = budget - currentBytes - scratch - audio;
  // Staging and decoded frames share the device allowance, rather than adding another budget.
  plan.cap = Math.min(plan.cap, Math.max(0, Math.floor(available / 2)));
  const decodedBudget = available - plan.cap;
  if (reserved + 65536 >= plan.cap) throw new Error('This project snapshot leaves too little memory for a bundle. Use a smaller canvas or separate Share exports.');
  if (decodedBudget < project.width * project.height * 4) throw new Error('There is not enough render memory for this bundle. Use a smaller canvas, reduce effects, or save separate Share files.');
  const hold = new Residency(domPlaneOps, async k => captured.assets.get(k) ?? null, decodedBudget); hold.setProject(project);
  const pins = new Map<string, number>(); let pinnedBytes = 0;
  const guarded = {
    async pin(d: Drawing) {
      const count = pins.get(d.id) ?? 0; if (!count) {
        const bytes = project.width * project.height * 4 * (d.parked?.fill || d.fill ? 2 : 1);
        if (pinnedBytes + bytes > decodedBudget) throw new Error('This frame needs more memory than this device can safely use. Reduce the canvas or layer count and try again.'); pinnedBytes += bytes;
      }
      pins.set(d.id, count + 1); await hold.pin(d);
    },
    unpin(d: Drawing) { const count = pins.get(d.id); if (!count) return; if (count === 1) { pins.delete(d.id); pinnedBytes -= project.width * project.height * 4 * (d.parked?.fill || d.fill ? 2 : 1); } else pins.set(d.id, count - 1); hold.unpin(d);
      // Snapshot pixels are immutable and backed by the capture. Release each frame before decoding the next.
      if (count === 1 && d.saved) { d.parked = { rev: d.rev, line: d.saved.line ? { key: d.saved.line, bytes: null } : null, fill: d.saved.fill ? { key: d.saved.fill, bytes: null } : null }; domPlaneOps.resize(d.line, 0, 0); if (d.fill) domPlaneOps.resize(d.fill, 0, 0); }
    },
  };
  const sounds = new SoundBank(() => lite); sounds.source = async k => captured.assets.get(k) ?? null;
  const picture: VideoPicture = { start: plan.start, frames: plan.frames, drawings: f => frameContent(project.comps, plan.comp, plan.start + f).drawings,
    videos: f => frameContent(project.comps, plan.comp, plan.start + f).videos,
    paint(g, f, v) { g.setTransform(v.scale, 0, 0, v.scale, v.x, v.y); drawComp(g, project, plan.comp, plan.start + f, { export: true, backgrounds: true, frame: v.frame }); } };
  const encode = async (step: BundleStep, abort: AbortSignal, progress: Parameters<BundleWriter>[2], queue: BundleQueue): Promise<Blob> => {
    if (step === 'video' && plan.video) return (await exportVideo(project, plan.video.options, p => progress(p.done, p.total), abort, guarded, Math.min(lite ? VIDEO_LITE_MAX_BYTES : VIDEO_MAX_BYTES, queue.availableBytes()), sounds, picture)).blob;
    if (step === 'gif' && plan.gif) {
      const g = plan.gif;
      queue.checkAdditional(Math.ceil(g.width * g.height * g.samples * 1.15 + g.samples * 32 + 800));
      return exportGif(project, lite, abort, guarded, progress, false, GIF_DEFAULTS, { start: g.start, end: g.start + g.frames });
    }
    if (step !== 'poster' || !plan.poster) throw new Error('This file was not selected.');
    const { frame, width, height } = plan.poster;
    queue.checkAdditional(Math.ceil(width * height * 4 * 1.02 + 65536));
    const canvas = makeCanvas(width, height), pinned: Drawing[] = [];
    try {
      const content = frameContent(project.comps, scope, frame);
      for (const id of content.drawings) { check(abort); const d = project.drawing(id); pinned.push(d); await guarded.pin(d); }
      await videoFramesReady(project, content.videos);
      check(abort); const g = canvas.getContext('2d')!, comp = project.comps.get(scope)!, size = deliverySize(comp); g.scale(width / size.width, height / size.height); drawComp(g, project, scope, frame, { export: true, backgrounds: false, frame: size });
      return new Blob([await encodePng(canvas) as BlobPart], { type: 'image/png' });
    } finally { for (const d of pinned) guarded.unpin(d); canvas.width = canvas.height = 0; releaseScratch(); }
  };
  return bundleSession(plan, captured, reserved, {
    encode,
    dispose() { hold.setProject(new Project(1, 1, false)); sounds.use(new Project(1, 1, false)); releaseScratch(); },
  });
}
function bundleSession(plan: BundlePlan, captured: Settled, reserved: number, render?: {
  encode(step: BundleStep, signal: AbortSignal, progress: Parameters<BundleWriter>[2], queue: BundleQueue): Promise<Blob>;
  dispose(): void;
}): BundleSession {
  let disposed = false;
  const writer: BundleWriter = async (step, abort, progress) => {
    check(abort); if (disposed) throw new Error('This bundle was closed.');
    if (step === 'project') { queue.checkAdditional(reserved + 65536); return projectArchive(captured); }
    if (!render) throw new Error('This bundle has no media outputs.');
    const cache = effectCacheBudget; setEffectCacheBudget(0);
    try { return await render.encode(step, abort, progress, queue); }
    finally { releaseScratch(); setEffectCacheBudget(cache); }
  };
  const queue = new BundleQueue(plan, writer, reserved);
  return { queue, dispose() { if (disposed) return; disposed = true; queue.completed.clear(); captured.assets.clear(); render?.dispose(); } };
}
function projectArchive(captured: Settled): Blob {
  const files = [{ name: 'project.json', data: new TextEncoder().encode(stringifyProjectFile(captured.file)) }, ...[...captured.assets].map(([name, data]) => ({ name, data }))];
  return new Blob([writeZip(files) as BlobPart], { type: 'application/zip' });
}
