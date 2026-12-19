import type { App } from '../app';
import { isPaintingWorkspace } from '../core/workspace';
import type { FlipMode } from './flipmode';
import { defaultWorkspaceLayout } from '../core/workspacelayout';
import { decorate, setLabel } from './icons';
import { setSettingsRowClosed } from './bubbles';

type Fold = 'tools' | 'options' | 'brush' | 'editor';
type Prefs = Record<Fold, boolean>;
const FOLD_TITLES: Record<Fold, string> = { tools: 'the tool bar', options: 'the current tool’s settings row', brush: 'the size and opacity sliders', editor: 'the flipbook / clips editor' };
const defaults = (): Prefs => ({ tools: false, options: true, brush: false, editor: false });

/**
 * The two painting layouts: view-only controls, independent of document history and assets.
 * Switching workspaces is the shared mode bubbles' job (as everywhere else); the header here only
 * carries the artwork asset buttons.
 */
export class PaintingWorkspaceUI {
  onReset: () => void = () => {};
  editWorkspace: (anchor: HTMLElement) => void = () => {};
  private header = document.createElement('nav');
  private footer = document.createElement('nav');
  private viewButtons: HTMLButtonElement[] = [];
  private handles = new Map<Fold, HTMLButtonElement>();
  private prefs = { draw: defaults(), animate: defaults() };

