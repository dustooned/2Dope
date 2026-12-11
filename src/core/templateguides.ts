/** Normalized geometry shared by the starter thumbnail and editable guide artwork. */
export type TemplateId = 'character-turnaround' | 'animation-background';
export function readTemplate(id: unknown): TemplateId | undefined {
  return id === 'character-turnaround' || id === 'animation-background' ? id : undefined;
}
export function templateGuides(id: TemplateId) {
  const lines: number[][] = [], labels: { x: number; y: number; text: string }[] = [];
  if (id === 'character-turnaround') {
    ['Front', 'Three-quarter', 'Side', 'Back'].forEach((text, i) => {
      const x = (i + .5) / 4; labels.push({ x, y: .10, text }); lines.push([x, .19, x, .88]);
    });
    for (const [y, text] of [[.26, 'Eyes'], [.36, 'Shoulders'], [.62, 'Hips'], [.88, 'Ground']] as const) {
      lines.push([.04, y, .96, y]); labels.push({ x: .06, y: y - .014, text });
    }
  } else {
    lines.push([.06,.06,.94,.06], [.94,.06,.94,.94], [.94,.94,.06,.94], [.06,.94,.06,.06], [.06,.45,.94,.45]);
    for (const x of [.06,.22,.38,.62,.78,.94]) lines.push([.5,.45,x,.94]);
    lines.push([.5,.45,.06,.65], [.5,.45,.94,.65]);
    labels.push({ x: .5, y: .035, text: 'Camera frame' }, { x: .20, y: .43, text: 'Horizon' });
  }
  return { lines, labels };
}
