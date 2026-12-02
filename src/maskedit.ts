/**
 * Motion: adding, editing and keying shape masks (core/shapemask.ts) on the selected layer.
 * Edit mode shows the mask's points on the canvas: drag a point, drag a handle (a smooth point's
 * other handle follows; Alt breaks it into a corner), drag inside the outline to move the whole
 * mask, double-tap a point to switch corner ↔ smooth. Every finished gesture and every setting
 * change is one undo step; with Auto-key on (or once the outline is keyed) edits write keys at the
 * playhead.
 */
import { apply, invert, type Layer, type Mat } from './core/comp';
import type { Vec2 } from './core/anim';
import {
  ellipsePath, insidePath, isCorner, keyPathAt, MAX_MASKS, moveHandle, movePoint, newShapeMask, nextMaskName, pathAt, rectPath, removePathKey,
  setNumberAt, setPathAt, toggleSmooth, translatePath, type MaskMode, type MaskPath, type ShapeMask,
} from './core/shapemask';
import type { CompEditor } from './compedit';

export type MaskNumber = 'feather' | 'expansion' | 'opacity';
const NUMBER_LABEL: Record<MaskNumber, string> = { feather: 'Mask feather', expansion: 'Mask grow/shrink', opacity: 'Mask opacity' };

type Grab = { kind: 'point' | 'in' | 'out'; index: number } | { kind: 'move' };

