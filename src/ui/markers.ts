import type { App } from '../app';
import { MARKER_NAME, markerAt } from '../core/markers';
import { decorate, setLabel } from './icons';
import { el } from './dom';

/** The same Marker button sits beside Range in Flipbook, Clips/Timing and Motion. */
export class MarkerControl {
  readonly button = el('button', { type: 'button', class: 'marker-button', 'aria-haspopup': 'dialog' }, 'Marker');
  private open = false;

  constructor(private readonly app: App) {
    decorate(this.button, 'marker');
    this.button.addEventListener('click', () => this.show());
    this.update();
  }

  update(): void {
    const app = this.app, here = markerAt(app.project.comp.markers, app.frame);
    setLabel(this.button, 'Marker');
    this.button.title = here ? `Marker here: ${here.name}. Rename, delete or jump to another.` : 'Name this frame with a marker, or jump to one';
    // starts with the visible word "Marker" (WCAG 2.5.3)
    this.button.setAttribute('aria-label', here ? `Marker list. This frame: ${here.name}` : 'Marker list');
    this.button.dataset.active = String(!!here);
    this.button.disabled = app.strokeActive;
  }

  private show(): void {
    const app = this.app;
    if (app.strokeActive || this.open) return;
    if (app.playing) app.togglePlay();
    const comp = app.project.comp, frame = app.frame, here = markerAt(comp.markers, frame);
    this.open = true;
    const dialog = el('dialog', { class: 'small marker-dialog', 'aria-label': 'Markers' });
    const form = el('form'), body = el('div', { class: 'dbody' }), foot = el('div', { class: 'vfoot' });
    const field = el('label', { class: 'marker-field' }, `Name for frame ${frame + 1}`);
    const name = el('input', { type: 'text', maxlength: String(MARKER_NAME), placeholder: 'Jump starts here', autocomplete: 'off' });
    name.value = here?.name ?? '';
    field.append(name);
    const close = () => {
      this.open = false;
      if (dialog.open) dialog.close();
      dialog.remove();
      if (this.button.isConnected && this.button.getClientRects().length) this.button.focus({ preventScroll: true });
      else app.focusCanvas();
    };
    const same = () => app.project.comp === comp;
    body.append(el('p', {}, 'Markers are notes for you on the timeline. They never show in the picture or in exports.'), field);
    const others = comp.markers ?? [];
    if (others.length) {
      const list = el('ul', { class: 'marker-list', 'aria-label': 'Jump to a marker' });
      for (const m of others) {
        const go = el('button', { type: 'button' }, `Frame ${m.frame + 1} · ${m.name}`);
        if (m.frame === frame) go.setAttribute('aria-current', 'true');
        go.addEventListener('click', () => { if (same()) app.setFrame(m.frame); close(); });
        const item = el('li');
        item.append(go);
        list.append(item);
      }
      body.append(list);
    }
    if (here) {
      const remove = el('button', { type: 'button' }, 'Delete marker');
      remove.addEventListener('click', () => { if (same()) app.setMarker(frame, null); close(); });
      foot.append(remove);
    }
    const cancel = el('button', { type: 'button' }, 'Close');
    cancel.addEventListener('click', close);
    foot.append(cancel, el('button', { type: 'submit', class: 'primary' }, here ? 'Save name' : 'Add marker'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!same() || app.setMarker(frame, name.value)) close();
    });
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dialog.addEventListener('close', () => { if (this.open) close(); });
    // typing a name must not reach the canvas shortcuts
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
    dialog.addEventListener('keyup', (e) => e.stopPropagation());
    form.append(body, foot);
    dialog.append(el('h2', {}, 'Markers'), form);
    document.body.append(dialog);
    dialog.showModal();
    name.focus();
    name.select();
  }
}

/** Flags on a timeline ruler. They take no touches, so scrubbing and ruler gestures are unchanged. */
export function markMarkers(app: App, parent: HTMLElement, cell: number, origin = 0, offset = 0): void {
  let box = parent.querySelector<HTMLElement>(':scope > .marker-flags');
  const list = app.project.comp.markers;
  if (!list?.length) { box?.remove(); return; }
  const sig = `${cell}|${origin}|${offset}|${list.map((m) => `${m.frame}:${m.name}`).join('\u0001')}`;
  if (box?.dataset.sig === sig) return;
  if (!box) { box = el('div', { class: 'marker-flags', 'aria-hidden': 'true' }); parent.append(box); }
  box.dataset.sig = sig;
  box.replaceChildren(...list.filter((m) => m.frame >= origin).map((m) => {
    const flag = el('span', { class: 'marker-flag' }, m.name);
    flag.style.left = `${offset + (m.frame - origin) * cell}px`;
    return flag;
  }));
}
