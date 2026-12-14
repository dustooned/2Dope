import {App} from '../app';
import {Project} from '../core/project';
import {templateInterface,readClassicLayout,type ClassicLayout} from '../core/projectinterface';
import {captureProject,loadProjectFile} from '../io/projectio';
import {parseProjectFile,stringifyProjectFile} from '../io/schema';
import {Bubbles} from './bubbles';
import {LayerCards} from './layercards';
import {ClassicUI} from './classic';
import {FlipMode} from './flipmode';
const stage=document.querySelector<HTMLElement>('#stage')!,panel=document.querySelector<HTMLElement>('#panel')!;
const app=new App(document.querySelector<HTMLCanvasElement>('#canvas')!,stage);
const layers=new LayerCards(app),flip=new FlipMode(app,stage),bubbles=new Bubbles(app,stage,{brushLibrary(){},layers(){},colorPanel(){},fit(){}});
let tab:ClassicLayout['tab']='layers',classic:ClassicUI;
const showTab=(value:ClassicLayout['tab'])=>{tab=value;for(const name of ['layers','brush','xsheet'])document.querySelector<HTMLElement>('#tab-'+name)!.hidden=name!==value;layers.dock(app.interfaceLevel==='full'&&value==='layers'?document.querySelector('#tab-layers'):null);classic?.tabChanged();};
for(const b of panel.querySelectorAll<HTMLButtonElement>('[data-tab]'))b.onclick=()=>showTab(b.dataset.tab as ClassicLayout['tab']);
app.onToolChange=()=>{bubbles.update();flip.update();layers.update();};app.onFrameChange=()=>{bubbles.update();flip.update();layers.update();};app.onWorkspaceChange=()=>{bubbles.update();flip.update();};app.editor.onChange=()=>{flip.update();layers.update();};
classic=new ClassicUI(app,panel,stage,{showTab,tab:()=>tab,dockLayers:on=>layers.dock(on?document.querySelector('#tab-layers'):null),panel:open=>document.body.classList.toggle('panel-open',open),panelOpen:()=>document.body.classList.contains('panel-open'),settings(){},timeline:()=>flip.set(true),timelineShown:()=>flip.on});
let passed=0,failed=0;const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};const check=async(name:string,run:()=>void|Promise<void>)=>{try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:'PASS: '+name}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:'FAIL: '+name+' '+e}));}};
const select=(label:string,value:string)=>{const e=document.querySelector<HTMLSelectElement>(`[aria-label="${label}"]`)!;e.value=value;e.dispatchEvent(new Event('change'));};
await check('Classic docks the real layer editor and it survives outside taps',()=>{
 const p=new Project(128,128);p.projectInterface=templateInterface('draw');p.projectInterface.level='full';app.loadProject(p);app.setWorkspace('draw');
 assert(document.querySelector('#tab-layers .layercards-docked'),'not docked');stage.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));assert(layers.open,'closed on outside tap');
});
await check('Dock arrangement and tab survive native save and read malformed fields safely',async()=>{
 select('Dock side','left');showTab('xsheet');const width=document.querySelector<HTMLInputElement>('[aria-label="Dock width"]')!;width.value='380';width.dispatchEvent(new Event('change'));
 const {file}=await captureProject(app.project).settle();const p=loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project;assert(p.projectInterface?.classic.edge==='left'&&p.projectInterface.classic.width===380&&p.projectInterface.classic.tab==='xsheet','lost layout');
 assert(readClassicLayout({width:Infinity,tab:'evil'}).width===300&&readClassicLayout({width:999}).width===440,'invalid bounds');app.loadProject(p);assert(tab==='xsheet','restore tab');
});
await check('Panel drawer opens/closes on touch layouts; leaving Classic undocks cleanly',()=>{
 document.querySelector<HTMLButtonElement>('.classic-launch')!.click();assert(document.body.classList.contains('panel-open')!==matchMedia('(min-width:1000px)').matches,'toggle');
 document.querySelector<HTMLButtonElement>('[aria-label="Close panels"]')!.click();assert(!document.body.classList.contains('panel-open'),'close');
 app.setInterfaceLevel('studio');assert(!document.body.classList.contains('classic-space')&&!document.querySelector('.layercards-docked'),'stale dock');app.setInterfaceLevel('full');assert(tab==='xsheet','style lost tab');
});
await check('Minimal shows multiple animation layers and separate touch selection/visibility',async()=>{
 app.setWorkspace('animate');app.setInterfaceLevel('clean');document.body.classList.add('minimal-space');flip.set(true);app.addFlipTrack();app.addFlipTrack();flip.update();
 const rows=[...document.querySelectorAll<HTMLElement>('.flip-track')];assert(rows.length>=3,'missing rails');
 const first=rows[0]!,id=first.dataset.id!,layer=app.project.comp.layers.find(l=>l.id===id)!;const visible=layer.visible;
 first.querySelector<HTMLButtonElement>('.flip-eye')!.click();assert(app.project.activeLayer===id&&layer.visible===visible,'selection hid track');
 document.querySelector<HTMLButtonElement>(`.flip-track[data-id="${id}"] .flip-visibility`)!.click();assert(layer.visible!==visible,'eye did not toggle');app.undo();await new Promise(r=>setTimeout(r,50));assert(app.project.comp.layers.find(l=>l.id===id)?.visible===visible,'visibility Undo');
 const button=document.querySelector<HTMLElement>('.flip-track-add')!;assert(getComputedStyle(button).display!=='none','add track hidden');
 const name=document.querySelector<HTMLElement>('.flip-eye')!.getBoundingClientRect(),eye=document.querySelector<HTMLElement>('.flip-visibility')!.getBoundingClientRect();assert(name.height>=44&&eye.width>=44&&eye.height>=44,'touch size');
});
await check('Style switching restores standard flipbook header semantics',()=>{app.setInterfaceLevel('studio');document.body.classList.remove('minimal-space');flip.update();assert(!document.querySelector('.flip-visibility'),'minimal controls leaked');assert(!document.querySelector('.flip-eye[aria-label^="Select animation layer"]'),'selection label leaked');});
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
