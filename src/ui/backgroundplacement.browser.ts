import { App } from '../app';
import { Project } from '../core/project';
import { drawingsLayer, newComp } from '../core/comp';
import { ArtworkAssetsUI } from './artworkassets';
import { MemoryArtworkStore } from '../io/artworkstore';
import { captureProject, loadProjectFile } from '../io/projectio';
import { parseProjectFile, stringifyProjectFile } from '../io/schema';
const app=new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!);
const p=new Project(200,100);app.loadProject(p);app.setWorkspace('draw');p.comp.background=null;p.comp.duration=2;
const character=p.drawing(p.exposures[0]!.drawing);character.line.getContext('2d')!.fillStyle='#ffff00';character.line.getContext('2d')!.fillRect(90,40,20,20);character.rev++;
const drawing=p.newDrawing();drawing.line.getContext('2d')!.fillStyle='#00ff00';drawing.line.getContext('2d')!.fillRect(0,0,200,100);drawing.rev++;
const source=newComp('bg','Forest',100,100,12);source.asset=true;source.layers.push(drawingsLayer('bgLayer','Paint',[{drawing:drawing.id,length:1}],200,100,100,100));p.comps.set(source.id,source);
const ui=new ArtworkAssetsUI(app,document.querySelector<HTMLElement>('.painting-header')!,new MemoryArtworkStore());ui.update();
const wait=()=>new Promise<void>(r=>setTimeout(r,70));
const expect=(ok:unknown,msg:string)=>{if(!ok)throw new Error(msg);};
const button=(label:string)=>{const b=[...document.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.getAttribute('aria-label')===label||b.textContent?.trim()===label);if(!b)throw new Error(`Missing ${label}`);return b;};
const until=async(test:()=>boolean)=>{for(let i=0;i<100;i++){if(test())return;await wait();}throw new Error('Timed out');};
const open=async()=>{ui.showAssets();button('Place Forest as background').click();await until(()=>!button('Place background').disabled);};
const preview=()=>document.querySelector<HTMLCanvasElement>('.background-placement-preview')!;
const pixel=(x:number,y:number)=>preview().getContext('2d')!.getImageData(x,y,1,1).data;
let passed=0,failed=0;
async function check(name:string,run:()=>Promise<void>){try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`}));document.querySelector<HTMLDialogElement>('.background-placement-dialog')?.dispatchEvent(new Event('cancel',{cancelable:true}));}}
await check('Preview fills behind character; original size shows edges; Cancel changes nothing',async()=>{
 const before=JSON.stringify([...p.comps]),history=app.history.peekUndo();await open();
 expect(pixel(20,30)[1]===255&&pixel(240,135)[0]===255&&pixel(240,135)[1]===255,'wrong preview pixels/stacking');
 const fit=document.querySelector<HTMLSelectElement>('[aria-label="Background placement size"]')!;fit.value='original';fit.dispatchEvent(new Event('change'));await until(()=>!button('Place background').disabled);
 expect(pixel(20,30)[3]===0,'original size was fitted');
 const d=document.querySelector<HTMLDialogElement>('.background-placement-dialog')!;expect(d.scrollWidth<=d.clientWidth+1,'dialog overflow');
 button('Cancel').click();expect(JSON.stringify([...p.comps])===before&&app.history.peekUndo()===history,'Cancel edited document');
});
await check('Apply is one undoable linked background placement, preserved by archive roundtrip',async()=>{
 const count=p.comp.layers.length,beforeSource=JSON.stringify(source);await open();button('Place background').click();
 const layer=p.comp.layers.at(-1)!;expect(layer.kind==='comp'&&layer.comp===source.id&&layer.transform.scale.value[0]===200,'wrong placement/source');
 expect(p.comp.layers.length===count+1&&JSON.stringify(source)===beforeSource&&app.history.peekUndo()?.label==='Place background','source changed or multiple edits');
 app.undo();await wait();expect(p.comp.layers.length===count,'Undo failed');app.redo();await wait();expect(p.comp.layers.length===count+1,'Redo failed');
 const {file}=await captureProject(p).settle(),restored=loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project;
 expect(restored.comp.layers.at(-1)?.kind==='comp'&&restored.comp.layers.at(-1)?.transform.scale.value[0]===200,'roundtrip lost placement');
});
await check('Frame changes invalidate the preview without placing stale artwork',async()=>{
 app.setArrangeAssets(false);app.setWorkspace('draw');ui.update();await open();const before=JSON.stringify([...p.comps]);app.setFrame(1);button('Place background').click();
 expect(!!document.querySelector('.background-placement-dialog')&&document.querySelector('.background-placement-dialog [role=status]')!.textContent!.includes('shot changed'),'stale preview accepted');
 expect(JSON.stringify([...p.comps])===before,'stale placement edited shot');button('Cancel').click();
});
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
