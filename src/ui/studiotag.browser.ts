import { App } from '../app';
import { Project } from '../core/project';
import { applyProjectTemplate } from '../io/projecttemplates';
import { captureProject } from '../io/projectio';
import { ShareView } from './share';
import { SoundBank } from '../io/sound';
const key = '2dope.share.studio-tag', old = localStorage.getItem(key); localStorage.removeItem(key);
const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!);
const p = new Project(640,360); p.comp.background='#ffffff'; applyProjectTemplate(p,'character-model-sheet'); app.loadProject(p);
const share = new ShareView(app,{sounds:new SoundBank(()=>false),backup(){},onOpenChange(){}});
const assert = (v: unknown, why:string) => {if(!v)throw new Error(why);};
const wait = () => new Promise(r=>setTimeout(r,120));
const field = (label:string,value:string) => {const e=document.querySelector<HTMLInputElement|HTMLSelectElement>(`.share [aria-label="${label}"]`)!;assert(e,`missing ${label}`);e.value=value;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));};
const preview = () => document.querySelector<HTMLCanvasElement>('.share-canvas')!;
const exported = async () => {
  document.querySelector<HTMLButtonElement>('.share-go')!.click();
  for(let i=0;i<100;i++){await wait();const link=document.querySelector<HTMLAnchorElement>('.share-save');if(link){const bitmap=await createImageBitmap(await(await fetch(link.href)).blob());const cv=document.createElement('canvas');cv.width=bitmap.width;cv.height=bitmap.height;cv.getContext('2d')!.drawImage(bitmap,0,0);bitmap.close();return cv;}}
  throw new Error('export did not complete');
};
let passed=0,failed=0;
async function check(name:string,run:()=>Promise<void>){try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`}));}finally{share.close();}}
const previews: Record<string,string> = {};
await check('Footer preview and PNG match, keep artwork dimensions and preserve the document',async()=>{
  const before=(await captureProject(p).settle()).file,undo=app.history.peekUndo();
  share.show('picture');await wait();const cleanPixels=preview().getContext('2d')!.getImageData(0,0,640,360).data;
  field('Reference tag','footer');field('Studio name','Moonbeam Studio');field('Reference title','Mika · character model sheet');await wait();
  const side=document.querySelector<HTMLElement>('.share-side')!;assert(side.scrollWidth<=side.clientWidth+1,'studio controls overflow');
  assert(preview().width===640&&preview().height===410,'footer stretched artwork or wrong height');
  const expected=preview().toDataURL(),cv=await exported();assert(cv.toDataURL()===expected,'export differs from preview');
  assert(cv.getContext('2d')!.getImageData(0,0,640,360).data.every((v,i)=>v===cleanPixels[i]),'footer painted over or stretched artwork');
  const after=(await captureProject(p).settle()).file; after.modified=before.modified;
  assert(JSON.stringify(after)===JSON.stringify(before)&&app.history.peekUndo()===undo,'tag changed project/history');share.close();
});
await check('Template guides opt in through one undoable layer edit; logo keeps its proportions',async()=>{
  share.show('picture');const check=document.querySelector<HTMLInputElement>('[aria-label="Include template guides"]')!;check.click();await wait();
  assert(p.comp.layers.find(l=>l.guide)?.guideExport,'guide export not enabled');app.undo();await wait();assert(!p.comp.layers.find(l=>l.guide)?.guideExport,'guide export not undoable');app.redo();await wait();
  const logo=document.createElement('canvas');logo.width=80;logo.height=40;const g=logo.getContext('2d')!;g.fillStyle='#a03370';g.fillRect(0,0,80,40);
  const blob=await new Promise<Blob>(r=>logo.toBlob(b=>r(b!)));const data=new DataTransfer();data.items.add(new File([blob],'studio.png',{type:'image/png'}));
  const file=document.querySelector<HTMLInputElement>('[aria-label="Studio icon"]')!;file.files=data.files;file.dispatchEvent(new Event('change'));
  for(let i=0;i<40&&!localStorage.getItem(key)?.includes('data:image/png');i++)await wait();await wait();
  const cv=await exported(),px=cv.getContext('2d')!.getImageData(0,360,640,50).data;
  let minX=640,maxX=0,minY=50,maxY=0;
  for(let y=0;y<50;y++)for(let x=0;x<640;x++){const k=(y*640+x)*4;if(px[k]===160&&px[k+1]===51&&px[k+2]===112){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}
  assert(Math.abs((maxX-minX+1)/(maxY-minY+1)-2)<.15,'logo proportions lost');previews.model=cv.toDataURL();share.close();
});
await check('Corner and clean PNGs retain dimensions and preferences reopen',async()=>{
  share.show('picture');field('Reference tag','corner');field('Reference title','Mika · concept exploration');await wait();assert(preview().height===360,'corner resized artwork');
  const cv=await exported();assert(cv.width===640&&cv.height===360,'corner PNG size wrong');share.close();
  share.show('picture');assert(document.querySelector<HTMLSelectElement>('[aria-label="Reference tag"]')!.value==='corner','choice not retained');field('Reference tag','off');await wait();const expected=preview().toDataURL(),clean=await exported();assert(clean.toDataURL()===expected&&clean.height===360,'clean export mismatch');share.close();
  const reopened=new ShareView(app,{sounds:new SoundBank(()=>false),backup(){},onOpenChange(){}});reopened.show('picture');assert(document.querySelector<HTMLInputElement>('[aria-label="Studio name"]')!.value==='Moonbeam Studio','studio prefs not loaded');reopened.close();
});
await check('Concept board preview and PNG agree at half size, including tag scaling',async()=>{
  const concept=new Project(1280,720);concept.comp.background='#ffffff';applyProjectTemplate(concept,'concept-art-board');concept.comp.layers.find(l=>l.guide)!.guideExport=true;app.loadProject(concept);
  share.show('picture');field('Reference tag','corner');field('Reference title','Mika · concept exploration');field('Output width','640');await wait();
  const expected=preview().toDataURL(),cv=await exported();assert(cv.toDataURL()===expected&&cv.width===640&&cv.height===360,'scaled corner differs');previews.concept=cv.toDataURL();share.close();
});
(globalThis as unknown as {studioPreviews:Record<string,string>}).studioPreviews=previews;
if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
