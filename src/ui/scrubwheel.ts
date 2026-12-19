import type { App } from '../app';
import { isPaintingWorkspace } from '../core/workspace';
import { angleOf, turnBetween, wheelSteps, DEG_PER_FRAME } from '../core/scrubwheel';
import { el } from './dom';

/**
 * Scrub wheel (View → Scrub wheel): a dial in the canvas corner. Turn it clockwise to step forwards
 * one frame per notch, anticlockwise to step back; it wraps round the shot like the arrow keys.
 * Tap the middle to play or pause. Arrow keys step it from the keyboard (Shift = 10 frames).
 * View-only: nothing it does goes into History.
 */
export class ScrubWheelUI {
  private readonly root = el('div', { class: 'scrub-wheel', role: 'slider', tabindex: '0', 'aria-label': 'Scrub wheel: turn to step through frames', 'aria-valuemin': '1', hidden: '' });
  private readonly dial = el('div', { class: 'scrub-wheel-dial', 'aria-hidden': 'true' });
  private readonly readout = el('button', { type: 'button', class: 'scrub-wheel-mid', title: 'Play or pause', tabindex: '-1' });
  private turn: { id: number; cx: number; cy: number; last: number; carry: number; spin: number; moved: boolean } | null = null;
  private spin = 0;

  constructor(private readonly app: App, stage: HTMLElement) {
    for (let i = 0; i < 360 / DEG_PER_FRAME; i++) {
      const notch = el('span', { class: `scrub-wheel-notch${i % 6 ? '' : ' major'}` });
      notch.style.transform = `rotate(${i * DEG_PER_FRAME}deg)`;
      this.dial.append(notch);
    }
    this.root.append(this.dial, this.readout);
    stage.append(this.root);
    this.readout.addEventListener('click', () => { if (!this.turn?.moved) app.togglePlay(); });
    this.root.addEventListener('pointerdown', (e) => this.down(e));
    this.root.addEventListener('pointermove', (e) => this.move(e));
    this.root.addEventListener('pointerup', (e) => this.up(e));
    this.root.addEventListener('pointercancel', (e) => this.up(e));
    this.root.addEventListener('keydown', (e) => {
      const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
      if (!by) return;
      e.preventDefault(); e.stopPropagation();
      this.step(by * (e.shiftKey ? 10 : 1));
    });
    this.update();
  }

  private step(frames: number): void {
    if (!frames) return;
    if (this.app.playing) this.app.togglePlay();
    this.spin += frames * DEG_PER_FRAME;
    this.app.setFrame(this.app.frame + frames);
    this.update();
  }

  private down(e: PointerEvent): void {
    if (e.button !== 0) return;
    const r = this.root.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // the middle is the play button; only the ring turns
    if (Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * 0.28) return;
    e.preventDefault();
    try { this.root.setPointerCapture(e.pointerId); } catch { /* stale pointer */ }
    this.turn = { id: e.pointerId, cx, cy, last: angleOf(cx, cy, e.clientX, e.clientY), carry: 0, spin: this.spin, moved: false };
    this.app.beginScrub();
    this.root.classList.add('turning');
  }

  private move(e: PointerEvent): void {
    const t = this.turn;
    if (!t || e.pointerId !== t.id) return;
    const a = angleOf(t.cx, t.cy, e.clientX, e.clientY), turn = turnBetween(t.last, a);
    t.last = a;
    const r = wheelSteps(t.carry, turn);
    t.carry = r.carry;
    if (r.frames) { t.moved = true; this.spin += r.frames * DEG_PER_FRAME; this.app.setFrame(this.app.frame + r.frames); }
    this.dial.style.transform = `rotate(${this.spin + t.carry}deg)`;
    this.update();
  }

  private up(e: PointerEvent): void {
    const t = this.turn;
    if (!t || e.pointerId !== t.id) return;
    this.turn = null;
    this.root.classList.remove('turning');
    this.app.endScrub();
    this.update();
  }

  /** Show or hide with the View option, and keep the frame readout current. */
  update(): void {
    const a = this.app, on = a.canvasView.scrubWheel && isPaintingWorkspace(a.workspace) && !a.arrangingAssets;
    this.root.hidden = !on;
    if (!on) return;
    const end = a.compEnd;
    this.readout.textContent = String(a.frame + 1);
    this.readout.setAttribute('aria-label', a.playing ? 'Pause' : 'Play');
    this.root.setAttribute('aria-valuemax', String(end));
    this.root.setAttribute('aria-valuenow', String(a.frame + 1));
    this.root.setAttribute('aria-valuetext', `Frame ${a.frame + 1} of ${end}`);
    if (!this.turn) this.dial.style.transform = `rotate(${this.spin}deg)`;
  }
}
