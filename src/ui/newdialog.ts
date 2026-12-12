import { ASPECTS, clampFps, clampSeconds, MAX_CUSTOM_SECONDS, clampSide, framesFor, FPS_NAMES, LENGTHS, planeBytes, readNewSettings, fitPixels, sizeFor, sizeNote, TIERS, type NewSettings } from '../core/newproject';
import type { NewProjectOptions } from './files';
import { el } from './dom';
import { starterArt } from './starterart';
import { decorate } from './icons';
import { readTemplate, templateGuides, templateOrientation } from '../core/templateguides';
import { PURPOSES, STARTERS, readPurpose, type ProjectPurpose, type ProjectStarter, type StartWorkspace } from '../core/projectstarter';

import { templateInterface, readProjectInterface, PROJECT_UI_DEFAULT, type ProjectInterface } from '../core/projectinterface';
const KEY = '2dope.m2.new';
const SETUP_KEY = '2dope.new.setup';
const SAVED_KEY = '2dope.new.saved-setups';
interface Setup { purpose: ProjectPurpose; starter: string; settings: NewSettings; background: string | null; workspace: StartWorkspace }
interface SavedSetup { name: string; setup: Setup }
const WORKSPACES: [StartWorkspace, string][] = [['draw', 'Draw'], ['animate', 'Animate'], ['motion', 'Motion'], ['board', 'Story']];
function starterSetup(p: ProjectStarter): Setup {
  return { purpose: p.purpose, starter: p.id, settings: readNewSettings({ aspect: 'custom', custom: { width: p.width, height: p.height }, fps: p.fps, length: p.seconds ? 'custom' : 'frame', customSeconds: p.seconds || 5 }), background: p.background, workspace: p.workspace };
}
function readSetup(raw: unknown): Setup | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Setup>, purpose = readPurpose(r.purpose);
  if (!purpose) return null;
  return { purpose, starter: STARTERS.some(p => p.id === r.starter && p.purpose === purpose) ? r.starter! : 'custom', settings: readNewSettings(r.settings), background: typeof r.background === 'string' && /^#[0-9a-f]{6}$/i.test(r.background) ? r.background : null, workspace: WORKSPACES.some(([id]) => id === r.workspace) ? r.workspace! : 'draw' };
}
function readSaved(): SavedSetup[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null');
    return Array.isArray(raw) ? raw.slice(0, 12).flatMap(r => { const setup = readSetup(r?.setup); return setup && typeof r?.name === 'string' ? [{ name: r.name.slice(0, 40), setup }] : []; }) : [];
  } catch { return []; }
}

function load(): NewSettings {
  try {
    return readNewSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return readNewSettings(null);
  }
}

function mb(n: number): string {
  return `${(n / 1024 / 1024).toFixed(n < 1e7 ? 1 : 0)} MB`;
}

/** What "Screen" means on this device: its pixel shape, trimmed to a sensible size. */
function screenShape(): { w: number; h: number } {
  const w = Math.max(1, Math.round(window.screen?.width || window.innerWidth));
  const h = Math.max(1, Math.round(window.screen?.height || window.innerHeight));
  // iPads report the shape in their current orientation; the page keeps it
  return { w, h };
}

/**
 * The New project dialog: pick a shape (wide, ultrawide, vertical, square, classic, this screen
 * or custom), a resolution, a frame rate, and how long the first drawing is held. The choice is
 * remembered for next time.
 */
export class NewProjectUI {
  private readonly dialog = el('dialog', { class: 'newproject', 'aria-label': 'New project' });
  private s = load();
  private uiChoice = 'template';
  private customUI: ProjectInterface | undefined;
  captureInterface?: () => ProjectInterface;
  private purpose: ProjectPurpose = 'draw';
  private starter = 'custom';
  private background: string | null = null;
  private workspace: StartWorkspace = 'draw';
  private customized = false;
  private saved = readSaved();
  private selectedSaved: number | null = null;
  private savedOpen = false;
  private setupName = '';
  private readonly drafts = new Map<ProjectPurpose, Setup>();
  private name = '';
  private folder: string | null = null;
  private resolve: ((o: NewProjectOptions | null) => void) | null = null;

