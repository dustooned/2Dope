import type { App } from '../app';
import { MAX_FEATHER } from '../fill/feather';
import { el } from './dom';
import { decorate } from './icons';

/**
 * Feather: a small slider under the Select row. Sliding softens the selection's edge live;
 * Done keeps it, Reset makes the edge hard again. Fill, Delete, Copy, Cut and moving then fade
 * at the edge.
 */
export class FeatherPop {
  private root = el('div', { class: 'feather-pop', role: 'dialog', 'aria-label': 'Feather the selection' });
  private slider = el('input', { type: 'range', min: '0', max: String(MAX_FEATHER), step: '1', 'aria-label': 'Feather amount in pixels' });
  private out = el('output', { class: 'feather-value' });
  private frame = 0;

  constructor(private app: App, private stage: HTMLElement) {
    const label = el('label', { class: 'feather-label' }, 'Feather');
    label.append(this.slider, this.out);
    const reset = el('button', { type: 'button', class: 'bub-chip icon', title: 'Hard edge again' }, 'Hard edge');
    decorate(reset, 'reset');
    const done = el('button', { type: 'button', class: 'bub-chip icon', title: 'Keep this edge' }, 'Done');
    decorate(done, 'check');
    reset.onclick = () => { this.slider.value = '0'; this.apply(); };
    done.onclick = () => this.close();
    this.slider.oninput = () => {
      this.out.value = `${this.slider.value} px`;
      if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.apply(); });
    };
    this.root.append(label, reset, done);
    this.root.hidden = true;
    this.root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter') this.close(); });
    stage.append(this.root);
    const tool = app.onToolChange;
    app.onToolChange = () => { tool(); if (!this.root.hidden && !app.spatialSelection) this.close(); };
  }

  private apply(): void { this.app.featherSelection(Number(this.slider.value)); }

  show(): void {
    if (!this.app.spatialSelection) return;
    this.slider.value = String(this.app.selectionFeather);
    this.out.value = `${this.slider.value} px`;
    // just under the Select row (it can wrap onto two lines), never over it
    const row = this.stage.querySelector<HTMLElement>('.bub-ctx'), s = this.stage.getBoundingClientRect();
    const below = row?.offsetParent ? row.getBoundingClientRect().bottom - s.top + 8 : 72;
    this.root.style.top = `${Math.round(below)}px`;
    this.root.hidden = false;
    this.slider.focus({ preventScroll: true });
  }

  close(): void {
    if (this.frame) { cancelAnimationFrame(this.frame); this.frame = 0; this.apply(); }
    this.root.hidden = true;
  }
}
