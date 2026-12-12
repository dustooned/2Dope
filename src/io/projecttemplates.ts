import { Project } from '../core/project';
import { compLayer, drawingsLayer, newComp } from '../core/comp';
import { readTemplate, templateGuides } from '../core/templateguides';
import { conceptGuide, readConcept } from '../core/concepts';

/** Called only on a fresh project, before loading it into App/residency/autosave. */
export function applyProjectTemplate(p: Project, starter: unknown): void {
  const concept = readConcept(starter);
  if (concept) {
    const guide = conceptGuide(concept, p.width / p.height);
    if (guide) addGuides(p, guide.lines, guide.labels, Math.max(10, Math.min(p.width / 60, p.height / 34)));
    return;
  }
  const id = readTemplate(starter); if (!id) return;
  const length = p.length, w = p.width, h = p.height;
  if (id === 'character-turnaround' || id === 'character-model-sheet') p.layer.name = 'Character artwork';
  else if (id === 'concept-art-board') p.layer.name = 'Concept artwork';
  else {
    p.layer.name = 'Midground';
    const paintLayer = (name: string) => drawingsLayer(p.newId('L'), name, [{ drawing: p.newDrawing().id, length }], w, h);
    p.comp.layers.unshift(paintLayer('Foreground')); p.comp.layers.push(paintLayer('Background'));
  }
  const { lines, labels } = templateGuides(id, w, h);
  const sheet = id === 'character-model-sheet' || id === 'concept-art-board';
  addGuides(p, lines, labels, Math.max(8, Math.min(w / (sheet ? 50 : 65), h / (sheet ? 30 : 38))));
}

/** Guide artwork (page-fraction segments and labels) in a locked, hideable guide group on top. */
function addGuides(p: Project, lines: number[][], labels: { x: number; y: number; text: string }[], font: number): void {
  const length = p.length, w = p.width, h = p.height;
  const drawing = p.newDrawing(), g = drawing.line.getContext('2d')!;
  g.strokeStyle = '#6c92b5'; g.fillStyle = '#486d90'; g.lineWidth = Math.max(1, Math.min(w, h) / 700);
  for (const [x1,y1,x2,y2] of lines) { g.beginPath(); g.moveTo(x1! * w, y1! * h); g.lineTo(x2! * w, y2! * h); g.stroke(); }
  g.font = `${font}px sans-serif`; g.textAlign = 'center';
  for (const label of labels) g.fillText(label.text, label.x * w, label.y * h);
  drawing.rev++;
  // A guide group keeps reference artwork separate from Story's guide drawing layer.
  const group = newComp(p.newId('c'), 'Template guides', w, h, p.fps);
  group.layers.push(drawingsLayer(p.newId('L'), 'Guide artwork', [{ drawing: drawing.id, length }], w, h));
  p.comps.set(group.id, group);
  const guide = compLayer(p.newId('L'), 'Guides · hide for clean artwork', group, p.comp);
  guide.guide = true; guide.locked = true;
  // shows its one picture on every frame, however long the animation grows
  guide.play = 'single'; guide.single = 0;
  p.comp.layers.unshift(guide);
}
