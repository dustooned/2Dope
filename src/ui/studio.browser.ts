import {App} from '../app';
import {Project} from '../core/project';
import {templateInterface} from '../core/projectinterface';
import {readStudentSetup} from '../core/studentprefs';
import {captureProject,loadProjectFile} from '../io/projectio';
import {parseProjectFile,stringifyProjectFile} from '../io/schema';
import {Bubbles} from './bubbles';
import {StudioUI} from './studio';
const app=new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!);
const stage=document.querySelector<HTMLElement>('#stage')!;
const defaults=localStorage.getItem('2dope.ui.level');
let brushes=0,layers=0,customize=0,closed=0,passed=0,failed=0;
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
const check=async(name:string,run:()=>void|Promise<void>)=>{try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:'PASS: '+name}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:'FAIL: '+name+' '+e}));}};
const bubbles=new Bubbles(app,stage,{brushLibrary(){},colorPanel(){},layers(){},fit(){}});
app.onToolChange=()=>bubbles.update();
app.onWorkspaceChange=()=>bubbles.update();
new StudioUI(app,stage,{beforeOpen(){closed++;},brushes(){brushes++;},layers(){layers++;},colour(){},settings(){customize++;},share(){}});
const click=(label:string)=>document.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click();
await check('Studio is a distinct saved style and does not change personal defaults',async()=>{
 const p=new Project(128,128);p.projectInterface=templateInterface('draw');p.projectInterface.level='studio';app.loadProject(p);app.setWorkspace('draw');
 assert(document.body.classList.contains('studio-space')&&document.body.classList.contains('ui-simple'),'style not applied');
 assert(readStudentSetup({level:'studio'}).level==='studio','profile reader lost studio');
 const {file}=await captureProject(p).settle();const loaded=loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project;
 assert(loaded.projectInterface?.level==='studio','native roundtrip');assert(localStorage.getItem('2dope.ui.level')===defaults,'changed default');
});
await check('Brush and layer panels are one tap; rail edits the actual brush',()=>{
 click('Studio brushes');click('Studio layers');click('Customize Studio');assert(brushes===1&&layers===1&&customize===1,'hooks');
 const size=document.querySelector<HTMLInputElement>('[aria-label="Studio size"]')!;size.value='32';size.dispatchEvent(new Event('input'));
 assert(app.brush.size===32,'brush not updated');
 const opacity=document.querySelector<HTMLInputElement>('[aria-label="Studio opacity"]')!;opacity.value='.42';opacity.dispatchEvent(new Event('input'));assert(app.brush.opacity===.42,'opacity');
});
await check('Customization moves the rail and preserves toolbar order in the project',()=>{
 const layouts=structuredClone(app.workspaceLayouts);layouts.draw.brushEdge='right';layouts.draw.tools=['brush','pen','eraser','layers'];app.setWorkspaceLayouts(layouts);
 assert(document.querySelector<HTMLElement>('.studio-rail')!.dataset.edge==='right','rail edge');
 assert(app.project.projectInterface!.workspaces.draw.tools[1]==='pen','project toolbar');
 assert(stage.querySelector('[data-tool-key="pen"]'),'custom toolbar tool missing');
});
await check('Header and rail are reachable and workspace/style switching uses the shared app',()=>{
 const header=document.querySelector<HTMLElement>('.studio-head')!;const r=header.getBoundingClientRect();assert(r.left>=0&&r.right<=innerWidth,'header overflow');
 assert(header.scrollWidth>=header.clientWidth,'header width');
 const rail=document.querySelector<HTMLElement>('.studio-rail')!;const rr=rail.getBoundingClientRect();assert(rr.right<=innerWidth&&rr.bottom<=innerHeight,'rail overflow');
 const ws=document.querySelector<HTMLSelectElement>('[aria-label="Studio workspace"]')!;ws.value='animate';ws.dispatchEvent(new Event('change'));assert(app.workspace==='animate','workspace switch');
 const style=document.querySelector<HTMLSelectElement>('[aria-label="Studio interface style"]')!;style.value='full';style.dispatchEvent(new Event('change'));assert(!document.body.classList.contains('studio-space')&&header.hidden,'studio stayed visible');
 assert(app.project.projectInterface?.level==='full'&&closed>0,'style not saved/cleanup');app.setInterfaceLevel('studio');assert(!header.hidden,'studio restore');
});
await check('Stroke lock prevents panel and brush edits',()=>{
 const old=app.brush.size;Object.defineProperty(app,'strokeActive',{get:()=>true,configurable:true});click('Studio brushes');const s=document.querySelector<HTMLInputElement>('[aria-label="Studio size"]')!;s.value='8';s.dispatchEvent(new Event('input'));assert(brushes===1&&app.brush.size===old,'edit during stroke');delete (app as unknown as {strokeActive?:boolean}).strokeActive;
});
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
