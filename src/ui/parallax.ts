/**
 * Motion's Parallax panel: which artwork takes part and how deep it sits, plus the shared control's
 * Pan X, Pan Y and Strength (the same properties as the Parallax row on the timeline, so keys,
 * easing, Undo and autosave are Motion's own). Docked on the right like the Inspector.
 */
import type { App } from '../app';
import { isAnimated } from '../core/anim';
import type { Layer, NullLayer } from '../core/comp';
import {
  depthName, depthSource, PARALLAX_DEPTH_MAX, PARALLAX_KEYS, PARALLAX_PRESETS, PARALLAX_STRENGTH_MAX, parallaxController, parallaxEligible,
  parallaxMoves, speedForDepth, spreadTargets, type ParallaxKey, type SpreadMode,
} from '../core/parallax';
import { askNumbers, confirmBox } from './dialogs';
import { el } from './dom';

const fmt = (v: number) => String(Math.round(v * 10) / 10);
const depthText = (depth: number) => `Depth ${fmt(depth * 100)}% · moves ${Math.round(speedForDepth(depth) * 100)}%`;

const SPREAD: { mode: SpreadMode; label: string; name: string }[] = [
  { mode: 'closer', label: '− Closer', name: 'Bring the selected layers’ depths closer together' },
  { mode: 'flat', label: 'Flat', name: 'Give the selected layers the same depth' },
  { mode: 'apart', label: '+ Apart', name: 'Spread the selected layers’ depths further apart' },
];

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
    names.append(el('strong', { class: 'mi-title' }, 'Parallax'), el('span', { class: 'mi-kind' }, 'One pan, many depths'));
    head.append(names, close);
    this.root.append(head, this.body);
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); }
      // Tab is the app's Quick Animate key; in here it moves to the next control as usual
      if (e.key === 'Tab') e.stopPropagation();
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

  /** Unfold the control's rows on the timeline. */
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
    const shape = [c.id, this.outerMoves(), this.app.playing, control ? `${control.id}:${control.visible}:${control.locked}` : '-', this.ed.selected.join(','),
      ...c.layers.filter(parallaxEligible).map((l) => {
        const s = depthSource(c, l);
        return `${l.id}:${l.name}:${l.locked}:${l.depth ?? ''}:${s ? `${s.via}:${s.depth}:${s.from.name}` : ''}`;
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
      const actions = el('div', { class: 'mp-actions' });
      const reset = this.button('Reset view', () => { ed.resetParallaxView(); }, { class: 'mp-reset', 'data-focus': 'reset', title: 'Pan X and Pan Y back to 0 at this frame' });
      const keep = this.button('Keep this look', () => void this.keepLook(), { class: 'mp-bake', 'data-focus': 'bake', title: 'Write the pan at this frame into the layers and take Parallax away' });
      reset.disabled = keep.disabled = playing;
      actions.append(reset, keep);
      this.body.append(actions, el('p', { class: 'hint' }, 'A positive Pan X slides the artwork left, a positive Pan Y slides it up. Tap ◆ to key a value at the playhead; select keys on the Parallax rows of the timeline to move or ease them. Keep this look freezes the frame you are on and removes Parallax.'));
    }

    this.body.append(el('h3', { class: 'mp-heading' }, 'Layers'));
    const eligible = c.layers.filter(parallaxEligible);
    if (control) this.spreadRow(playing);
    const list = el('ul', { class: 'mp-layers' });
    for (const l of eligible) list.append(this.layerItem(l));
    if (eligible.length) this.body.append(list);
    else this.body.append(el('p', { class: 'hint' }, 'No artwork layers here yet.'));
    this.body.append(el('p', { class: 'hint' }, `${control ? '' : 'Tick the layers that should take part. '}Drawings and groups in this timeline can join; a group moves as one piece. Cameras, anchors, adjustment, board and notes layers cannot.`));

    if (control) this.body.append(this.button('Remove Parallax', () => {
      if (ed.removeParallax()) this.app.onNotice?.('Parallax removed. Undo brings it back.');
    }, { class: 'mp-remove', 'data-focus': 'remove', title: 'Delete the control and every depth choice (your own motion is kept)' }));

    this.body.scrollTop = scroll;
    if (focusKey) this.body.querySelector<HTMLElement>(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  }

  /** − / Flat / + for the selected layers, with the reason when they cannot be used. */
  private spreadRow(playing: boolean): void {
    const count = spreadTargets(this.ed.comp, this.ed.selected).length;
    const group = el('div', { class: 'mp-spread', role: 'group', 'aria-label': 'Spread the selected layers' });
    for (const s of SPREAD) {
      const b = this.button(s.label, () => { this.ed.spreadParallax(s.mode); }, { 'data-spread': s.mode, 'data-focus': `spread-${s.mode}`, 'aria-label': s.name, title: s.name, 'aria-describedby': 'mp-spread-why' });
      b.disabled = playing || count < 2;
      group.append(b);
    }
    const why = playing ? 'Pause to change depths.'
      : count < 2 ? 'Needs two or more selected layers that are in Parallax and unlocked. Turn on Select above the timeline, then tap their names.'
        : `Works on the ${count} selected depths, around their average.`;
    this.body.append(el('span', { class: 'mp-spread-label' }, 'Spread selected'), group, el('p', { class: 'hint mp-spread-why', id: 'mp-spread-why' }, why));
  }

  private async keepLook(): Promise<void> {
    const ed = this.ed, comp = ed.comp, frame = this.app.frame;
    const plan = ed.parallaxBakePlan();
    if (plan.refusal) { this.app.onNotice?.(plan.refusal); return; }
    if (plan.keyed || plan.warnings.length) {
      const message = [
        plan.keyed ? `The pan animation will be lost: only the look at frame ${frame + 1} is kept.` : '',
        ...plan.warnings,
        'Undo brings Parallax back.',
      ].filter(Boolean).join(' ');
      if (!await confirmBox('Keep this look?', message, 'Keep this look')) return;
    }
    // the box was about this timeline at this frame
    if (ed.comp !== comp || this.app.frame !== frame) return;
    if (ed.bakeParallax()) this.app.onNotice?.('Look kept: the layers hold their places and Parallax is gone. Undo brings it back.');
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
    slider.min = key === 'strength' ? '0' : String(-this.panRange(control, key));
    slider.max = key === 'strength' ? String(PARALLAX_STRENGTH_MAX) : String(this.panRange(control, key));
    value.disabled = diamond.disabled = slider.disabled = locked;
    this.drag(slider, `Change ${label}`, () => ed.scrubSet(id, n, Number(slider.value)));
    row.append(el('span', { class: 'mp-name' }, label), value, diamond, slider);
    return row;
  }

  /** A slider that previews while it moves and leaves one undo step. */
  private drag(slider: HTMLInputElement, label: string, set: () => void): void {
    slider.addEventListener('input', () => {
      if (!this.dragging) { this.dragging = true; this.ed.scrubStart(); }
      set();
    });
    for (const type of ['change', 'pointerup', 'blur'] as const) slider.addEventListener(type, () => this.endDrag(label));
    // the page took the finger over (a scroll): put it back
    slider.addEventListener('pointercancel', () => this.endDrag(label, true));
  }

  /** How far a pan slider reaches each way: the page, or further if the values already do. */
  private panRange(control: NullLayer, key: ParallaxKey): number {
    const p = control.parallax![key], page = key === 'panY' ? this.ed.comp.height : this.ed.comp.width;
    return Math.ceil(Math.max(page, Math.abs(p.value), ...p.keys.map((k) => Math.abs(k.v))));
  }

  private endDrag(label = 'Parallax', cancel = false): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.ed.scrubEnd(label, cancel);
    this.shape = '';
    this.update();
  }

  private layerItem(l: Layer): HTMLElement {
    const ed = this.ed, c = ed.comp, source = depthSource(c, l), own = l.depth;
    const off = l.locked || this.app.playing;
    const item = el('li', { class: 'mp-layer', 'data-layer': l.id });
    const pick = el('label', { class: 'mp-pick' });
    const box = el('input', { type: 'checkbox', 'data-focus': `use-${l.id}` });
    box.checked = own !== undefined;
    box.disabled = off;
    box.addEventListener('change', () => {
      ed.setParallax([l.id], box.checked ? source?.depth : null);
      this.showRows();
    });
    pick.append(box, el('span', { class: 'mp-layer-name', title: l.name }, l.name));
    if (ed.selected.includes(l.id)) pick.append(el('span', { class: 'mp-selected' }, 'Selected'));
    const depths = el('div', { class: 'mp-depths', role: 'group', 'aria-label': `Depth presets for ${l.name}` });
    for (const d of PARALLAX_PRESETS) {
      const b = this.button(`${d.label} ${speedForDepth(d.depth)}×`, () => { ed.setParallax([l.id], d.depth); this.showRows(); }, { 'data-depth': d.id, 'data-focus': `${d.id}-${l.id}` });
      b.disabled = off;
      depths.append(b);
    }
    item.append(pick, depths);
    if (own !== undefined) {
      const wrap = el('div', { class: 'mp-depth' });
      const slider = el('input', { type: 'range', min: '0', max: String(PARALLAX_DEPTH_MAX * 100), step: '1', 'aria-label': `Depth of ${l.name}`, 'data-focus': `depth-${l.id}`, 'data-own-keys': '' });
      slider.value = String(own * 100);
      slider.disabled = off;
      this.drag(slider, 'Parallax depth', () => ed.scrubParallaxDepth(l.id, Number(slider.value) / 100));
      wrap.append(el('span', { class: 'mp-depth-text' }, depthText(own)), slider);
      item.append(wrap);
    }
    let note = '';
    if (source && source.via !== 'own') {
      const how = source.via === 'parent' ? 'its parent' : source.via === 'clip' ? 'the layer it is clipped to' : 'its linked art';
      note = `Moves with ${how}, “${source.from.name}” (${depthName(source.depth)}). Tick to give it its own depth.`;
    } else if (!source) note = 'Not in Parallax: moves only with its own animation.';
    if (l.locked) note = `${note} Locked: unlock it to change this.`.trim();
    if (note) item.append(el('p', { class: 'hint' }, note));
    return item;
  }

  /** Values, diamonds, depths and the compare switch, without rebuilding what a finger may be on. */
  private refresh(control: NullLayer | undefined): void {
    const ed = this.ed;
    for (const item of this.body.querySelectorAll<HTMLElement>('.mp-layer')) {
      const l = ed.layer(item.dataset.layer ?? '');
      const depth = l ? depthSource(ed.comp, l)?.depth : undefined;
      for (const b of item.querySelectorAll<HTMLElement>('[data-depth]')) {
        const preset = PARALLAX_PRESETS.find((p) => p.id === b.dataset.depth)!;
        b.setAttribute('aria-pressed', String(depth !== undefined && Math.abs(depth - preset.depth) < 1e-6));
      }
      const text = item.querySelector('.mp-depth-text');
      if (text && l?.depth !== undefined) {
        text.textContent = depthText(l.depth);
        item.querySelector('.mp-depth input')!.setAttribute('aria-valuetext', depthText(l.depth));
      }
    }
    if (!control) return;
    for (const row of this.body.querySelectorAll<HTMLElement>('[data-par]')) {
      const key = row.dataset.par as ParallaxKey, n = `par:${key}` as const;
      const { label, unit } = PARALLAX_KEYS.find((k) => k.key === key)!;
      const v = Number(ed.valueNow(control, n)), p = ed.getProp(control, n);
      row.querySelector('.mp-value')!.textContent = `${fmt(v)} ${unit}`;
      const slider = row.querySelector<HTMLInputElement>('input[type=range]')!;
      if (!this.dragging) slider.value = String(v);
      const on = p.keys.some((k) => k.f === ed.frameOf(control));
      const diamond = row.querySelector<HTMLElement>('.mp-key')!;
      diamond.classList.toggle('on', on);
      diamond.classList.toggle('anim', isAnimated(p));
      diamond.setAttribute('aria-label', on ? `Remove the ${label} keyframe at the playhead` : `Add a ${label} keyframe at the playhead`);
    }
    const compare = this.body.querySelector<HTMLElement>('.mp-compare');
    compare?.setAttribute('aria-pressed', String(ed.parallaxCompare));
    const note = this.body.querySelector<HTMLElement>('.mp-compare-note');
    if (note) note.textContent = ed.parallaxCompare ? 'Showing the shot without parallax. This is only a look: Play and export use parallax.' : 'Compare at the same frame. Nothing is saved or changed.';
  }
}
