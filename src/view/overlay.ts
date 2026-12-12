import { keyFrames, pathPoints, valueAt, type Prop, type Vec2 } from '../core/anim';
import { pathHandle } from '../core/precision';
import { apply, cameraFrame } from '../core/comp';
import type { CompEditor } from '../compedit';
import type { Viewport } from './viewport';
import { isCorner, pathAt, tracePath } from '../core/shapemask';

const pathCache = new WeakMap<Prop<Vec2>, Vec2[]>();
function pathSamples(prop: Prop<Vec2>): Vec2[] {
  let points = pathCache.get(prop); if (points) return points; points = [];
  // key frames of either track when X and Y are split: valueAt plays each track's own timing
  const frames = keyFrames(prop);
  for (let i = 0; i < frames.length - 1; i++) { const a = frames[i]!, b = frames[i + 1]!, steps = Math.max(2, Math.min(24, Math.floor(2000 / frames.length))); for (let j = 0; j <= steps; j++) points.push(valueAt(prop, a + (b - a) * j / steps)); }
  pathCache.set(prop, points); return points;
}
const ACCENT = '#ff5a8a';

/**
 * Selection handles for the Motion workspace, drawn in screen pixels on top of the comp:
 * the selected layers' boxes, corner squares (scale), a round handle above the top edge (rotate)
 * and a cross at the anchor point. Nothing here is part of an export.
 */
