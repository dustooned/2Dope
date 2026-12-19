import type { App } from '../app';
import { readPoints, snapTo, stepPoint, togglePoint } from '../core/sliderpoints';

const POINTS_KEY = '2dope.slider.points';
/** How long a still finger or pen saves a point (ms). */
const HOLD_MS = 500;
/** Slider travel (0–1) within which a drag snaps to a point, and a tap or hold counts as on it. */
const SNAP_T = 0.02, TAP_T = 0.04;
type Kind = 'size' | 'opacity';

const MAX_SIZE = 500;

/** Brush size ↔ slider position: squared, so small sizes get most of the travel. */
export const sizeToT = (size: number) => Math.sqrt(Math.max(0, Math.min(1, (size - 1) / (MAX_SIZE - 1))));
export const tToSize = (t: number) => Math.round(1 + (MAX_SIZE - 1) * Math.max(0, Math.min(1, t)) ** 2);

/**
 * The floating sidebar on the canvas: brush size on top, opacity below,
 * then undo and redo. Sliders work by touch: touch anywhere to jump there, drag up or down to
 * change. Dragging sideways first slows the slider to a quarter for fine steps. Arrow keys work
 * when focused.
 */
export class Sidebar {
  private readonly size: HTMLElement;
  private readonly opacity: HTMLElement;
  /** Saved points per slider, in px and %, kept on this device. */
  private points: Record<Kind, number[]> = { size: [], opacity: [] };

  constructor(
    private readonly app: App,
    root: HTMLElement,
  ) {
    this.size = root.querySelector<HTMLElement>('[data-slider="size"]')!;
    this.opacity = root.querySelector<HTMLElement>('[data-slider="opacity"]')!;
    try {
      const raw = JSON.parse(localStorage.getItem(POINTS_KEY) ?? '{}') as Partial<Record<Kind, unknown>>;
      this.points = { size: readPoints(raw?.size, 1, MAX_SIZE), opacity: readPoints(raw?.opacity, 0, 100) };
    } catch { /* none saved, or no storage */ }
    this.bind(
      this.size,
      (t) => {
        app.brush.size = tToSize(t);
        app.brushChanged();
      },
      () => sizeToT(app.brush.size),
      () => app.brush.size,
      n => { app.brush.size = Math.max(1, Math.min(MAX_SIZE, n)); app.brushChanged(); },
      1, MAX_SIZE, 1,
      'size', sizeToT, tToSize, (n) => `${n} px`,
    );
    this.bind(
      this.opacity,
      (t) => {
        app.brush.opacity = Math.max(0, Math.round(t * 100) / 100);
        app.brushChanged();
      },
      () => app.brush.opacity,
      () => Math.round(app.brush.opacity * 100),
      n => { app.brush.opacity = Math.max(0, Math.min(100, n)) / 100; app.brushChanged(); },
      0, 100, 1,
      'opacity', (n) => n / 100, (t) => Math.round(Math.max(0, Math.min(1, t)) * 100), (n) => `${n}%`,
    );
    this.update();
    // The stage can shrink when the timeline or Audio lane grows, independently of the window.
    const stage = root.parentElement;
    const fit = () => {
      if (!stage) return;
      const style = getComputedStyle(root);
      const top = Number.parseFloat(style.getPropertyValue('--sidebar-top')) || 8;
      const bottom = Number.parseFloat(style.getPropertyValue('--sidebar-bottom')) || 0;
      root.classList.toggle('compact', stage.clientHeight - top - bottom - 10 < 300);
    };
    const observer = new ResizeObserver(fit);
    if (stage) {
      observer.observe(stage);
      new MutationObserver(fit).observe(stage, { attributes: true, attributeFilter: ['style'] });
    }
    observer.observe(root);
  }

