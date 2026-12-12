import { FileUI } from './files';
import { MemoryStore } from '../io/persist';
import { App } from '../app';
import { Project } from '../core/project';
import { templateInterface } from '../core/projectinterface';
import { captureProject, loadProjectFile } from '../io/projectio';
import { parseProjectFile, stringifyProjectFile } from '../io/schema';
import { CornerBubbles } from './corners';
import { NewProjectUI } from './newdialog';
const app=new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!);
const keys=['2dope.ui.level','2dope.workspace.layouts','2dope.student.ui','2dope.project-ui.default','2dope.minimal.corners','2dope.minimal.brushRow'];
const previous=keys.map(k=>localStorage.getItem(k));
let passed=0, failed=0;
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
const check=async(name:string,run:()=>void|Promise<void>)=>{try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:'PASS: '+name}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:'FAIL: '+name+' '+e}));}};
const click=(label:string)=>{const b=document.querySelector<HTMLButtonElement>(`.corner-space [aria-label="${label}"]`);assert(b,label);b!.click();};
const change=(label:string,value:string)=>{const s=document.querySelector<HTMLSelectElement>(`[aria-label="${label}"]`)!;s.value=value;s.dispatchEvent(new Event('change',{bubbles:true}));};
const files=new FileUI(app,new MemoryStore(),false);
let layers=0;
new CornerBubbles(app,document.querySelector('#stage')!,{beforeOpen(){},brushes(){},layers(){layers++;},colour(){},settings(){},flip(){},story(){}});
await check('Project UI roundtrips in a native file without mutating device defaults',async()=>{
 const p=new Project(128,128);p.projectInterface=templateInterface('animation');app.loadProject(p);
 app.setInterfaceLevel('full');app.setStudentUI({...app.studentUI,tools:{...app.studentUI.tools,pen:false}});
 const snap=await captureProject(p).settle();const file=parseProjectFile(stringifyProjectFile(snap.file));const reopened=loadProjectFile(file).project;
 assert(reopened.projectInterface?.level==='full'&&!reopened.projectInterface.ui.tools.pen,'snapshot lost');
 assert(localStorage.getItem(keys[0]!)===previous[0]&&localStorage.getItem(keys[2]!)===previous[2],'personal default changed');
 app.loadProject(reopened);assert(app.interfaceLevel==='full','reopen style');app.setInterfaceLevel('clean');
});
await check('Four corner bubbles open real actions, customize, and close with Escape',()=>{
 assert(document.querySelectorAll('.corner-bubble').length===4,'corners');
 for(const b of document.querySelectorAll<HTMLElement>('.corner-bubble')){const r=b.getBoundingClientRect();assert(r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,'corner outside viewport');}
 click('Layers');click('Open layers');assert(layers===1,'layers not opened');
 click('Tools');change('This corner opens','colour');assert(app.project.projectInterface!.bubbles['top-left']==='colour','assignment lost');
 click('Colour');document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(!document.querySelector('.corner-popup'),'escape');
});
await check('Saved custom default and current profile are available in New',async()=>{
 click('Colour');click('Use this setup by default');
 const ui=new NewProjectUI();ui.captureInterface=()=>app.captureProjectInterface();const pending=ui.open();
 assert(document.querySelector<HTMLSelectElement>('[aria-label="Project interface"]')?.value==='custom','custom default missing');
 change('Project interface','current');const d=document.querySelector<HTMLDialogElement>('dialog.newproject')!;
 [...d.querySelectorAll('button')].find(b=>b.textContent==='Create')!.click();const opts=await pending;assert(opts?.projectInterface?.bubbles['top-left']==='colour','current snapshot missing');d.remove();
});
await check('Legacy project restores browser profile instead of inheriting the previous project',()=>{
 app.loadProject(new Project(128,128));assert(!app.project.projectInterface,'legacy changed');assert(!document.body.classList.contains('minimal-space'),'legacy has corners');
});
await check('Storyboard template creates a first panel and library reopening keeps the custom space',async()=>{
 await files.newProject({purpose:'board',workspace:'board',projectInterface:templateInterface('board')});
 assert(app.board?.exposures.length===1,'no initial panel');app.setInterfaceLevel('simple');
 const id=files.current!.id;await files.openProject(id);assert(app.project.projectInterface?.level==='simple','library lost UI');
});
await check('Minimal works in any project: the tool bar docks in the Tools corner with Undo, Redo and the mode',()=>{
 localStorage.removeItem('2dope.minimal.corners');localStorage.removeItem('2dope.minimal.brushRow');
 const stage=document.querySelector<HTMLElement>('#stage')!,tools=document.createElement('div');tools.className='bub-tools';tools.id='fixture-tools';stage.append(tools);
 const before=new Set(stage.querySelectorAll('.corner-space'));
 new CornerBubbles(app,stage,{tools,beforeOpen(){},brushes(){},layers(){},colour(){},settings(){},flip(){},story(){}});
 const root=[...stage.querySelectorAll<HTMLElement>('.corner-space')].find(r=>!before.has(r))!;
 app.loadProject(new Project(128,128));app.setWorkspace('draw');app.setInterfaceLevel('clean');
 assert(!app.project.projectInterface&&document.body.classList.contains('minimal-space'),'a plain project has no Minimal');
 const dock=root.querySelector<HTMLElement>('.corner-dock[data-corner=top-left]');
 assert(dock&&tools.parentElement===dock&&tools.classList.contains('in-corner'),'tool bar not docked');
 assert(!root.querySelector('.corner-bubble[aria-label="Tools"]')&&!!dock!.querySelector('[aria-label="Undo"]')&&!!dock!.querySelector('[aria-label="Redo"]'),'tools corner is still a bubble');
 assert(!document.body.classList.contains('minimal-brush-row'),'brush row on by default');
 // the mode is one tap away: its button opens the modes, and picking one switches
 const mode=dock!.querySelector<HTMLButtonElement>('.corner-mode')!;
 assert(mode&&mode.getAttribute('aria-label')==='Mode: Draw','mode button');mode.click();
 const modes=[...root.querySelectorAll<HTMLButtonElement>('.corner-modes button')];
 assert(modes.map(b=>b.textContent).join()==='Story,Draw,Animate,Timing,Motion'&&modes[1]!.getAttribute('aria-pressed')==='true','mode list');
 modes[2]!.click();assert(app.workspace==='animate'&&root.querySelector('.corner-mode')?.getAttribute('aria-label')==='Mode: Animate','mode switch');
 app.setWorkspace('draw');
 const dock2=root.querySelector<HTMLElement>('.corner-dock[data-corner=top-left]')!;
 dock2.querySelector<HTMLButtonElement>('[aria-label="Tools menu"]')!.click();
 const box=root.querySelector<HTMLInputElement>('.corner-check input')!;box.checked=true;box.dispatchEvent(new Event('change'));
 assert(document.body.classList.contains('minimal-brush-row')&&localStorage.getItem('2dope.minimal.brushRow')==='1','brush row option');
 const sel=root.querySelector<HTMLSelectElement>('[aria-label="This corner opens"]')!;sel.value='colour';sel.dispatchEvent(new Event('change'));
 assert(JSON.parse(localStorage.getItem('2dope.minimal.corners')??'{}')['top-left']==='colour'&&tools.parentElement===stage&&!tools.classList.contains('in-corner'),'device corner or tool bar return');
 app.setInterfaceLevel('simple');assert(!document.body.classList.contains('minimal-space')&&tools.parentElement===stage,'leaving Minimal');
 tools.remove();
});
for(const [i,k]of keys.entries()){if(previous[i]===null)localStorage.removeItem(k);else localStorage.setItem(k,previous[i]!);}
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
