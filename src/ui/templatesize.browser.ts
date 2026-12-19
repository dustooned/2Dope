import { App } from '../app';
import { FileUI, type NewProjectOptions } from './files';
import { NewProjectUI } from './newdialog';
import { showResizeCopy } from './resizecopy';
import { MemoryStore } from '../io/persist';
import { templateGuides, type TemplateId } from '../core/templateguides';
import { cameraLayer } from '../core/comp';
import { captureProject } from '../io/projectio';
const keys=['2dope.new.setup','2dope.m2.new','2dope.project-ui.default'],saved=keys.map(k=>localStorage.getItem(k));keys.forEach(k=>localStorage.removeItem(k));
const app=new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!),store=new MemoryStore(),files=new FileUI(app,store,false),ui=new NewProjectUI();
const wait=()=>new Promise(r=>setTimeout(r,90));
const assert=(v:unknown,why:string)=>{if(!v)throw new Error(why);};
const field=(label:string,value:string)=>{const e=document.querySelector<HTMLInputElement|HTMLSelectElement>(`dialog[open] [aria-label="${label}"]`)!;assert(e,`missing ${label}`);e.value=value;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));};
const create=async(id:TemplateId,w:number,h:number)=>{const pending=ui.open();document.querySelector<HTMLElement>('[data-purpose="draw"]')!.click();document.querySelector<HTMLElement>(`[data-starter="${id}"]`)!.click();field('Width',String(w));field('Height',String(h));
  const layout=templateGuides(id,w,h),svg=document.querySelector('.new-preview-page svg')!;
  assert(svg?.getAttribute('viewBox')===`0 0 ${w} ${h}`&&svg.querySelectorAll('path').length===layout.lines.length,'preview does not match chosen size/layout');
  assert(document.querySelector('.new-preview')?.getAttribute('aria-label')?.includes(layout.orientation),'preview orientation not announced');
  [...document.querySelectorAll<HTMLButtonElement>('dialog.newproject button')].find(b=>b.textContent==='Create')!.click();await files.newProject((await pending) as NewProjectOptions);
};
let passed=0,failed=0;
async function check(name:string,run:()=>void|Promise<void>){try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`}));}}
await check('All four templates preview and create portrait, square and landscape layouts',async()=>{
  for(const id of ['character-turnaround','character-model-sheet','concept-art-board','animation-background'] as TemplateId[])for(const [w,h]of [[640,360],[360,640],[480,480]]){
    await create(id,w!,h!);const p=app.project;assert(p.width===w&&p.height===h&&!p.layer.guide,'wrong drawing surface');
    const guide=p.comp.layers.find(l=>l.kind==='comp'&&l.guide)!;assert(guide?.kind==='comp','missing guide');if(guide.kind!=='comp')throw new Error('wrong guide');
    const comp=p.comps.get(guide.comp)!,layer=comp.layers[0]!;if(layer.kind!=='drawings')throw new Error('missing guides');
    const drawing=p.drawing(layer.exposures[0]!.drawing);await app.residency.ensure(drawing);assert(drawing.line.width===w&&drawing.line.height===h,'guide resolution differs');
    const count=templateGuides(id,w,h).labels.filter(l=>l.text==='Ground').length;
    if(id==='character-turnaround')assert(count===(w!>h!*1.2?1:2),'turnaround alignment rows wrong');
  }
});
await check('Orientation shortcuts adapt the chosen template and keep customization available',async()=>{
  const pending=ui.open();document.querySelector<HTMLElement>('[data-purpose="draw"]')!.click();document.querySelector<HTMLElement>('[data-starter="character-turnaround"]')!.click();
  for(const name of ['Portrait','Square','Landscape']){document.querySelector<HTMLElement>(`[aria-label="${name} layout"]`)!.click();assert(document.querySelector(`[aria-label="${name} layout"]`)?.getAttribute('aria-pressed')==='true','shortcut lost selected orientation');assert(document.querySelector('.new-preview')?.getAttribute('aria-label')?.includes(name.toLowerCase()),'shortcut preview stale');}
  [...document.querySelectorAll<HTMLButtonElement>('dialog.newproject button')].find(b=>b.textContent==='Cancel')!.click();await pending;
});
await check('Fit artwork copy preserves shape, source, guide placement and reopen',async()=>{
  await create('character-model-sheet',200,100);const original=files.current!.id,p=app.project,d=p.drawing(p.exposures[0]!.drawing);await app.residency.ensure(d);const g=d.line.getContext('2d')!;g.fillStyle='#ff0000';g.fillRect(20,20,20,20);d.rev++;app.onDocChanged();await files.autosaver.flush();
  const before=(await captureProject(p).settle()).file,copy=await files.resizedCopy(100,200,'fit');assert(copy!==original&&app.project.width===100&&app.project.height===200,'copy not opened');
  const art=app.project.drawing(d.id);await app.residency.ensure(art);const pixel=(x:number,y:number)=>art.line.getContext('2d')!.getImageData(x,y,1,1).data[3];
  assert(pixel(12,87)===255&&pixel(24,87)===0&&pixel(12,100)===0,'fit did not preserve 10×10 square at centered position');
  assert(app.project.comp.layers.some(l=>l.guide),'copy lost guide group');await files.openProject(original);const after=(await captureProject(app.project).settle()).file;after.modified=before.modified;assert(JSON.stringify(after)===JSON.stringify(before),'source file changed');
  await files.openProject(copy);assert(app.project.width===100&&app.project.height===200,'copy failed reopen');
});
await check('Canvas bounds keeps pixel size; crop occurs only in the new copy',async()=>{
  await files.newProject({width:100,height:100});const old=files.current!.id,d=app.project.drawing(app.project.exposures[0]!.drawing);await app.residency.ensure(d);d.line.getContext('2d')!.fillRect(40,40,20,20);d.rev++;app.onDocChanged();await files.autosaver.flush();
  await files.resizedCopy(50,50,'bounds');const art=app.project.drawing(d.id);await app.residency.ensure(art);const g=art.line.getContext('2d')!;assert(g.getImageData(16,16,1,1).data[3]===255&&g.getImageData(36,36,1,1).data[3]===0,'bounds scaled the artwork');await files.openProject(old);assert(app.project.width===100,'original cropped');
});
await check('Invalid/unsupported resizing leaves library and project unchanged',async()=>{
  const p=app.project,old=files.current!.id,count=(await store.listProjects()).length;
  for(const [w,h]of [[0,100],[9999,9999]]){let refused=false;try{await files.resizedCopy(w!,h!,'fit');}catch{refused=true;}assert(refused,'invalid size accepted');}
  p.comp.layers.push(cameraLayer(p.newId('camera'),p.comp));let refused=false;try{await files.resizedCopy(200,200,'fit');}catch{refused=true;}assert(refused&&(await store.listProjects()).length===count&&files.current!.id===old,'unsupported resize changed library');p.comp.layers.pop();
});
await check('Resize dialog can switch methods and cancel without a new project',async()=>{
  const count=(await store.listProjects()).length;showResizeCopy(app,files);field('Resize method','bounds');assert(document.querySelector('.resize-copy')?.textContent?.includes('crop edges'),'method explanation not updated');
  assert(document.querySelector<HTMLDialogElement>('.resize-copy')!.scrollWidth<=document.querySelector<HTMLDialogElement>('.resize-copy')!.clientWidth+1,'resize dialog overflow');
  [...document.querySelectorAll<HTMLButtonElement>('.resize-copy button')].find(b=>b.textContent==='Cancel')!.click();await wait();assert((await store.listProjects()).length===count,'cancel made project');
});
await check('Create resized copy completes through the real dialog and keeps its source',async()=>{
  await files.newProject({width:100,height:100});const source=files.current!.id,count=(await store.listProjects()).length;
  showResizeCopy(app,files);field('Copy width','120');field('Copy height','160');field('Resize method','fit');
  [...document.querySelectorAll<HTMLButtonElement>('.resize-copy button')].find(b=>b.textContent==='Create resized copy')!.click();
  for(let i=0;i<100&&document.querySelector('dialog.resize-copy[open]');i++)await wait();
  assert(!document.querySelector('dialog.resize-copy[open]')&&files.current!.id!==source&&app.project.width===120&&app.project.height===160,'resize action did not finish');
  assert((await store.listProjects()).length===count+1&&await store.getProject(source),'copy replaced original');
});
keys.forEach((k,i)=>saved[i]===null?localStorage.removeItem(k):localStorage.setItem(k,saved[i]!));document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
