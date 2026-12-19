import { keepKeyboard, keyboardControl, returnTo } from './keyfocus';
import { layerPresentation } from '../core/layerpresentation';
import type { App } from '../app';
import { BLEND_MODES, partOf, PART_LABEL, type BlendMode, type DrawingsLayer, type Layer, type PartName } from '../core/comp';
import type { PropKey } from '../compedit';
import { drawingAt } from '../core/timeline';
import { isPaintingWorkspace } from '../core/workspace';
import { askText, confirmBox } from './dialogs';
import { attachContextMenu, showContextMenu, type CtxItem } from './contextmenu';
import { decorate } from './icons';
import { el } from './dom';

/** Whether a layer's extra actions (This drawing, Layer) are shown. Device-only, like the fold state. */
const MORE_KEY = '2dope.layers.more';
function loadMoreOpen(): boolean { try { return localStorage.getItem(MORE_KEY) === '1'; } catch { return false; } }
function saveMoreOpen(open: boolean): void { try { localStorage.setItem(MORE_KEY, open ? '1' : '0'); } catch { /* private mode: stays as it is this session */ } }

const THUMB_W = 72;
const THUMB_H = 48;
/** Hold this long before a card can be dragged to a new place (a quick tap just picks it). */
const HOLD_MS = 280;

/**
 * Layer cards for Draw: one card per layer, front on top, each with a thumbnail of
 * the frame on screen, its name and an eye. Tap a card to draw on it; tap the one you draw on for its
 * options; hold a card and drag it to reorder; + adds a layer. Linked art layers are marked. Every
 * change goes through the comp editor, so it is undoable.
 */
export class LayerCards {
  private readonly root = el('div', { class: 'layercards', role: 'dialog', 'aria-label': 'Layers', hidden: '' });
  private anchor: HTMLElement | null = null;
  /** Puts the keyboard back on what opened the cards. */
  private giveBack: () => void = () => {};
  private dockHost: HTMLElement | null = null;
  dock(host: HTMLElement | null): void {
    if(this.dockHost===host)return;
    this.dockHost=host;this.anchor=null;this.menuFor=null;this.sig='';
    this.root.classList.toggle('layercards-docked',!!host);
    this.root.setAttribute('role',host?'region':'dialog');
    this.root.removeAttribute('style');
    (host??document.body).append(this.root);this.root.hidden=!host;
    if(host)this.update();
  }
  private sig = '';
  private menuFor: string | null = null;
  /** The card swiped left: its quick actions show. */
  private swiped: string | null = null;
  /** The + menu: animation, background or object layer. */
  private addOpen = false;
  private drag: { id: string; y0: number; x0: number; card: HTMLElement; ready: boolean; timer: number; pointer: number; moved: boolean; place?: { cards: HTMLElement[]; centres: number[]; from: number; to: number; gap: number } } | null = null;
  /** Groups folded open in the list (view state only). */
  private openGroups = new Set<string>();
  /** A two-finger tap on this card (the layer's opacity and options). */
  private twoTap: string | null = null;
  /**
   * Layers picked with the one you draw on (swipe a layer right to add it). Group, Merge,
   * Hide, Duplicate and Delete then work on all of them; Motion sees the same selection.
   */
  private readonly picked = new Set<string>();
  /** Paint / art layer stacks folded shut (by stack id). */
  private readonly foldedStacks = new Set<string>();
  /** In Move assets: the shot's tracks instead of the chosen artwork's layers. */
  private showTracks = false;

