import type { App } from '../app';
import { BEAT, BPM_MAX, BPM_MIN, HIT, MARKER_NAME, MAX_MARKERS, beatFrames, markerAt, nextHitName, withBeats, withoutMatching, type Marker } from '../core/markers';
import { decorate, setLabel } from './icons';
import { el } from './dom';

/** The same Marker button sits beside Range in Flipbook, Clips/Timing and Motion. */
export class MarkerControl {
  readonly button = el('button', { type: 'button', class: 'marker-button', 'aria-haspopup': 'dialog' }, 'Marker');
  private open = false;

  constructor(private readonly app: App) {
    decorate(this.button, 'marker');
    // while playing it is the Hit button: tap along with the sound without stopping
    this.button.addEventListener('click', () => { if (this.app.playing) tapHit(this.app); else this.show(); });
    this.update();
  }

  update(): void {
    const app = this.app, here = markerAt(app.project.comp.markers, app.frame);
    if (app.playing) {
      setLabel(this.button, 'Hit');
      this.button.title = 'Tap on each hit you hear: marks this frame without stopping';
      this.button.setAttribute('aria-label', 'Hit: mark this frame');
      this.button.dataset.hit = 'true';
    } else {
      setLabel(this.button, 'Marker');
      this.button.title = here ? `Marker here: ${here.name}. Rename, delete or jump to another.` : 'Name this frame with a marker, add a beat grid, or jump to a marker';
      // starts with the visible word "Marker" (WCAG 2.5.3)
      this.button.setAttribute('aria-label', here ? `Marker list. This frame: ${here.name}` : 'Marker list');
      delete this.button.dataset.hit;
    }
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
    body.append(this.beats(close, same));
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

  /** Hits and beats: tap along while playing, or lay a beat grid from the tempo. */
  private beats(close: () => void, same: () => boolean): HTMLElement {
    const app = this.app, comp = app.project.comp, list = comp.markers ?? [];
    const box = el('details', { class: 'marker-beats' });
    box.open = list.some((m) => HIT.test(m.name) || BEAT.test(m.name));
    box.append(el('summary', {}, 'Hits and beats'));
    box.append(el('p', { class: 'menu-note' }, 'Timing to sound: press Play, then tap this button (it reads Hit while playing) on each hit you hear. Or lay a beat grid from the tempo in beats per minute (BPM).'));
    const fields = el('div', { class: 'marker-beat-fields' });
    const bpmField = el('label', { class: 'marker-field' }, 'Tempo (BPM)');
    const bpm = el('input', { type: 'number', min: String(BPM_MIN), max: String(BPM_MAX), step: '1', value: String(lastBpm()), 'aria-label': 'Tempo in beats per minute' });
    bpmField.append(bpm);
    const startField = el('label', { class: 'marker-field' }, 'First beat on frame');
    const start = el('input', { type: 'number', min: '1', max: String(Math.max(1, app.compEnd)), step: '1', value: '1', 'aria-label': 'First beat on frame' });
    startField.append(start);
    fields.append(bpmField, startField);
    // Enter in a grid field adds the grid, not a marker named by the field above
    for (const input of [bpm, start]) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add.click(); } });
    const add = el('button', { type: 'button' }, 'Add beat grid');
    add.addEventListener('click', () => {
      if (!bpm.validity.valid || !start.validity.valid || !same()) return;
      const tempo = bpm.valueAsNumber, first = start.valueAsNumber - 1;
      saveBpm(tempo);
      const grid = withBeats(comp.markers, beatFrames(comp.fps, tempo, first, app.compEnd));
      setMarkerList(app, grid.list, 'Add beat grid');
      const frames = (comp.fps * 60 / tempo).toFixed(1).replace(/\.0$/, '');
      app.onNotice?.(`${grid.added} beat marker${grid.added === 1 ? '' : 's'}, one every ${frames} frames.${grid.skipped ? ` ${grid.skipped} skipped: their frame already has a marker${comp.markers && comp.markers.length >= MAX_MARKERS ? ' or the shot is full' : ''}.` : ''}`);
      close();
    });
    const actions = el('div', { class: 'marker-beat-actions' });
    actions.append(add);
    const clear = (re: RegExp, label: string, what: string) => {
      if (!list.some((m) => re.test(m.name))) return;
      const b = el('button', { type: 'button' }, label);
      b.addEventListener('click', () => { if (same()) { setMarkerList(app, withoutMatching(comp.markers, re), label); app.onNotice?.(`${what} removed. Undo brings them back.`); } close(); });
      actions.append(b);
    };
    clear(BEAT, 'Remove beat grid', 'Beat markers');
    clear(HIT, 'Remove hits', 'Hit markers');
    box.append(fields, actions);
    return box;
  }
}

const BPM_KEY = '2dope.marker.bpm';
const lastBpm = (): number => { try { const v = Number(localStorage.getItem(BPM_KEY)); return v >= BPM_MIN && v <= BPM_MAX ? Math.round(v) : 120; } catch { return 120; } };
const saveBpm = (v: number): void => { try { localStorage.setItem(BPM_KEY, String(v)); } catch { /* optional */ } };

/** Replace the comp's markers in one Undo step. */
function setMarkerList(app: App, after: readonly Marker[], label: string): void {
  const project = app.project, compId = project.comp.id, before = project.comp.markers ?? [];
  const write = (list: readonly Marker[]) => {
    // comp-level undo can replace the object, so find it by id each time
    const c = project.comps.get(compId);
    if (!c) return;
    if (list.length) c.markers = list.map((m) => ({ ...m })); else delete c.markers;
    app.onFrameChange(); app.onDocChanged();
  };
  app.history.push({ label, do: () => write(after), undo: () => write(before) }, false);
}

/** Mark the frame playing now as the next hit. A frame that already has a marker keeps it. */
export function tapHit(app: App): boolean {
  if (app.strokeActive) return false;
  const frame = app.frame, list = app.project.comp.markers;
  if (markerAt(list, frame)) return false;
  return app.setMarker(frame, nextHitName(list));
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
    // a beat is a slim tick (a grid would bury its own names); a hit gets its own colour
    const flag = el('span', { class: `marker-flag${BEAT.test(m.name) ? ' marker-beat' : HIT.test(m.name) ? ' marker-hit' : ''}` }, BEAT.test(m.name) ? '' : m.name);
    flag.style.left = `${offset + (m.frame - origin) * cell}px`;
    return flag;
  }));
}
