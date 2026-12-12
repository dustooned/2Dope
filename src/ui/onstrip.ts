/**
 * The small strip in the stage corner naming settings that are not at their usual value (Onion
 * skin off, Ripple off, Auto-key, Finger paints, Symmetry, the layer's Alpha Lock or Clipping mask),
 * so a student who changed one and "nothing works" can see why. Tapping an item puts it back, with
 * the same sentence the switch itself gives. Not a live region: the sentences already announce.
 */
import type { App } from '../app';
import { onStates, type OnState } from '../core/onstates';
import { el } from './dom';

export class OnStrip {
  readonly root = el('div', { class: 'onstrip', role: 'group', 'aria-label': 'Settings changed from usual', hidden: '' });
  private sig = '';

  constructor(private readonly app: App, private readonly stage: HTMLElement) {
    stage.append(this.root);
    new ResizeObserver(() => this.place()).observe(stage);
  }

  /**
   * Bottom-left of the stage, unless the frame controls under the canvas reach that corner (a phone,
   * an upright tablet): then one scrolling row just above them.
   */
  private place(): void {
    if (this.root.hidden) return;
    this.root.classList.remove('above');
    this.root.style.removeProperty('bottom');
    this.root.style.removeProperty('left');
    // the brush rail (size, opacity, undo, redo) can reach the bottom-left corner on short screens
    const rail = this.stage.querySelector<HTMLElement>('.sidebar');
    if (rail?.getClientRects().length && getComputedStyle(rail).display !== 'none') {
      const s0 = this.stage.getBoundingClientRect(), rr = rail.getBoundingClientRect(), me = this.root.getBoundingClientRect();
      if (rr.bottom > me.top - 4 && rr.left < me.right && rr.right > me.left) this.root.style.left = `${Math.round(rr.right - s0.left + 8)}px`;
    }
    const ov = this.stage.querySelector<HTMLElement>('.canvas-overview');
    if (!ov?.getClientRects().length) return;
    const s = this.stage.getBoundingClientRect(), o = ov.getBoundingClientRect(), r = this.root.getBoundingClientRect();
    if (o.left >= r.right + 4 || o.top >= r.bottom + 4) return;
    this.root.classList.add('above');
    this.root.style.bottom = `${Math.max(8, s.bottom - o.top + 8)}px`;
  }

  private states(): OnState[] {
    const a = this.app, l = a.project.layer;
    const drawings = l.kind === 'drawings';
    return onStates({
      workspace: a.workspace,
      onion: a.onion.enabled,
      ripple: a.ripple,
      autoKey: a.editor.autoKey,
      fingerPaint: a.fingerPaint,
      symmetry: a.symmetry,
      alphaLock: drawings && l.alphaLock === true,
      clip: drawings && l.clip === true,
    });
  }

  /** Put one back to its usual value (one Undo step for a layer's switch). */
  private reset(s: OnState): void {
    const a = this.app;
    switch (s.id) {
      case 'onion': a.toggleOnion(); break;
      case 'ripple': a.setRipple(true); break;
      case 'autokey': a.setAutoKey(false); break;
      case 'finger': a.setFingerPaint(false); break;
      case 'symmetry': a.setSymmetry('off'); break;
      case 'alphalock':
      case 'clip': {
        const key = s.id === 'clip' ? 'clip' : 'alphaLock', id = a.project.layer.id;
        a.editor.edit(s.id === 'clip' ? 'Clipping mask off' : 'Alpha Lock off', (c) => { const x = c.layers.find((y) => y.id === id); if (x && x.kind === 'drawings') delete x[key]; });
        a.announceLayerFlag(key, false);
        break;
      }
    }
    this.update();
  }

  update(): void {
    const list = this.states();
    const sig = list.map((s) => s.id + s.label).join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    this.root.hidden = !list.length;
    this.root.replaceChildren(...list.map((s) => {
      const b = el('button', { type: 'button', class: 'onstrip-item', 'data-state': s.id, title: `${s.reset}`, 'aria-label': `${s.label}. ${s.reset}` });
      b.append(el('span', {}, s.label), el('span', { class: 'onstrip-x', 'aria-hidden': 'true' }, '×'));
      b.addEventListener('click', () => this.reset(s));
      return b;
    }));
    this.place();
  }
}
