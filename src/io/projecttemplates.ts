import { Project } from '../core/project';
import { compLayer, drawingsLayer, newComp } from '../core/comp';
import { readTemplate, templateGuides } from '../core/templateguides';
import { conceptGuide, LESSON_INK, readConcept, type ConceptGuide } from '../core/concepts';

/** Called only on a fresh project, before loading it into App/residency/autosave. */
export function applyProjectTemplate(p: Project, starter: unknown): void {
  const concept = readConcept(starter);
  if (concept) {
    const guide = conceptGuide(concept, p.width / p.height);
    if (guide) addGuideLayer(p, (g, w, h) => paintLessonGuide(g, w, h, guide));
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
  addGuideLayer(p, (g) => {
    g.strokeStyle = '#6c92b5'; g.fillStyle = '#486d90'; g.lineWidth = Math.max(1, Math.min(w, h) / 700);
    for (const [x1,y1,x2,y2] of lines) { g.beginPath(); g.moveTo(x1! * w, y1! * h); g.lineTo(x2! * w, y2! * h); g.stroke(); }
    const font = Math.max(8, Math.min(w / (sheet ? 50 : 65), h / (sheet ? 30 : 38)));
    g.font = `${font}px sans-serif`; g.textAlign = 'center';
    for (const { x, y, text } of labels) g.fillText(text, x * w, y * h);
  });
}

function paintLessonGuide(g: CanvasRenderingContext2D, w: number, h: number, guide: ConceptGuide): void {
  const stroke = Math.max(1.4, Math.min(w, h) / 180);
  g.lineCap = g.lineJoin = 'round';
  const drawLines = (lines: ConceptGuide['lines'], width: number, colour: string) => {
    g.beginPath();
    for (const [x1, y1, x2, y2] of lines) { g.moveTo(x1 * w, y1 * h); g.lineTo(x2 * w, y2 * h); }
    g.lineWidth = width + stroke;
    g.strokeStyle = LESSON_INK.halo; g.stroke();
    g.lineWidth = width;
    g.strokeStyle = colour; g.stroke();
  };
  drawLines(guide.construction, stroke * .7, LESSON_INK.construction);
  drawLines(guide.lines, stroke, LESSON_INK.line);
  g.strokeStyle = LESSON_INK.halo; g.lineWidth = stroke * .55;
  for (const { x, y, key } of guide.marks) {
    const r = stroke * (key ? 1.35 : .85), cx = x * w, cy = y * h;
    g.beginPath();
    if (key) g.rect(cx - r, cy - r, r * 2, r * 2);
    else g.arc(cx, cy, r, 0, 2 * Math.PI);
    g.fillStyle = key ? LESSON_INK.key : LESSON_INK.line;
    g.stroke(); g.fill();
  }
  const font = Math.max(9, Math.min(w / 31, h / 26));
  g.font = `bold ${font}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = Math.max(1.5, font / 6);
  g.fillStyle = LESSON_INK.line;
  for (const { x, y, text, width = .24 } of guide.labels) {
    g.strokeText(text, x * w, y * h, w * width);
    g.fillText(text, x * w, y * h, w * width);
  }
}

/** Guide artwork in a locked, hideable guide group on top. */
function addGuideLayer(p: Project, paint: (g: CanvasRenderingContext2D, width: number, height: number) => void): void {
  const length = p.length, w = p.width, h = p.height;
  const drawing = p.newDrawing(), g = drawing.line.getContext('2d')!;
  paint(g, w, h);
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
