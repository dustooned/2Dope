/**
 * Motion's Parallax panel: which artwork takes part and how deep it sits, plus the shared control's
 * Pan X and Strength (the same properties as the Parallax row on the timeline, so keys, easing,
 * Undo and autosave are Motion's own). Docked on the right like the Inspector.
 */
import type { App } from '../app';
import { isAnimated } from '../core/anim';
import type { Layer, NullLayer } from '../core/comp';
import { depthInfo, depthSource, PARALLAX_DEPTHS, PARALLAX_KEYS, PARALLAX_STRENGTH_MAX, parallaxController, parallaxEligible, parallaxMoves, type ParallaxKey } from '../core/parallax';
import { askNumbers } from './dialogs';
import { el } from './dom';

const fmt = (v: number) => String(Math.round(v * 10) / 10);

export class ParallaxPanel {
  readonly root = el('aside', { class: 'minspector mparallax', 'aria-label': 'Parallax', hidden: '' });
  private readonly body = el('div', { class: 'mi-body' });
  private shown = false;
  private shape = '';
  private dragging = false;
  /** Called when the panel opens or closes. */
  onToggle: () => void = () => {};

  constructor(private readonly app: App, host: HTMLElement) {
    const head = el('div', { class: 'mi-head' });
    const close = el('button', { type: 'button', class: 'mi-close', 'aria-label': 'Close Parallax', title: 'Close Parallax' }, '✕');
    close.addEventListener('click', () => this.close());
    const names = el('div', { class: 'mi-names' });
    names.append(el('strong', { class: 'mi-title' }, 'Parallax'), el('span', { class: 'mi-kind' }, 'One pan, three depths'));
    head.append(names, close);
    this.root.append(head, this.body);
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); }
    });
    host.append(this.root);
  }

  private get ed() { return this.app.editor; }

  get isOpen(): boolean { return this.shown; }

  /** Open it; with artwork selected and no control yet, those layers join straight away. */
  open(): void {
    const ed = this.ed;
    this.shown = true;
    this.shape = '';
    if (!parallaxController(ed.comp) && !this.app.playing) {
      const picked = ed.comp.layers.filter((l) => ed.selected.includes(l.id) && parallaxEligible(l) && !l.locked);
      if (picked.length) ed.setParallax(picked.map((l) => l.id));
    }
    this.showRows();
    this.update();
    this.onToggle();
  }

  close(): void {
    if (!this.shown) return;
    this.shown = false;
    this.endDrag();
    this.compare(false);
    this.update();
    this.onToggle();
  }

  /** Unfold the control's Pan X and Strength rows on the timeline. */
  private showRows(): void {
    const control = parallaxController(this.ed.comp);
    if (control && !this.ed.open.has(control.id)) {
      this.ed.open.add(control.id);
      this.ed.onChange();
    }
  }

  private compare(on: boolean): void {
    if (this.ed.parallaxCompare === on) return;
    this.ed.parallaxCompare = on;
    this.app.requestRender();
    this.ed.onChange();
  }

  update(): void {
    const visible = this.shown && this.app.workspace === 'motion';
    if (this.root.hidden === visible) this.root.hidden = !visible;
    if (!visible) {
      // leaving Motion closes it, so a comparison can never be left on out of sight
      if (this.shown && this.app.workspace !== 'motion') { this.shown = false; this.ed.parallaxCompare = false; this.onToggle(); }
      this.shape = '';
      return;
    }
    const c = this.ed.comp, control = parallaxController(c);
    const shape = [c.id, this.outerMoves(), this.app.playing, control ? `${control.id}:${control.visible}:${control.locked}` : '-',
      ...c.layers.filter(parallaxEligible).map((l) => {
        const s = depthSource(c, l);
        return `${l.id}:${l.name}:${l.locked}:${l.parallaxDepth ?? ''}:${s ? `${s.via}${s.depth}${s.from.name}` : ''}`;
      })].join('|');
    if (shape !== this.shape && !this.dragging) {
      this.shape = shape;
      this.build(control);
    }
    this.refresh(control);
  }

  /** Inside a group that the timeline above already moves with Parallax? */
  private outerMoves(): boolean {
    const ctx = this.ed.context();
    return !!ctx && parallaxMoves(ctx.parent, ctx.layer);
  }

  private button(label: string, run: () => void, attrs: Record<string, string> = {}): HTMLButtonElement {
    const b = el('button', { type: 'button', ...attrs }, label);
    b.addEventListener('click', run);
    return b;
  }

  private build(control: NullLayer | undefined): void {
    const ed = this.ed, c = ed.comp, playing = this.app.playing;
    const active = document.activeElement as HTMLElement | null;
    const focusKey = active && this.root.contains(active) ? active.dataset.focus : undefined;
    const scroll = this.body.scrollTop;
    this.body.replaceChildren();

    if (this.outerMoves()) this.body.append(el('p', { class: 'mp-off', role: 'status' }, 'This group already moves with Parallax outside it, so Parallax in here does not apply there. Go back out to change it.'));

    if (control && !control.visible) {
      const off = el('div', { class: 'mp-off', role: 'status' }, 'Parallax is off: its control layer is hidden. ');
      off.append(this.button('Turn on', () => ed.setFlag(control.id, 'visible', true)));
      this.body.append(off);
    }

    if (control) {
      const compare = this.button('Preview without parallax', () => this.compare(!ed.parallaxCompare), { class: 'mp-compare', 'data-focus': 'compare' });
      compare.disabled = playing;
      this.body.append(compare, el('p', { class: 'hint mp-compare-note' }, ''));
      for (const { key, label, unit } of PARALLAX_KEYS) this.body.append(this.controlRow(control, key, label, unit));
      this.body.append(el('p', { class: 'hint' }, 'A positive Pan X slides the artwork left. Tap ◆ to key a value at the playhead; select keys on the Parallax row of the timeline to move or ease them.'));
    }

    this.body.append(el('h3', { class: 'mp-heading' }, 'Layers'));
    const eligible = c.layers.filter(parallaxEligible);
    const list = el('ul', { class: 'mp-layers' });
    for (const l of eligible) list.append(this.layerItem(l));
    if (eligible.length) this.body.append(list);
    else this.body.append(el('p', { class: 'hint' }, 'No artwork layers here yet.'));
    this.body.append(el('p', { class: 'hint' }, `${control ? '' : 'Tick the layers that should take part. '}Drawings and groups in this timeline can join; a group moves as one piece. Cameras, anchors, adjustment, board and notes layers cannot.`));

    if (control) this.body.append(this.button('Remove Parallax', () => {
      if (ed.removeParallax()) this.app.onNotice?.('Parallax removed. Undo brings it back.');
    }, { class: 'mp-remove', title: 'Delete the control and every depth choice (your own motion is kept)' }));

    this.body.scrollTop = scroll;
    if (focusKey) this.body.querySelector<HTMLElement>(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  }

  private controlRow(control: NullLayer, key: ParallaxKey, label: string, unit: string): HTMLElement {
    const ed = this.ed, n = `par:${key}` as const, id = control.id, locked = control.locked;
    const row = el('div', { class: 'mp-control', 'data-par': key });
    const value = this.button('', async () => {
      const live = ed.layer(id);
      if (!live) return;
      const r = await askNumbers(label, [{ label, value: Number(ed.valueNow(live, n)), unit }]);
      if (r) ed.setValue(id, n, r[0]!, `Change ${label}`);
    }, { class: 'mp-value', title: `Type a value for ${label}`, 'data-focus': `value-${key}` });
    const diamond = this.button('◆', () => ed.toggleKey(id, n), { class: 'pkey mp-key', 'data-focus': `key-${key}` });
    const slider = el('input', { type: 'range', class: 'mp-slider', step: '1', 'aria-label': label, 'data-focus': `slider-${key}`, 'data-own-keys': '' });
    slider.min = key === 'strength' ? '0' : String(-this.panRange(control));
    slider.max = key === 'strength' ? String(PARALLAX_STRENGTH_MAX) : String(this.panRange(control));
    value.disabled = diamond.disabled = slider.disabled = locked;
    slider.addEventListener('input', () => {
      if (!this.dragging) { this.dragging = true; ed.scrubStart(); }
      ed.scrubSet(id, n, Number(slider.value));
    });
    for (const type of ['change', 'pointerup', 'blur'] as const) slider.addEventListener(type, () => this.endDrag(label));
    slider.addEventListener('pointercancel', () => this.endDrag(label, true));
    row.append(el('span', { class: 'mp-name' }, label), value, diamond, slider);
    return row;
  }

  /** How far the Pan X slider reaches each way: a page width, or further if the keys already do. */
  private panRange(control: NullLayer): number {
    const p = control.parallax!.panX;
    return Math.ceil(Math.max(this.ed.comp.width, Math.abs(p.value), ...p.keys.map((k) => Math.abs(k.v))));
  }

  private endDrag(label = 'Parallax', cancel = false): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.ed.scrubEnd(`Change ${label}`, cancel);
    this.shape = '';
    this.update();
  }

  private layerItem(l: Layer): HTMLElement {
    const ed = this.ed, c = ed.comp, source = depthSource(c, l), own = l.parallaxDepth;
    const item = el('li', { class: 'mp-layer', 'data-layer': l.id });
    const pick = el('label', { class: 'mp-pick' });
    const box = el('input', { type: 'checkbox', 'data-focus': `use-${l.id}` });
    box.checked = !!own;
    box.disabled = l.locked || this.app.playing;
    box.addEventListener('change', () => {
      ed.setParallax([l.id], box.checked ? source?.depth : null);
      this.showRows();
    });
    pick.append(box, el('span', { class: 'mp-layer-name', title: l.name }, l.name));
    const depths = el('div', { class: 'mp-depths', role: 'group', 'aria-label': `Depth of ${l.name}` });
    for (const d of PARALLAX_DEPTHS) {
      const b = this.button(`${d.label} ${d.factor}×`, () => { ed.setParallax([l.id], d.id); this.showRows(); }, { 'aria-pressed': String(source?.depth === d.id), 'data-depth': d.id, 'data-focus': `${d.id}-${l.id}` });
      b.disabled = l.locked || this.app.playing;
      depths.append(b);
    }
    item.append(pick, depths);
    let note = '';
    if (source && source.via !== 'own') {
      const how = source.via === 'parent' ? 'its parent' : source.via === 'clip' ? 'the layer it is clipped to' : 'its linked art';
      note = `Moves with ${how}, “${source.from.name}” (${depthInfo(source.depth).label}). Tick to give it its own depth.`;
    } else if (!source) note = 'Not in Parallax: moves only with its own animation.';
    if (l.locked) note = `${note} Locked: unlock it to change this.`.trim();
    if (note) item.append(el('p', { class: 'hint' }, note));
    return item;
  }

  /** Values, diamonds and the compare switch, without rebuilding what a finger may be on. */
  private refresh(control: NullLayer | undefined): void {
    if (!control) return;
    const ed = this.ed;
    for (const row of this.body.querySelectorAll<HTMLElement>('[data-par]')) {
      const key = row.dataset.par as ParallaxKey, n = `par:${key}` as const;
      const v = Number(ed.valueNow(control, n)), p = ed.getProp(control, n);
      const unit = key === 'panX' ? 'px' : '%';
      row.querySelector('.mp-value')!.textContent = `${fmt(v)} ${unit}`;
      const slider = row.querySelector<HTMLInputElement>('input[type=range]')!;
      if (!this.dragging) slider.value = String(v);
      const on = p.keys.some((k) => k.f === ed.frameOf(control));
      const key$ = row.querySelector<HTMLElement>('.mp-key')!;
      key$.classList.toggle('on', on);
      key$.classList.toggle('anim', isAnimated(p));
      key$.setAttribute('aria-label', on ? `Remove the ${key === 'panX' ? 'Pan X' : 'Strength'} keyframe at the playhead` : `Add a ${key === 'panX' ? 'Pan X' : 'Strength'} keyframe at the playhead`);
    }
    const compare = this.body.querySelector<HTMLElement>('.mp-compare');
    compare?.setAttribute('aria-pressed', String(ed.parallaxCompare));
    const note = this.body.querySelector<HTMLElement>('.mp-compare-note');
    if (note) note.textContent = ed.parallaxCompare ? 'Showing the shot without parallax. This is only a look: Play and export use parallax.' : 'Compare at the same frame. Nothing is saved or changed.';
  }
}