interface Drag {
  layer: string;
  mask: string;
  grab: Grab;
  before: Layer[];
  /** The outline at the playhead when the drag began. */
  start: MaskPath;
  startLocal: Vec2;
  inverse: Mat;
  alt: boolean;
  moved: boolean;
  startPt: Vec2;
  zoom: number;
}

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export class MaskEditor {
  /** The mask being edited on the canvas (on the selected layer), or null. */
  editing: string | null = null;
  /** The point whose handles show. */
  point: number | null = null;
  private drag: Drag | null = null;
  private lastTap = { at: 0, index: -1 };

  constructor(private readonly ed: CompEditor) {}

  /** Can this layer have shape masks? */
  static eligible(l: Layer | undefined): boolean {
    return !!l && (l.kind === 'drawings' || l.kind === 'comp') && !(l.kind === 'drawings' && l.adjust);
  }

  /** The layer and mask being edited, if both still exist (undo can remove them). */
  target(): { layer: Layer; mask: ShapeMask } | null {
    const layer = this.ed.primary, mask = this.editing ? layer?.shapeMasks?.find(m => m.id === this.editing) : undefined;
    return layer && mask ? { layer, mask } : null;
  }

  get dragging(): boolean { return this.drag !== null; }

  /** The playhead in the layer's time. */
  private frame(l: Layer): number { return this.ed.frameOf(l); }

  /** Add a rectangle or ellipse fitted to what the layer shows, and edit it. One undo step. */
  add(shape: 'rect' | 'ellipse', mode: MaskMode = 'add'): boolean {
    const l = this.ed.primary;
    if (!l || !MaskEditor.eligible(l) || l.locked) { this.ed.notice('Select an unlocked drawing or clip layer first.'); return false; }
    if ((l.shapeMasks?.length ?? 0) >= MAX_MASKS) { this.ed.notice(`A layer can have up to ${MAX_MASKS} shape masks.`); return false; }
    const b = this.ed.bounds(l);
    const path = shape === 'rect' ? rectPath(b.x, b.y, b.w, b.h) : ellipsePath(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2);
    const mask = newShapeMask(path, nextMaskName(l.shapeMasks), mode);
    const ok = this.ed.edit(`Add shape mask (${shape === 'rect' ? 'rectangle' : 'ellipse'})`, c => {
      const x = c.layers.find(y => y.id === l.id);
      if (x) x.shapeMasks = [...(x.shapeMasks ?? []), mask];
    });
    if (ok) this.start(mask.id);
    return ok;
  }

  /** Edit one of the selected layer's masks on the canvas (null = stop). */
  start(id: string | null): void {
    this.end(true);
    this.editing = id;
    this.point = null;
    if (id) { if (this.ed.pathEditing) this.ed.setPathEditing(false); if (this.ed.anchorEditing) this.ed.setAnchorEditing(false); }
    this.ed.onChange();
    this.ed.redraw();
  }

  stop(): void { if (this.editing !== null) this.start(null); }

  /** Change one mask of a layer as one undo step. */
  change(layerId: string, maskId: string, label: string, fn: (m: ShapeMask, l: Layer) => void): boolean {
    return this.ed.edit(label, c => {
      const l = c.layers.find(y => y.id === layerId), m = l?.shapeMasks?.find(x => x.id === maskId);
      if (l && m && !l.locked) fn(m, l);
    });
  }

  setMode(layerId: string, maskId: string, mode: MaskMode): boolean { return this.change(layerId, maskId, 'Mask mode', m => { m.mode = mode; }); }
  setInverted(layerId: string, maskId: string, on: boolean): boolean { return this.change(layerId, maskId, on ? 'Invert mask' : 'Stop inverting mask', m => { m.inverted = on; }); }
  setVisible(layerId: string, maskId: string, on: boolean): boolean { return this.change(layerId, maskId, on ? 'Turn mask on' : 'Turn mask off', m => { m.visible = on; }); }

  /** Feather, grow/shrink or opacity at the playhead (keyed when animated or Auto-key is on). */
  setNumber(layerId: string, maskId: string, field: MaskNumber, v: number): boolean {
    return this.change(layerId, maskId, NUMBER_LABEL[field], (m, l) => {
      m[field] = setNumberAt(m[field], this.frame(l), v, this.ed.autoKey, this.ed.lastEase, this.ed.keyAtStart ? 0 : undefined);
    });
  }

  /** Is there an outline key at the playhead? */
  pathKeyed(l: Layer, m: ShapeMask): boolean { return m.path.keys.some(k => k.f === Math.round(this.frame(l))); }

  /** ◆: key the outline at the playhead, or remove the key there. */
  togglePathKey(layerId: string, maskId: string): boolean {
    const l = this.ed.layer(layerId), m = l?.shapeMasks?.find(x => x.id === maskId);
    if (!l || !m) return false;
    const on = this.pathKeyed(l, m);
    return this.change(layerId, maskId, on ? 'Remove mask outline key' : 'Key mask outline', (x, y) => {
      x.path = on ? removePathKey(x.path, this.frame(y)) : keyPathAt(x.path, this.frame(y), this.ed.lastEase);
    });
  }

  remove(layerId: string, maskId: string): boolean {
    const ok = this.ed.edit('Remove shape mask', c => {
      const l = c.layers.find(y => y.id === layerId);
      if (!l?.shapeMasks || l.locked) return;
      const rest = l.shapeMasks.filter(m => m.id !== maskId);
      if (rest.length) l.shapeMasks = rest; else delete l.shapeMasks;
    });
    if (ok && this.editing === maskId) this.stop();
    return ok;
  }

  /** Move a mask up or down the list (the order they combine in). */
  move(layerId: string, maskId: string, by: -1 | 1): boolean {
    return this.ed.edit('Reorder shape masks', c => {
      const l = c.layers.find(y => y.id === layerId), list = l?.shapeMasks;
      const i = list?.findIndex(m => m.id === maskId) ?? -1;
      if (!l || !list || l.locked || i < 0 || i + by < 0 || i + by >= list.length) return;
      [list[i], list[i + by]] = [list[i + by]!, list[i]!];
    });
  }

  // -------------------------------------------------------------------------------------------
  // On the canvas

  /** Layer space → stage space for the selected layer. */
  matrix(l: Layer): Mat { return this.ed.matrixOf(l); }

  /** The outline being edited at the playhead, in layer space. */
  outlineNow(l: Layer, m: ShapeMask): MaskPath { return pathAt(m.path, this.frame(l)); }

  /** Grab a handle, a point or the inside of the outline. False when nothing is there. */
  down(pt: Vec2, zoom: number, alt = false): boolean {
    const t = this.target();
    if (!t || t.layer.locked) return false;
    const m = this.matrix(t.layer);
    if (Math.abs(m[0] * m[3] - m[1] * m[2]) < 1e-10) { this.ed.notice('Restore the layer scale before editing its mask.'); return false; }
    const path = this.outlineNow(t.layer, t.mask);
    const reach = (coarse() ? 22 : 12) / zoom;
    let best = reach, grab: Grab | null = null;
    const pick = (v: Vec2, g: Grab) => { const q = apply(m, v), d = Math.hypot(q[0] - pt[0], q[1] - pt[1]); if (d < best) { best = d; grab = g; } };
    if (this.point !== null && this.point < path.points.length && !isCorner(path, this.point)) {
      const p = path.points[this.point]!;
      pick([p[0] + path.inH[this.point]![0], p[1] + path.inH[this.point]![1]], { kind: 'in', index: this.point });
      pick([p[0] + path.outH[this.point]![0], p[1] + path.outH[this.point]![1]], { kind: 'out', index: this.point });
    }
    path.points.forEach((p, index) => pick(p, { kind: 'point', index }));
    const inverse = invert(m), local = apply(inverse, pt);
    if (!grab && insidePath(path, local)) grab = { kind: 'move' };
    if (!grab) return false;
    const chosen = grab as Grab;
    const now = performance.now();
    if (chosen.kind === 'point') {
      // a second tap on the same point switches corner ↔ smooth
      if (this.lastTap.index === chosen.index && now - this.lastTap.at < 350) {
        this.lastTap = { at: 0, index: -1 };
        const label = isCorner(path, chosen.index) ? 'Smooth mask point' : 'Corner mask point';
        this.writePath(t.layer, t.mask, toggleSmooth(path, chosen.index), label);
        this.point = chosen.index;
        return true;
      }
      this.lastTap = { at: now, index: chosen.index };
      this.point = chosen.index;
    }
    this.drag = { layer: t.layer.id, mask: t.mask.id, grab: chosen, before: structuredClone(this.ed.comp.layers), start: path, startLocal: local, inverse, alt, moved: false, startPt: pt, zoom };
    this.ed.onChange();
    this.ed.redraw();
    return true;
  }

  moveTo(pt: Vec2): void {
    const d = this.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(pt[0] - d.startPt[0], pt[1] - d.startPt[1]) * d.zoom < 3) return;
    const before = d.before.find(l => l.id === d.layer), m = before?.shapeMasks?.find(x => x.id === d.mask);
    const live = this.ed.layer(d.layer), liveMask = live?.shapeMasks?.find(x => x.id === d.mask);
    if (!before || !m || !live || !liveMask) return;
    d.moved = true;
    const local = apply(d.inverse, pt), g = d.grab;
    let next: MaskPath;
    if (g.kind === 'move') next = translatePath(d.start, local[0] - d.startLocal[0], local[1] - d.startLocal[1]);
    else if (g.kind === 'point') next = movePoint(d.start, g.index, local);
    else {
      const p = d.start.points[g.index]!;
      next = moveHandle(d.start, g.index, g.kind, [local[0] - p[0], local[1] - p[1]], !d.alt);
    }
    liveMask.path = setPathAt(m.path, this.frame(before), next, this.ed.autoKey, this.ed.lastEase, this.ed.keyAtStart ? 0 : undefined);
    this.ed.liveChanged();
  }

  /** Finish a drag: one undo step if anything moved. */
  end(cancel = false): void {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (cancel || !d.moved) {
      if (d.moved) { this.ed.comp.layers = d.before; this.ed.liveChanged(); }
      return;
    }
    const label = d.grab.kind === 'move' ? 'Move shape mask' : d.grab.kind === 'point' ? 'Move mask point' : 'Curve mask point';
    this.ed.commit(label, d.before);
  }

  private writePath(l: Layer, m: ShapeMask, next: MaskPath, label: string): void {
    this.change(l.id, m.id, label, (x, y) => { x.path = setPathAt(x.path, this.frame(y), next, this.ed.autoKey, this.ed.lastEase, this.ed.keyAtStart ? 0 : undefined); });
  }
}
