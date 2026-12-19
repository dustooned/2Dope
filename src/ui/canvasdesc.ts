/**
 * Screen reader support for the drawing canvas (WCAG 1.1.1, 4.1.2): the canvas is described by a
 * hidden line naming the mode, frame, layer and tool, and the page gets a heading and a skip link.
 * The description is read when the canvas gets focus; it is not a live region, so drawing and
 * playback do not flood a screen reader with announcements.
 */
import type { App } from '../app';
import { MODES } from '../core/modes';

const TOOL_NAMES: Record<string, string> = { brush: 'Brush', eraser: 'Eraser', pen: 'Vector', fill: 'Bucket fill' };

/** The description text, kept pure for tests. */
export function canvasDescription(o: { workspace: string; frame: number; length: number; layer?: string; tool: string; project?: string }): string {
  const mode = MODES.find((m) => m.id === o.workspace)?.label ?? o.workspace;
  const parts = [`${mode} mode`, `frame ${o.frame + 1} of ${Math.max(1, o.length, o.frame + 1)}`];
  if (o.layer) parts.push(`layer ${o.layer}`);
  parts.push(`tool ${TOOL_NAMES[o.tool] ?? o.tool}`);
  if (o.project) parts.push(`project ${o.project}`);
  return parts.join(', ') + '.';
}

export function wireCanvasAccess(app: App, canvas: HTMLElement, projectName: () => string = () => ''): () => void {
  const desc = document.createElement('p');
  desc.id = 'canvas-desc'; desc.className = 'sr-only';
  // inside the main landmark, like everything else a screen reader should find (WCAG 1.3.1)
  const main = canvas.closest('main') ?? document.body;
  main.append(desc);
  canvas.setAttribute('aria-describedby', desc.id);
  // one heading for the page, for screen reader navigation (hidden on screen)
  if (!document.querySelector('h1')) {
    const h1 = document.createElement('h1'); h1.className = 'sr-only'; h1.textContent = '2Dope animation studio';
    main.prepend(h1);
  }
  // first stop for keyboard users: jump straight to the canvas (WCAG 2.4.1)
  if (!document.querySelector('.skip-link')) {
    const skip = document.createElement('a');
    skip.className = 'skip-link'; skip.href = '#canvas'; skip.textContent = 'Skip to canvas';
    skip.addEventListener('click', (e) => { e.preventDefault(); app.focusCanvas(); });
    document.body.prepend(skip);
  }
  const update = () => {
    const p = app.project;
    const layer = p.comp.layers.find((l) => l.id === p.activeLayer)?.name;
    const text = canvasDescription({ workspace: app.workspace, frame: app.frame, length: app.compEnd, layer, tool: app.tool, project: projectName() });
    if (desc.textContent !== text) desc.textContent = text;
  };
  canvas.addEventListener('focus', update);
  update();
  return update;
}
