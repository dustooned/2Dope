import { drawingPaletteSnapshots } from './colorpanel';
import type { App } from '../app';
import { compLength } from '../core/comp';
import { normalizeHex } from '../core/color';
import { paletteColors, readDitherColors } from '../core/dither';
import type { LayerEffect } from '../core/effects';
import { extractDitherPalette } from '../io/ditherpalette';
import { el } from './dom';

/** Both Effects and Inspector commit through their existing undo/document edit controller. */
export function ditherPaletteControls(app: App, layerId: string, effect: LayerEffect, patch: (p: Partial<LayerEffect>, label: string) => void, locked = false): HTMLElement {
  const root = el('details', { class: 'dither-palette' }); root.append(el('summary', {}, 'Custom palette and extraction'));
  const body = el('div'), status = el('p', { role: 'status', class: 'hint' }); root.append(body, status);
  const colors = el('textarea', { rows: '3', 'aria-label': 'Custom dither colors', placeholder: '#102030, #ffffff' });
  colors.value = (effect.customColors ?? paletteColors(effect.palette ?? 'pico8').map(c => '#' + c.map(n => n.toString(16).padStart(2,'0')).join(''))).join(', ');
  body.append(el('label', {}, 'Hex colors (1–60)'), colors);
  const button = (label: string, action: () => void) => { const b = el('button', { type: 'button' }, label); b.disabled = locked; b.onclick = action; body.append(b); return b; };
  button('Apply colors', () => {
    const tokens = colors.value.trim().split(/[\s,;]+/).map(normalizeHex);
    const parsed = readDitherColors(tokens); if (!parsed) { status.textContent = 'Enter 1–60 valid hex colors, separated by spaces or commas.'; return; }
    patch({ palette: 'custom', customColors: parsed }, 'Retro pixels custom colors');
  });
  const select = el('select', { 'aria-label': 'Drawing palette for dither' });
  const palettes = drawingPaletteSnapshots().filter(p => readDitherColors(p.colors));
  palettes.forEach((p,i) => select.append(el('option', { value: String(i) }, p.name)));
  try { select.value = String(Math.max(0, Math.min(palettes.length - 1, Number(localStorage.getItem('2dope.color.paletteAt')) || 0))); } catch { /* optional */ }
  select.disabled = locked || !palettes.length; body.append(select);
  const use = button('Use drawing palette', () => { const p = palettes[Number(select.value)]; if (p) patch({ palette: 'custom', customColors: [...p.colors] }, 'Retro pixels drawing palette'); }); use.disabled ||= !palettes.length;
  body.append(el('p', { class: 'hint' }, 'Colors are copied into this effect and its presets. Later drawing-palette edits leave this look unchanged. Extract samples the composition without this Retro pixels effect, at up to 12 frames.'));
  const project = app.project, comp = project.comp, signature = JSON.stringify(effect);
  const field = (label: string, value: number, max: number) => { const row = el('label'); row.append(el('span', {}, label)); const input = el('input', { type: 'number', min: '1', max: String(max), step: '1', 'aria-label': label }); input.value = String(value); input.disabled = locked; row.append(input); body.append(row); return input; };
  const range = comp.playbackRange ?? { start: 0, end: compLength(comp, project.comps) };
  const start = field('Palette start frame', range.start + 1, compLength(comp, project.comps));
  const end = field('Palette end frame', range.end, compLength(comp, project.comps));
  const count = field('Palette color count', 12, 60);
  let abort: AbortController | null = null;
  let extractionUndo: unknown;
  const cancel = el('button', { type: 'button', hidden: '' }, 'Cancel extraction'); cancel.onclick = () => abort?.abort();
  const valid = () => !root.closest('[hidden]') && (!abort || app.history.peekUndo() === extractionUndo) && app.project === project && app.project.comp.id === comp.id && JSON.stringify(app.project.comp.layers.find(l => l.id === layerId && 'effects' in l)?.effects?.find(e => e.id === effect.id)) === signature;
  const extract = button('Extract palette from range', () => {
    if (abort) return; if (app.playing) app.togglePlay(); extractionUndo = app.history.peekUndo(); abort = new AbortController(); const controller = abort; extract.disabled = true; cancel.hidden = false;
    void extractDitherPalette(project, comp.id, layerId, effect.id, Number(start.value) - 1, Number(end.value), Number(count.value), app.residency, controller.signal,
      (n,t) => { if (!root.isConnected || !valid()) controller.abort(); status.textContent = `Sampling ${n} of ${t}`; }, app.device.limits.budget)
      .then(colors => { if (root.isConnected && valid() && !controller.signal.aborted) patch({ palette: 'custom', customColors: colors }, 'Extract Retro pixels palette'); else status.textContent = 'The project or panel changed. Extract again to use the current artwork.'; })
      .catch(e => { status.textContent = controller.signal.aborted ? 'Extraction stopped. No palette changed.' : e instanceof Error ? e.message : String(e); })
      .finally(() => { abort = null; extract.disabled = locked; cancel.hidden = true; });
  }); body.append(cancel); colors.disabled = locked;
  return root;
}
