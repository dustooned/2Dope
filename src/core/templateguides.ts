/** Normalized geometry shared by the starter thumbnail and editable guide artwork. */
export type TemplateId = 'character-turnaround' | 'animation-background' | 'character-model-sheet' | 'concept-art-board';
export function readTemplate(id: unknown): TemplateId | undefined {
  return id === 'character-turnaround' || id === 'animation-background' || id === 'character-model-sheet' || id === 'concept-art-board' ? id : undefined;
}
export function templateOrientation(width: number, height: number): 'portrait' | 'square' | 'landscape' {
  return width / height > 1.2 ? 'landscape' : height / width > 1.2 ? 'portrait' : 'square';
}
export function templateGuides(id: TemplateId, width = 1920, height = 1080) {
  const orientation = templateOrientation(width, height);
  const lines: number[][] = [], labels: { x: number; y: number; text: string }[] = [];
  if (id === 'character-turnaround') {
    if (orientation !== 'landscape') {
      ['Front', 'Three-quarter', 'Side', 'Back'].forEach((text,i)=>{
        const x=.26+(i%2)*.48, top=.04+Math.floor(i/2)*.48;
        labels.push({x,y:top+.025,text}); lines.push([x,top+.07,x,top+.42]);
      });
      for(const top of [.04,.52])for(const [offset,text] of [[.12,'Eyes'],[.18,'Shoulders'],[.30,'Hips'],[.42,'Ground']] as const){
        lines.push([.04,top+offset,.96,top+offset]);labels.push({x:.09,y:top+offset-.012,text});
      }
      return {lines,labels,orientation};
    }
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
      if (orientation !== 'landscape') {
        panel(.03,.03,.44,.55,'Main pose'); panel(.50,.03,.47,.25,'Expressions');
        panel(.50,.31,.47,.27,'Details / props'); panel(.03,.61,.94,.14,'Colour palette');
        panel(.03,.78,.94,.19,'Character notes');
        return {lines,labels,orientation};
      }
      panel(.03,.04,.39,.90,'Main pose'); panel(.45,.04,.52,.32,'Expressions');
      panel(.45,.39,.25,.35,'Details / props'); panel(.73,.39,.24,.35,'Colour palette');
      panel(.45,.77,.52,.17,'Character notes');
    } else {
      if (orientation !== 'landscape') {
        panel(.03,.03,.94,.39,'Chosen concept'); panel(.03,.45,.45,.23,'Silhouettes');
        panel(.51,.45,.46,.23,'Colour studies'); panel(.03,.71,.45,.26,'References / credit');
        panel(.51,.71,.46,.26,'Materials / notes');
        return {lines,labels,orientation};
      }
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
  return { lines, labels, orientation };
}
