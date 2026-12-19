import type { App } from '../app';
import { compLength, exportComp } from '../core/comp';
import { BUNDLE_STEPS, planBundle, prepareBundle, type BundleOptions, type BundleSession, type BundleStep } from '../io/bundle';
import { videoSupport } from '../io/exportvideo';
import { elText as el } from './dom';
import { openModal } from './modal';
import { assignmentProgress, handInName } from '../core/assignment';

/** Shared with Share's hand-in corner stamp: the student's name and class stay on this device. */
const STAMP_KEY = '2dope.share.stamp';
function readStamp(): { on: boolean; name: string; klass: string } {
  try { const v = JSON.parse(localStorage.getItem(STAMP_KEY) ?? 'null') as Record<string, unknown> | null; return { on: v?.on === true, name: typeof v?.name === 'string' ? v.name.slice(0, 50) : '', klass: typeof v?.klass === 'string' ? v.klass.slice(0, 50) : '' }; }
  catch { return { on: false, name: '', klass: '' }; }
}
function writeStamp(patch: Partial<{ name: string; klass: string }>): void { try { localStorage.setItem(STAMP_KEY, JSON.stringify({ ...readStamp(), ...patch })); } catch { /* the name still applies to this bundle */ } }

const labels: Record<BundleStep | 'zip', string> = { video: 'MP4 video with sound', poster: 'Transparent PNG poster', gif: 'Looping GIF excerpt', project: 'Editable .2dope project', zip: 'Package ZIP' };
export class BundleUI {
  private cleanup: (() => void) | null = null;
  constructor(private app: App, private otherFormats: () => void, private deps: { prepare?: typeof prepareBundle; support?: typeof videoSupport } = {}) {}
  close(): void { this.cleanup?.(); this.cleanup = null; }
  show(scopeId?: string): void {
    const app = this.app;
    if (app.strokeActive || app.transforming || app.adjusting) { app.onNotice?.('Finish the current edit first.'); return; }
    if (app.playing) app.togglePlay(); this.close();
    const project = app.project, comp = (scopeId ? project.comps.get(scopeId) : null) ?? exportComp(project) ?? project.comp, poster = app.frame, opener = document.activeElement as HTMLElement;
    const form = el('div'); form.className = 'creation-fields'; const field = (name: string, n: HTMLElement) => { const l = el('label', name); n.setAttribute('aria-label', name); l.append(n); form.append(l); return l; };
    const start = el('input'), end = el('input'); for (const n of [start, end]) { n.type = 'number'; n.min = '1'; n.max = String(compLength(comp, project.comps)); }
    start.value = String((comp.playbackRange?.start ?? 0) + 1); end.value = String(comp.playbackRange?.end ?? compLength(comp, project.comps)); field('Bundle start frame', start); field('Bundle end frame', end);
    const quality = el('select'); quality.append(new Option('Fit 1080p · High', 'high'), new Option('Fit 720p · Standard', 'small')); field('Video and poster size', quality);
    const assignment = project.assignment, preset = assignment?.handIn;
    // An assignment's hand-in preset chooses the files and names them; every choice stays editable.
    const ready = el('section'); ready.className = 'bundle-assignment'; ready.hidden = !assignment;
    const student = el('input'), klass = el('input'), stamp = readStamp(), fileName = el('p');
    fileName.className = 'hint bundle-file-name';
    if (assignment) {
      const { done, total } = assignmentProgress(assignment), open = assignment.checklist.filter(i => !i.done);
      const heading = el('h3', `Assignment: ${assignment.title}`);
      const state = el('p', total === 0 ? 'This assignment has no checklist.' : open.length ? `Ready to hand in? ${done} of ${total} steps are ticked. You can still hand in now.` : `Every step is ticked (${done} of ${total}).`);
      state.className = 'bundle-ready'; state.setAttribute('role', 'status'); ready.append(heading, state);
      if (open.length) { const list = el('ul'); list.className = 'bundle-open-steps'; list.setAttribute('aria-label', 'Steps not ticked yet'); for (const i of open) list.append(el('li', i.text)); ready.append(list); }
      for (const [n, value, max, hint] of [[student, stamp.name, '50', 'Your name'], [klass, stamp.klass, '50', 'Class (optional)']] as const) { n.type = 'text'; n.maxLength = Number(max); n.placeholder = hint; n.value = value; n.autocomplete = 'off'; }
    }
    const checks = new Map(BUNDLE_STEPS.map(step => {
      const checkbox = el('input'); checkbox.type = 'checkbox'; checkbox.checked = preset ? preset.outputs.includes(step) : true;
      field(step === 'project' ? 'Include editable project' : labels[step], checkbox).className = 'creation-check';
      return [step, checkbox] as const;
    }));
    if (assignment) {
      field('Your name', student); if (preset?.name.includes('{class}')) field('Class', klass);
      form.append(fileName);
    }
    const baseName = () => assignment ? handInName(preset?.name ?? '{student}-{title}', { student: student.value, klass: klass.value, title: assignment.title, project: project.name }) : undefined;
    const showName = () => { const n = baseName(); fileName.textContent = n ? `Files are named ${n}-…  (ZIP: ${n}-hand-in.zip)` : ''; };
    student.addEventListener('input', () => writeStamp({ name: student.value })); klass.addEventListener('input', () => writeStamp({ klass: klass.value }));
    showName();
    const summary = el('p'); summary.className = 'hint';
    const steps = el('ol'); steps.className = 'bundle-steps'; steps.hidden = true; steps.setAttribute('aria-label', 'Bundle file progress');
    const progress = el('progress'); progress.max = 1; progress.value = 0; progress.hidden = true; progress.setAttribute('aria-label', 'Making bundle');
    const status = el('p'); status.setAttribute('role', 'status');
    const formats = el('button', 'Other Share formats');
    // make, partial and download keep their own handlers below; returning false stops them closing the dialog.
    const keep = () => false;
    const modal = openModal<'close' | 'partial' | 'make' | 'download' | 'closed'>({
      title: 'Hand-in bundle', ariaLabel: 'Hand-in bundle', className: 'creation-dialog bundle-dialog', bodyClass: null, content: [ready, form, summary, steps, progress, status, formats], footer: 'footer', cancelId: 'close', ownKeys: true,
      actions: [{ id: 'close', label: 'Close' }, { id: 'partial', label: 'Save completed files', run: keep }, { id: 'make', label: 'Make bundle', primary: true, run: keep }, { id: 'download', label: 'Save bundle ZIP', primary: true, run: keep }],
      onClose: () => { closed = true; serial++; controller?.abort(); if (!busy) session?.dispose(); zip = null; this.cleanup = null; if (opener?.isConnected) opener.focus(); },
    });
    const { make, partial, download } = modal.buttons; partial.hidden = download.hidden = true;
    let session: BundleSession | null = null, controller: AbortController | null = null, busy = false, closed = false, serial = 0, zip: Blob | null = null;
    const outputs = () => BUNDLE_STEPS.filter(step => checks.get(step)?.checked);
    const options = (): BundleOptions => ({ comp: comp.id, start: Number(start.value) - 1, end: Number(end.value), poster, outputs: outputs(), video: { format: 'mp4', size: quality.value === 'small' ? '720p' : '1080p', quality: quality.value === 'small' ? 'standard' : 'high', background: 'white' },
      ...(assignment ? { name: baseName(), assignment: { id: assignment.id, title: assignment.title, ...assignmentProgress(assignment), open: assignment.checklist.filter(i => !i.done).map(i => i.text) } } : {}) });
    const syncControls = () => {
      const selected = outputs();
      for (const checkbox of checks.values()) checkbox.disabled = busy;
      student.disabled = klass.disabled = busy;
      start.disabled = end.disabled = busy || !selected.some(step => step !== 'project');
      quality.disabled = busy || (!selected.includes('video') && !selected.includes('poster'));
      formats.disabled = busy;
    };
    const reset = () => { session?.dispose(); session = null; zip = null; partial.hidden = download.hidden = steps.hidden = true; make.hidden = false; };
    const showSteps = (active?: string) => {
      steps.replaceChildren(); steps.hidden = false;
      for (const step of session?.queue.plan.steps ?? outputs()) {
        const done = session?.queue.completed.has(step), li = el('li', `${done ? '✓ ' : active === step ? 'Making: ' : ''}${labels[step]}`);
        li.dataset.step = step; li.dataset.state = done ? 'done' : active === step ? 'making' : 'waiting'; steps.append(li);
      }
    };
    const inspect = async () => {
      const request = ++serial; make.disabled = true; make.textContent = 'Make bundle'; summary.textContent = ''; status.textContent = ''; syncControls();
      try {
        if (app.project !== project) throw new Error('The project changed. Close and reopen Hand-in bundle.');
        const p = planBundle(project, options(), app.device.lite), details = [];
        if (p.video) details.push(`MP4 ${p.video.width}×${p.video.height}, ${p.duration.toFixed(2)} s at ${p.fps} fps`);
        if (p.poster) details.push(`PNG ${p.poster.width}×${p.poster.height}, frame ${p.poster.frame + 1}`);
        if (p.gif) details.push(`GIF ${p.gif.width}×${p.gif.height}, ${p.gif.duration.toFixed(2)} s without sound`);
        if (p.steps.includes('project')) details.push('Full editable project');
        summary.textContent = [comp.name, ...details].join(' · ');
        if (p.video) {
          status.textContent = 'Checking MP4 support…';
          const support = await (this.deps.support ?? videoSupport)(p.video);
          if (closed || request !== serial) return;
          if (!support.codec) throw new Error(`${support.message} Uncheck MP4 or use Other Share formats.`);
        }
        make.disabled = false; status.textContent = 'Ready. Making the bundle freezes a copy of this project for all files.';
      } catch (e) { if (!closed && request === serial) status.textContent = (e as Error).message; }
    };
    const save = (blob: Blob, incomplete = false) => { const url = URL.createObjectURL(blob), a = el('a'); a.href = url; a.download = `${session?.queue.plan.name ?? '2Dope'}-${incomplete ? 'incomplete-' : ''}hand-in.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); };
    make.onclick = () => void (async () => {
      if (busy) { controller?.abort(); return; } busy = true; serial++; controller = new AbortController(); const signal = controller.signal; syncControls(); make.textContent = 'Cancel making'; make.disabled = false; partial.hidden = true; progress.value = 0; progress.hidden = false; zip = null; showSteps();
      try {
        if (app.project !== project) throw new Error('The project changed. Reopen Hand-in bundle.');
        status.textContent = 'Freezing the project…'; session ??= await (this.deps.prepare ?? prepareBundle)(project, options(), app.device.lite, app.device.limits.budget, k => app.assets(k), signal);
        if (closed) return;
        signal.throwIfAborted();
        zip = await session.queue.run(signal, p => { if (closed) return; progress.value = p.total ? p.done / p.total : 0; status.textContent = `${labels[p.step]} · ${p.done} / ${p.total}`; showSteps(p.step); });
        if (closed) return;
        signal.throwIfAborted(); status.textContent = 'All files are ready. Save the complete bundle ZIP.'; make.hidden = true; download.hidden = false; showSteps();
      } catch (e) {
        if (!closed) { status.textContent = signal.aborted ? 'Cancelled. Nothing downloaded.' : `Could not finish: ${(e as Error).message}`; if (signal.aborted) reset(); else { make.textContent = 'Retry failed step'; partial.hidden = !session?.queue.completed.size; showSteps(); } }
      } finally {
        busy = false; controller = null; if (closed) session?.dispose();
        else { progress.hidden = true; syncControls(); if (signal.aborted) { make.textContent = 'Make bundle'; make.disabled = false; } }
      }
    })();
    partial.onclick = () => void (async () => {
      if (!session || busy) return; busy = true; controller = new AbortController(); const signal = controller.signal; syncControls(); partial.disabled = true; make.textContent = 'Cancel making'; status.textContent = 'Packaging the completed files…';
      try { const blob = await session.queue.archive(true, signal); if (!closed && !signal.aborted) { save(blob, true); status.textContent = 'Saved an incomplete bundle. Its manifest lists the missing files.'; } }
      catch (e) { if (!closed) status.textContent = signal.aborted ? 'Cancelled. Nothing downloaded.' : (e as Error).message; }
      finally { busy = false; controller = null; if (closed) session?.dispose(); else { syncControls(); partial.disabled = false; make.textContent = 'Retry failed step'; } }
    })();
    download.onclick = () => { if (zip) save(zip); }; formats.onclick = () => { if (!busy) { this.close(); this.otherFormats(); } };
    form.oninput = () => { if (!busy) { showName(); reset(); void inspect(); } };
    this.cleanup = () => modal.close('closed');
    void inspect();
  }
}