export function drawMotionOverlay(g: CanvasRenderingContext2D, ed: CompEditor, view: Viewport, dpr: number, simple = false): void {
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scr = (p: [number, number]): [number, number] => {
    const q = view.docToScreen(p[0], p[1]);
    return [q.x, q.y];
  };
  // dim everything outside the frame (the "backstage": still there, not in the picture). Looking
  // through a camera box, the frame is its window (letterboxed in the page), not the page.
  const w = ed.comp.width;
  const h = ed.comp.height;
  const frameNow = ed.now;
  const looking = ed.lookingThrough();
  const f = looking?.win ? cameraFrame(ed.comp, looking, frameNow).map(p => scr(apply(ed.view(), p))) : [scr([0, 0]), scr([w, 0]), scr([w, h]), scr([0, h])];
  g.beginPath();
  g.rect(0, 0, g.canvas.width / dpr, g.canvas.height / dpr);
  g.moveTo(f[0]![0], f[0]![1]);
  for (let i = 1; i < 4; i++) g.lineTo(f[i]![0], f[i]![1]);
  g.closePath();
  g.fillStyle = 'rgba(29, 29, 34, 0.78)';
  g.fill('evenodd');
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.moveTo(f[0]![0], f[0]![1]);
  for (let i = 1; i < 4; i++) g.lineTo(f[i]![0], f[i]![1]);
  g.closePath();
  g.stroke();
  // camera boxes: their window on the page whenever you are not looking through them
  if (!ed.throughCamera && !simple) {
    g.save();
    g.font = '12px system-ui, sans-serif';
    for (const l of ed.comp.layers) {
      if (l.kind !== 'camera' || !l.win || !l.visible || ed.selected.includes(l.id)) continue;
      const live = frameNow >= l.in && (l.out === null || frameNow < l.out);
      const c = cameraFrame(ed.comp, l, frameNow).map(scr);
      g.setLineDash([6, 4]); g.lineWidth = 1.5; g.strokeStyle = live ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.35)';
      g.beginPath(); g.moveTo(c[0]![0], c[0]![1]); for (let i = 1; i < 4; i++) g.lineTo(c[i]![0], c[i]![1]); g.closePath(); g.stroke();
      g.setLineDash([]); g.fillStyle = g.strokeStyle; g.fillText(`${l.name} ${l.win.w}×${l.win.h}`, c[0]![0] + 4, c[0]![1] - 6);
    }
    g.restore();
  }
  g.lineWidth = 1.5;
  g.strokeStyle = '#60caff';
  for (const guide of ed.snapGuides) { const a = scr(apply(ed.view(), guide.axis === 'x' ? [guide.value, 0] : [0, guide.value])), b = scr(apply(ed.view(), guide.axis === 'x' ? [guide.value, h] : [w, guide.value])); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  g.strokeStyle = ACCENT;
  g.fillStyle = '#ffffff';
  for (const id of ed.selected) {
    if (simple && id !== ed.primary?.id) continue;
    const l = ed.layer(id);
    if (!l || !l.visible) continue;
    if (simple && ed.contentFrame(l) === null) continue;
    if (l.kind === 'camera' && ed.throughCamera) continue;
    if (l.kind === 'null' && l.parallax) continue;
    const c = ed.corners(l).map(scr);
    g.setLineDash(l.kind === 'camera' ? [6, 4] : []);
    g.beginPath();
    g.moveTo(c[0]![0], c[0]![1]);
    for (let i = 1; i < 4; i++) g.lineTo(c[i]![0], c[i]![1]);
    g.closePath();
    g.stroke();
    g.setLineDash([]);
    if (id !== ed.primary?.id) continue;
    // corner squares scale (not on nulls)
    if (l.kind !== 'null' && !ed.anchorEditing) {
      for (const p of c) {
        g.beginPath();
        g.rect(p![0] - 6, p![1] - 6, 12, 12);
        g.fill();
        g.stroke();
      }
    }
    if (simple) continue;
    if (!ed.anchorEditing) {
      // rotate handle
      const top: [number, number] = [(c[0]![0] + c[1]![0]) / 2, (c[0]![1] + c[1]![1]) / 2];
      const h = scr(ed.rotateHandle(l, view.zoom));
      g.beginPath();
      g.moveTo(top[0], top[1]);
      g.lineTo(h[0], h[1]);
      g.stroke();
      g.beginPath();
      g.arc(h[0], h[1], 8, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // anchor
    const a = scr(anchorStage(ed, l));
    if (ed.anchorEditing) {
      g.save(); g.strokeStyle = '#ffd24a'; g.fillStyle = '#26262d'; g.lineWidth = 2; g.beginPath(); g.arc(a[0], a[1], 12, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(a[0] - 18, a[1]); g.lineTo(a[0] + 18, a[1]); g.moveTo(a[0], a[1] - 18); g.lineTo(a[0], a[1] + 18); g.stroke(); g.fillStyle = '#ffd24a'; g.font = '12px system-ui'; g.fillText('Anchor', a[0] + 19, a[1] - 14); g.restore();
    }
    g.beginPath();
    g.moveTo(a[0] - 8, a[1]);
    g.lineTo(a[0] + 8, a[1]);
    g.moveTo(a[0], a[1] - 8);
    g.lineTo(a[0], a[1] + 8);
    g.stroke();
  }
  if (ed.pathStroke && ed.pathStroke.length > 1) {
    g.strokeStyle = '#60caff'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath();
    ed.pathStroke.forEach((v, i) => { const p = scr(v); if (i) g.lineTo(...p); else g.moveTo(...p); }); g.stroke(); g.setLineDash([]);
  }
  if (ed.pathEditing && !simple) {
    const layer = ed.primary, prop = layer?.transform.position;
    const keys = prop ? pathPoints(prop) : [];
    if (layer && prop && keys.length >= 2 && keys.length <= 1000) {
      const m = ed.pathMatrix(layer), point = (v: Vec2) => scr(apply(m, v)); g.strokeStyle = '#60caff'; g.lineWidth = 2; g.beginPath();
      pathSamples(prop).forEach((v, i) => { const p = point(v); if (i) g.lineTo(...p); else g.moveTo(...p); }); g.stroke();
      for (const [i, key] of keys.entries()) { const p = point(key.v), selected = key.f === ed.pathFrame; if (selected) for (const side of ['in', 'out'] as const) { if (side === 'in' && i === 0 || side === 'out' && i === keys.length - 1) continue; const h = pathHandle(prop, i, side), q = point([key.v[0] + h[0], key.v[1] + h[1]]); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); g.beginPath(); g.arc(q[0], q[1], 7, 0, Math.PI * 2); g.fillStyle = '#1d1d22'; g.fill(); g.stroke(); } g.beginPath(); g.rect(p[0] - 6, p[1] - 6, 12, 12); g.fillStyle = selected ? '#60caff' : '#fff'; g.fill(); g.stroke(); }
    }
  }
  if (!simple) drawMasks(g, ed, ed.primary, scr, ed.selected.length === 1);
  g.restore();
}

/** The selected layer's shape masks: thin outlines; the one being edited with its points and handles. */
function drawMasks(g: CanvasRenderingContext2D, ed: CompEditor, layer: CompEditor['primary'], scr: (p: [number, number]) => [number, number], outlines: boolean): void {
  if (layer && ed.masks.draft?.layer === layer.id) drawDraft(g, ed, layer, scr);
  if (!layer?.shapeMasks?.length || !outlines) return;
  const m = ed.masks.matrix(layer), f = ed.frameOf(layer), toScr = (v: Vec2) => scr(apply(m, v));
  // screen-space outline: map every curve control point (an affine map keeps Beziers Beziers)
  const screenPath = (p: ReturnType<typeof pathAt>) => ({ points: p.points.map(toScr), inH: p.inH.map((h, i) => { const a = toScr(p.points[i]!), b = toScr([p.points[i]![0] + h[0], p.points[i]![1] + h[1]]); return [b[0] - a[0], b[1] - a[1]] as Vec2; }), outH: p.outH.map((h, i) => { const a = toScr(p.points[i]!), b = toScr([p.points[i]![0] + h[0], p.points[i]![1] + h[1]]); return [b[0] - a[0], b[1] - a[1]] as Vec2; }) });
  for (const mask of layer.shapeMasks) {
    const editing = mask.id === ed.masks.editing, p = screenPath(pathAt(mask.path, f));
    g.save();
    g.lineWidth = editing ? 2 : 1.25;
    g.strokeStyle = editing ? '#ffd24a' : mask.visible ? 'rgba(255, 210, 74, 0.7)' : 'rgba(255,255,255,0.35)';
    if (!editing) g.setLineDash([6, 5]);
    g.beginPath(); tracePath(g, p); g.stroke();
    g.setLineDash([]);
    if (editing) {
      const sel = ed.masks.point;
      if (sel !== null && sel < p.points.length && !isCorner(p, sel)) {
        const at = p.points[sel]!;
        for (const h of [p.inH[sel]!, p.outH[sel]!]) {
          const q: Vec2 = [at[0] + h[0], at[1] + h[1]];
          g.beginPath(); g.moveTo(at[0], at[1]); g.lineTo(q[0], q[1]); g.stroke();
          g.beginPath(); g.arc(q[0], q[1], 6, 0, Math.PI * 2); g.fillStyle = '#1d1d22'; g.fill(); g.stroke();
        }
      }
      p.points.forEach((q, i) => {
        g.beginPath();
        if (isCorner(p, i)) g.rect(q[0] - 5.5, q[1] - 5.5, 11, 11); else g.arc(q[0], q[1], 6, 0, Math.PI * 2);
        g.fillStyle = i === sel ? '#ffd24a' : '#fff'; g.fill(); g.strokeStyle = '#1d1d22'; g.lineWidth = 1.5; g.stroke();
      });
    }
    g.restore();
  }
}

/** Draw: the masks of the layer you draw on, while they are being drawn or edited on the page. */
export function drawPageMasks(g: CanvasRenderingContext2D, ed: CompEditor, view: Viewport, dpr: number): void {
  if (!ed.masks.onPage || !ed.masks.active) return;
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scr = (p: [number, number]): [number, number] => { const q = view.docToScreen(p[0], p[1]); return [q.x, q.y]; };
  drawMasks(g, ed, ed.masks.subject(), scr, true);
  g.restore();
}

/** A mask being drawn with the pen: the open outline, its points, the pulled handles and the first point to close on. */
function drawDraft(g: CanvasRenderingContext2D, ed: CompEditor, layer: NonNullable<CompEditor['primary']>, scr: (p: [number, number]) => [number, number]): void {
  const d = ed.masks.draft!, m = ed.masks.matrix(layer), toScr = (v: Vec2) => scr(apply(m, v)), p = d.path, n = p.points.length;
  if (!n) return;
  g.save();
  g.lineWidth = 2; g.strokeStyle = '#ffd24a';
  g.beginPath();
  const a0 = toScr(p.points[0]!); g.moveTo(a0[0], a0[1]);
  for (let i = 1; i < n; i++) {
    const a = p.points[i - 1]!, b = p.points[i]!;
    const c1 = toScr([a[0] + p.outH[i - 1]![0], a[1] + p.outH[i - 1]![1]]), c2 = toScr([b[0] + p.inH[i]![0], b[1] + p.inH[i]![1]]), e = toScr(b);
    g.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
  }
  g.stroke();
  // the handles of the point being pulled out
  const k = d.pulling ?? n - 1, at = toScr(p.points[k]!);
  if (Math.hypot(...p.outH[k]!) > 1e-6) for (const h of [p.inH[k]!, p.outH[k]!]) {
    const q = toScr([p.points[k]![0] + h[0], p.points[k]![1] + h[1]]);
    g.beginPath(); g.moveTo(at[0], at[1]); g.lineTo(q[0], q[1]); g.stroke();
    g.beginPath(); g.arc(q[0], q[1], 5, 0, Math.PI * 2); g.fillStyle = '#1d1d22'; g.fill(); g.stroke();
  }
  p.points.forEach((v, i) => {
    const q = toScr(v);
    g.beginPath();
    if (Math.hypot(...p.outH[i]!) > 1e-6) g.arc(q[0], q[1], 6, 0, Math.PI * 2); else g.rect(q[0] - 5.5, q[1] - 5.5, 11, 11);
    g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#1d1d22'; g.lineWidth = 1.5; g.stroke();
  });
  // tap the first point to close: a ring around it once there are enough points
  if (n >= 3) { g.beginPath(); g.arc(a0[0], a0[1], 11, 0, Math.PI * 2); g.strokeStyle = '#ffd24a'; g.lineWidth = 2; g.stroke(); }
  g.restore();
}

function anchorStage(ed: CompEditor, l: NonNullable<ReturnType<CompEditor['layer']>>): [number, number] {
  const m = ed.matrixOf(l);
  const a = ed.valueNow(l, 'anchor') as [number, number];
  return [m[0] * a[0] + m[2] * a[1] + m[4], m[1] * a[0] + m[3] * a[1] + m[5]];
}
