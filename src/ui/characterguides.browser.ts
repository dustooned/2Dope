import {App} from '../app';
import {CharacterGuidesUI} from './characterguides';
import {CHARACTER_PRESETS,defaultCharacterGuides} from '../core/characterguides';
import {captureProject,loadProjectFile} from '../io/projectio';
import {parseProjectFile,stringifyProjectFile} from '../io/schema';
import {paintCharacterGuides} from '../view/characterguides';
import {drawComp} from '../view/composite';
import {MemoryStore} from '../io/persist';
import {FileUI} from './files';
import {ShareView} from './share';
import {SoundBank} from '../io/sound';
const app=new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!),store=new MemoryStore(),files=new FileUI(app,store,false),ui=new CharacterGuidesUI(app);
const assert=(v:unknown,why:string)=>{if(!v)throw new Error(why);},wait=()=>new Promise(r=>setTimeout(r,100));
const field=(label:string,value:string)=>{const input=document.querySelector<HTMLInputElement|HTMLSelectElement>(`.character-guide-panel [aria-label="${label}"]`)!;assert(input,`missing ${label}`);input.value=value;input.dispatchEvent(new Event('input'));input.dispatchEvent(new Event('change'));};
const button=(label:string)=>[...document.querySelectorAll<HTMLButtonElement>('.character-guide-panel button')].find(b=>b.textContent===label)!;
let passed=0,failed=0;async function check(name:string,run:()=>void|Promise<void>){try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`}));}}
await files.newProject({width:640,height:360,workspace:'draw'});
await check('Overlay produces visible neutral studies for every preset and view without touching paint',()=>{
  const p=app.project,d=p.drawing(p.exposures[0]!.drawing),cv=document.createElement('canvas');cv.width=640;cv.height=360;const g=cv.getContext('2d')!;
  for(const preset of CHARACTER_PRESETS)for(const view of ['turnaround','front','three-quarter','side','back'] as const){g.clearRect(0,0,640,360);paintCharacterGuides(g,{...defaultCharacterGuides(),proportions:preset.proportions,view},640,360);assert(g.getImageData(0,0,640,360).data.some(v=>v),'blank guide');}
  assert(!d.line.getContext('2d')!.getImageData(0,0,640,360).data.some(v=>v),'overlay polluted paint');
});
await check('Guide settings and profiles are undoable, saved and snapshotted',async()=>{
  ui.show();document.querySelector<HTMLInputElement>('[aria-label="Show character guide"]')!.click();field('Starting proportions','3');assert(app.project.characterGuides?.proportions.heads===2.5,'preset failed');
  field('Head units','3.2');assert(app.project.characterGuides?.proportions.heads===3.2,'proportions failed');app.undo();await wait();assert(app.project.characterGuides?.proportions.heads===2.5,'undo failed');app.redo();await wait();
  field('Proportion profile name','Mika');button('Save proportions').click();const pending=captureProject(app.project);field('Head units','5');const {file}=await pending.settle();
  assert(file.characterGuides?.proportions.heads===3.2,'snapshot followed live edit');const restored=loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project;assert(restored.characterGuides?.profiles[0]?.name==='Mika','profile lost in native roundtrip');
  await files.autosaver.flush();const id=files.current!.id;await files.openProject(id);assert(app.project.characterGuides?.profiles[0]?.name==='Mika','autosave lost guide');
});
await check('Hiding guide or controls keeps settings, artwork and History intact',async()=>{
  ui.show();const saved=JSON.stringify(app.project.characterGuides),undo=app.history.peekUndo();document.querySelector<HTMLInputElement>('[aria-label="Show character guide"]')!.click();assert(!app.characterGuideVisible,'guide stayed visible');document.querySelector<HTMLInputElement>('[aria-label="Show character guide"]')!.click();
  button('Hide controls').click();assert(ui.panel.hidden&&app.characterGuideVisible,'controls hide also hid guide');assert(JSON.stringify(app.project.characterGuides)===saved&&app.history.peekUndo()===undo,'view toggles edited document');
  ui.show();button('Focus · hide interface').click();assert(app.uiHidden&&getComputedStyle(document.querySelector('.character-guide-restore')!).display!=='none','no focus escape');document.querySelector<HTMLButtonElement>('.character-guide-restore')!.click();assert(!app.uiHidden,'restore failed');await wait();
});
await check('Transient slider preview never enters autosave and guide is excluded from compositor exports',async()=>{
  ui.show();const heads=app.project.characterGuides!.proportions.heads,input=document.querySelector<HTMLInputElement>('[aria-label="Head units"]')!;input.value='8';input.dispatchEvent(new Event('input'));assert(app.characterGuidePreview?.proportions.heads===8,'no live preview');const {file}=await captureProject(app.project).settle();assert(file.characterGuides!.proportions.heads===heads,'uncommitted preview saved');ui.hide();
  const cv=document.createElement('canvas');cv.width=640;cv.height=360;const g=cv.getContext('2d')!;
  for(const layer of app.project.comp.layers)if(layer.guide)layer.guideExport=true;
  drawComp(g,app.project,app.project.main,0,{export:true,backgrounds:false});assert(!g.getImageData(0,0,640,360).data.some(v=>v),'silhouette leaked into export');
});
await check('Resized copy preserves guide placement with fitted artwork; source remains unchanged',async()=>{
  const before=JSON.stringify(app.project.characterGuides),id=files.current!.id;await files.resizedCopy(320,480,'fit');const c=app.project.characterGuides?.canvas;assert(c?.scale===.5&&c.y===150&&c.width===640,'resize reflowed overlay instead of fitting it');await files.openProject(id);assert(JSON.stringify(app.project.characterGuides)===before,'resize mutated original guide');
});
await check('Actual Picture PNG matches the clean compositor while character guides are enabled',async()=>{
  const keys=['2dope.share.picture','2dope.share.stamp','2dope.share.studio-tag'],old=keys.map(k=>localStorage.getItem(k));keys.forEach(k=>localStorage.removeItem(k));
  const share=new ShareView(app,{sounds:new SoundBank(()=>false),backup(){},onOpenChange(){}});
  try{
    app.characterGuideVisible=true;share.show('picture');await wait();document.querySelector<HTMLButtonElement>('.share-go')!.click();
    let link:HTMLAnchorElement|null=null;for(let i=0;i<100&&!link;i++){await wait();link=document.querySelector<HTMLAnchorElement>('.share-save');}assert(link,'picture export failed');
    const image=await createImageBitmap(await(await fetch(link!.href)).blob()),actual=document.createElement('canvas'),expected=document.createElement('canvas');actual.width=expected.width=image.width;actual.height=expected.height=image.height;actual.getContext('2d')!.drawImage(image,0,0);image.close();const g=expected.getContext('2d')!;g.scale(expected.width/app.project.width,expected.height/app.project.height);drawComp(g,app.project,app.project.main,0,{export:true,backgrounds:true});assert(actual.toDataURL()===expected.toDataURL(),'guide leaked into actual PNG');
  }finally{share.close();keys.forEach((k,i)=>old[i]===null?localStorage.removeItem(k):localStorage.setItem(k,old[i]!));}
});
await check('Panel remains reachable with 44px buttons and no horizontal overflow',()=>{
  ui.show();const r=ui.panel.getBoundingClientRect();assert(r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1,'panel outside viewport');assert(ui.panel.scrollWidth<=ui.panel.clientWidth+1,'panel overflow');assert([...ui.panel.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44),'small touch button');ui.hide();
});
await check('A guide-only study is retained when starting another project',async()=>{
  const id=files.current!.id;await files.newProject({width:100,height:100});assert(await store.getProject(id),'guide study was discarded as untouched blank');
});
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
