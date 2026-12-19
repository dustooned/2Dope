import { videoFramesReady } from '../view/videoframes';
import { makeCanvas } from '../brush/raster';
import { frameContent } from '../core/comp';
import type { Drawing, Project } from '../core/project';
import { drawComp, releaseScratch } from '../view/composite';
import { planVideo, VIDEO_MAX_BYTES, type VideoPlan } from './videoplan';
import { mixSound, soundVoices } from './soundmix';
import { SOUND_RATE, type SoundBank } from './sound';

type VideoCodec = 'avc' | 'vp9' | 'vp8';
export interface VideoSupport { codec: VideoCodec | null; message: string }
export interface VideoProgress { done: number; total: number; label: string }
export interface VideoResult { blob: Blob; extension: 'mp4' | 'webm'; frames: number; duration: number }
/** Another picture on the same clock and encoder (the animatic): its length, its drawings and how a frame paints. */
export interface VideoPicture {
  /** Absolute comp frame for audio when exporting an excerpt. Output timestamps still start at zero. */
  start?: number;
  frames: number;
  drawings(frame: number): Iterable<string>;
  /** The movie frames the frame shows (decoded at full size before painting it). */
  videos?(frame: number): readonly { asset: string; time: number }[];
  /** Paint frame `frame` into the output canvas (identity transform, output pixels, background already filled). */
  paint(g: CanvasRenderingContext2D, frame: number, plan: VideoPlan): void;
}

/** Codec support is checked for the actual dimensions, frame rate and bitrate, not browser names. */
export async function videoSupport(plan: VideoPlan): Promise<VideoSupport> {
  if (!globalThis.isSecureContext || typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined')
    return { codec: null, message: 'Video export needs a browser with video encoding in a secure tab (HTTPS or localhost). PNG sequence export is still available.' };
  const { canEncodeVideo, Quality } = await import('mediabunny');
  const codecs: VideoCodec[] = plan.options.format === 'mp4' ? ['avc'] : ['vp9', 'vp8'];
  for (const codec of codecs) {
    try {
      if (await canEncodeVideo(codec, {
        width: plan.width, height: plan.height, frameRate: plan.fps,
        quality: new Quality({ bitrate: plan.bitrate }), alpha: plan.options.background === 'transparent' ? 'keep' : 'discard', latencyMode: 'quality',
      })) return { codec, message: '' };
    } catch {
      // A driver can reject a configuration even when its codec is advertised.
    }
  }
  if (plan.options.background === 'transparent') return { codec: null, message: 'This browser cannot make a see-through video. Use Animated PNG or PNG frames for transparency, or pick a background.' };
  return { codec: null, message: `This browser cannot make ${plan.options.format === 'mp4' ? 'MP4' : 'WebM'} at these settings. Try a smaller size or the other format, or export a PNG sequence.` };
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      channel.port2.close();
      resolve();
    };
    channel.port2.postMessage(0);
  });
}

/**
 * Encode the main shot offline at its own frame rate. Never records real-time playback, skips
 * held frames, or moves the editor playhead. The caller keeps document editing modal throughout.
 */