  /** `limits`: the device's page limits in Lite mode (null = no limits). */
  constructor(private readonly limits: { maxShort: number; maxPixels: number } | null = null) {
    document.body.append(this.dialog);
    this.dialog.addEventListener('close', () => {
      // close is queued: a caller may already have reopened this dialog after Create.
      if (this.dialog.open) return;
      this.resolve?.(null);
      this.resolve = null;
    });
    // Dialog fields and tab arrows must not trigger the drawing workspace's shortcuts.
    this.dialog.addEventListener('keydown', e => e.stopPropagation());
    this.dialog.addEventListener('keyup', e => e.stopPropagation());
  }

  /** Show the dialog. Resolves to the chosen options, or null when cancelled. */
  open(folder: string | null = null): Promise<NewProjectOptions | null> {
    if (this.dialog.open) return Promise.resolve(null);
    this.s = load();
    this.uiChoice = 'template'; this.customUI = undefined;
    try { this.customUI = readProjectInterface(JSON.parse(localStorage.getItem(PROJECT_UI_DEFAULT) ?? 'null')); if (this.customUI) this.uiChoice = 'custom'; } catch { /* defaults */ }
    this.drafts.clear();
    this.saved = readSaved();
    this.selectedSaved = null;
    this.savedOpen = false;
    this.setupName = '';
    let setup: Setup | null = null;
    try { setup = readSetup(JSON.parse(localStorage.getItem(SETUP_KEY) ?? 'null')); } catch { /* optional */ }
    // Keep earlier users' remembered custom settings. First use gets an illustration preset.
    if (!setup) {
      let legacy = false;
      try { legacy = localStorage.getItem(KEY) !== null; } catch { /* optional */ }
      setup = legacy ? { purpose: 'draw', starter: 'custom', settings: this.s, background: null, workspace: 'draw' } : starterSetup(STARTERS[0]!);
    }
    this.useSetup(setup);
    this.customized = this.starter === 'custom';
    this.name = '';
    this.folder = folder;
    this.render();
    this.dialog.showModal();
    return new Promise((res) => {
      this.resolve = res;
    });
  }

  /** The page size the current choice gives. */
  private size(): { width: number; height: number } {
    const s = this.s;
    const sz = s.aspect === 'custom' ? { ...s.custom } : this.sizeAt(this.tier());
    return this.limits ? fitPixels(sz.width, sz.height, this.limits.maxPixels) : sz;
  }