  constructor(private readonly app: App) {
    document.body.append(this.root);
    window.addEventListener('pointerdown', (e) => {
      if (this.root.hidden || this.dockHost) return;
      const t = e.target as Node;
      if (this.root.contains(t) || this.anchor?.contains(t)) return;
      this.close();
    }, true);
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || this.root.hidden) return;
      const held = this.root.contains(document.activeElement);
      this.close();
      if (held && this.root.hidden) this.giveBack();
    });
    window.addEventListener('resize', () => this.place());
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  toggle(anchor: HTMLElement): void {
    if (this.open && this.anchor === anchor) return this.close();
    const placement=this.app.drawAssetPlacement;
    if(placement && !this.app.strokeActive && this.app.editAssetSource)this.app.editAssetSource(placement.comp);
    const keyboard = keyboardControl();
    this.giveBack = returnTo(document.activeElement, () => this.app.focusCanvas());
    this.anchor = anchor;
    this.root.hidden = false;
    this.menuFor = null;
    this.showTracks = false;
    this.sig = '';
    this.update();
    this.place();
    // opened from the keyboard: go in, to the layer you are drawing on
    if (keyboard) (this.root.querySelector<HTMLElement>('.lc-card.on .lc-info') ?? this.root.querySelector<HTMLElement>('.lc-info, button'))?.focus({ preventScroll: true });
  }

  close(): void {
    if(this.dockHost)return;
    this.root.hidden = true;
    this.menuFor = null;
  }

  /** The selection: the layer you draw on first, then the picked ones (in stack order). */
  private selection(): string[] {
    const layers = isPaintingWorkspace(this.app.workspace) && !this.app.project.comp.asset ? this.app.celLayers : this.app.project.comp.layers;
    const active = this.app.project.isPlaceholder ? '' : this.app.project.activeLayer;
    for (const id of [...this.picked]) if (!layers.some((l) => l.id === id) || id === active) this.picked.delete(id);
    const ids = layers.filter((l) => l.id === active || this.picked.has(l.id)).map((l) => l.id);
    return ids;
  }

  private togglePick(id: string): void {
    const active = this.app.project.isPlaceholder ? '' : this.app.project.activeLayer;
    if (id === active) return;
    if (this.picked.has(id)) this.picked.delete(id);
    else this.picked.add(id);
    // Motion works on the same layers
    const ed = this.app.editor;
    // the one you draw on goes last: the editor's main layer is its last selected one
    ed.select(null);
    for (const x of this.picked) ed.select(x, true);
    if (active) ed.select(active, true);
    this.menuFor = null;
    this.swiped = null;
    this.sig = '';
    this.update();
  }

  private clearPicks(): void {
    this.picked.clear();
    this.sig = '';
    this.update();
  }

  /** Linked art layers come along with a layer, so cels stay in step. */
  private withCels(ids: string[]): string[] {
    const layers = this.app.project.comp.layers;
    const out = new Set<string>();
    for (const id of ids) {
      const x = layers.find((l) => l.id === id);
      if (x && x.kind === 'drawings' && x.cel) for (const y of layers) { if (y.kind === 'drawings' && y.cel === x.cel) out.add(y.id); }
      else out.add(id);
    }
    return [...out];
  }

  /** The bar over the list while several layers are picked. */
  private batchBar(ids: string[]): HTMLElement {
    const app = this.app;
    const bar = el('div', { class: 'lc-batch', role: 'toolbar', 'aria-label': 'Selected layers' });
    const top = el('div', { class: 'lc-batch-top' });
    top.append(el('span', { class: 'lc-batch-n' }, `${ids.length} selected`));
    bar.append(top);
    const act = (label: string, icon: string, title: string, fn: () => void | Promise<void>, danger = false) => {
      const b = el('button', { type: 'button', class: `lc-opt${danger ? ' danger' : ''}`, title }, label);
      decorate(b, icon);
      b.addEventListener('click', () => void (async () => { await fn(); this.sig = ''; this.update(); })());
      bar.append(b);
    };
    act('Group', 'layers', 'Put the selected layers in a group (a folder)', () => {
      const made = app.editor.group(this.withCels(ids), 'Group');
      if (made) { this.openGroups.add(made); this.picked.clear(); }
    });
    act('Merge', 'collapseall', 'Merge the selected layers into one (they must sit next to each other, with the same frames and placement)', async () => {
      const layers = app.project.comp.layers;
      const idx = ids.map((id) => layers.findIndex((l) => l.id === id)).sort((a, b) => a - b);
      if (idx.some((v, k) => k > 0 && v !== idx[k - 1]! + 1)) { app.onNotice?.('Merge needs the selected layers next to each other. Drag them together first.'); return; }
      const order = idx.map((i) => layers[i]!.id);
      // top down: each merges into the one under it
      for (const id of order.slice(0, -1)) if (!(await app.mergeDown(id))) return;
      this.picked.clear();
    });
    const allShown = ids.every((id) => app.project.comp.layers.find((l) => l.id === id)?.visible);
    act(allShown ? 'Hide' : 'Show', 'eye', allShown ? 'Hide the selected layers' : 'Show the selected layers', () => {
      app.editor.edit(allShown ? 'Hide layers' : 'Show layers', (c) => { for (const l of c.layers) if (ids.includes(l.id)) l.visible = !allShown; });
      app.requestRender();
    });
    act('Duplicate', 'copy', 'Duplicate the selected layers', async () => { for (const id of ids) await app.duplicateLayer(id); });
    act('Delete', 'trash', 'Delete the selected layers', async () => {
      if (await confirmBox(`Delete ${ids.length} layers?`, 'You can undo this.', 'Delete', true)) { app.editor.deleteLayers(ids); this.picked.clear(); }
    }, true);
    const done = el('button', { type: 'button', class: 'lc-icon lc-batch-x', title: 'Clear the selection', 'aria-label': 'Clear the selection' }, '\u2715');
    done.addEventListener('click', () => this.clearPicks());
    top.append(done);
    return bar;
  }

  private place(): void {
    if(this.dockHost)return;
    const a = this.anchor;
    if (!a || this.root.hidden) return;
    const r = a.getBoundingClientRect();
    const w = Math.min(300, window.innerWidth - 16);
    this.root.style.width = `${w}px`;
    // as tall as its layers need, up to the whole screen: under the button when it fits there,
    // otherwise moved up (never squeezed into what is left below) and stood beside the button
    this.root.style.maxHeight = `${window.innerHeight - 16}px`;
    const height = this.root.offsetHeight;
    const fits = height <= window.innerHeight - r.bottom - 16;
    const top = fits ? r.bottom + 8 : Math.max(8, window.innerHeight - height - 8);
    let left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w));
    if (!fits) {
      if (r.left + r.width / 2 < window.innerWidth / 2 && r.right + 8 + w <= window.innerWidth - 8) left = r.right + 8;
      else if (r.left - 8 - w >= 8) left = r.left - w - 8;
    }
    this.root.style.left = `${left}px`;
    this.root.style.top = `${top}px`;
    this.root.style.maxHeight = `${window.innerHeight - top - 8}px`;
  }

  /** The drawing a layer shows at the playhead (a still layer always shows its one drawing). */
  private shownDrawing(l: Layer, offset = 0): string | null {
    if (l.kind !== 'drawings') return null;
    const f = this.app.frame - offset - l.start;
    if (l.still || l.play === 'loop') {
      const total = l.exposures.reduce((n, e) => n + e.length, 0) || 1;
      return drawingAt(l.exposures, ((f % total) + total) % total);
    }
    return drawingAt(l.exposures, f);
  }

  private thumb(l: Layer, offset = 0): HTMLCanvasElement {
    const c = el('canvas', { width: String(THUMB_W * 2), height: String(THUMB_H * 2), class: 'lc-thumb' });
    const g = c.getContext('2d');
    if (!g) return c;
    // a light checkerboard shows what is see-through
    const s = 12;
    for (let y = 0; y < c.height; y += s) for (let x = 0; x < c.width; x += s) {
      g.fillStyle = ((x + y) / s) % 2 ? '#e9e9ee' : '#ffffff';
      g.fillRect(x, y, s, s);
    }
    if (l.kind === 'comp') {
      // a group: its front-most drawing layer stands for it (on the group's clock)
      const inner = this.app.project.comps.get(l.comp)?.layers.find((x) => x.kind === 'drawings');
      if (!inner) return c;
      offset += l.start;
      l = inner;
    }
    if (l.kind !== 'drawings') return c;
    const id = this.shownDrawing(l, offset);
    const d = id ? this.app.project.drawings.get(id) : undefined;
    const t = d?.thumb;
    if (t) {
      const k = Math.min(c.width / t.width, c.height / t.height);
      g.drawImage(t, (c.width - t.width * k) / 2, (c.height - t.height * k) / 2, t.width * k, t.height * k);
    }
    return c;
  }

  /** Rebuild when something shown changed (cheap; only while open). */
  update(): void {
    if (this.root.hidden || this.drag) return;
    const app = this.app;
    // Move assets with a placement chosen: the layers of that artwork, not the shot's tracks
    const placed = app.placedAsset;
    if (placed && !this.showTracks) return this.assetLayers(placed);
    // Draw and Animate: the layers of the drawing itself (its art layers); tracks live on the timeline
    const paint=isPaintingWorkspace(app.workspace);
    const layers = (paint && !app.project.comp.asset ? app.celLayers : app.project.comp.layers).filter((l) => l.kind === 'drawings' || l.kind === 'comp');
    const active = app.project.isPlaceholder ? '' : app.project.activeLayer;
    // options belong to the layer you draw on; picking another closes them
    if (this.menuFor && this.menuFor !== active && !layers.some((l) => l.id === this.menuFor && l.kind === 'comp')) this.menuFor = null;
    const me = layers.find((l) => l.id === active);
    const parts = me && me.kind === 'drawings' ? ['line', 'fill'].map((pt) => { const q = partOf(me, pt as PartName); return `${q.visible}:${app.editor.valueNow(me, `${pt}.opacity` as PropKey)}`; }).join('/') : '';
    const groupSig = [...this.openGroups].map((g) => { const gl = layers.find((l) => l.id === g); const inner = gl && gl.kind === 'comp' ? app.project.comps.get(gl.comp) : undefined; return inner ? inner.layers.map((x) => `${x.id}:${x.name}:${x.visible}:${x.kind === 'drawings' ? this.shownDrawing(x, gl!.start) : ''}`).join(';') : ''; }).join('|');
    const thumbs = layers.map((l) => {
      if (l.kind !== 'drawings') return '';
      const id = this.shownDrawing(l);
      return `${id}:${id ? app.project.drawings.get(id)?.thumbRev ?? '' : ''}`;
    });
    const factsSignature = layers.map(l => layerPresentation(l, app.project.comps, app.frame, Number(app.editor.valueNow(l, 'opacity'))).label).join('|');
    const sig = `${factsSignature}|${app.project.comp.layers.map((x) => `${x.id}:${x.name}:${x.visible}`).join(',')}|${app.editor.crumbs().length}|${parts}|${groupSig}|${app.project.comp.id}|${active}|${app.plane}|${this.menuFor}|${this.addOpen}|${this.swiped}|${[...this.picked].join('+')}|${[...this.foldedStacks].join('+')}|${app.showLayers}|${app.otherAlpha}|${layers.map((l, i) => `${l.id}:${l.name}:${l.visible}:${l.locked}:${l.blend}:${this.app.editor.valueNow(l, 'opacity')}:${l.kind === 'drawings' ? `${l.cel ?? ''}${l.still ? 's' : ''}${l.clip ? 'c' : ''}${l.alphaLock ? 'a' : ''}${l.reference ? 'r' : ''}${l.mask ? `m${app.editingMask ? 'e' : ''}` : ''}` : ''}:${thumbs[i]}`).join(',')}`;
    const scopedSig=`${app.workspace}|${app.project.comp.name}|${sig}`;
    if (scopedSig === this.sig) return;
    this.sig = scopedSig;
    const scrollTop = this.root.querySelector<HTMLElement>('.lc-list')?.scrollTop ?? 0;
    const focused = document.activeElement;
    const keepPlace = keepKeyboard(this.root);
    const field = focused instanceof HTMLInputElement || focused instanceof HTMLSelectElement ? focused : null;
    const fieldName = field && this.root.contains(field) ? field.getAttribute('aria-label') : null;
    const fieldGroup = fieldName ? field?.closest('.lc-options')?.getAttribute('aria-label') : null;
    this.root.replaceChildren();

    const head = el('div', { class: 'lc-head' });
    head.append(el('span', { class: 'lc-title', title:paint && app.project.comp.asset ? app.project.comp.name : 'Layers' }, paint && app.project.comp.asset ? `${app.project.comp.name} · Layers` : 'Layers'));
    const others = el('button', { type: 'button', class: 'lc-icon', title: 'Other layers: show, fade or hide while you draw', 'aria-label': 'Other layers' }, 'Others');
    decorate(others, 'eye');
    others.dataset.state = !app.showLayers ? 'hide' : app.otherAlpha < 0.99 ? 'fade' : 'show';
    others.addEventListener('click', () => {
      // show -> fade -> hide -> show
      if (!app.showLayers) app.setShowLayers(true, 1);
      else if (app.otherAlpha > 0.99) app.setShowLayers(true, 0.4);
      else app.setShowLayers(false, app.otherAlpha);
      this.update();
    });
    const add = el('button', { type: 'button', class: 'lc-icon', title: paint ? 'Add a paint layer to this artwork' : 'New layer: animation, background or object', 'aria-label': 'New layer', 'aria-expanded': String(!paint && this.addOpen) }, 'Add');
    decorate(add, 'plus');
    add.addEventListener('click', () => { if(paint){app.addPaintLayer();this.sig='';this.update();return;}this.addOpen = !this.addOpen; this.sig = ''; this.update(); });
    const close = el('button', { type: 'button', class: 'lc-icon', title: 'Close layers and return to drawing', 'aria-label': 'Close layers' }, 'Close');
    decorate(close, 'close');
    close.addEventListener('click', () => { this.close(); app.focusCanvas(); });
    const title = el('button', { type: 'button', class: 'lc-icon', 'aria-label': 'Create title' }, 'Title');
    decorate(title,'letter');
    title.addEventListener('click', () => app.editTitle?.());
    head.append(others, title, add, close);
    this.root.append(head);
    const placedNow = app.placedAsset;
    if (placedNow) {
      const back = el('button', { type: 'button', class: 'lc-back', title: `Back to the layers of ${placedNow.name}` }, `‹ Layers of ${placedNow.name}`);
      back.addEventListener('click', () => { this.showTracks = false; this.sig = ''; this.update(); });
      this.root.append(back);
    }
    const crumbs = app.editor.crumbs();
    if (crumbs.length > 1 && !(paint && app.project.comp.asset)) {
      const back = el('button', { type: 'button', class: 'lc-back', title: 'Back out of this group' }, `\u2039 ${crumbs[crumbs.length - 2]!.comp.name}`);
      back.append(el('span', { class: 'lc-back-in' }, ` \u00b7 in ${crumbs[crumbs.length - 1]!.comp.name}`));
      back.addEventListener('click', () => { if (!app.strokeActive) { app.editor.exit(); this.menuFor = null; this.sig = ''; this.update(); } });
      this.root.append(back);
    }
    if (this.addOpen && !paint) {
      const menu = el('div', { class: 'lc-options lc-add', role: 'group', 'aria-label': 'New layer' });
      const choice = (label: string, icon: string, title: string, fn: () => void) => {
        const b = el('button', { type: 'button', class: 'lc-opt', title }, label);
        decorate(b, icon);
        b.addEventListener('click', () => { fn(); this.addOpen = false; this.sig = ''; this.update(); });
        menu.append(b);
      };
      choice('Animation', 'flipbook', 'A layer you animate frame by frame (a new track in the flipbook)', () => app.addDrawLayer());
      choice('Background', 'gallery', 'One drawing behind everything, for the whole shot', () => app.addStillLayer('background'));
      choice('Object', 'draw', 'One drawing above this layer, for the whole shot (a prop, a sign, a set piece)', () => app.addStillLayer('object'));
      choice('Notes', 'draw', 'A layer on top for corrections (a teacher\u2019s or a classmate\u2019s): it shows while you work and never goes into an export', () => app.addNotesLayer());
      choice('Media', 'gallery', 'Bring in a picture, movie or sound: each becomes its own layer from frame 1', () => app.pickMedia?.());
      this.root.append(menu);
    }

    const sel = this.selection();
    if (sel.length > 1) this.root.append(this.batchBar(sel));
    else if (layers.length > 1) this.root.append(el('p', { class: 'hint lc-swipe-hint' }, 'Drag the grip \u2807 to reorder (or use Move up / Move down). Swipe right to select more, left for quick actions.'));
    const list = el('div', { class: 'lc-list', role: 'group', 'aria-label': paint && app.project.comp.asset ? `Layers of ${app.project.comp.name}` : 'Layers' });
    for (const l of layers) {
      const on = l.id === active;
      // linked layers (a background's paint layers, a drawing's art layers) are one stack
      // (a still layer from before stacks is a stack of one: adding to it links them the same way)
      const stackOf = (x: Layer) => (x.kind === 'drawings' ? (x.cel ?? (x.still ? x.id : null)) : null);
      const stackId = stackOf(l);
      const members = stackId ? layers.filter((x): x is DrawingsLayer => x.kind === 'drawings' && stackOf(x) === stackId) : [];
      const inStack = !paint && !!stackId && (members.length > 1 || (l.kind === 'drawings' && !!l.still));
      if (inStack && members[0] === l) list.append(this.stackHeader(stackId!, members, active));
      if (inStack && this.foldedStacks.has(stackId!) && !members.some((m) => m.id === active)) continue;
      const pick = this.picked.has(l.id);
      const card = el('div', { class: `lc-card${on ? ' on' : ''}${pick ? ' picked' : ''}${l.visible ? '' : ' off'}`, role: 'group' });
      card.dataset.id = l.id;
      const linked = l.kind === 'drawings' && !!l.cel;
      // the name is the card's button for the keyboard: the same as tapping the card (Shift adds it to the selection)
      const info = this.infoButton((e) => { if (e.shiftKey && !on) this.togglePick(l.id); else this.activate(l, on); });
      info.setAttribute('aria-pressed', String(on || pick));
      if (l.kind === 'comp') info.setAttribute('aria-expanded', String(this.openGroups.has(l.id)));
      else if (on) info.setAttribute('aria-expanded', String(this.menuFor === l.id));
      info.append(el('span', { class: 'lc-name' }, l.name));
      const presentation = layerPresentation(l, app.project.comps, app.frame, Number(app.editor.valueNow(l, 'opacity')));
      const tags = [...presentation.badges]; card.setAttribute('aria-label', presentation.label);
      if (l.kind === 'drawings' && l.alphaLock) tags.push('Alpha lock');
      if (l.kind === 'drawings' && l.reference) tags.push('Reference');
      if (on && l.kind === 'drawings') tags.push(app.editingMask ? 'Editing mask' : `On ${PART_LABEL[app.plane]}`);
      if (tags.length) info.append(el('span', { class: 'lc-tags' }, tags.join(' · ')));
      const eye = el('button', { type: 'button', class: 'lc-eye', 'aria-pressed': String(l.visible), title: l.visible ? 'Hide this layer' : 'Show this layer', 'aria-label': l.visible ? `Hide ${l.name}` : `Show ${l.name}` }, l.visible ? 'Hide' : 'Show');
      decorate(eye, 'eye');
      eye.addEventListener('pointerdown', (e) => e.stopPropagation());
      eye.addEventListener('click', (e) => { e.stopPropagation(); app.editor.setFlag(l.id, 'visible', !l.visible); this.update(); });
      if (linked && !inStack) card.classList.add('linked');
      if (inStack) card.classList.add('in-stack');
      if (l.kind === 'drawings' && l.clip) card.classList.add('clipped');
      if (l.kind === 'comp') {
        // a group folds open in place; its options are behind the dots
        card.classList.add('group');
        const open = this.openGroups.has(l.id);
        const fold = el('span', { class: 'lc-fold', 'aria-hidden': 'true' }, open ? '\u25be' : '\u25b8');
        const more = el('button', { type: 'button', class: 'lc-more', title: 'Group options', 'aria-label': `${l.name} options` }, '\u22ef');
        more.addEventListener('pointerdown', (e) => e.stopPropagation());
        more.addEventListener('click', (e) => { e.stopPropagation(); this.menuFor = this.menuFor === l.id ? null : l.id; this.sig = ''; this.update(); });
        card.append(this.grip(l), fold, this.thumb(l), info, more, eye);
      } else card.append(this.grip(l), this.thumb(l), info, eye);
      this.bindCard(card, l, on);
      list.append(card);
      if (this.swiped === l.id) list.append(this.quick(l));
      if (this.menuFor === l.id) list.append(this.options(l));
      if (l.kind === 'comp' && this.openGroups.has(l.id)) list.append(...this.children(l));
    }
    if (!layers.length) list.append(el('p', { class: 'hint' }, 'No layers yet. Draw, or tap +.'));
    // the shot's other layers (the list above is only the drawing you are on): name, eye, tap to draw
    // on it, and ⋯ (or hold / right-click) for the same layer actions as any card, Delete included,
    // so finished work on another layer never seems to be gone or stuck
    const elsewhere = paint && !app.project.comp.asset ? app.project.comp.layers.filter((x): x is DrawingsLayer | Extract<Layer, { kind: 'comp' }> => (x.kind === 'drawings' || x.kind === 'comp') && !layers.some((y) => y.id === x.id)) : [];
    if (elsewhere.length) {
      const box = el('div', { class: 'lc-elsewhere', role: 'group', 'aria-label': 'Other layers in this shot' });
      box.append(el('div', { class: 'lc-section' }, `Other layers in this shot${!app.showLayers ? ' · hidden while you draw (Others)' : ''}`));
      for (const x of elsewhere) {
        const row = el('div', { class: `lc-other${x.visible ? '' : ' off'}` });
        const kind = x.kind === 'comp' ? (app.project.comps.get(x.comp)?.asset ? 'asset' : 'group') : x.guide ? 'board' : x.adjust ? 'adjustment' : x.caption ? 'caption' : x.title ? 'title' : '';
        const tip = x.kind === 'drawings' && x.adjust ? `${x.name}: its effects change the layers below. Tap for its effects` : x.kind === 'comp' ? `${x.name}: tap for its actions` : `Draw on ${x.name}`;
        const go = el('button', { type: 'button', class: 'lc-other-name', title: `${tip} · ⋯, hold or right-click for Rename, Duplicate, Delete…` }, kind ? `${x.name} · ${kind}` : x.name);
        const menu = (at: { x: number; y: number }) => showContextMenu(at.x, at.y, this.otherItems(x));
        go.addEventListener('click', () => {
          if (app.strokeActive) return;
          if (x.kind === 'comp') { const b = go.getBoundingClientRect(); menu({ x: b.left, y: b.bottom }); return; }
          if (x.adjust) { this.close(); app.openEffects?.(x.id); return; }
          app.pickLayer(x.id); this.sig = ''; this.update();
        });
        attachContextMenu(row, () => this.otherItems(x));
        const eye = el('button', { type: 'button', class: 'lc-eye', 'aria-pressed': String(x.visible), 'aria-label': x.visible ? `Hide ${x.name}` : `Show ${x.name}`, title: x.visible ? 'Hide this layer' : 'Show this layer' }, x.visible ? 'Hide' : 'Show');
        decorate(eye, 'eye');
        eye.addEventListener('click', () => { app.editor.setFlag(x.id, 'visible', !x.visible); this.sig = ''; this.update(); });
        const more = el('button', { type: 'button', class: 'lc-other-more', 'aria-label': `More for ${x.name}`, 'aria-haspopup': 'menu', title: 'Rename, duplicate, lock or delete this layer' }, '⋯');
        more.addEventListener('click', () => { const b = more.getBoundingClientRect(); menu({ x: b.left, y: b.bottom }); });
        row.append(go, eye, more);
        box.append(row);
      }
      list.append(box);
    }
    this.root.append(list);
    this.place();
    list.scrollTop = scrollTop;
    // Committing opacity/blend rebuilds the cards. Keep the live control and list in place
    // so the next keyboard adjustment cannot fall through to canvas frame shortcuts.
    if (fieldName && fieldGroup) {
      const group = [...this.root.querySelectorAll<HTMLElement>('.lc-options')].find(e => e.getAttribute('aria-label') === fieldGroup);
      const replacement = [...(group?.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select') ?? [])].find(e => e.getAttribute('aria-label') === fieldName);
      replacement?.focus({ preventScroll: true });
    }
    keepPlace();
  }

  /** Actions for a layer inside a group, done from outside it (each one Undo step for the whole project). */
  private childItems(g: Extract<Layer, { kind: 'comp' }>, x: Layer): CtxItem[] {
    const app = this.app, ed = app.editor, again = () => { this.sig = ''; this.update(); };
    const inner = (label: string, fn: (layers: Layer[]) => Layer[] | void) => {
      ed.editProject(label, () => { const c = app.project.comps.get(g.comp); if (!c) return; const out = fn(c.layers); if (out) c.layers = out; });
      again();
    };
    return [
      { title: `${x.name} · in ${g.name}` },
      ...(x.kind === 'drawings' ? [{ label: 'Draw on it', icon: 'draw', run: () => { if (ed.enter(g.id)) { app.pickLayer(x.id); again(); } } }] : []),
      { label: 'Rename…', run: async () => { const n = await askText('Layer name', x.name, 'Rename'); if (n !== null && n.trim()) inner('Rename layer', (ls) => { const y = ls.find((z) => z.id === x.id); if (y) y.name = n.trim(); }); } },
      { label: x.visible ? 'Hide' : 'Show', icon: 'eye', run: () => inner(x.visible ? 'Hide layer' : 'Show layer', (ls) => { const y = ls.find((z) => z.id === x.id); if (y) y.visible = !y.visible; }) },
      { label: x.locked ? 'Unlock' : 'Lock', icon: 'lock', run: () => inner(x.locked ? 'Unlock layer' : 'Lock layer', (ls) => { const y = ls.find((z) => z.id === x.id); if (y) y.locked = !y.locked; }) },
      { sep: true },
      { label: 'Delete layer', icon: 'trash', danger: true, run: async () => {
        if (!(await confirmBox(`Delete “${x.name}” from ${g.name}?`, `It goes from every use of ${g.name}. You can undo this.`, 'Delete', true))) return;
        inner('Delete layer', (ls) => ls.filter((z) => z.id !== x.id).map((z) => (z.parent === x.id ? { ...z, parent: null } : z)));
      } },
    ];
  }

  /** Actions for a layer in "Other layers in this shot": the same as its card would have. */
  private otherItems(x: Layer): CtxItem[] {
    const app = this.app, ed = app.editor, again = () => { this.sig = ''; this.update(); };
    const asset = x.kind === 'comp' && app.project.comps.get(x.comp)?.asset;
    return [
      { title: x.name },
      ...(x.kind === 'drawings' && !x.adjust ? [{ label: 'Draw on it', icon: 'draw', run: () => { app.pickLayer(x.id); again(); } }] : []),
      ...(x.kind === 'comp' ? [{ label: asset ? 'Arrange it' : 'Edit inside', icon: 'layers', run: () => { if (asset) app.setArrangeAssets(true, x.id); else ed.enter(x.id); again(); } }] : []),
      ...(x.kind === 'drawings' && x.caption ? [{ label: 'Edit caption…', icon: 'editCaption', run: () => app.editCaption(x.id) }] : []),
      ...(x.kind === 'drawings' && x.title ? [{ label: 'Edit title…', run: () => app.editTitle?.(x.id) }] : []),
      { label: 'Effects…', icon: 'fx', run: () => { this.close(); app.openEffects?.(x.id); } },
      { label: 'Rename…', run: async () => { const n = await askText('Layer name', x.name, 'Rename'); if (n !== null) { ed.rename(x.id, n); again(); } } },
      { label: 'Duplicate', icon: 'copy', run: () => { void app.duplicateLayer(x.id); again(); } },
      { label: x.locked ? 'Unlock' : 'Lock', icon: 'lock', run: () => { ed.setFlag(x.id, 'locked', !x.locked); again(); } },
      { sep: true },
      { label: 'Delete layer', icon: 'trash', danger: true, run: async () => { if (await confirmBox(`Delete “${x.name}”?`, 'You can undo this.', 'Delete', true)) { ed.deleteLayers([x.id]); again(); } } },
    ];
  }

  /** The layer cards on screen now, top first (a folded stack or a group's inside is not listed). */
  private shownCards(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>('.lc-list .lc-card[data-id]:not(.child)')];
  }

  /** Move a layer up (−1) or down (+1) among the layers the list shows. */
  private moveLayer(id: string, delta: number): void {
    this.app.editor.reorderAmong(id, this.shownCards().map((c) => c.dataset.id!), delta);
    this.sig = '';
    this.update();
  }

  /** The drag grip on a card: press and drag straight away; Up / Down arrows move it a step. */
  private grip(l: Layer): HTMLElement {
    const g = el('span', { class: 'lc-grip', role: 'button', tabindex: '0', title: 'Drag to move this layer up or down (or press Up / Down)', 'aria-label': `Move ${l.name}` }, '⠇');
    g.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault(); e.stopPropagation();
      this.moveLayer(l.id, e.key === 'ArrowUp' ? -1 : 1);
    });
    return g;
  }

  /** A card's name, made its button: Enter or Space does what a tap on the card does. */
  private infoButton(run: (e: KeyboardEvent) => void): HTMLElement {
    const info = el('div', { class: 'lc-info', role: 'button', tabindex: '0' });
    info.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat && !this.app.strokeActive) run(e);
    });
    return info;
  }

  /** What a tap (or Enter on its name) does: draw on it, open its options, fold a group, edit a caption. */
  private activate(l: Layer, on: boolean): void {
    if (l.kind === 'comp') {
      if (this.openGroups.has(l.id)) this.openGroups.delete(l.id);
      else this.openGroups.add(l.id);
      this.sig = '';
      this.update();
      return;
    }
    // a caption: tapping its card opens it to edit (words, look, place)
    if (l.kind === 'drawings' && l.caption) { this.menuFor = null; this.close(); this.app.editCaption(l.id); return; }
    if (on) this.menuFor = this.menuFor === l.id ? null : l.id;
    else { this.menuFor = null; this.app.pickLayer(l.id); }
    this.sig = '';
    this.update();
  }

  /** Tap: draw on it (or open its options if it is already the one). Hold, then drag: reorder. */
  private bindCard(card: HTMLElement, l: Layer, on: boolean): void {
    card.addEventListener('pointerdown', (e) => {
      if (this.app.strokeActive) return;
      // a second finger on the same card: the two-finger tap (layer options, opacity first)
      if (this.drag && this.drag.id === l.id && this.drag.pointer !== e.pointerId) {
        clearTimeout(this.drag.timer);
        this.twoTap = l.id;
        return;
      }
      const pointer = e.pointerId;
      const timer = window.setTimeout(() => {
        if (this.drag && this.drag.pointer === pointer && !this.drag.moved) {
          this.drag.ready = true;
          card.classList.add('lifting');
          try { card.setPointerCapture(pointer); } catch { /* synthetic */ }
        }
      }, HOLD_MS);
      this.drag = { id: l.id, y0: e.clientY, x0: e.clientX, card, ready: false, timer, pointer, moved: false };
      if ((e.target as HTMLElement).closest('.lc-grip')) {
        // the grip drags at once (no hold), so a pen or finger never waits or fights the list scroll
        clearTimeout(timer);
        this.drag.ready = true;
        card.classList.add('lifting');
        try { card.setPointerCapture(pointer); } catch { /* synthetic */ }
        e.preventDefault();
      }
    });
    card.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.pointer !== e.pointerId) return;
      const dy = e.clientY - d.y0;
      const dx = e.clientX - d.x0;
      if (!d.ready) {
        // a swipe left shows the quick actions; moving up or down is a scroll of the list
        // a swipe right adds the layer to the selection, or takes it out again
        if (dx > 36 && Math.abs(dy) < 24 && !d.moved) {
          clearTimeout(d.timer);
          this.drag = null;
          this.togglePick(l.id);
          return;
        }
        if (dx < -36 && Math.abs(dy) < 24 && !d.moved) {
          clearTimeout(d.timer);
          this.drag = null; // the swipe is done: let the list redraw with the actions showing
          this.swiped = this.swiped === l.id ? null : l.id;
          this.menuFor = null;
          this.sig = '';
          this.update();
          return;
        }
        if (Math.abs(dy) > 8) { d.moved = true; clearTimeout(d.timer); }
        return;
      }
      e.preventDefault();
      d.card.style.transform = `translateY(${dy}px)`;
      // the others slide out of the way, so the drop place shows before you let go
      if (!d.place) {
        const cards = this.shownCards(), from = cards.indexOf(d.card);
        if (from >= 0) {
          const rects = cards.map((c) => c.getBoundingClientRect());
          d.place = { cards, centres: rects.map((r) => r.top + r.height / 2), from, to: from, gap: rects[from]!.height + 6 };
        }
      }
      const p = d.place;
      if (p) {
        // the card's leading edge passing a neighbour's middle is enough to take its place
        const mid = p.centres[p.from]! + dy, half = (p.gap - 6) / 2;
        let to = p.from;
        p.centres.forEach((c, k) => { if (k < p.from && mid - half < c) to = Math.min(to, k); if (k > p.from && mid + half > c) to = Math.max(to, k); });
        p.to = to;
        p.cards.forEach((c, k) => {
          if (k === p.from) return;
          const shift = to < p.from && k >= to && k < p.from ? p.gap : to > p.from && k > p.from && k <= to ? -p.gap : 0;
          c.style.transition = 'transform 0.12s';
          c.style.transform = shift ? `translateY(${shift}px)` : '';
        });
      }
    });
    const end = (e: PointerEvent, cancelled: boolean) => {
      const d = this.drag;
      if (!d || d.pointer !== e.pointerId) return;
      clearTimeout(d.timer);
      this.drag = null;
      d.card.classList.remove('lifting');
      d.card.style.transform = '';
      for (const c of d.place?.cards ?? []) { c.style.transform = ''; c.style.transition = ''; }
      if (cancelled) return this.update();
      if (d.ready) {
        // drop: the card takes the place of the card it was dragged to
        const steps = d.place ? d.place.to - d.place.from : 0;
        if (steps) this.app.editor.reorderAmong(l.id, d.place!.cards.map((c) => c.dataset.id!), steps);
        this.sig = '';
        this.update();
        return;
      }
      if (d.moved) return;
      if ((e.shiftKey || e.ctrlKey || e.metaKey) && !on) { this.togglePick(l.id); return; }
      if (this.twoTap === l.id) {
        this.twoTap = null;
        if (l.kind === 'drawings' && !on) this.app.pickLayer(l.id);
        this.menuFor = l.id;
        this.sig = '';
        this.update();
        this.root.querySelector<HTMLInputElement>('.lc-options input[type=range]')?.focus();
        return;
      }
      this.activate(l, on);
    };
    card.addEventListener('pointerup', (e) => end(e, false));
    card.addEventListener('pointercancel', (e) => end(e, true));
  }

  /**
   * The head of a stack of linked layers: its name, how many layers, + for another paint layer, one
   * eye for all of them, and a fold. Its layers sit under it and are painted on directly.
   */
  private stackHeader(id: string, members: DrawingsLayer[], active: string): HTMLElement {
    const app = this.app;
    const still = app.workspace==='draw' || members.every((m) => m.still);
    const base = members[members.length - 1]!;
    const folded = this.foldedStacks.has(id) && !members.some((m) => m.id === active);
    const head = el('div', { class: `lc-stack${members.some((m) => m.id === active) ? ' here' : ''}`, role: 'group', 'aria-label': `${base.name} stack` });
    const fold = el('button', { type: 'button', class: 'lc-stack-fold', 'aria-expanded': String(!folded), title: folded ? 'Show its layers' : 'Fold its layers away' });
    fold.append(el('span', { class: 'lc-fold', 'aria-hidden': 'true' }, folded ? '\u25b8' : '\u25be'), el('span', { class: 'lc-stack-name' }, base.name), el('span', { class: 'lc-tags' }, `${still ? 'still \u00b7 ' : ''}${members.length} layer${members.length === 1 ? '' : 's'}`));
    fold.addEventListener('click', () => { if (this.foldedStacks.has(id)) this.foldedStacks.delete(id); else this.foldedStacks.add(id); this.sig = ''; this.update(); });
    const add = el('button', { type: 'button', class: 'lc-icon', title: still ? 'Add a paint layer to this stack (on top)' : 'Add an art layer to this drawing (same frames, its own paint)', 'aria-label': `Add a layer to ${base.name}` }, still ? 'Paint layer' : 'Art layer');
    decorate(add, 'plus');
    add.addEventListener('click', () => {
      if (!members.some((m) => m.id === active)) app.pickLayer(members[0]!.id);
      app.addCelLayer();
      this.foldedStacks.delete(id);
      this.sig = '';
      this.update();
    });
    const shown = members.some((m) => m.visible);
    const eye = el('button', { type: 'button', class: 'lc-eye', 'aria-pressed': String(shown), title: shown ? 'Hide the whole stack' : 'Show the whole stack', 'aria-label': `${shown ? 'Hide' : 'Show'} ${base.name}` }, shown ? 'Hide' : 'Show');
    decorate(eye, 'eye');
    eye.addEventListener('click', () => {
      const ids = members.map((m) => m.id);
      app.editor.edit(shown ? 'Hide stack' : 'Show stack', (c) => { for (const l of c.layers) if (ids.includes(l.id)) l.visible = !shown; });
      app.requestRender();
      this.sig = '';
      this.update();
    });
    head.append(fold, add, eye);
    return head;
  }

  /** A folded-open group's layers: tap one to draw on it (inside the group). */
  /** The placed artwork's own layers, front first: tap one to draw on it in its source. */
  private assetLayers(placed: Extract<Layer, { kind: 'comp' }>): void {
    const app = this.app, source = app.project.comps.get(placed.comp);
    const layers = (source?.layers ?? []).filter((x) => x.kind === 'drawings' || x.kind === 'comp');
    const sig = `asset|${placed.id}|${placed.name}|${placed.start}|${app.frame}|${layers.map((x) => { const id = this.shownDrawing(x, placed.start); return `${x.id}:${x.name}:${x.visible}:${x.locked}:${id}:${id ? app.project.drawings.get(id)?.thumbRev ?? '' : ''}`; }).join(',')}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.root.replaceChildren();
    const head = el('div', { class: 'lc-head' });
    head.append(el('span', { class: 'lc-title' }, 'Layers'));
    const close = el('button', { type: 'button', class: 'lc-icon', title: 'Close layers', 'aria-label': 'Close layers' }, 'Close');
    decorate(close, 'close');
    close.addEventListener('click', () => { this.close(); app.focusCanvas(); });
    head.append(close);
    const tracks = el('button', { type: 'button', class: 'lc-back', title: 'Every track of this shot' }, `‹ Shot tracks`);
    tracks.append(el('span', { class: 'lc-back-in' }, ` · asset ${placed.name}`));
    tracks.addEventListener('click', () => { this.showTracks = true; this.sig = ''; this.update(); });
    const list = el('div', { class: 'lc-list', role: 'group', 'aria-label': `Layers of ${placed.name}` });
    for (const x of layers) {
      const card = el('div', { class: `lc-card${x.visible ? '' : ' off'}`, role: 'group', 'aria-label': x.name, title: `Draw on ${x.name} (opens ${source!.name} to edit)` });
      card.dataset.id = x.id;
      const info = this.infoButton(() => draw());
      info.append(el('span', { class: 'lc-name' }, x.name));
      const tags = [x.kind === 'comp' ? 'group' : x.kind === 'drawings' && x.still ? 'still' : '', x.visible ? '' : 'hidden', x.locked ? 'locked' : ''].filter(Boolean);
      if (tags.length) info.append(el('span', { class: 'lc-tags' }, tags.join(' · ')));
      card.append(this.thumb(x, placed.start), info);
      const draw = () => {
        if (app.strokeActive || !app.editAssetSource) return;
        this.close();
        app.editAssetSource(placed.comp, x.kind === 'drawings' ? x.id : undefined);
      };
      card.addEventListener('click', draw);
      list.append(card);
    }
    if (!layers.length) list.append(el('p', { class: 'hint' }, 'This artwork has no layers yet.'));
    this.root.append(head, tracks, el('p', { class: 'hint lc-swipe-hint' }, `The layers of ${placed.name}. Tap one to draw on it; Done returns to the shot. Edits update every placement.`), list);
    this.place();
  }

  private children(g: Extract<Layer, { kind: 'comp' }>): HTMLElement[] {
    const app = this.app;
    const inner = app.project.comps.get(g.comp);
    if (!inner) return [];
    return inner.layers.filter((x) => x.kind === 'drawings' || x.kind === 'comp').map((x) => {
      const card = el('div', { class: `lc-card child${x.visible ? '' : ' off'}`, role: 'group', 'aria-label': x.name, title: `Draw on ${x.name} (inside ${g.name})` });
      const go = () => {
        if (app.strokeActive || !app.editor.enter(g.id)) return;
        if (x.kind === 'drawings') app.pickLayer(x.id);
        this.menuFor = null;
        this.sig = '';
        this.update();
      };
      const info = this.infoButton(go);
      info.append(el('span', { class: 'lc-name' }, x.name));
      if (x.kind === 'comp') info.append(el('span', { class: 'lc-tags' }, 'group'));
      // ⋯ (or hold / right-click): rename, lock or delete it without going inside the group
      const more = el('button', { type: 'button', class: 'lc-other-more', 'aria-label': `More for ${x.name}`, 'aria-haspopup': 'menu', title: 'Rename, lock or delete this layer of the group' }, '⋯');
      more.addEventListener('click', (e) => { e.stopPropagation(); const b = more.getBoundingClientRect(); showContextMenu(b.left, b.bottom, this.childItems(g, x)); });
      attachContextMenu(card, () => this.childItems(g, x));
      card.append(this.thumb(x, g.start), info, more);
      card.addEventListener('click', go);
      return card;
    });
  }

  /** Send a layer to another project (set by the app): the layer with its linked art layers. */
  sendTo: ((layers: string[], name: string) => void) | null = null;
  private sendLayer(l: Layer): void {
    const comp = this.app.project.comp;
    const ids = l.kind === 'drawings' && l.cel ? comp.layers.filter((x) => x.kind === 'drawings' && x.cel === l.cel).map((x) => x.id) : [l.id];
    this.close();
    this.sendTo?.(ids, l.name);
  }

  /** Quick actions after a swipe left: Lock, Duplicate, Clear (a drawing layer's drawing here), Delete. */
  private quick(l: Layer): HTMLElement {
    const app = this.app;
    const box = el('div', { class: 'lc-options lc-quick', role: 'group', 'aria-label': `${l.name} quick actions` });
    const act = (label: string, icon: string, fn: () => void | Promise<void>, danger = false) => {
      const b = el('button', { type: 'button', class: `lc-opt${danger ? ' danger' : ''}`, title: label }, label);
      decorate(b, icon);
      b.addEventListener('click', () => void (async () => { await fn(); this.swiped = null; this.sig = ''; this.update(); })());
      box.append(b);
    };
    act('Up', 'up', () => this.moveLayer(l.id, -1));
    act('Down', 'down', () => this.moveLayer(l.id, 1));
    act(l.locked ? 'Unlock' : 'Lock', 'lock', () => app.editor.setFlag(l.id, 'locked', !l.locked));
    act('Duplicate', 'copy', () => app.duplicateLayer(l.id));
    if (l.kind === 'drawings' && !l.guide && !l.locked) act('Clear', 'eraser', () => { app.pickLayer(l.id); app.clearFrame(); });
    if (l.kind === 'drawings' && !l.guide && this.sendTo) act('Send to\u2026', 'folder', () => this.sendLayer(l));
    act('Delete', 'trash', async () => {
      if (await confirmBox(`Delete \u201c${l.name}\u201d?`, 'You can undo this.', 'Delete', true)) app.editor.deleteLayers([l.id]);
    }, true);
    return box;
  }

  /** Group a layer with the one below it (linked art layers come along, so they stay in step). */
  private groupWithBelow(l: Layer): void {
    const app = this.app;
    const layers = app.project.comp.layers;
    const at = layers.findIndex((x) => x.id === l.id);
    const below = layers.slice(at + 1).find((x) => (x.kind === 'drawings' && !x.guide) || x.kind === 'comp');
    const withCel = (x: Layer) => (x.kind === 'drawings' && x.cel ? layers.filter((y) => y.kind === 'drawings' && y.cel === x.cel).map((y) => y.id) : [x.id]);
    const ids = [...new Set([...withCel(l), ...(below ? withCel(below) : [])])];
    const made = app.editor.group(ids, 'Group');
    if (!made) return;
    this.openGroups.add(made);
    // keep drawing on the same layer: step into the group
    if (app.editor.enter(made)) app.pickLayer(l.id);
  }

  /** The options of the layer you draw on. */
  private options(l: Layer): HTMLElement {
    const app = this.app;
    const box = el('div', { class: 'lc-options', role: 'group', 'aria-label': `${l.name} options` });
    // opacity (applied when you let go: one undo step) and blend mode
    const opRow = el('label', { class: 'lc-row' });
    const op = el('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Layer opacity' });
    op.value = String(Math.round(Number(app.editor.valueNow(l, 'opacity'))));
    const opOut = el('output', {}, `${op.value}%`);
    op.addEventListener('input', () => { opOut.textContent = `${op.value}%`; });
    op.addEventListener('change', () => { app.editor.setValue(l.id, 'opacity', Number(op.value), 'Layer opacity'); this.sig = ''; this.update(); });
    opRow.append(el('span', {}, 'Opacity'), op, opOut);
    const blRow = el('label', { class: 'lc-row' });
    const bl = el('select', { 'aria-label': 'Blend mode' });
    for (const m of BLEND_MODES) bl.append(el('option', { value: m }, m[0]!.toUpperCase() + m.slice(1)));
    bl.value = l.blend;
    bl.addEventListener('change', () => { app.editor.edit('Blend mode', (c) => { const x = c.layers.find((y) => y.id === l.id); if (x) x.blend = bl.value as BlendMode; }); this.sig = ''; this.update(); });
    blRow.append(el('span', {}, 'Blend'), bl);
    box.append(opRow, blRow);
    const drawn = l.kind === 'drawings' && !l.guide;
    if (l.kind === 'drawings' && drawn) {
      // strokes and fills: which one brushes paint on, whether it shows, how strong
      for (const pt of ['line', 'fill'] as const) {
        const q = partOf(l, pt);
        const row = el('div', { class: `lc-part${app.plane === pt ? ' paint' : ''}` });
        const name = el('button', { type: 'button', class: 'lc-part-name', 'aria-pressed': String(app.plane === pt), title: pt === 'line' ? 'Paint on Ink: your strokes, on top' : 'Paint on Colour: colour under the strokes' }, PART_LABEL[pt]);
        name.addEventListener('click', () => { app.setPlane(pt); this.sig = ''; this.update(); });
        const visibility = `${q.visible ? 'Hide' : 'Show'} ${PART_LABEL[pt]}`;
        const eye = el('button', { type: 'button', class: 'lc-part-eye', 'aria-pressed': String(q.visible), title: visibility, 'aria-label': visibility }, q.visible ? 'Hide' : 'Show');
        decorate(eye, 'eye');
        eye.addEventListener('click', () => { app.editor.setPart(l.id, pt, { visible: !q.visible }); this.sig = ''; this.update(); });
        const r = el('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': `${PART_LABEL[pt]} opacity` });
        r.value = String(Math.round(Number(app.editor.valueNow(l, `${pt}.opacity` as PropKey))));
        const out = el('output', {}, `${r.value}%`);
        r.addEventListener('input', () => { out.textContent = `${r.value}%`; });
        r.addEventListener('change', () => { app.editor.setValue(l.id, `${pt}.opacity` as PropKey, Number(r.value), `${PART_LABEL[pt]} opacity`); this.sig = ''; this.update(); });
        row.append(name, eye, r, out);
        box.append(row);
      }
    }
    if (drawn) {
      // what the layer does: switches, so on and off read at a glance
      const sw = (label: string, title: string, on: boolean, fn: () => void) => {
        const b = el('button', { type: 'button', class: `lc-switch${on ? ' on' : ''}`, role: 'switch', 'aria-checked': String(on), title });
        b.append(el('span', { class: 'lc-switch-name' }, label), el('span', { class: 'lc-switch-knob', 'aria-hidden': 'true' }));
        b.addEventListener('click', () => { fn(); this.sig = ''; this.update(); });
        box.append(b);
      };
      const flip = (key: 'clip' | 'alphaLock', label: string) => () => { const on = !l[key]; app.editor.edit(on ? label : `${label} off`, (c) => { const x = c.layers.find((y) => y.id === l.id); if (x && x.kind === 'drawings') { if (x[key]) delete x[key]; else x[key] = true; } }); app.announceLayerFlag(key, on); };
      sw('Alpha Lock', 'Brushes change only pixels that already have paint', l.alphaLock === true, flip('alphaLock', 'Alpha Lock'));
      sw('Clipping mask', 'Show this layer only where the layer below has paint', l.clip === true, flip('clip', 'Clipping mask'));
      if (l.adjust) sw('Adjustment layer', 'On: its effects change every layer below it and its own drawing is hidden. Off: it is a normal drawing layer again.', true, () => app.editor.setAdjust(l.id, false));
      sw('Reference', 'Fill and ColorDrop on any layer use this layer\u2019s lines as their edges (one per shot)', l.reference === true, () => app.setReference(l.id, !l.reference));
      if (l.mask) sw('Edit mask', 'Brushes paint on the mask: paint hides, the eraser reveals (all frames of this layer)', app.editingMask, () => app.setMaskEditing(!app.editingMask));
    }
    // actions: the everyday ones always; drawing and combining actions behind More (remembered here)
    const grid = el('div', { class: 'lc-grid' });
    const more = el('div', { class: 'lc-more-actions' });
    const section = (title: string) => { const g = el('div', { class: 'lc-grid', role: 'group', 'aria-label': title }); more.append(el('div', { class: 'lc-section' }, title), g); return g; };
    const tile = (to: HTMLElement, label: string, icon: string, title: string, fn: () => unknown, danger = false, close = false) => {
      const b = el('button', { type: 'button', class: `lc-tile${danger ? ' danger' : ''}`, title }, label);
      decorate(b, icon);
      b.addEventListener('click', () => void (async () => { await fn(); if (close) this.menuFor = null; this.sig = ''; this.update(); })());
      to.append(b);
    };
    if (l.kind === 'drawings' && l.title) {
      tile(grid, 'Edit title', 'draw', 'Edit text and appearance', () => app.editTitle?.(l.id));
      tile(grid, 'Convert to paint', 'draw', 'Keep pixels and allow painting', () => app.convertTitle?.(l.id));
    }
    if (l.kind === 'comp' && app.project.comps.get(l.comp)?.asset) tile(grid, 'Symbol options', 'layers', 'Shared source, exposed pins, swapping and independent copies', () => app.openSymbol?.(l.id));
    tile(grid, 'Move up', 'up', 'Bring this layer forward (above the layer over it)', () => this.moveLayer(l.id, -1));
    tile(grid, 'Move down', 'down', 'Send this layer back (below the layer under it)', () => this.moveLayer(l.id, 1));
    tile(grid, 'Rename', 'draw', 'Rename this layer', async () => {
      const n = await askText('Layer name', l.name, 'Rename');
      if (n !== null) app.editor.rename(l.id, n);
    });
    tile(grid, 'Duplicate', 'copy', 'A copy of this layer above it, with its own drawings', () => app.duplicateLayer(l.id), false, true);
    tile(grid, l.locked ? 'Unlock' : 'Lock', 'lock', l.locked ? 'Allow drawing on it again' : 'Stop drawing on it', () => app.editor.setFlag(l.id, 'locked', !l.locked));
    tile(grid, 'Delete', 'trash', 'Delete this layer (you can undo)', async () => {
      if (!(await confirmBox(`Delete “${l.name}”?`, 'You can undo this.', 'Delete', true))) return;
      app.editor.deleteLayers([l.id]);
      this.menuFor = null;
    }, true);
    if (drawn) {
      tile(grid, 'Flip ↔', 'fliph', 'Mirror this drawing left to right', () => app.flipDrawing('h'));
      tile(grid, 'Flip ↕', 'flipv', 'Mirror this drawing top to bottom', () => app.flipDrawing('v'));
      tile(grid, 'To Colour', 'fill', 'Drew lines by mistake? Move this drawing’s Ink paint onto Colour (under the ink). Undo brings it back', () => app.convertPlane('toColour'));
      tile(grid, 'To Ink', 'draw', 'Filled by mistake? Move this drawing’s Colour paint onto Ink (on top). Undo brings it back', () => app.convertPlane('toInk'));
      tile(grid, 'Swap', 'invert', 'Swap Ink and Colour', () => app.convertPlane('swap'));
    }
    if (drawn) {
      const drawing = section('This drawing');
      tile(drawing, 'Select', 'lasso', 'Select what this drawing has, ready to move, scale or fill inside', () => { this.close(); app.selectContents(); });
      tile(drawing, 'Fill', 'fill', 'Fill this drawing with the current colour (on Colour, under the ink)', () => app.fillDrawing());
      tile(drawing, 'Clear', 'eraser', 'Clear this drawing: Ink, Colour and vector lines (you can undo)', () => app.clearFrame());
      const layer = section('Layer');
      tile(layer, 'Effects', 'fx', 'Line boil and other effects (they show in Motion, Share and exports)', () => { this.close(); app.openEffects?.(l.id); });
      if (l.mask) tile(layer, 'Delete mask', 'deselect', 'Remove the mask: everything shows again (you can undo)', () => app.deleteMask());
      else tile(layer, 'Mask', 'invert', 'Add a mask: paint to hide parts of this layer without erasing them', () => app.addMask());
      tile(layer, 'Art layer', 'plus', 'A linked art layer: the same frames and timing, its own drawing', () => app.addCelLayer(), false, true);
      tile(layer, 'Group', 'layers', 'Group this layer with the one below (a folder; tap it to fold open)', () => this.groupWithBelow(l), false, true);
      tile(layer, 'Adjustment', 'fx', 'A new adjustment layer of its own above this one: its effects change this layer and everything below (nothing is drawn on it)', () => { const top = app.project.comp.layers.find((x) => app.celLayers.some((c) => c.id === x.id)) ?? l; app.editor.addLayer('adjustment', top.id); }, false, true);
      tile(layer, 'Merge', 'collapseall', 'Merge down: flatten this layer into the one below (same frames and placement)', () => app.mergeDown(l.id), false, true);
      if (this.sendTo) tile(layer, 'Send to\u2026', 'folder', 'Send a copy of this layer (with its linked art layers and every frame) to another project', () => this.sendLayer(l), false, true);
    }
    if (l.kind === 'comp') tile(section('Group'), 'Ungroup', 'expandall', 'Put the group’s layers back in place of the group', () => { app.editor.ungroup(l.id); this.openGroups.delete(l.id); }, false, true);
    box.append(grid);
    if (more.childElementCount) {
      const open = loadMoreOpen();
      const toggle = el('button', { type: 'button', class: 'lc-more-toggle', 'aria-expanded': String(open) }, open ? 'Fewer actions' : 'More actions');
      more.hidden = !open;
      toggle.addEventListener('click', () => { saveMoreOpen(!open); this.sig = ''; this.update(); });
      box.append(toggle, more);
    }
    return box;
  }
}