export async function exportVideo(
  project: Project,
  rawOptions: unknown,
  onProgress: (p: VideoProgress) => void,
  signal: AbortSignal,
  hold: { pin(d: Drawing): Promise<void>; unpin(d: Drawing): void },
  maxBytes = VIDEO_MAX_BYTES,
  sounds?: SoundBank,
  picture?: VideoPicture,
): Promise<VideoResult> {
  const check = () => { if (signal.aborted) throw new DOMException('Video export cancelled', 'AbortError'); };
  check();
  const plan = planVideo(project, rawOptions, maxBytes, picture?.frames);
  const audioStart = picture?.start ?? 0;
  if (!Number.isInteger(audioStart) || audioStart < 0 || audioStart + plan.frames > 1_000_000) throw new Error('Invalid video excerpt range.');
  onProgress({ done: 0, total: plan.frames, label: 'Checking video support…' });
  const support = await videoSupport(plan);
  check();
  if (!support.codec) throw new Error(support.message);
  const { Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, CanvasSource, AudioBufferSource, canEncodeAudio, Quality } = await import('mediabunny');
  const voices = soundVoices(project, plan.comp);
  const audioCodec = plan.options.format === 'mp4' ? 'aac' : 'opus';
  if (voices.length) {
    if (!sounds) throw new Error('Audio assets are unavailable. Reopen the project and try again.');
    if (!await canEncodeAudio(audioCodec, { numberOfChannels: 2, sampleRate: SOUND_RATE, bitrate: 128000 }))
      throw new Error(`This browser cannot encode audio in ${plan.options.format.toUpperCase()}. Try the other video format.`);
    await Promise.all([...new Set(voices.map(v => v.asset))].map(id => sounds.load(project, id)));
  }
  check();
  const canvas = makeCanvas(plan.width, plan.height);
  const g = canvas.getContext('2d');
  if (!g) {
    canvas.width = canvas.height = 0;
    throw new Error('2D canvas unavailable');
  }
  const target = new BufferTarget();
  target.on('write', ({ end }) => {
    if (end > maxBytes) throw new Error('The video reached this device’s export size limit. Choose a smaller size or Standard quality.');
  });
  let output: InstanceType<typeof Output> | null = null;
  let cancelling: Promise<void> | null = null;
  const cancel = () => { if (output) cancelling ??= output.cancel().catch(() => {}); };
  try {
    output = new Output({
      // Write packets as they arrive so the byte cap applies during encoding.
      format: plan.options.format === 'mp4' ? new Mp4OutputFormat({ fastStart: false }) : new WebMOutputFormat(),
      target,
    });
    const source = new CanvasSource(canvas, {
      codec: support.codec, quality: new Quality({ bitrate: plan.bitrate }),
      alpha: plan.options.background === 'transparent' ? 'keep' : 'discard', latencyMode: 'quality', keyFrameInterval: 2,
    });
    output.addVideoTrack(source, { frameRate: plan.fps });
    const audio = voices.length ? new AudioBufferSource({ codec: audioCodec, bitrate: 128000 }) : null;
    if (audio) output.addAudioTrack(audio);
    signal.addEventListener('abort', cancel, { once: true });
    check();
    await output.start();
    for (let frame = 0; frame < plan.frames; frame++) {
      check();
      const pinned: Drawing[] = [];
      try {
        const ids = picture ? picture.drawings(frame) : frameContent(project.comps, plan.comp, frame).drawings;
        for (const id of ids) {
          check();
          const drawing = project.drawings.get(id);
          if (!drawing) throw new Error(`Drawing ${id} is missing.`);
          // Residency.pin increments before loading; release it even if loading fails.
          pinned.push(drawing);
          await hold.pin(drawing);
        }
        await videoFramesReady(project, picture ? picture.videos?.(frame) ?? [] : frameContent(project.comps, plan.comp, frame).videos);
        check();
        g.setTransform(1, 0, 0, 1, 0, 0);
        if (plan.options.background === 'transparent') g.clearRect(0, 0, plan.width, plan.height);
        else {
          g.fillStyle = plan.options.background === 'black' ? '#000000' : '#ffffff';
          g.fillRect(0, 0, plan.width, plan.height);
        }
        g.imageSmoothingQuality = 'high';
        if (picture) picture.paint(g, frame, plan);
        else {
          g.setTransform(plan.scale, 0, 0, plan.scale, plan.x, plan.y);
          drawComp(g, project, plan.comp, frame, { backgrounds: true, export: true, frame: plan.frame });
        }
        // Await backpressure before reusing the canvas or unpinning this frame's drawings.
        await source.add(frame / plan.fps, 1 / plan.fps);
        if (audio && sounds) {
          check();
          const first = Math.round((frame + audioStart) * SOUND_RATE / plan.fps);
          const last = Math.round((frame + audioStart + 1) * SOUND_RATE / plan.fps);
          const data = mixSound(voices, sounds, first / SOUND_RATE, last - first, SOUND_RATE);
          const buffer = new AudioBuffer({ length: last - first, numberOfChannels: 2, sampleRate: SOUND_RATE });
          buffer.copyToChannel(data[0], 0); buffer.copyToChannel(data[1], 1);
          await audio.add(buffer);
        }
      } finally {
        for (const drawing of pinned) hold.unpin(drawing);
      }
      onProgress({ done: frame + 1, total: plan.frames, label: `Frame ${frame + 1} of ${plan.frames}` });
      await yieldToBrowser();
    }
    check();
    source.close();
    audio?.close();
    onProgress({ done: plan.frames, total: plan.frames, label: 'Finishing the video…' });
    await output.finalize();
    check();
    if (!target.buffer?.byteLength) throw new Error('The browser did not produce a video file.');
    if (target.buffer.byteLength > maxBytes) throw new Error('The video exceeded this device’s export size limit.');
    return {
      blob: new Blob([target.buffer], { type: plan.options.format === 'mp4' ? 'video/mp4' : 'video/webm' }),
      extension: plan.options.format, frames: plan.frames, duration: plan.duration,
    };
  } catch (error) {
    check();
    throw error;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (output && output.state !== 'finalized' && output.state !== 'canceled') cancel();
    await cancelling;
    canvas.width = canvas.height = 0;
    releaseScratch();
  }
}
