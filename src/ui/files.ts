import type { App } from '../app';
import { ASSIGNMENT_FPS, readPurpose, type ProjectPurpose, type StartWorkspace } from '../core/projectstarter';
import { Project } from '../core/project';
import { applyProjectTemplate } from '../io/projecttemplates';
import { sampleAssignment } from '../core/assignment';
import { resizeArtwork, resizeBlocked } from '../io/artwork';
import { referencedKeys } from '../core/residency';
import { Autosaver } from '../io/autosave';
import { assetsOf, hasContent, metaFromFile, newId, requestPersistence, storageEstimate, type FolderRecord, type ProjectMeta, type Store, type VersionRecord } from '../io/persist';
import { captureProject, loadProjectFile } from '../io/projectio';
import { sampleProject, type SampleId } from '../io/samples';
import { parseProjectFile, SchemaError, stringifyProjectFile, type ProjectFile } from '../io/schema';
import { writeZip, ZipError } from '../io/zip';
import { inspectImport, isArtworkFile, nameUntitled, parseProjectBytes, projectEntryLabel, readProjectHeader, uniqueEntryName, zipProjects, type ParsedProject } from '../io/projectzip';
import { projectPreview } from '../view/projectpreview';
import { el } from './dom';
import { pickBox } from './dialogs';

/** One project to import: its name is known up front, its pictures are read only when it is saved. */
interface ImportEntry { label: string; name: string; blob: () => Promise<Blob> }
/** Loose files (`zip: null`) or the .2dope files of one zip, which goes into a folder named `zip`. */
interface ImportGroup { label: string; zip: string | null; entries: ImportEntry[]; failed: string[] }

/** The whole project, read when it is saved, named the same way as its header was. */
async function loadEntry(e: ImportEntry): Promise<ParsedProject> {
  const parsed = await parseProjectBytes(new Uint8Array(await (await e.blob()).arrayBuffer()));
  nameUntitled(parsed.file, e.label);
  return parsed;
}

function errorText(e: unknown): string {
  return e instanceof SchemaError || e instanceof ZipError || e instanceof Error ? e.message : String(e);
}

const BACKUP_AFTER_MS = 30 * 60_000;
const BACKUP_MIN_CHANGES = 15;
const RISKY_VERSION_GAP_MS = 30_000;
const LAST_PROJECT = 'lastProject';

function bytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(n < 1e7 ? 1 : 0)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function clock(t: number): string {
  return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function ago(t: number): string {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
}

function download(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

function fileName(name: string, ext: string): string {
  const base =
    name
      .replace(/[^\w\- ]+/g, '')
      .trim()
      .replace(/\s+/g, '-') || 'untitled';
  return `${base}.${ext}`;
}

/** Options for a new project (the New dialog fills these in; defaults match the app today). */
export interface NewProjectOptions {
  projectInterface?: import('../core/projectinterface').ProjectInterface;
  starter?: string;
  purpose?: ProjectPurpose;
  background?: string | null;
  workspace?: StartWorkspace;
  name?: string;
  width?: number;
  height?: number;
  fps?: number;
  /** How many frames the first drawing is held (default 1). */
  frames?: number;
  folder?: string | null;
}

/**
 * The project library: every project lives on this device and is always saved. This class
 * opens, creates, imports, exports, duplicates and deletes projects,
 * shows autosave status, and keeps restore points. The gallery screen builds on its methods.
 */
/** Fade a notice out, then remove it (at once when motion is reduced). */
function leave(t: HTMLElement): void {
  if (!t.isConnected || t.classList.contains('leaving')) return;
  const still = document.documentElement.classList.contains('reduce-motion') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (still) { t.remove(); return; }
  t.classList.add('leaving');
  setTimeout(() => t.remove(), 140);
}

export class FileUI {
  readonly autosaver: Autosaver;
  /** Fires when the library changed (a project was added, renamed, moved, deleted). */
  onLibraryChanged: () => void = () => {};
  /** Fires after a project was opened or created (the gallery closes itself). */
  onOpened: () => void = () => {};
  private readonly status = document.querySelector<HTMLElement>('#savestatus');
  private readonly storageEl = document.querySelector<HTMLElement>('#storage');
  private readonly nameInput = document.querySelector<HTMLInputElement>('#pname');
  private readonly toasts = document.querySelector<HTMLElement>('#toasts');
  private readonly dialog = document.querySelector<HTMLDialogElement>('#versions');
  private lastRiskyAt = 0;
  private lastExportAt = Date.now();
  private lastExportChanges = 0;
  private remindedAt = 0;
  private persisted = false;
  private tabs: BroadcastChannel | null = null;
  private readonly tabId = Math.random().toString(36).slice(2);
  private previewProject: Project | null = null;

  constructor(
    private readonly app: App,
    readonly store: Store,
    private readonly durable: boolean,
  ) {
    app.assets = (k) => store.getAsset(k);
    app.residency.onWarning = (m) => this.toast(m);
    this.autosaver = new Autosaver(store, () => captureProject(app.project), {
      busy: () => app.strokeActive,
      thumb: () => this.makeThumb(),
      keep: () => referencedKeys(app.project),
    });
    this.autosaver.onStatus = () => this.renderStatus();
    app.onDocChanged = () => this.autosaver.markDirty();
    app.onRisky = (label) => {
      const now = Date.now();
      if (now - this.lastRiskyAt < RISKY_VERSION_GAP_MS) return;
      this.lastRiskyAt = now;
      void this.autosaver.saveVersion(label, true);
    };
    const prevLoaded = app.onProjectLoaded;
    app.onProjectLoaded = () => {
      this.previewProject = null;
      prevLoaded();
      if (this.nameInput) this.nameInput.value = app.project.name === 'Untitled' ? '' : app.project.name;
    };
    this.bind();
    this.autosaver.start();
    this.renderStatus();
    void this.refreshStorage();
    setInterval(() => void this.refreshStorage(), 30_000);
    setInterval(() => this.maybeRemindBackup(), 60_000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void this.savePreview(false);
    });
    window.addEventListener('pagehide', () => void this.savePreview(false));
    window.addEventListener('beforeunload', (e) => {
      if (this.autosaver.state === 'dirty' || this.autosaver.state === 'saving' || this.autosaver.state === 'error') e.preventDefault();
    });
    this.watchOtherTabs();
  }

  /** The open project's library card. */
  get current(): ProjectMeta | null {
    return this.autosaver.meta;
  }

  // -------------------------------------------------------------------------------------------

  private bind(): void {
    const q = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);
    q('[data-file="save"]')?.addEventListener('click', () => void this.exportProject());
    q('[data-file="versions"]')?.addEventListener('click', () => void this.openVersions());
    const input = q<HTMLInputElement>('#openfile');
    q('[data-file="open"]')?.addEventListener('click', () => input?.click());
    input?.addEventListener('change', () => {
      const f = input.files?.[0];
      input.value = '';
      if (f) void this.importFile(f);
    });
    this.nameInput?.addEventListener('input', () => {
      this.app.project.name = this.nameInput?.value.trim() || 'Untitled';
      this.autosaver.markDirty();
    });
    // Versions dialog
    this.dialog?.querySelector('[data-v="close"]')?.addEventListener('click', () => this.dialog?.close());
    this.dialog?.querySelector('[data-v="save"]')?.addEventListener('click', () => void this.saveNamedVersion());
    this.dialog?.querySelector('[data-v="json"]')?.addEventListener('click', () => void this.exportJson());
  }

  toast(message: string, actions: { label: string; run: () => void }[] = [], ms = 0): HTMLElement {
    const t = el('div', { class: 'toast', role: 'status' });
    t.append(el('span', {}, message));
    for (const a of actions) {
      const b = el('button', { type: 'button' }, a.label);
      b.addEventListener('click', () => {
        t.remove();
        a.run();
      });
      t.append(b);
    }
    const x = el('button', { type: 'button', class: 'x', 'aria-label': 'Dismiss' }, '×');
    x.addEventListener('click', () => leave(t));
    t.append(x);
    this.toasts?.append(t);
    // Messages with no buttons go away on their own; ones that ask something stay until answered.
    const life = ms || (actions.length ? 0 : 12_000);
    if (life) setTimeout(() => leave(t), life);
    return t;
  }

  private renderStatus(): void {
    const s = this.status;
    if (!s) return;
    const a = this.autosaver;
    s.dataset.state = a.state;
    s.textContent =
      a.state === 'saving'
        ? 'Saving…'
        : a.state === 'dirty'
          ? 'Unsaved changes'
          : a.state === 'error'
            ? `Could not save: ${a.error ?? 'unknown error'}`
            : a.state === 'saved' && a.lastSavedAt
              ? `Saved ${clock(a.lastSavedAt)}`
              : 'Autosave on';
    if (a.state === 'saved') void this.refreshStorage();
  }

  private async refreshStorage(): Promise<void> {
    const el = this.storageEl;
    if (!el) return;
    if (!this.persisted && this.durable) this.persisted = await requestPersistence();
    const e = await storageEstimate();
    const where = this.durable ? (this.persisted ? 'protected' : 'may be cleared by the browser') : 'NOT saved (private mode?)';
    el.textContent = e ? `${bytes(e.used)} of ${bytes(e.quota)} used on this device` : '';
    el.title = `Local storage: ${where}. Export a .2dope file for a backup you control.`;
    el.dataset.risk = this.durable && this.persisted ? 'ok' : 'warn';
  }

  /** The gallery card picture: the current composed shot without editing controls. */
  private async makeThumb(): Promise<Uint8Array | null> {
    return projectPreview(this.app);
  }

  /** Preview navigation is view-only: update the card without creating document changes/versions. */
  async savePreview(pause = true): Promise<void> {
    if (this.previewProject !== this.app.project) return;
    if (pause && this.app.playing) this.app.togglePlay();
    await this.autosaver.flush();
    const project = this.app.project, meta = this.current;
    if (!meta || this.app.strokeActive || this.app.playing) return;
    try {
      const thumb = await this.makeThumb(); if (!thumb) return;
      await this.autosaver.then(async () => {
        if (this.app.project !== project || this.current?.id !== meta.id) return;
        const live = await this.store.getProject(meta.id); if (!live) return;
        const card = { ...live, thumb }; await this.store.putProjectMeta(card);
        if (this.current?.id === meta.id) this.autosaver.meta = card;
      });
    } catch { /* Preserve the previous picture if decoding or storage is unavailable. */ }
  }

  // -------------------------------------------------------------------------------------------
  // The library

  /**
   * Asks for a new project's setup (the New project dialog). Every new project goes through it,
   * also the first one and the one made when the last project is deleted. Null = cancelled.
   */
  askNew: (() => Promise<NewProjectOptions | null>) | null = null;

  /** A new project set up in the New dialog; cancelling still leaves a project open (the default one). */
  private async createAsked(): Promise<void> {
    const opts = this.askNew ? await this.askNew() : null;
    await this.createProject(opts ?? {});
  }

  /** On start: reopen the last project, or set up the first one. Nothing to "restore": it is all saved. */
  async start(): Promise<void> {
    try {
      const last = await this.store.getSetting<string>(LAST_PROJECT);
      const all = await this.store.listProjects();
      const pick = all.find((p) => p.id === last) ?? all.sort((a, b) => b.opened - a.opened)[0];
      if (pick && (await this.openProject(pick.id, true))) return;
    } catch (e) {
      this.toast(`The library could not be read: ${e instanceof Error ? e.message : String(e)}`);
    }
    await this.createAsked();
  }

  /** Open a project from the library. Saves the current one first. False if it could not be read. */
  async openProject(id: string, quiet = false): Promise<boolean> {
    try {
      await this.savePreview();
      const meta = await this.store.getProject(id);
      const head = await this.store.getHead(id);
      if (!meta || !head) throw new Error('it is not in the library any more');
      const file = parseProjectFile(head.json);
      const { project, warnings } = loadProjectFile(file);
      const card = { ...meta, opened: Date.now() };
      // load first, then tell the autosaver: loading counts as a change, opening must not
      this.app.loadProject(project);
      this.autosaver.open(card, true);
      this.previewProject = project;
      await this.store.putProjectMeta(card);
      await this.store.putSetting(LAST_PROJECT, id);
      this.announceOpen();
      if (!quiet) this.toast(`Opened “${meta.name}”.`, [], 3000);
      for (const w of warnings.slice(0, 3)) this.toast(w);
      this.onLibraryChanged();
      this.onOpened();
      return true;
    } catch (e) {
      this.toast(`Could not open that project: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }

  /** Start a new project in the library (the current one stays, saved). An untouched one is removed. */
  async newProject(opts: NewProjectOptions = {}): Promise<void> {
    await this.createProject(opts);
  }

  /** A new library project, so changing sheet dimensions never overwrites the student's original. */
  async resizedCopy(width: number, height: number, mode: 'bounds' | 'fit'): Promise<string> {
    const p=this.app.project;
    const folder=this.current?.folder ?? null;
    if(this.app.strokeActive || this.app.playing)throw new Error('Finish drawing or stop playback first.');
    if(mode!=='bounds'&&mode!=='fit')throw new Error('Choose how to resize.');
    if(![width,height].every(n=>Number.isInteger(n)&&n>=16&&n<=4096)||width*height>this.app.device.limits.maxPixels)
      throw new Error('Choose smaller dimensions for this device.');
    if(width*height*Math.max(1,p.drawings.size)*8>this.app.device.limits.budget)
      throw new Error('This copy would need too much memory. Choose a smaller size.');
    await this.autosaver.flush();
    if(this.app.project!==p)throw new Error('The open project changed. Try again.');
    const {file,assets}=await captureProject(p,{mode:'archive',source:k=>this.store.getAsset(k)}).settle();
    const blocked=resizeBlocked(file);
    if(blocked)throw new Error(`Resize copy currently supports drawing sheets; this project cannot be resized because ${blocked}.`);
    const bundle=await resizeArtwork({file,assets},width,height,mode);
    bundle.file.name=`${p.name} · ${width}×${height}`.slice(0,80);
    const clean=parseProjectFile(stringifyProjectFile(bundle.file));
    const used=new Map([...assetsOf(clean)].map(k=>{const bytes=bundle.assets.get(k);if(!bytes)throw new Error('A project image is missing.');return [k,bytes] as const;}));
    const saved=await this.storeImported(clean,used,folder);
    if(this.app.project===p)await this.openProject(saved.id);
    return saved.id;
  }

  private async createProject(opts: NewProjectOptions): Promise<void> {
    const prev = this.current;
    const prevEmpty = prev ? !(await this.projectHasContent()) : false;
    await this.savePreview();
    const p = new Project(opts.width ?? this.app.docW, opts.height ?? this.app.docH);
    p.name = opts.name?.trim() || 'Untitled';
    p.purpose = readPurpose(opts.purpose);
    p.assignment = sampleAssignment(opts.starter);
    p.projectInterface = opts.projectInterface ? structuredClone(opts.projectInterface) : undefined;
    if (opts.background === null || typeof opts.background === 'string' && /^#[0-9a-f]{6}$/i.test(opts.background)) p.comp.background = opts.background;
    if (opts.fps) p.fps = opts.fps;
    else if (p.assignment) p.fps = ASSIGNMENT_FPS;
    if (opts.frames && opts.frames > 1) p.exposures = [{ drawing: p.exposures[0]!.drawing, length: opts.frames }];
    applyProjectTemplate(p, opts.starter);
    const now = Date.now();
    const meta: ProjectMeta = {
      id: newId('p'),
      name: p.name,
      folder: opts.folder ?? null,
      created: now,
      modified: now,
      opened: now,
      frames: opts.frames && opts.frames > 1 ? opts.frames : 1,
      drawings: p.drawings.size,
      fps: p.fps,
      width: p.width,
      height: p.height,
      thumb: null,
    };
    this.app.loadProject(p);
    if (opts.purpose === 'board' && opts.projectInterface) this.app.createBoard();
    if (opts.workspace) this.app.setWorkspace(opts.workspace);
    this.autosaver.open(meta, false);
    this.previewProject = p;
    await this.store.putSetting(LAST_PROJECT, meta.id);
    await this.autosaver.flush();
    if (prev && prevEmpty) await this.autosaver.then(() => this.store.deleteProject(prev.id));
    this.announceOpen();
    this.onLibraryChanged();
    this.onOpened();
  }

  private async projectHasContent(): Promise<boolean> {
    try {
      return hasContent((await captureProject(this.app.project).settle()).file);
    } catch {
      return true;
    }
  }

  /** Add a sample project to the library (a new copy each time) and open it. An untouched project open now is removed. */
  async addSample(id: SampleId): Promise<void> {
    try {
      const prev = this.current, prevEmpty = prev ? !(await this.projectHasContent()) : false;
      const project = sampleProject(id);
      const { file, assets } = await captureProject(project).settle();
      const pid = newId('p'), now = Date.now();
      const meta = metaFromFile(pid, file, { folder: null, created: now, modified: now, opened: now });
      await this.store.saveHead(meta, { id: pid, json: stringifyProjectFile(file), savedAt: now }, assets, [...assetsOf(file)]);
      if (!(await this.openProject(pid, true))) return;
      if (prev && prevEmpty && prev.id !== pid) await this.store.deleteProject(prev.id);
      this.toast(`Opened the ${project.name.replace(/ \(sample\)$/, '').toLowerCase()} sample: play it, take it apart, change anything. It is your own copy.`, [], 5000);
      this.onLibraryChanged();
    } catch (e) {
      this.toast(`Could not make the sample: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Bring a .2dope (or project.json, or a zip of .2dope files) into the library and open it. */
  async importFile(f: File, match: 'ask' | 'keep' = 'ask'): Promise<void> {
    await this.importFiles([f], { match });
  }

  /**
   * Import picked or dropped files. A .2dope or project.json becomes a project in `folder`. An
   * ordinary zip holding .2dope files (hand-ins, a zipped backup folder) goes into a folder named
   * after the zip. With `artwork`, .2dope files saved from My Assets go there instead of becoming
   * projects. `open` (default true) opens the first imported project.
   *
   * When the zip's folder already exists, or a project of the same name is already in the target
   * folder, one question asks whether to replace the matching projects (each old one is kept as a
   * restore point) or keep both (a new folder for a zip, a second card for loose files).
   */
  async importFiles(files: File[], opts: { folder?: string | null; open?: boolean; artwork?: (files: File[]) => void; match?: 'ask' | 'keep' } = {}): Promise<void> {
    const groups: ImportGroup[] = [], artwork: File[] = [];
    const loose: ImportGroup = { label: '', zip: null, entries: [], failed: [] };
    const progress = this.progress();
    try {
      for (const f of files) {
        try {
          progress.set(`Reading ${f.name}…`);
          const what = await inspectImport(f);
          if (what.kind === 'zip') {
            const { found, unreadable } = what;
            if (!found.length) throw new SchemaError('this zip has no .2dope projects in it');
            const group: ImportGroup = { label: f.name, zip: f.name.replace(/\.zip$/i, '').trim().slice(0, 80) || 'Imported', entries: [], failed: unreadable.map((p) => p.split('/').pop() ?? p) };
            for (const [i, entry] of found.entries()) {
              progress.set(`Reading ${f.name}: ${i + 1} of ${found.length}…`);
              const label = projectEntryLabel(entry.name);
              try {
                // only project.json is read now; the pictures wait until this project is saved
                const header = await readProjectHeader(await entry.blob());
                nameUntitled(header, label);
                group.entries.push({ label, name: header.name, blob: entry.blob });
              } catch {
                group.failed.push(label);
              }
            }
            if (!group.entries.length) throw new SchemaError(`none of the ${found.length} projects in it could be read`);
            groups.push(group);
            continue;
          }
          const header = await readProjectHeader(f), label = f.name.replace(/\.(2dope|json)$/i, '').trim();
          if (opts.artwork && isArtworkFile(header)) artwork.push(f);
          else {
            nameUntitled(header, label);
            loose.entries.push({ label: label || header.name, name: header.name, blob: async () => f });
          }
        } catch (e) {
          this.toast(`Could not open ${f.name}: ${errorText(e)}`);
        }
      }
      if (loose.entries.length) groups.unshift(loose);
      if (artwork.length) opts.artwork?.(artwork);
      if (!groups.length) return;

      // Where each group goes, and which of its projects are already there.
      const [projects, folders] = await Promise.all([this.store.listProjects(), this.store.listFolders()]);
      const known = new Set(folders.map((f) => f.id));
      const inFolder = (folder: string | null) => projects.filter((p) => (folder ? p.folder === folder : !p.folder || !known.has(p.folder)));
      const plans = groups.map((g) => {
        const existing = g.zip === null ? null : folders.find((f) => f.name.trim().toLowerCase() === g.zip!.toLowerCase()) ?? null;
        const target = g.zip === null ? opts.folder ?? null : existing?.id ?? null;
        const there = g.zip === null || existing ? inFolder(target) : [];
        const matches = new Map<ImportEntry, ProjectMeta>();
        for (const e of g.entries) {
          const m = there.find((p) => p.name.trim().toLowerCase() === e.name.trim().toLowerCase() && ![...matches.values()].includes(p));
          if (m) matches.set(e, m);
        }
        return { group: g, existing, target, matches };
      });
      let replace = false;
      // `keep`: always new projects, never a question (My Assets' Open as project, a round trip)
      const clashes = opts.match === 'keep' ? [] : plans.filter((p) => p.existing || p.matches.size);
      if (clashes.length) {
        progress.set('');
        const names = clashes.flatMap((p) => [...p.matches.values()].map((m) => m.name));
        const folderNames = clashes.filter((p) => p.existing).map((p) => `“${p.existing!.name}”`);
        const what = [folderNames.length ? `The folder ${folderNames.join(', ')} is already in Projects.` : '', names.length ? `Already there: ${names.slice(0, 6).join(', ')}${names.length > 6 ? ` and ${names.length - 6} more` : ''}.` : 'None of its projects have the same names.'].filter(Boolean).join(' ');
        const choice = await pickBox<'replace' | 'keep'>(`Already in your projects`, [
          { value: 'replace', label: names.length ? `Replace matching (${names.length})` : 'Add to that folder', hint: `${what} ${names.length ? 'Each old one is kept as a restore point in Versions.' : ''}`.trim() },
          { value: 'keep', label: 'Keep both', hint: folderNames.length ? 'Makes a new folder with the same name.' : 'Adds the imported ones as new projects.' },
        ]);
        if (!choice) return;
        replace = choice === 'replace';
      }

      // Store.
      const total = plans.reduce((n, p) => n + p.group.entries.length, 0);
      let done = 0, first: string | null = null, missing = 0, replaced = 0;
      const s = (n: number) => (n === 1 ? '' : 's');
      for (const plan of plans) {
        const g = plan.group;
        let folder = plan.target;
        if (g.zip !== null && !(replace && plan.existing)) folder = (await this.newFolder(g.zip)).id;
        let added = 0;
        for (const e of g.entries) {
          progress.set(`Importing ${++done} of ${total}…`);
          try {
            const old = replace ? plan.matches.get(e) : undefined;
            const parsed = await loadEntry(e);
            const r = old ? await this.replaceImported(old, parsed) : await this.storeImported(parsed.file, parsed.assets, folder);
            if (old) replaced++;
            first ??= r.id;
            added++;
            missing += r.missing;
          } catch (err) {
            g.failed.push(`${e.label} (${errorText(err)})`);
          }
        }
        if (g.zip !== null) {
          const folderName = plan.existing && replace ? plan.existing.name : g.zip;
          this.toast(`Imported ${added} project${s(added)} from ${g.label} into the folder ${folderName}.`, [], 5000);
        }
        if (g.failed.length) this.toast(`Could not read ${g.failed.length} file${s(g.failed.length)}${g.label ? ` in ${g.label}` : ''}: ${g.failed.slice(0, 5).join(', ')}${g.failed.length > 5 ? '…' : ''}`);
      }
      progress.set('');
      if (!first) return;
      this.onLibraryChanged();
      if (opts.open !== false && !(await this.openProject(first, true))) return;
      if (loose.entries.length) this.toast(loose.entries.length === 1 ? `Imported ${loose.entries[0]!.label} into your projects.` : `Imported ${loose.entries.length} projects.`, [], 4000);
      if (replaced) this.toast(`Replaced ${replaced} project${s(replaced)}. Each old one is in its Versions list if you need it back.`, [], 6000);
      if (missing) this.toast(`${missing} image${s(missing)} ${missing === 1 ? 'is' : 'are'} missing from the imported projects; those drawings open blank.`);
    } finally {
      progress.set('');
    }
  }

  /** One status toast whose text changes; an empty text removes it. */
  private progress(): { set(text: string): void } {
    let t: HTMLElement | null = null;
    return {
      set: (text) => {
        if (!text) { t?.remove(); t = null; return; }
        if (!t || !t.isConnected) t = this.toast(text);
        else t.querySelector('span')!.textContent = text;
      },
    };
  }

  /** Store an imported project as a new library card. Returns its id and how many assets it lacks. */
  private async storeImported(file: ProjectFile, assets: Map<string, Uint8Array>, folder: string | null): Promise<{ id: string; missing: number }> {
    const missing = [...assetsOf(file)].filter((p) => !assets.has(p)).length;
    const id = newId('p');
    const now = Date.now();
    const meta = metaFromFile(id, file, { folder, created: now, modified: now, opened: now });
    await this.store.saveHead(meta, { id, json: stringifyProjectFile(file), savedAt: now }, assets, [...assetsOf(file)]);
    return { id, missing };
  }

  /** Put an imported project in place of a library one. The old one stays as a restore point. */
  private async replaceImported(old: ProjectMeta, parsed: ParsedProject): Promise<{ id: string; missing: number }> {
    const open = this.current?.id === old.id;
    if (open) await this.autosaver.flush();
    const head = await this.store.getHead(old.id);
    const now = Date.now();
    if (head) {
      const was = parseProjectFile(head.json);
      await this.store.putVersion({ id: newId('v'), project: old.id, name: 'Before import', auto: false, at: now, json: head.json }, new Map(), [...assetsOf(was)]);
    }
    const { file, assets } = parsed;
    const missing = [...assetsOf(file)].filter((p) => !assets.has(p)).length;
    const meta = metaFromFile(old.id, file, { folder: old.folder, created: old.created, modified: now, opened: now });
    await this.store.saveHead(meta, { id: old.id, json: stringifyProjectFile(file), savedAt: now }, assets, [...assetsOf(file)]);
    if (open) await this.openProject(old.id, true);
    return { id: old.id, missing };
  }

  async renameProject(id: string, name: string): Promise<void> {
    const clean = name.trim().slice(0, 120) || 'Untitled';
    if (this.current?.id === id) {
      this.app.project.name = clean;
      if (this.nameInput) this.nameInput.value = clean === 'Untitled' ? '' : clean;
      this.autosaver.meta = { ...this.current, name: clean };
      this.autosaver.markDirty();
    }
    const m = await this.store.getProject(id);
    if (m) await this.store.putProjectMeta({ ...m, name: clean });
    this.onLibraryChanged();
  }

  async moveProject(id: string, folder: string | null): Promise<void> {
    if (this.current?.id === id) this.autosaver.meta = { ...this.current, folder };
    const m = await this.store.getProject(id);
    if (m) await this.store.putProjectMeta({ ...m, folder });
    this.onLibraryChanged();
  }

  /** A copy that shares the same stored images (no extra space until you change it). */
  async duplicateProject(id: string): Promise<void> {
    if (this.current?.id === id) await this.autosaver.flush();
    const m = await this.store.getProject(id);
    const head = await this.store.getHead(id);
    if (!m || !head) return;
    const file = parseProjectFile(head.json);
    file.name = `${m.name} copy`;
    const nid = newId('p');
    const now = Date.now();
    const meta: ProjectMeta = { ...m, id: nid, name: file.name, created: now, modified: now, opened: 0 };
    await this.store.saveHead(meta, { id: nid, json: stringifyProjectFile(file), savedAt: now }, new Map(), [...assetsOf(file)]);
    this.onLibraryChanged();
  }

  /** Delete a project for good. Opening another first when it is the open one. */
  async deleteProject(id: string): Promise<void> {
    if (this.current?.id === id) {
      const others = (await this.store.listProjects()).filter((p) => p.id !== id).sort((a, b) => b.opened - a.opened);
      const next = others[0];
      if (!next || !(await this.openProject(next.id, true))) await this.createAsked();
    }
    await this.autosaver.then(() => this.store.deleteProject(id));
    this.onLibraryChanged();
  }

  async newFolder(name: string): Promise<FolderRecord> {
    const f: FolderRecord = { id: newId('f'), name: name.trim().slice(0, 80) || 'New folder', created: Date.now() };
    await this.store.putFolder(f);
    this.onLibraryChanged();
    return f;
  }

  async renameFolder(f: FolderRecord, name: string): Promise<void> {
    await this.store.putFolder({ ...f, name: name.trim().slice(0, 80) || f.name });
    this.onLibraryChanged();
  }

  async deleteFolder(id: string): Promise<void> {
    if (this.current?.folder === id) this.autosaver.meta = { ...this.current, folder: null };
    await this.store.deleteFolder(id);
    this.onLibraryChanged();
  }

  // -------------------------------------------------------------------------------------------
  // Export

  /** Build the files of a .2dope archive (every image included, so it never depends on this device). */
  private async buildArchive(): Promise<{ file: ProjectFile; zip: Uint8Array }> {
    const settled = await captureProject(this.app.project, { mode: 'archive', source: (k) => this.store.getAsset(k) }).settle();
    const text = stringifyProjectFile(settled.file);
    const files = [{ name: 'project.json', data: new TextEncoder().encode(text) }, ...[...settled.assets].map(([name, data]) => ({ name, data }))];
    return { file: settled.file, zip: writeZip(files) };
  }

  async exportProject(): Promise<void> {
    try {
      const { zip } = await this.buildArchive();
      download(new Blob([zip as BlobPart], { type: 'application/zip' }), fileName(this.app.project.name, '2dope'));
      this.lastExportAt = Date.now();
      this.lastExportChanges = this.autosaver.changes;
      this.toast('Saved a .2dope file to your downloads. Keep it somewhere safe.', [], 5000);
    } catch (e) {
      this.toast(`Could not save the file: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** The .2dope bytes of a project in the library (it does not have to be open). */
  private async storedArchive(id: string): Promise<{ name: string; zip: Uint8Array }> {
    if (this.current?.id === id) {
      const { zip } = await this.buildArchive();
      return { name: this.app.project.name, zip };
    }
    const head = await this.store.getHead(id);
    if (!head) throw new Error('it is not in the library any more');
    const file = parseProjectFile(head.json);
    const files: { name: string; data: Uint8Array }[] = [{ name: 'project.json', data: new TextEncoder().encode(stringifyProjectFile(file)) }];
    for (const path of assetsOf(file)) {
      const data = await this.store.getAsset(path);
      if (data) files.push({ name: path, data });
    }
    return { name: file.name, zip: writeZip(files) };
  }

  /** Download any project in the library as a .2dope file (it does not have to be open). */
  async exportStored(id: string): Promise<void> {
    try {
      if (this.current?.id === id) {
        await this.exportProject();
        return;
      }
      const { name, zip } = await this.storedArchive(id);
      download(new Blob([zip as BlobPart], { type: 'application/zip' }), fileName(name, '2dope'));
      this.toast('Saved a .2dope file to your downloads.', [], 4000);
    } catch (e) {
      this.toast(`Could not export: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /**
   * Download several projects as one .zip of .2dope files (a folder, or a selection). Importing
   * that zip puts them back in a folder of the same name. A project that cannot be read is named
   * and left out.
   */
  async exportZip(ids: string[], zipName: string): Promise<void> {
    if (!ids.length) {
      this.toast('There are no projects to export.', [], 3000);
      return;
    }
    const progress = this.progress();
    try {
      const used = new Set<string>(), failed: string[] = [];
      const self = this;
      // one project's .2dope at a time goes into the zip, then is let go
      const { blob, count } = await zipProjects((async function* () {
        for (const [i, id] of ids.entries()) {
          progress.set(`Packing ${i + 1} of ${ids.length}…`);
          let one: { name: string; zip: Uint8Array };
          try {
            one = await self.storedArchive(id);
          } catch {
            failed.push((await self.store.getProject(id))?.name ?? id);
            continue;
          }
          yield { name: uniqueEntryName(fileName(one.name, '2dope'), used), data: one.zip };
        }
      })());
      if (!count) throw new Error('none of the projects could be read');
      // keep spaces: importing the zip again matches the folder by this name
      const zipFile = `${zipName.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').trim() || '2Dope projects'}.zip`;
      download(blob, zipFile);
      this.toast(`Saved ${count} project${count === 1 ? '' : 's'} as ${zipFile} in your downloads. Drop it on 2Dope to bring them back as a folder.`, [], 6000);
      if (failed.length) this.toast(`Left out ${failed.length} that could not be read: ${failed.slice(0, 5).join(', ')}${failed.length > 5 ? '…' : ''}`);
    } catch (e) {
      this.toast(`Could not export: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      progress.set('');
    }
  }

  private async exportJson(): Promise<void> {
    try {
      const settled = await captureProject(this.app.project).settle();
      download(new Blob([stringifyProjectFile(settled.file)], { type: 'application/json' }), fileName(this.app.project.name, 'json'));
    } catch (e) {
      this.toast(`Could not export: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Keep the current work as a restore point before it is replaced. Skips an untouched project. */
  private async keepCurrent(label: string): Promise<void> {
    if (!(await this.projectHasContent())) return;
    await this.autosaver.saveVersion(label, true);
  }

  // -------------------------------------------------------------------------------------------
  // Versions (restore points of the open project)

  private async saveNamedVersion(): Promise<void> {
    const input = this.dialog?.querySelector<HTMLInputElement>('[data-v="name"]');
    const name = input?.value.trim() || `Version ${new Date().toLocaleString()}`;
    await this.autosaver.saveVersion(name, false);
    if (input) input.value = '';
    await this.renderVersions();
  }

  private async openVersions(): Promise<void> {
    await this.renderVersions();
    this.dialog?.showModal();
  }

  private async renderVersions(): Promise<void> {
    const list = this.dialog?.querySelector<HTMLElement>('[data-v="list"]');
    const meta = this.current;
    if (!list || !meta) return;
    const versions = await this.store.listVersions(meta.id);
    list.replaceChildren();
    if (!versions.length) list.append(el('p', { class: 'hint' }, 'No versions yet. 2Dope saves one every 10 minutes while you work and before risky edits, or save your own with a name.'));
    for (const v of versions) list.append(this.versionRow(v));
  }

  private versionRow(v: VersionRecord): HTMLElement {
    const row = el('div', { class: 'vrow' });
    const info = el('div', { class: 'vinfo' });
    info.append(el('strong', {}, v.name), el('span', { class: 'hint' }, `${v.auto ? 'automatic · ' : ''}${ago(v.at)} (${new Date(v.at).toLocaleString()})`));
    const restore = el('button', { type: 'button' }, 'Restore');
    restore.addEventListener('click', () => void this.restoreVersion(v));
    const del = el('button', { type: 'button', title: 'Delete this version' }, 'Delete');
    del.addEventListener('click', async () => {
      await this.store.deleteVersion(v.id);
      await this.renderVersions();
    });
    row.append(info, restore, del);
    return row;
  }

  private async restoreVersion(v: VersionRecord): Promise<void> {
    try {
      const { project, warnings } = loadProjectFile(parseProjectFile(v.json));
      await this.keepCurrent(`Before restoring "${v.name}"`);
      this.app.loadProject(project);
      this.previewProject = project;
      this.autosaver.markDirty();
      this.dialog?.close();
      this.toast(`Restored "${v.name}". What you had before is saved as a version.`, [], 5000);
      for (const w of warnings.slice(0, 3)) this.toast(w);
    } catch (e) {
      this.toast(`Could not restore that version: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Reminders and other tabs

  private maybeRemindBackup(): void {
    const a = this.autosaver;
    const now = Date.now();
    if (a.changes - this.lastExportChanges < BACKUP_MIN_CHANGES) return;
    if (now - this.lastExportAt < BACKUP_AFTER_MS || now - this.remindedAt < BACKUP_AFTER_MS) return;
    this.remindedAt = now;
    this.toast('It has been a while since you saved a backup file. Browsers can clear local storage, especially on shared computers.', [
      { label: 'Export .2dope', run: () => void this.exportProject() },
    ]);
  }

  /** Two tabs autosaving the same project would overwrite each other: warn when that happens. */
  private watchOtherTabs(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('2dope-tabs');
    this.tabs = ch;
    ch.onmessage = (e: MessageEvent<{ type: string; from: string; project?: string }>) => {
      if (e.data.from === this.tabId) return;
      const mine = this.current?.id;
      if (e.data.type === 'open' && mine && e.data.project === mine) {
        ch.postMessage({ type: 'here', from: this.tabId, project: mine });
        this.warnSameProject();
      } else if (e.data.type === 'here' && mine && e.data.project === mine) {
        this.warnSameProject();
      }
    };
  }

  private announceOpen(): void {
    this.tabs?.postMessage({ type: 'open', from: this.tabId, project: this.current?.id });
  }

  private warnSameProject(): void {
    this.toast('This project is also open in another 2Dope tab. Both save to the same place and will overwrite each other: close one of them, or open a different project there.');
  }
}
