import type { App } from '../app';
import { isAnimated, setKey, staticProp, type Vec2 } from '../core/anim';
import { aspectOf, BOX_ASPECTS, BOX_DELIVERIES, boxReadout, lockWindow, resizeWindow, type BoxAspect } from '../core/camerabox';
import { cameraLayer, deliverySize, MAX_WINDOW, readWindow, type CameraLayer, type CameraWindow, type Layer } from '../core/comp';
import { unionBoxes } from '../core/layout';
import { elText as el } from './dom';
import { openModal } from './modal';

/**
 * Camera box: give a camera a window of its own (the size it delivers) inside a bigger page.
 * Numbers in, one Undo step on Apply. The rectangle on the canvas is the other editor for it.
 */
export class CameraBoxUI {
  private cleanup: (() => void) | null = null;
  close(): void { this.cleanup?.(); this.cleanup = null; }
  constructor(private app: App) {}

  show(): void {
    const app = this.app, ed = app.editor;
    if (app.strokeActive || app.transforming || app.adjusting) { app.onNotice?.('Finish the current edit first.'); return; }
    if (app.playing) app.togglePlay();
    this.close();
    const project = app.project, comp = project.comp, opener = document.activeElement as HTMLElement;
    const page = { width: comp.width, height: comp.height };
    const cameras = () => comp.layers.filter((l): l is CameraLayer => l.kind === 'camera');
    const form = el('div'); form.className = 'creation-fields';
    const field = (name: string, input: HTMLElement) => { const label = el('label', name); input.setAttribute('aria-label', name); label.append(input); form.append(label); return label; };
    const camera = el('select');
    camera.append(new Option('New camera', 'new'));
    for (const l of cameras()) camera.append(new Option(`${l.name}${l.win ? ` · ${l.win.w}×${l.win.h}` : ''}${l.locked ? ' · Locked' : ''}`, l.id));
    camera.value = ed.primary?.kind === 'camera' ? ed.primary.id : cameras()[0]?.id ?? 'new';
    field('Camera', camera);
    const shape = el('select');
    for (const a of BOX_ASPECTS) shape.append(new Option(a.label, a.id));
    field('Shape', shape);
    const width = el('input'), height = el('input');
    for (const n of [width, height]) { n.type = 'number'; n.min = '1'; n.max = String(MAX_WINDOW); n.step = '1'; n.inputMode = 'numeric'; }
    field('Window width (px)', width); field('Window height (px)', height);
    const presets = el('div'); presets.className = 'camerabox-presets'; presets.setAttribute('role', 'group'); presets.setAttribute('aria-label', 'Delivery size');
    const presetTitle = el('p', 'Delivery'); presetTitle.className = 'camerabox-title';
    const readout = el('output'); readout.className = 'camerabox-readout'; readout.setAttribute('aria-live', 'polite');
    const status = el('p'); status.setAttribute('role', 'status');
    const note = el('p', 'The window is the picture you export: drag it on the canvas, or its corners to resize. Its size stays the same for the whole shot.');
    note.className = 'camerabox-note';
    const body = el('div'); body.className = 'camerabox-body'; body.append(form, presetTitle, presets, readout, note);

    let win: CameraWindow = { w: 1920, h: 1080 };
    let aim: Vec2 | null = null; // From the selection: where the camera should look
    const chosen = (): CameraLayer | null => cameras().find(l => l.id === camera.value) ?? null;
    const load = () => {
      const cam = chosen();
      win = cam?.win ? { ...cam.win } : cam ? lockWindow({ w: Math.min(MAX_WINDOW, 1920), h: 1080 }, '16:9') : { w: 1920, h: 1080 };
      aim = null; shape.value = aspectOf(win); sync();
    };
    const sync = () => {
      width.value = String(win.w); height.value = String(win.h);
      const cam = chosen(), locked = !!cam?.locked;
      // what the export will be once this is applied
      const next = { ...comp, layers: comp.layers.map(l => l.id === cam?.id ? { ...l, win } as Layer : l) };
      if (!cam) next.layers = [{ ...cameraLayer('preview', comp), win }, ...comp.layers];
      readout.textContent = boxReadout(win, page, deliverySize(next));
      modal.buttons.apply.disabled = locked;
      modal.buttons.remove.hidden = !cam?.win;
      modal.buttons.remove.disabled = locked;
      status.textContent = locked ? 'This camera is locked. Unlock it in the Inspector to change its box.' : aim ? 'Apply also moves the camera to the selection and sets zoom to 100%.' : '';
    };
    const button = (label: string, run: () => void) => { const b = el('button', label); b.type = 'button'; b.onclick = () => { try { run(); } catch (e) { status.textContent = (e as Error).message; } }; presets.append(b); return b; };
    for (const d of BOX_DELIVERIES) button(d.label, () => { win = { ...d.win }; shape.value = d.aspect; sync(); });
    button('Fill the page', () => { win = { w: Math.min(MAX_WINDOW, page.width), h: Math.min(MAX_WINDOW, page.height) }; shape.value = aspectOf(win); sync(); });
    button('Match the window', () => { win = lockWindow(win, shape.value as BoxAspect); sync(); });
    const fromSel = button('From the selection', () => {
      const picked = ed.selected.map(id => ed.layer(id)).filter((l): l is Layer => !!l && l.kind !== 'camera' && l.kind !== 'null' && l.visible);
      if (!picked.length) throw new Error('Select the artwork to frame first, then open Camera box.');
      const box = unionBoxes(picked.map(l => ed.layoutBox(l)));
      if (!box || box.w <= 0 || box.h <= 0) throw new Error('The selection has nothing to frame at this frame.');
      const ratio = BOX_ASPECTS.find(a => a.id === shape.value)?.ratio ?? null;
      let w = box.w, h = box.h;
      if (ratio) { if (w / h < ratio) w = h * ratio; else h = w / ratio; }
      win = { w: Math.max(1, Math.min(MAX_WINDOW, Math.round(w))), h: Math.max(1, Math.min(MAX_WINDOW, Math.round(h))) };
      aim = [box.x + box.w / 2, box.y + box.h / 2];
      sync();
    });
    fromSel.disabled = !ed.selected.some(id => { const l = ed.layer(id); return !!l && l.kind !== 'camera' && l.kind !== 'null'; });

    const modal = openModal<'cancel' | 'remove' | 'apply' | 'closed'>({
      title: 'Camera box', ariaLabel: 'Camera box', className: 'creation-dialog camera-box', bodyClass: null, content: [body, status], footer: 'footer',
      actions: [
        { id: 'remove', label: 'Remove box', run: () => { remove(); return false; } },
        { id: 'cancel', label: 'Cancel' },
        { id: 'apply', label: 'Apply camera box', primary: true, run: () => { applyBox(); return false; } },
      ],
      onClose: () => { this.cleanup = null; if (opener?.isConnected) opener.focus(); },
    });
    this.cleanup = () => modal.close('closed');

    shape.onchange = () => { win = lockWindow(win, shape.value as BoxAspect); sync(); };
    width.onchange = () => { win = resizeWindow(win, 'w', Number(width.value) || win.w, shape.value as BoxAspect); sync(); };
    height.onchange = () => { win = resizeWindow(win, 'h', Number(height.value) || win.h, shape.value as BoxAspect); sync(); };
    camera.onchange = load;

    const done = (id: string) => { ed.select(id); ed.throughCamera = true; this.close(); app.requestRender(); ed.onChange(); app.focusCanvas(); };
    const applyBox = () => {
      try {
        if (app.project !== project || project.comp !== comp) throw new Error('The shot changed. Close and reopen Camera box.');
        const next = readWindow(win);
        if (!next) throw new Error(`A camera box is 1 to ${MAX_WINDOW} whole pixels on each side.`);
        const existing = chosen();
        if (existing?.locked) throw new Error('Unlock the camera to change its box.');
        if (aim && existing && (existing.parent || isAnimated(existing.zoom))) throw new Error('This camera follows a parent or has zoom keys, so it cannot jump to the selection. Set the size only, or use a new camera.');
        const id = existing?.id ?? project.newId('camera');
        const at = aim;
        ed.edit(existing ? 'Camera box' : 'New camera box', c => {
          let cam = c.layers.find(l => l.id === id) as CameraLayer | undefined;
          if (!cam) { cam = { ...cameraLayer(id, c), name: 'Camera box' }; c.layers.unshift(cam); }
          cam.win = next;
          if (at) {
            const f = Math.max(0, app.frame - cam.start);
            cam.zoom = staticProp(100);
            cam.transform.position = isAnimated(cam.transform.position) ? setKey(cam.transform.position, f, at) : { ...cam.transform.position, value: at };
          }
        });
        done(id);
      } catch (e) { status.textContent = (e as Error).message; }
    };
    const remove = () => {
      const cam = chosen();
      if (!cam) return;
      try { ed.setCameraWindow(cam.id, null); done(cam.id); } catch (e) { status.textContent = (e as Error).message; }
    };
    load();
  }
}