  private bind(el: HTMLElement, set: (t: number) => void, get: () => number, value: () => number, setValue: (n: number) => void, min: number, max: number, step: number,
    kind: Kind, toT: (n: number) => number, fromT: (t: number) => number, say: (n: number) => string): void {
    /** A distance on the slider (in travel) as a distance in its own units, at `t`. */
    const span = (t: number, d: number) => Math.max(1, Math.abs(fromT(Math.min(1, t + d)) - fromT(t)));
    /** Hold on the slider (or P): save this value, or remove the point already here. */
    const keep = (v: number, t: number) => {
      const r = togglePoint(this.points[kind], v, span(t, TAP_T));
      if (r.change === 'full') { this.app.onNotice?.(`${kind === 'size' ? 'Size' : 'Opacity'} keeps up to 4 points. Hold on one to remove it first.`); return; }
      this.points[kind] = r.points;
      try { localStorage.setItem(POINTS_KEY, JSON.stringify(this.points)); } catch { /* kept until reload */ }
      this.app.onNotice?.(r.change === 'added' ? `Saved ${say(v)} on the ${kind} slider. Tap its mark to come back to it.` : `Removed the ${say(fromT(t))} point.`);
      navigator.vibrate?.(10);
      this.update();
    };
    el.setAttribute('aria-orientation', 'vertical');
    el.setAttribute('aria-valuemin', String(min));
    el.setAttribute('aria-valuemax', String(max));
    el.setAttribute('data-own-keys', '');
    const label = document.createElement('span'); label.className = 'vlabel'; label.setAttribute('aria-hidden', 'true');
    label.textContent = el.dataset.slider === 'size' ? 'Size' : 'Opacity'; el.append(label);
    let drag: { id: number; y0: number; x0: number; t0: number; fine: boolean; moved: boolean; held: boolean } | null = null;
    let hold = 0;
    const stop = () => {
      const id = drag?.id;
      clearTimeout(hold);
      drag = null; el.classList.remove('active');
      if (id !== undefined && el.hasPointerCapture(id)) el.releasePointerCapture(id);
    };
    const tAt = (clientY: number) => {
      const r = el.getBoundingClientRect();
      return Math.max(0, Math.min(1, 1 - (clientY - r.top) / r.height));
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || drag) return;
      e.preventDefault();
      e.stopPropagation();
      el.focus({ preventScroll: true });
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // capture can fail for stale pointers
      }
      drag = { id: e.pointerId, y0: e.clientY, x0: e.clientX, t0: get(), fine: false, moved: false, held: false };
      el.classList.add('active');
      // holding still saves (or removes) a point where the finger is
      const y = e.clientY;
      clearTimeout(hold);
      hold = window.setTimeout(() => {
        if (!drag || drag.moved || drag.fine) return;
        drag.held = true;
        const t = tAt(y), on = snapTo(this.points[kind].map(toT), t, TAP_T);
        if (on === null) set(t);
        keep(on === null ? value() : fromT(on), on ?? t);
      }, HOLD_MS);
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = Math.abs(e.clientX - drag.x0);
      const dy = e.clientY - drag.y0;
      // slide sideways first for fine control (a quarter of the speed)
      if (!drag.moved && dx > 24 && Math.abs(dy) < 8) drag.fine = true;
      if (Math.abs(dy) > 3) drag.moved = true;
      if (drag.moved || drag.fine) clearTimeout(hold);
      if (!drag.moved || drag.held) return;
      const r = el.getBoundingClientRect();
      const t = Math.max(0, Math.min(1, drag.fine ? drag.t0 - (dy / r.height) * 0.25 : tAt(e.clientY)));
      // a normal drag snaps to a saved point as it passes; a fine drag does not
      const near = drag.fine ? null : snapTo(this.points[kind], fromT(t), span(t, SNAP_T));
      if (near !== null) setValue(near); else set(t);
      this.update();
    });
    const end = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      // a tap jumps to where it touched, or exactly onto a point it touched
      if (!drag.moved && !drag.held) {
        const t = tAt(e.clientY), on = snapTo(this.points[kind].map(toT), t, TAP_T);
        if (on !== null) setValue(fromT(on)); else set(t);
      }
      stop();
      this.update();
    };
    el.addEventListener('pointerup', end);
    const cancel = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return;
      stop();
    };
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('lostpointercapture', cancel);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    el.addEventListener('keydown', (e) => {
      const delta = step * (e.shiftKey ? 10 : 1);
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') setValue(value() + delta);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') setValue(value() - delta);
      else if (e.key === 'Home') setValue(min);
      else if (e.key === 'End') setValue(max);
      else if (e.key === 'p' || e.key === 'P') { keep(value(), toT(value())); e.preventDefault(); return; }
      else if (e.key === 'PageUp' || e.key === 'PageDown') {
        const next = stepPoint(this.points[kind], value(), e.key === 'PageUp' ? 1 : -1);
        if (next === null) { e.preventDefault(); return; }
        setValue(next);
      }
      else if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault(); stop(); this.app.focusCanvas(); return;
      }
      else return;
      e.preventDefault();
      this.update();
    });
  }

  /** Show the brush's current size and opacity. */
  update(): void {
    const b = this.app.brush;
    const show = (el: HTMLElement, t: number, n: number, text: string, points: number[], toT: (n: number) => number) => {
      (el.querySelector('.vfill') as HTMLElement).style.height = `${Math.round(t * 100)}%`;
      (el.querySelector('.vval') as HTMLElement).textContent = text;
      el.setAttribute('aria-valuenow', String(n));
      el.setAttribute('aria-valuetext', points.includes(n) ? `${text}, a saved point` : text);
      // the marks: one tick per saved point
      const sig = points.join(',');
      if (el.dataset.points !== sig) {
        el.dataset.points = sig;
        el.querySelectorAll('.vpoint').forEach((m) => m.remove());
        for (const p of points) {
          const m = document.createElement('span');
          m.className = 'vpoint'; m.setAttribute('aria-hidden', 'true'); m.style.bottom = `${(toT(p) * 100).toFixed(2)}%`;
          el.append(m);
        }
      }
    };
    show(this.size, sizeToT(b.size), Math.round(b.size), `${Math.round(b.size)} px`, this.points.size, sizeToT);
    show(this.opacity, b.opacity, Math.round(b.opacity * 100), `${Math.round(b.opacity * 100)}%`, this.points.opacity, (n) => n / 100);
  }
}
