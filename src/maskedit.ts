/**
 * Motion: adding, drawing, editing and keying shape masks (core/shapemask.ts) on the selected
 * layer. Draw with the pen: tap for a corner, press and drag for a smooth point, tap the first
 * point (or Finish) to close. Edit mode shows the mask's points on the canvas: drag a point, drag a
 * handle (a smooth point's other handle follows; Alt breaks it into a corner), drag inside the
 * outline to move the whole mask, double-tap a point to switch corner ↔ smooth, tap the edge to add
 * a point there (in every key), Delete removes the selected point. Every finished gesture and every setting
 * change is one undo step; with Auto-key on (or once the outline is keyed) edits write keys at the
 * playhead.
 */
import { apply, invert, type Layer, type Mat } from './core/comp';
import type { Vec2 } from './core/anim';
import {
  deletePoint, ellipsePath, insertPoint, insidePath, isCorner, keyPathAt, MAX_MASK_POINTS, MAX_MASKS, MIN_MASK_POINTS, moveHandle, movePoint, newShapeMask, nextMaskName, pathAt, rectPath, removePathKey,
  segmentAt, setNumberAt, setPathAt, toggleSmooth, translatePath, type MaskMode, type MaskPath, type ShapeMask,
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
  /** A point was added on the edge by this gesture (one Undo step even without a move). */
  inserted?: boolean;
  /** The outline with that point, before the drag moved it. */
  insertedPath?: ShapeMask['path'];
}

/** A mask being drawn with the pen: an open outline in layer space, not in the document yet. */
export interface MaskDraft {
  layer: string;
  path: MaskPath;
  /** The point whose handles the pen is pulling out (press and drag), or null. */
  pulling: number | null;
  inverse: Mat;
  startPt: Vec2;
  zoom: number;
  moved: boolean;
}