  /** The chosen quality, lowered to what this device allows in Lite mode. */
  private tier(): number {
    const max = this.limits?.maxShort ?? Infinity;
    if (this.s.tier <= max) return this.s.tier;
    return [...TIERS].reverse().find((t) => t <= max) ?? TIERS[0];
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.s));
      localStorage.setItem(SETUP_KEY, JSON.stringify(this.setup()));
    } catch {
      // not remembered: fine
    }
  }

  private setup(): Setup {
    return { purpose: this.purpose, starter: this.starter, settings: structuredClone(this.s), background: this.background, workspace: this.workspace };
  }

  private useSetup(setup: Setup): void {
    this.purpose = setup.purpose; this.starter = setup.starter; this.s = structuredClone(setup.settings);
    this.background = setup.background; this.workspace = setup.workspace;
  }

  private choosePurpose(purpose: ProjectPurpose): void {
    this.drafts.set(this.purpose, this.setup());
    this.useSetup(this.drafts.get(purpose) ?? starterSetup(STARTERS.find(p => p.purpose === purpose)!));
    this.render();
    this.dialog.scrollTop = 0;
    this.dialog.querySelector<HTMLButtonElement>(`[data-purpose="${purpose}"]`)?.focus();
  }

  private render(): void {
    const d = this.dialog;
    const scrollTop = d.scrollTop;
    const s = this.s;
    const focused = d.contains(document.activeElement) ? document.activeElement?.getAttribute('aria-label') : null;
    d.replaceChildren();
    const head = el('header', { class: 'new-heading' });
    head.append(el('span', { class: 'new-eyebrow' }, 'A new idea starts here'), el('h2', {}, 'What are you making?'), el('p', { class: 'hint' }, 'Pick a starting point. Make it your own.'));
    d.append(head);
    const tabs = el('div', { class: 'new-tabs', role: 'tablist', 'aria-label': 'What are you making?' });
    for (const p of PURPOSES) {
      const b = el('button', { type: 'button', role: 'tab', id: `new-tab-${p.id}`, 'aria-controls': 'new-preset-panel', 'aria-selected': String(p.id === this.purpose), tabindex: p.id === this.purpose ? '0' : '-1', 'data-purpose': p.id }, p.label);
      decorate(b, ({ draw: 'brush', game: 'gamepad', animation: 'flipbook', learn: 'task', motion: 'motion', comic: 'letter', board: 'board' } as const)[p.id]);
      b.onclick = () => this.choosePurpose(p.id);
      b.onkeydown = e => {
        const i = PURPOSES.findIndex(p => p.id === this.purpose);
        const next = e.key === 'ArrowRight' ? (i + 1) % PURPOSES.length : e.key === 'ArrowLeft' ? (i + PURPOSES.length - 1) % PURPOSES.length : e.key === 'Home' ? 0 : e.key === 'End' ? PURPOSES.length - 1 : -1;
        if (next >= 0) { e.preventDefault(); this.choosePurpose(PURPOSES[next]!.id); }
      };
      tabs.append(b);
    }
    const panel = el('section', { id: 'new-preset-panel', role: 'tabpanel', 'aria-labelledby': `new-tab-${this.purpose}` });
    panel.append(el('h3', { class: 'new-section-title' }, '01 / Choose a preset'), el('p', { class: 'hint' }, PURPOSES.find(p => p.id === this.purpose)!.hint));
    const cards = el('div', { class: 'new-starters' });
    for (const p of STARTERS.filter(p => p.purpose === this.purpose)) {
      const b = el('button', { type: 'button', class: 'new-starter', 'aria-label': p.label, 'aria-pressed': String(this.starter === p.id), 'data-starter': p.id });
      b.append(starterArt(p.id, p.purpose), el('strong', {}, p.label), el('span', { class: 'new-card-description' }, p.hint), el('small', {}, `${p.width} × ${p.height} · ${p.fps} fps`));
      b.onclick = () => { this.useSetup(starterSetup(p)); this.render(); if(innerWidth<=620)this.dialog.querySelector('.new-setup')?.scrollIntoView({block:'start'}); };
      cards.append(b);
    }
    const custom = el('button', { type: 'button', class: 'new-starter', 'aria-label': 'Custom setup', 'aria-pressed': String(this.starter === 'custom') });
    custom.append(starterArt('custom', this.purpose), el('strong', {}, 'Custom setup'), el('span', { class: 'new-card-description' }, 'Your dimensions. Your timing.'), el('small', {}, 'Start with your current settings'));
    custom.onclick = () => { this.starter = 'custom'; this.customized = true; this.render(); };
    cards.append(custom); panel.append(cards, el('p', { class: 'new-example-note' }, readTemplate(this.starter) ? 'Example artwork is for preview only. Your paint layers start blank, with editable layout guides. Hide Guides in Layers, or include them in Share → Picture. Unlock the group to edit them.' : 'Illustrations show possibilities. Your project starts blank.'));
    const layout = el('div', { class: 'new-layout' });
    const setup = el('aside', { class: 'new-setup', 'aria-label': 'Your project setup' });
    setup.append(el('h3', { class: 'new-section-title' }, '02 / Make it yours'));
    if(readTemplate(this.starter))setup.append(el('strong',{class:'new-template-name'},STARTERS.find(p=>p.id===this.starter)!.label));
    const preview = el('div', { class: 'new-preview', role: 'img', 'aria-label': 'Canvas size preview' });
    preview.append(el('div', { class: 'new-preview-page' }), el('span', { class: 'new-preview-size' }));
    setup.append(preview);
    if(readTemplate(this.starter)){
      const orientations=el('div',{class:'new-orientation',role:'group','aria-label':'Template orientation'}),sz=this.size(),current=templateOrientation(sz.width,sz.height);
      for(const orientation of ['landscape','portrait','square'] as const){
        const label=orientation[0]!.toUpperCase()+orientation.slice(1),button=el('button',{type:'button','aria-label':`${label} layout`,'aria-pressed':String(current===orientation)},label);
        button.onclick=()=>{
          const long=Math.max(sz.width,sz.height),short=current==='square'?Math.round(long*.75):Math.min(sz.width,sz.height),square=Math.round(Math.sqrt(sz.width*sz.height));
          this.s.aspect='custom';this.s.custom=orientation==='square'?{width:square,height:square}:orientation==='portrait'?{width:short,height:long}:{width:long,height:short};this.render();
        };orientations.append(button);
      }
      setup.append(orientations,el('p',{class:'hint'},'The layout follows your canvas. Customize dimensions below; every drawing tool stays available.'));
    }
    const uiSection = el('fieldset', {class:'new-interface'});
    uiSection.append(el('legend', {}, 'Your creative space'));
    const choice = el('select', {'aria-label':'Project interface'});
    for (const [value,label] of [['template','Template UI · ready to create'],['current','My current profile'],['custom','Custom · this project only']] as const) choice.append(el('option',{value},label));
    choice.value = this.uiChoice;
    choice.onchange = () => { this.uiChoice = choice.value; if (choice.value === 'custom') this.customUI ??= this.captureInterface?.() ?? templateInterface(this.purpose); this.render(); };
    uiSection.append(choice, el('p',{class:'hint'},'This project remembers its tools and layout. Pen and device preferences stay yours.'));
    if (this.uiChoice === 'custom') {
      const style = el('select', {'aria-label':'Custom interface style'});
      for (const [value,label] of [['clean','Minimal · corner bubbles'],['studio','Studio · creative desk'],['simple','Simple · familiar tools'],['full','Classic · full controls']] as const) style.append(el('option',{value},label));
      style.value = this.customUI!.level;
      style.onchange = () => { this.customUI!.level = style.value as ProjectInterface['level']; };
      uiSection.append(style, el('p',{class:'hint'},'After creation, open Space setup to choose tools, corner menus and workspace layouts.'));
    }
    setup.append(uiSection);
    layout.append(panel, setup); d.append(tabs, layout);

    const row = (label: string, ...kids: HTMLElement[]) => {
      const r = el('div', { class: 'nrow' });
      const l = el('span', { class: 'name' }, label);
      const box = el('div', { class: 'nchoices' });
      box.append(...kids);
      r.append(l, box);
      return r;
    };
    const chip = (label: string, on: boolean, fn: () => void, title = '', sub = '') => {
      const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), 'aria-label': title || label, title }, label);
      if (sub) b.append(el('small', {}, sub));
      b.addEventListener('click', fn);
      return b;
    };

    const nameIn = el('input', { type: 'text', maxlength: '60', placeholder: 'Untitled', value: this.name, 'aria-label': 'Project name', class: 'textbox' });
    nameIn.addEventListener('input', () => (this.name = nameIn.value));
    nameIn.addEventListener('keydown', (e) => e.stopPropagation());
    nameIn.addEventListener('keyup', (e) => e.stopPropagation());
    setup.append(row('Name', nameIn));

    const savedRow = el('div', { class: 'new-saved' });
    const savedPicker = el('select', { 'aria-label': 'My saved setups' });
    savedPicker.append(el('option', { value: '' }, 'My saved setups…'));
    this.saved.forEach((p, i) => savedPicker.append(el('option', { value: String(i) }, p.name)));
    savedPicker.value = this.selectedSaved === null ? '' : String(this.selectedSaved);
    savedPicker.onchange = () => { const p = this.saved[Number(savedPicker.value)]; if (savedPicker.value && p) { this.selectedSaved = Number(savedPicker.value); this.useSetup(p.setup); this.customized = true; this.render(); } };
    const saveName = el('input', { type: 'text', maxlength: '40', placeholder: 'Setup name', 'aria-label': 'Setup name', value: this.setupName });
    saveName.oninput = () => { this.setupName = saveName.value; };
    const saveSetup = el('button', { type: 'button' }, 'Save setup');
    const savedStatus = el('span', { class: 'hint', role: 'status' });
    saveSetup.onclick = () => {
      const name = saveName.value.trim();
      if (!name) { saveName.focus(); return; }
      // Never silently replace a named setup: choose a new name or remove the old one first.
      if (this.saved.some(p => p.name.toLowerCase() === name.toLowerCase())) { savedStatus.textContent = 'That name exists. Choose another name.'; return; }
      if (this.saved.length >= 12) { savedStatus.textContent = '12 setups saved. Remove one to make room.'; return; }
      const next = [...this.saved, { name, setup: this.setup() }];
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); this.saved = next; savedPicker.append(el('option', { value: String(next.length - 1) }, name)); savedStatus.textContent = 'Setup saved on this device.'; } catch { savedStatus.textContent = 'Storage unavailable. Setup was not saved.'; }
    };
    const removeSetup = el('button', { type: 'button' }, 'Remove saved setup');
    removeSetup.onclick = () => {
      if (!savedPicker.value) { savedStatus.textContent = 'Choose a saved setup first.'; return; }
      const next = this.saved.filter((_, i) => i !== Number(savedPicker.value));
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); this.saved = next; this.selectedSaved = null; this.render(); } catch { savedStatus.textContent = 'Storage unavailable. Setup was not removed.'; }
    };
    savedRow.append(savedPicker, saveName, saveSetup, removeSetup, savedStatus);
    const savedDetails = el('details', { class: 'new-saved-details' }); savedDetails.open = this.savedOpen;
    savedDetails.addEventListener('toggle', () => { if (savedDetails.isConnected) this.savedOpen = savedDetails.open; });
    savedDetails.append(el('summary', {}, 'My setups · save or reuse'), savedRow);

    const customize = el('details', { class: 'new-customize' }); customize.open = this.customized;
    customize.append(el('summary', {}, 'Customize · size, timing, background & workspace'));
    customize.addEventListener('toggle', () => { if (customize.isConnected) this.customized = customize.open; });
    const body = el('div'); customize.append(body); setup.append(customize, savedDetails);

    // Shape: a small picture of each aspect ratio, so it reads at a glance
    const shapes: HTMLElement[] = ASPECTS.map((a) => {
      const b = chip('', s.aspect === a.id, () => ((s.aspect = a.id), this.render()), `${a.label} (${a.id})`, a.id);
      const box = el('span', { class: 'ashape' });
      const k = 28 / Math.max(a.w, a.h);
      box.style.width = `${Math.round(a.w * k)}px`;
      box.style.height = `${Math.round(a.h * k)}px`;
      b.prepend(box);
      b.append(el('span', { class: 'aname' }, a.label));
      return b;
    });
    shapes.push(chip('This screen', s.aspect === 'screen', () => ((s.aspect = 'screen'), this.render()), 'The shape of this device'));
    shapes.push(chip('Custom', s.aspect === 'custom', () => ((s.aspect = 'custom'), this.render()), 'Type your own width and height'));
    body.append(row('Shape', ...shapes));

    if (s.aspect === 'custom') {
      const num = (value: number, label: string, set: (n: number) => void) => {
        const i = el('input', { type: 'number', min: '16', max: '4096', step: '1', value: String(value), 'aria-label': label, class: 'exp-input num' });
        i.addEventListener('input', () => {
          if (i.value !== '' && Number.isFinite(Number(i.value))) set(clampSide(Number(i.value)));
          this.summary();
        });
        i.addEventListener('change', () => { const n = Number(i.value); const clean = clampSide(Number.isFinite(n) && i.value !== '' ? n : value); set(clean); i.value = String(clean); this.summary(); });
        i.addEventListener('keydown', (e) => e.stopPropagation());
        i.addEventListener('keyup', (e) => e.stopPropagation());
        return i;
      };
      body.append(
        row(
          'Size',
          num(s.custom.width, 'Width', (n) => (s.custom.width = n)),
          el('span', {}, '×'),
          num(s.custom.height, 'Height', (n) => (s.custom.height = n)),
          el('span', { class: 'hint' }, 'pixels'),
        ),
      );
    } else {
      body.append(
        row(
          'Quality',
          ...TIERS.map((t) => {
            const sz = this.sizeAt(t);
            const b = chip(`${t}p`, this.tier() === t, () => ((s.tier = t), this.render()), `${sz.width}×${sz.height}`, `${sz.width}×${sz.height}`);
            if (this.limits && t > this.limits.maxShort) {
              b.disabled = true;
              b.title = `Lite mode: up to ${this.limits.maxShort}p on this device (Settings → Device to change)`;
            }
            return b;
          }),
        ),
      );
    }

    body.append(
      row(
        'Speed',
        ...FPS_NAMES.map((f) => chip(String(f.fps), s.fps === f.fps, () => ((s.fps = f.fps), this.render()), f.name, f.name)),
        (() => {
          const i = el('input', { type: 'number', min: '1', max: '120', step: '1', value: String(s.fps), 'aria-label': 'Frames per second', class: 'exp-input num' });
          i.addEventListener('change', () => {
            s.fps = clampFps(Number(i.value));
            this.render();
          });
          i.addEventListener('keydown', (e) => e.stopPropagation());
          i.addEventListener('keyup', (e) => e.stopPropagation());
          return i;
        })(),
        el('span', { class: 'hint' }, 'frames per second'),
      ),
    );

    body.append(
      row(
        'Length',
        ...LENGTHS.map((l) =>
          chip(
            l.label,
            s.length === l.id,
            () => ((s.length = l.id), this.render()),
            l.seconds === 0 ? 'Start with one blank frame and set the timing as you go' : l.seconds < 0 ? 'Type your own length in seconds' : `The first drawing is held for ${l.label}`,
            l.seconds === 0 ? 'as you go' : '',
          ),
        ),
        ...(s.length === 'custom'
          ? [
              (() => {
                const i = el('input', { type: 'number', min: '0.5', max: String(MAX_CUSTOM_SECONDS), step: '0.5', value: String(s.customSeconds), 'aria-label': 'Length in seconds', class: 'exp-input num' });
                i.addEventListener('input', () => {
                  if (i.value !== '') s.customSeconds = clampSeconds(Number(i.value));
                  this.summary();
                });
                i.addEventListener('change', () => {
                  i.value = String(s.customSeconds);
                });
                i.addEventListener('keydown', (e) => e.stopPropagation());
                i.addEventListener('keyup', (e) => e.stopPropagation());
                return i;
              })(),
              el('span', { class: 'hint' }, 'seconds'),
            ]
          : []),
      ),
    );
    if (s.length === 'frame') body.append(el('p', { class: 'hint nopen' }, 'Starts as one blank frame. Keep drawing: the Flipbook adds a page after the last one, and Timing sets the holds as you go.'));
    const bg = el('select', { 'aria-label': 'Canvas background' });
    for (const [value, label] of [['transparent', 'Transparent'], ['#ffffff', 'White'], ['#000000', 'Black'], ['custom', 'Custom colour']] as const) bg.append(el('option', { value }, label));
    bg.value = this.background === null ? 'transparent' : ['#ffffff', '#000000'].includes(this.background) ? this.background : 'custom';
    bg.onchange = () => { this.background = bg.value === 'transparent' ? null : bg.value === 'custom' ? '#808080' : bg.value; this.render(); };
    const color = el('input', { type: 'color', value: this.background ?? '#ffffff', 'aria-label': 'Background colour' });
    color.oninput = () => { this.background = color.value; this.summary(); };
    body.append(row('Background', bg, ...(bg.value === 'custom' ? [color] : [])));
    const ws = el('select', { 'aria-label': 'Start in workspace' });
    for (const [value, label] of WORKSPACES) ws.append(el('option', { value }, label));
    ws.value = this.workspace; ws.onchange = () => { this.workspace = ws.value as StartWorkspace; this.summary(); };
    body.append(row('Start in', ws), el('p', { class: 'hint' }, 'Timing starts as one held drawing; add poses and layers as you work. All workspaces and export formats remain available.'), el('p', { class: 'hint nmemory' }));

    setup.append(el('p', { class: 'hint nsummary', 'aria-live': 'polite' }), el('p', { class: 'nnote', hidden: '' }));

    const foot = el('div', { class: 'vfoot' });
    const cancel = el('button', { type: 'button' }, 'Cancel');
    cancel.addEventListener('click', () => {
      const res = this.resolve;
      this.resolve = null;
      res?.(null);
      d.close();
    });
    const create = el('button', { type: 'button', class: 'primary' }, 'Create');
    create.addEventListener('click', () => this.finish());
    foot.append(cancel, el('span', { class: 'new-footer-note' }, 'One project. Every workspace. All export formats.'), create);
    d.append(foot);
    this.summary();
    d.scrollTop = scrollTop;
    if (focused) [...d.querySelectorAll<HTMLElement>('[aria-label]')].find(e => e.getAttribute('aria-label') === focused)?.focus({ preventScroll: true });
  }

  private sizeAt(tier: number): { width: number; height: number } {
    const s = this.s;
    if (s.aspect === 'screen') return sizeFor(screenShape(), tier);
    const a = ASPECTS.find((x) => x.id === s.aspect) ?? ASPECTS[0]!;
    return sizeFor(a, tier);
  }

  private summary(): void {
    const sz = this.size();
    const preview = this.dialog.querySelector<HTMLElement>('.new-preview');
    const page = this.dialog.querySelector<HTMLElement>('.new-preview-page');
    if (preview && page) {
      const k = Math.min(220 / sz.width, 126 / sz.height);
      page.style.width = `${Math.max(2, sz.width * k)}px`; page.style.height = `${Math.max(2, sz.height * k)}px`;
      page.style.backgroundColor = this.background ?? '';
      page.classList.toggle('is-transparent', this.background === null);
      page.replaceChildren();
      const template=readTemplate(this.starter);
      if(template){
        const layout=templateGuides(template,sz.width,sz.height),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox',`0 0 ${sz.width} ${sz.height}`);svg.setAttribute('aria-hidden','true');svg.style.cssText='display:block;width:100%;height:100%';
        // Generated geometry and fixed template labels only; no user text enters SVG markup.
        svg.innerHTML=layout.lines.map(([x,y,x2,y2])=>`<path d="M${x!*sz.width} ${y!*sz.height}L${x2!*sz.width} ${y2!*sz.height}" fill="none" stroke="#6c92b5" stroke-width="${Math.max(sz.width,sz.height)/350}"/>`).join('');
        page.append(svg);
        preview.setAttribute('aria-label',`${layout.orientation} template layout preview: ${sz.width} by ${sz.height} pixels`);
      }
      if(!template)preview.setAttribute('aria-label', `Canvas size preview: ${sz.width} by ${sz.height} pixels, ${this.background === null ? 'transparent' : this.background}`);
      this.dialog.querySelector('.new-preview-size')!.textContent = `${sz.width} × ${sz.height} px${template ? ' · '+templateGuides(template,sz.width,sz.height).orientation : ''}`;
    }
    const len = LENGTHS.find((l) => l.id === this.s.length) ?? LENGTHS[0]!;
    const frames = framesFor(len, this.s.fps, this.s.customSeconds);
    const sum = this.dialog.querySelector<HTMLElement>('.nsummary');
    if (sum)
      sum.textContent = `${sz.width}×${sz.height} · ${this.s.fps} fps · ${len.seconds === 0 ? 'open length' : `${frames} frames (${(frames / this.s.fps).toFixed(1)} s)`} · ${this.background === null ? 'transparent' : this.background} · ${WORKSPACES.find(([id]) => id === this.workspace)![1]}${this.limits ? ' · Lite size limits applied' : ''}`;
    const memory = this.dialog.querySelector('.nmemory');
    if (memory) memory.textContent = `About ${mb(planeBytes(sz.width, sz.height))} of memory per drawing plane while on screen.`;
    const note = this.dialog.querySelector<HTMLElement>('.nnote');
    const n = sizeNote(sz.width, sz.height);
    if (note) {
      note.hidden = !n;
      note.textContent = n?.text ?? '';
      note.dataset.level = n?.level ?? '';
    }
  }

  private finish(): void {
    const s = this.s;
    this.save();
    const sz = this.size();
    const len = LENGTHS.find((l) => l.id === s.length) ?? LENGTHS[0]!;
    const opts: NewProjectOptions = { projectInterface: this.uiChoice === 'current' ? this.captureInterface?.() : this.uiChoice === 'custom' ? this.customUI : templateInterface(this.purpose), starter: this.starter, name: this.name, width: sz.width, height: sz.height, fps: s.fps, frames: framesFor(len, s.fps, s.customSeconds), folder: this.folder, purpose: this.purpose, background: this.background, workspace: this.workspace };
    const res = this.resolve;
    this.resolve = null;
    this.dialog.close();
    res?.(opts);
  }
}
