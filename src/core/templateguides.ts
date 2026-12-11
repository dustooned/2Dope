/** Normalized geometry shared by the starter thumbnail and editable guide artwork. */
export type TemplateId = 'character-turnaround' | 'animation-background' | 'character-model-sheet' | 'concept-art-board';
export function readTemplate(id: unknown): TemplateId | undefined {
  return id === 'character-turnaround' || id === 'animation-background' || id === 'character-model-sheet' || id === 'concept-art-board' ? id : undefined;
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
  } else if (id === 'character-model-sheet' || id === 'concept-art-board') {
    const panel = (x: number, y: number, w: number, h: number, text: string) => {
      lines.push([x,y,x+w,y], [x+w,y,x+w,y+h], [x+w,y+h,x,y+h], [x,y+h,x,y]);
      labels.push({ x: x+w/2, y: y+.035, text });
    };
    if (id === 'character-model-sheet') {
      panel(.03,.04,.39,.90,'Main pose'); panel(.45,.04,.52,.32,'Expressions');
      panel(.45,.39,.25,.35,'Details / props'); panel(.73,.39,.24,.35,'Colour palette');
      panel(.45,.77,.52,.17,'Character notes');
    } else {
      panel(.03,.04,.54,.56,'Chosen concept'); panel(.60,.04,.37,.27,'Silhouettes');
      panel(.60,.34,.37,.26,'Colour studies'); panel(.03,.63,.54,.31,'References / credit');
      panel(.60,.63,.37,.31,'Materials / notes');
    }
  } else {
    lines.push([.06,.06,.94,.06], [.94,.06,.94,.94], [.94,.94,.06,.94], [.06,.94,.06,.06], [.06,.45,.94,.45]);
    for (const x of [.06,.22,.38,.62,.78,.94]) lines.push([.5,.45,x,.94]);
    lines.push([.5,.45,.06,.65], [.5,.45,.94,.65]);
    labels.push({ x: .5, y: .035, text: 'Camera frame' }, { x: .20, y: .43, text: 'Horizon' });
  }
  return { lines, labels };
}
