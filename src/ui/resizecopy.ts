import type { App } from '../app';
import type { FileUI } from './files';
import { el } from './dom';
import { openModal } from './modal';

export function showResizeCopy(app: App, files: FileUI): void {
  const source=app.project;
  const width=el('input',{type:'number',min:'16',max:'4096',value:String(source.width),'aria-label':'Copy width'});
  const height=el('input',{type:'number',min:'16',max:'4096',value:String(source.height),'aria-label':'Copy height'});
  const mode=el('select',{'aria-label':'Resize method'});
  mode.append(el('option',{value:'fit'},'Fit artwork proportionally'),el('option',{value:'bounds'},'Change canvas bounds · keep artwork size'));
  const content=el('div',{class:'resize-copy-fields'});
  const field=(label:string,input:HTMLElement)=>{const row=el('label',{class:'share-row'});row.append(el('span',{},label),input);content.append(row);};
  field('Width (px)',width);field('Height (px)',height);field('Method',mode);
  const note=el('p',{class:'hint'}),error=el('p',{role:'alert'});
  const update=()=>{note.textContent=mode.value==='fit'?'Keeps artwork proportions, centred with room around it. Drawings and layout guides stay together.':'Keeps artwork at its current pixel size, centred. Smaller bounds crop edges in the copy.';};
  mode.onchange=update;update();content.append(note,error);
  let busy=false;
  const modal=openModal({title:'Resize a project copy',className:'resize-copy',content:[el('p',{},'Make a separate drawing-sheet project. Your original stays in Projects. Existing drawings are never automatically rearranged.'),content],actions:[{id:'cancel',label:'Cancel'},{id:'make',label:'Create resized copy',primary:true,run:()=>{
    if(busy)return false;
    if(app.project!==source){error.textContent='The open project changed. Close this dialog and try again.';return false;}
    busy=true;error.textContent='Making copy…';modal.dialog.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=true);
    void files.resizedCopy(Number(width.value),Number(height.value),mode.value as 'fit'|'bounds').then(()=>modal.close('make')).catch(e=>{error.textContent=e instanceof Error?e.message:String(e);}).finally(()=>{busy=false;modal.dialog.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=false);});
    return false;
  }}]});
  modal.dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
}