  constructor(private app: App, private flip: FlipMode, stage: HTMLElement, private refresh: () => void) {
    const button = (label: string, run: () => void) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.addEventListener('click', () => {
        if (app.strokeActive) return;
        if (['Tools', 'Options', 'Brush controls', 'Editor'].includes(label)) app.preserveCanvasView();
        run();
      });
      return b;
    };
    for (const ws of ['draw', 'animate'] as const) {
      try {
        const saved = JSON.parse(localStorage.getItem(`2dope.painting.layout.${ws}`) ?? '{}');
        for (const k of Object.keys(this.prefs[ws]) as Fold[]) if (typeof saved?.[k] === 'boolean') this.prefs[ws][k] = saved[k];
      } catch { /* defaults */ }
    }
    this.header.className = 'painting-header'; this.header.setAttribute('aria-label', 'Artwork assets');
    stage.append(this.header);
    this.footer.className = 'painting-views'; this.footer.setAttribute('aria-label', 'Drawing views');
    for (const [label, icon] of [['Canvas', 'canvas'], ['Frames', 'frames'], ['Flipbook', 'flipbook'], ['Clips', 'time']] as const) {
      const b = button(label, () => {
        if (!isPaintingWorkspace(app.workspace)) return;
        this.prefs[app.workspace].editor = false;
        document.body.classList.remove('painting-editor-folded');
        flip.set(label === 'Flipbook');
        // Flipbook hides the strip by itself; Canvas and Clips switch it off
        if (label !== 'Flipbook' && app.canvasView.overview !== (label === 'Frames')) app.setCanvasView({ overview: label === 'Frames' });
        this.save(); this.update(); this.refresh();
      });
      b.title = label === 'Frames' ? 'Frames: a strip of your drawings with play, add, duplicate and onion skin' : label;
      b.classList.add('painting-view');
      decorate(b, icon);
      this.viewButtons.push(b); this.footer.append(b);
    }
    const hint = document.createElement('span'); hint.className = 'painting-purpose';
    this.footer.append(hint);
    // show / hide handles sit together, each with its own icon (the words show on wide screens)
    const folds = document.createElement('span'); folds.className = 'painting-folds'; folds.setAttribute('role', 'group'); folds.setAttribute('aria-label', 'Show or hide');
    this.footer.append(folds);
    for (const [key, label] of [['options', 'Options'], ['tools', 'Tools'], ['brush', 'Brush controls'], ['editor', 'Editor']] as [Fold, string][]) {
      const b = button(label, () => {
        if (!isPaintingWorkspace(app.workspace)) return;
        this.prefs[app.workspace][key] = !this.prefs[app.workspace][key];
        // bringing the settings row back brings it back open
        if (key === 'options' && !this.prefs[app.workspace][key]) setSettingsRowClosed(app.workspace, false);
        this.save(); this.update(); this.refresh();
      });
      b.className = `painting-handle painting-${key}-handle`;
      if (key === 'brush') decorate(b, 'brush');
      // not the toolbar's ••• (More tools): this one hides or shows the whole tool bar
      if (key === 'tools') decorate(b, 'panel');
      if (key === 'options') setLabel(b, 'Tool settings', 'adjust');
      if (key === 'editor') decorate(b, 'flipbook');
      b.setAttribute('aria-label', key === 'options' ? 'Toggle tool settings' : `Toggle ${label.toLowerCase()}`);
      this.handles.set(key, b);
      folds.append(b);
    }
    const customize = button('Workspace', () => this.editWorkspace(customize)); customize.setAttribute('aria-label', 'Edit workspace'); decorate(customize, 'gear');
    this.customize = customize;
    this.footer.append(customize);
    stage.after(this.footer);
    this.update();
  }

  private customize: HTMLButtonElement | null = null;

  /** Canvas view options sit with the other view controls, before Workspace. */
  addViewButton(b: HTMLButtonElement): void {
    this.footer.insertBefore(b, this.customize);
  }

  reset(): void {
    if (!isPaintingWorkspace(this.app.workspace)) return;
    const layouts = { ...this.app.workspaceLayouts, [this.app.workspace]: defaultWorkspaceLayout(this.app.workspace) };
    if (!this.app.setWorkspaceLayouts(layouts)) return;
    this.prefs[this.app.workspace] = defaults(); this.save(); this.update(); this.refresh();
    this.onReset();
    setTimeout(() => this.app.fit(), 60);
  }
  private save(): void {
    if (isPaintingWorkspace(this.app.workspace)) {
      try { localStorage.setItem(`2dope.painting.layout.${this.app.workspace}`, JSON.stringify(this.prefs[this.app.workspace])); } catch { /* optional */ }
    }
  }
  update(): void {
    const ws = this.app.workspace, active = isPaintingWorkspace(ws);
    document.body.classList.toggle('painting-workspace', active);
    this.header.hidden = this.footer.hidden = !active;
    const essential = active && (this.app.transforming || !!this.app.adjusting || this.app.pointEditing || this.app.arrangingAssets || this.app.gradEditing || this.app.guideEdit || (this.app.tool === 'fill' && this.app.fillMode === 'lasso'));
    // Simple shows every part: folding parts away is Studio's (and Classic's) job. Only the size
    // and opacity rail can still fold there, for a short tablet screen.
    const simple = this.app.interfaceLevel === 'simple' || this.app.interfaceLevel === 'clean';
    document.body.classList.toggle('painting-no-folds', active && simple);
    for (const [key, handle] of this.handles) {
      const folded = active && (!simple || key === 'brush') && this.prefs[ws][key];
      document.body.classList.toggle(`painting-${key}-folded`, folded);
      handle.hidden = !active; handle.disabled = key === 'options' && !!essential;
      const shown = !folded || (key === 'options' && !!essential);
      handle.setAttribute('aria-expanded', String(shown));
      // a hidden part looks hidden here too, and the title says what a tap does
      handle.classList.toggle('folded', !shown);
      handle.title = `${shown ? 'Hide' : 'Show'} ${FOLD_TITLES[key]}${key === 'options' && essential ? ' (kept open while this edit is in progress)' : ''}`;
    }
    const frames = active && !this.flip.on && this.app.canvasView.overview;
    // Canvas and Frames leave the bottom editor closed
    document.body.classList.toggle('painting-still', active && !this.flip.on && (ws === 'draw' || frames));
    document.body.classList.toggle('workspace-brush-right', this.app.workspaceLayouts[ws].brushEdge === 'right');
    if (!active) return;
    const layout = this.app.workspaceLayouts[ws];
    document.body.classList.toggle('workspace-advanced-targets', layout.advancedTargets);
    for (const b of this.viewButtons) {
      b.hidden = ws === 'draw' ? b.textContent === 'Clips' : b.textContent === 'Canvas';
      b.setAttribute('aria-pressed', String(this.flip.on ? b.textContent === 'Flipbook' : b.textContent === (frames ? 'Frames' : ws === 'draw' ? 'Canvas' : 'Clips')));
    }
    const a = this.app;
    const tool = a.arrangingAssets ? 'Move placement' : a.transforming ? 'Transform' : a.adjusting ? 'Adjust artwork' : a.tool === 'pen' ? 'Vector' : a.tool === 'fill' ? a.fillMode === 'lasso' ? 'Select area' : 'Bucket fill' : a.smudging ? 'Smudge' : a.tool === 'eraser' ? 'Eraser' : 'Brush';
    const target = a.arrangingAssets ? `${a.placedAsset?.name ?? 'Select placed artwork'} · placement` : a.editingMask ? 'Mask' : a.project.isPlaceholder ? 'New paint layer' : `${a.project.layer.name} · ${a.plane === 'line' ? 'Ink' : 'Colour'}`;
    const hint = this.footer.querySelector<HTMLElement>('.painting-purpose')!;
    hint.textContent = `${tool} on ${target}`; hint.title = `${a.project.comp.name} · ${hint.textContent}`;
  }
}