/** The nearest place on an outline's edge to a stage point: segment, t along it, distance (stage units). */
export function nearestEdge(path: MaskPath, toStage: (v: Vec2) => Vec2, pt: Vec2, steps = 32): { seg: number; t: number; d: number } {
  let best = { seg: 0, t: 0, d: Infinity };
  for (let seg = 0; seg < path.points.length; seg++) {
    for (let k = 1; k < steps; k++) {
      const q = toStage(segmentAt(path, seg, k / steps)), d = Math.hypot(q[0] - pt[0], q[1] - pt[1]);
      if (d < best.d) best = { seg, t: k / steps, d };
    }
  }
  return best;
}

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export class MaskEditor {
  /** The mask being edited on the canvas (on the selected layer), or null. */
  editing: string | null = null;
  /** The point whose handles show. */
  point: number | null = null;
  /** The mask being drawn with the pen, or null. */
  draft: MaskDraft | null = null;
  private drag: Drag | null = null;
  private lastTap = { at: 0, index: -1 };
  /**
   * Editing on the page in Draw: the layer you draw on, whose masks are in page space (no layer
   * transform). Null in Motion, where the selected layer's masks are edited on the stage.
   */
  private pageLayer: string | null = null;

  /** Editing a drawing layer's masks on the page (Draw), not on the stage (Motion)? */
  get onPage(): boolean { return this.pageLayer !== null && !this.ed.inMotion; }

  /** The layer whose masks are being added, drawn or edited. */
  subject(): Layer | undefined { return this.onPage ? this.ed.layer(this.pageLayer!) : this.ed.primary; }

  /** Drawing or editing a mask (the canvas belongs to the mask until Done or Esc). */
  get active(): boolean { return this.editing !== null || this.draft !== null; }

  constructor(private readonly ed: CompEditor) {}

  /** Can this layer have shape masks? */
  static eligible(l: Layer | undefined): boolean {
    return !!l && (l.kind === 'drawings' || l.kind === 'comp') && !(l.kind === 'drawings' && l.adjust);
  }

  /** The layer and mask being edited, if both still exist (undo can remove them). */
  target(): { layer: Layer; mask: ShapeMask } | null {
    const layer = this.subject(), mask = this.editing ? layer?.shapeMasks?.find(m => m.id === this.editing) : undefined;
    return layer && mask ? { layer, mask } : null;
  }

  get dragging(): boolean { return this.drag !== null || this.draft?.pulling != null; }

  /** The playhead in the layer's time. */
  private frame(l: Layer): number { return this.ed.frameOf(l); }

  /** Add a rectangle or ellipse fitted to what the layer shows, and edit it. One undo step. */
  add(shape: 'rect' | 'ellipse', mode: MaskMode = 'add'): boolean {
    const l = this.subject();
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
    this.draft = null;
    this.editing = id;
    this.point = null;
    // a tap on another (or a new) mask is never the second tap of a double tap
    this.lastTap = { at: 0, index: -1 };
    if (id) { if (this.ed.pathEditing) this.ed.setPathEditing(false); if (this.ed.anchorEditing) this.ed.setAnchorEditing(false); }
    this.ed.onChange();
    this.ed.redraw();
  }

  /** Stop drawing (the unfinished outline is dropped) or editing. */
  stop(): void { if (this.active) this.start(null); this.pageLayer = null; }

  /**
   * Draw: edit the masks of the layer you draw on, on the page. `id` picks the mask (the first one
   * when null); `draw` starts drawing a new one with the pen instead.
   */
  openOnPage(layerId: string, id: string | null, draw = false): boolean {
    const l = this.ed.layer(layerId);
    if (!l || !MaskEditor.eligible(l)) { this.ed.notice('Choose a drawing layer first.'); return false; }
    this.stop();
    this.pageLayer = layerId;
    if (draw) { const ok = this.startDrawing(); if (!ok) this.pageLayer = null; return ok; }
    const mask = id ? l.shapeMasks?.find(m => m.id === id) : l.shapeMasks?.[0];
    if (!mask) { this.pageLayer = null; this.ed.notice('This layer has no shape masks yet. Draw one, or turn a selection into one.'); return false; }
    this.start(mask.id);
    return true;
  }

  /** Draw: edit the next mask of the layer (wraps around). */
  nextOnPage(): boolean {
    const l = this.subject(), list = l?.shapeMasks ?? [];
    if (!this.onPage || list.length < 2) return false;
    const i = list.findIndex(m => m.id === this.editing);
    this.start(list[(i + 1) % list.length]!.id);
    return true;
  }

  // -------------------------------------------------------------------------------------------
  // Drawing a mask with the pen

  /** Start drawing a new mask on the selected layer. */
  startDrawing(): boolean {
    const l = this.subject();
    if (!l || !MaskEditor.eligible(l) || l.locked) { this.ed.notice('Select an unlocked drawing or clip layer first.'); return false; }
    if ((l.shapeMasks?.length ?? 0) >= MAX_MASKS) { this.ed.notice(`A layer can have up to ${MAX_MASKS} shape masks.`); return false; }
    const m = this.matrix(l);
    if (Math.abs(m[0] * m[3] - m[1] * m[2]) < 1e-10) { this.ed.notice('Restore the layer scale before drawing its mask.'); return false; }
    this.start(null);
    this.draft = { layer: l.id, path: { points: [], inH: [], outH: [] }, pulling: null, inverse: invert(m), startPt: [0, 0], zoom: 1, moved: false };
    this.ed.onChange();
    this.ed.redraw();
    return true;
  }

  /** Tap: a corner; press and drag: a smooth point; tap the first point: close. */
  private drawDown(pt: Vec2, zoom: number): boolean {
    const d = this.draft, l = d ? this.ed.layer(d.layer) : undefined;
    if (!d || !l || l.locked) return false;
    const first = d.path.points[0];
    if (first && d.path.points.length >= MIN_MASK_POINTS) {
      const q = apply(this.matrix(l), first);
      if (Math.hypot(q[0] - pt[0], q[1] - pt[1]) < (coarse() ? 22 : 12) / zoom) { this.finishDrawing(); return true; }
    }
    if (d.path.points.length >= MAX_MASK_POINTS) { this.ed.notice(`A mask can have up to ${MAX_MASK_POINTS} points. Tap the first point to close it.`); return true; }
    d.inverse = invert(this.matrix(l));
    d.path.points.push(apply(d.inverse, pt));
    d.path.inH.push([0, 0]);
    d.path.outH.push([0, 0]);
    d.pulling = d.path.points.length - 1;
    d.startPt = pt; d.zoom = zoom; d.moved = false;
    this.ed.onChange();
    this.ed.redraw();
    return true;
  }

  private drawMove(pt: Vec2): void {
    const d = this.draft;
    if (!d || d.pulling === null) return;
    if (!d.moved && Math.hypot(pt[0] - d.startPt[0], pt[1] - d.startPt[1]) * d.zoom < 4) return;
    d.moved = true;
    const p = d.path.points[d.pulling]!, local = apply(d.inverse, pt), out: Vec2 = [local[0] - p[0], local[1] - p[1]];
    d.path.outH[d.pulling] = out;
    d.path.inH[d.pulling] = [-out[0], -out[1]];
    this.ed.redraw();
  }

  /** Close the outline and add it as a mask (one Undo step), then edit it. */
  finishDrawing(): boolean {
    const d = this.draft;
    if (!d) return false;
    if (d.path.points.length < MIN_MASK_POINTS) { this.ed.notice(`A mask needs at least ${MIN_MASK_POINTS} points.`); return false; }
    const l = this.ed.layer(d.layer);
    this.draft = null;
    if (!l) { this.ed.onChange(); return false; }
    const mask = newShapeMask(d.path, nextMaskName(l.shapeMasks));
    const ok = this.ed.edit('Draw shape mask', c => {
      const x = c.layers.find(y => y.id === l.id);
      if (x && !x.locked && (x.shapeMasks?.length ?? 0) < MAX_MASKS) x.shapeMasks = [...(x.shapeMasks ?? []), mask];
    });
    if (ok) this.start(mask.id); else { this.ed.onChange(); this.ed.redraw(); }
    return ok;
  }

  /** Take back the last point drawn (the draft is not in the document, so this is not an Undo step). */
  removeLastPoint(): boolean {
    const d = this.draft;
    if (!d || !d.path.points.length) return false;
    d.path.points.pop(); d.path.inH.pop(); d.path.outH.pop(); d.pulling = null;
    this.ed.onChange();
    this.ed.redraw();
    return true;
  }

  // -------------------------------------------------------------------------------------------
  // Points on an existing mask

  /** Delete the selected point from the outline and every key (one Undo step; three points stay). */
  deleteSelectedPoint(): boolean {
    const t = this.target(), i = this.point;
    if (!t || i === null || t.layer.locked) return false;
    if (t.mask.path.value.points.length <= MIN_MASK_POINTS) { this.ed.notice(`A mask needs at least ${MIN_MASK_POINTS} points.`); return false; }
    const ok = this.change(t.layer.id, t.mask.id, 'Delete mask point', m => { m.path = deletePoint(m.path, i); });
    if (ok) { this.point = null; this.ed.onChange(); }
    return ok;
  }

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
  matrix(l: Layer): Mat { return this.onPage ? [1, 0, 0, 1, 0, 0] : this.ed.matrixOf(l); }

  /** The outline being edited at the playhead, in layer space. */
  outlineNow(l: Layer, m: ShapeMask): MaskPath { return pathAt(m.path, this.frame(l)); }

  /** Grab a handle, a point or the inside of the outline. False when nothing is there. */
  down(pt: Vec2, zoom: number, alt = false): boolean {
    if (this.draft) return this.drawDown(pt, zoom);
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
    if (!grab) {
      // on the edge: a new point there, in the outline and every key; the same drag moves it
      const edge = nearestEdge(path, (v) => apply(m, v), pt);
      if (edge.d < reach) {
        if (path.points.length >= MAX_MASK_POINTS) { this.ed.notice(`A mask can have up to ${MAX_MASK_POINTS} points.`); return true; }
        const before = structuredClone(this.ed.comp.layers);
        const live = t.layer.shapeMasks!.find(x => x.id === t.mask.id)!;
        live.path = insertPoint(live.path, edge.seg, edge.t);
        const index = edge.seg + 1;
        this.point = index;
        this.lastTap = { at: performance.now(), index };
        this.drag = { layer: t.layer.id, mask: t.mask.id, grab: { kind: 'point', index }, before, start: pathAt(live.path, this.frame(t.layer)), startLocal: local, inverse, alt, moved: false, startPt: pt, zoom, inserted: true, insertedPath: structuredClone(live.path) };
        this.ed.liveChanged();
        return true;
      }
    }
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
    if (this.draft) { this.drawMove(pt); return; }
    const d = this.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(pt[0] - d.startPt[0], pt[1] - d.startPt[1]) * d.zoom < 3) return;
    const before = d.before.find(l => l.id === d.layer), was = before?.shapeMasks?.find(x => x.id === d.mask);
    const live = this.ed.layer(d.layer), liveMask = live?.shapeMasks?.find(x => x.id === d.mask);
    if (!before || !was || !live || !liveMask) return;
    // a point added by this gesture: every key already has it
    const m = d.insertedPath ? { ...was, path: d.insertedPath } : was;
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
    if (this.draft) { this.draft.pulling = null; this.ed.redraw(); }
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (cancel || (!d.moved && !d.inserted)) {
      if (d.moved || d.inserted) { this.ed.comp.layers = d.before; if (d.inserted) this.point = null; this.ed.liveChanged(); }
      return;
    }
    const label = d.inserted ? 'Add mask point' : d.grab.kind === 'move' ? 'Move shape mask' : d.grab.kind === 'point' ? 'Move mask point' : 'Curve mask point';
    this.ed.commit(label, d.before);
  }

  private writePath(l: Layer, m: ShapeMask, next: MaskPath, label: string): void {
    this.change(l.id, m.id, label, (x, y) => { x.path = setPathAt(x.path, this.frame(y), next, this.ed.autoKey, this.ed.lastEase, this.ed.keyAtStart ? 0 : undefined); });
  }
}
