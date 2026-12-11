import { describe, expect, it } from 'vitest';
import { BUNDLE_STEPS, BundleQueue, bundleRenderBytes, planBundle, type BundleOptions, type BundleStep } from './bundle';
import { compLayer, drawingsLayer, newComp } from '../core/comp';
import { newEffect } from '../core/effects';
import type { Project } from '../core/project';
import { readZip } from './zip';
const comp = newComp('shot', 'Shot', 100, 100, 24); comp.duration = 240; comp.layers.push(drawingsLayer('l', 'Artwork', [{ drawing: 'd', length: 240 }], 100, 100));
const project = { name: 'Student shot', comp, main: comp.id, comps: new Map([[comp.id, comp]]) } as unknown as Project;
const options: BundleOptions = { start: 24, end: 240, poster: 0, outputs: BUNDLE_STEPS, video: { format: 'mp4', size: '1080p', quality: 'high', background: 'white' } };
const plan = (outputs = options.outputs) => planBundle(project, { ...options, outputs }, false);
describe('atomic hand-in bundles', () => {
  it('clamps poster and labels GIF as only the first six seconds of the range', () => { const p = plan(); expect(p.poster?.frame).toBe(24); expect(p.gif?.frames).toBe(144); expect(p.frames).toBe(216); expect(p.duration).toBe(9); });
  it('refuses invalid ranges and WebM instead of renaming it MP4', () => { expect(() => planBundle(project, { ...options, start: 10, end: 10 }, false)).toThrow('nonempty'); expect(() => planBundle(project, { ...options, video: { ...options.video, format: 'webm' } }, false)).toThrow('MP4'); });
  it('requires a file and ignores media settings for an editable-only bundle', () => {
    expect(() => plan([])).toThrow('Choose at least one file');
    const p = planBundle(project, { ...options, outputs: ['project'], end: -1, poster: NaN, video: { ...options.video, format: 'webm' } }, false);
    expect(p).toMatchObject({ steps: ['project'], video: null, poster: null, gif: null });
  });
  it('allows a PNG poster when video for the selected range exceeds the export limit', () => {
    const large = newComp('large', 'Large shot', 1920, 1080, 24); large.duration = 2400;
    const p = { ...project, comp: large, main: large.id, comps: new Map([[large.id, large]]) } as unknown as Project;
    expect(() => planBundle(p, { ...options, end: 2400, outputs: ['video'] }, false)).toThrow('too large');
    expect(planBundle(p, { ...options, end: 2400, outputs: ['poster'] }, false)).toMatchObject({ video: null, gif: null, poster: { frame: 24, width: 1920, height: 1080 } });
  });
  it('keeps an explicitly selected export shot when the editor switches to another asset', () => {
    const asset = newComp('other', 'Other asset', 50, 50, 12); asset.asset = true; asset.duration = 12;
    const p = { ...project, activeComp: asset.id, comp: asset, comps: new Map([...project.comps, [asset.id, asset]]) } as unknown as Project;
    expect(planBundle(p, { ...options, comp: 'shot' }, false).comp).toBe('shot');
    expect(() => planBundle(p, { ...options, comp: 'missing' }, false)).toThrow('no longer available');
  });
  it('reserves nested and padded effect surfaces rather than one flat scratch page', () => {
    const c = newComp('c', 'Shot', 100, 100, 24), nested = newComp('n', 'Nested', 100, 100, 24), layer = drawingsLayer('art', 'Art', [{ drawing: 'd', length: 24 }], 100, 100);
    nested.layers.push(layer); const p = { comps: new Map([[c.id, c], [nested.id, nested]]), width: 100, height: 100 };
    const flat = bundleRenderBytes(p, c.id, 100, 100); c.layers.push(compLayer('placement', 'Nested', nested, c)); const deep = bundleRenderBytes(p, c.id, 100, 100); expect(deep).toBeGreaterThan(flat);
    layer.effects = [newEffect('shadow', 'shadow', 1)]; expect(bundleRenderBytes(p, c.id, 100, 100)).toBeGreaterThan(deep);
    nested.layers.push(compLayer('cycle', 'Cycle', c, nested)); expect(() => bundleRenderBytes(p, c.id, 100, 100)).toThrow('cyclic');
  });
  it('runs serially, retains completed files after failure, and retries only the failed/remaining steps', async () => {
    const calls: BundleStep[] = []; let fail = true; const queue = new BundleQueue(plan(), async step => { calls.push(step); if (step === 'gif' && fail) throw new Error('GIF failed'); return new Blob([step]); });
    await expect(queue.run(new AbortController().signal, () => {})).rejects.toThrow('GIF failed'); expect([...queue.completed.keys()]).toEqual(['video', 'poster']);
    await expect(queue.archive(false, new AbortController().signal)).rejects.toThrow('incomplete'); fail = false; const zip = await queue.run(new AbortController().signal, () => {});
    expect(calls).toEqual(['video', 'poster', 'gif', 'gif', 'project']); const files = await readZip(new Uint8Array(await zip.arrayBuffer())); expect(files.size).toBe(5); const manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json'))); expect(manifest.complete).toBe(true); expect(manifest.gif.seconds).toBe(6); expect(manifest.range).toEqual({ start: 25, end: 240 });
  });
  it('names files from a hand-in preset and records assignment progress in the manifest', async () => {
    const assignment = { id: 'sample-bouncing-ball', title: 'Bouncing ball', done: 1, total: 2, open: ['Play it back'] };
    const p = planBundle(project, { ...options, outputs: ['project'], name: 'Mika-Bouncing-ball', assignment }, false);
    expect(p.name).toBe('Mika-Bouncing-ball');
    const files = await readZip(new Uint8Array(await (await new BundleQueue(p, async step => new Blob([step])).run(new AbortController().signal, () => {})).arrayBuffer()));
    const manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
    expect(manifest).toMatchObject({ files: ['Mika-Bouncing-ball-project.2dope'], assignment });
    expect(planBundle(project, { ...options, name: '   ' }, false).name).toBe('Student-shot');
    expect(plan()).not.toHaveProperty('assignment');
  });
  it('tracks only selected files in partial saves and retries', async () => {
    const calls: BundleStep[] = [], signal = new AbortController().signal;
    let fail = true;
    const queue = new BundleQueue(plan(['video', 'project']), async step => {
      calls.push(step);
      if (step === 'project' && fail) throw new Error('Project failed');
      return new Blob([step]);
    });
    const unpack = async (zip: Blob) => readZip(new Uint8Array(await zip.arrayBuffer()));
    await expect(queue.run(signal, () => {})).rejects.toThrow('Project failed');
    const partial = await unpack(await queue.archive(true, signal));
    expect(JSON.parse(new TextDecoder().decode(partial.get('manifest.json')))).toMatchObject({ complete: false, missing: ['project'] });

    fail = false;
    const files = await unpack(await queue.run(signal, () => {}));
    const manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
    expect(calls).toEqual(['video', 'project', 'project']);
    expect([...files.keys()]).toEqual([...manifest.files, 'manifest.json']);
    expect(manifest).toMatchObject({ complete: true, missing: [], files: ['Student-shot-video.mp4', 'Student-shot-project.2dope'] });
    expect(manifest).not.toHaveProperty('gif');
    expect(manifest).not.toHaveProperty('posterFrame');
  });
  it('cancellation clears staged files and never creates a complete ZIP', async () => {
    const abort = new AbortController(), queue = new BundleQueue(plan(), async step => { if (step === 'gif') abort.abort(); return new Blob([step]); });
    await expect(queue.run(abort.signal, () => {})).rejects.toThrow('cancelled'); expect(queue.completed.size).toBe(0);
  });
  it('accounts for copies and ZIP allocation before retaining a file', async () => {
    const p = plan(); p.cap = 65536 + 299; const queue = new BundleQueue(p, async () => new Blob([new Uint8Array(100)])); await expect(queue.run(new AbortController().signal, () => {})).rejects.toThrow('memory limit'); expect(queue.completed.size).toBe(0);
  });
});
