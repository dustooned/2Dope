import { App } from '../app';
import { ShareView } from './share';
import { FileUI } from './files';
import { MemoryStore } from '../io/persist';
import { SoundBank } from '../io/sound';
import { captureProject, loadProjectFile } from '../io/projectio';
import { parseProjectFile, stringifyProjectFile } from '../io/schema';
import { planSpriteSheet } from '../io/spritesheet';
import { readZip } from '../io/zip';
import { exportMultiClip } from '../io/multiclip';
const app=new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!);
const files=new FileUI(app,new MemoryStore(),false);await files.newProject({width:64,height:64,frames:24,fps:12,workspace:'animate'});
const share=new ShareView(app,{sounds:new SoundBank(()=>false),backup(){},onOpenChange(){}});
const wait=()=>new Promise<void>(r=>setTimeout(r,90));
const expect=(ok:unknown,msg:string)=>{if(!ok)throw new Error(msg);};
const field=(label:string,value:string)=>{const n=document.querySelector<HTMLInputElement|HTMLSelectElement>(`.share [aria-label="${label}"]`)!;if(!n)throw new Error(`Missing ${label}`);n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change'));};
const click=(text:string)=>{const b=[...document.querySelectorAll<HTMLButtonElement>('.share button')].find(b=>b.textContent?.trim()===text)!;if(!b||b.disabled)throw new Error(`Missing ${text}`);b.click();};
const draft=(name:string,start:number,end:number,loop:boolean)=>{field('Saved animation','');field('Frame range','explicit');field('Animation name',name);field('Start frame',String(start));field('End frame',String(end));field('Loop',String(loop));};
let passed=0,failed=0;
async function check(name:string,run:()=>Promise<void>){try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`}));}}
share.show('sprite');await wait();
await check('Save Idle/Walk/Jump; selecting one loads endpoints, name, loop and preview range',async()=>{
 for(const [name,start,end,loop] of [['Idle',1,4,true],['Walk',5,12,true],['Jump',13,24,false]] as const){draft(name,start,end,loop);click('Save animation range');}
 const ranges=app.project.comp.animationRanges!;expect(ranges.length===3,'missing saved clips');field('Saved animation',ranges[2]!.id);await wait();
 const side=document.querySelector<HTMLElement>('.share-side')!;expect(side.scrollWidth<=side.clientWidth+1,'saved range controls overflow horizontally');
 expect((document.querySelector('[aria-label="Start frame"]') as HTMLInputElement).value==='13'&&(document.querySelector('[aria-label="End frame"]') as HTMLInputElement).value==='24'&&(document.querySelector('[aria-label="Loop"]') as HTMLSelectElement).value==='false','range selection lost settings');
 expect(document.querySelector<HTMLInputElement>('.share-scrub')!.min==='12'&&document.querySelector<HTMLInputElement>('.share-scrub')!.max==='23','preview ignores range');
});
await check('Update/rename/delete are undoable and duplicate names do not overwrite',async()=>{
 const walk=app.project.comp.animationRanges![1]!;field('Saved animation',walk.id);field('Animation name','Walk slow');field('Start frame','6');click('Update animation range');
 expect(app.project.comp.animationRanges![1]!.id===walk.id&&app.project.comp.animationRanges![1]!.start===5,'update lost id/endpoints');
 share.close();app.undo();await wait();expect(app.project.comp.animationRanges![1]!.name==='Walk','update Undo failed');app.redo();await wait();share.show('sprite');
 field('Saved animation',walk.id);click('Delete animation range');expect(app.project.comp.animationRanges!.length===2,'delete failed');share.close();app.undo();await wait();share.show('sprite');
 const before=JSON.stringify(app.project.comp.animationRanges),undo=app.history.peekUndo();draft('Idle',1,2,true);click('Save animation range');expect(JSON.stringify(app.project.comp.animationRanges)===before&&app.history.peekUndo()===undo,'duplicate overwrote range');share.close();
});
await check('Archive and autosave reopen preserve ranges; malformed metadata is refused; old files still open',async()=>{
 await files.autosaver.flush();const expected=JSON.stringify(app.project.comp.animationRanges),{file}=await captureProject(app.project).settle();
 expect(JSON.stringify(loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project.comp.animationRanges)===expected,'archive lost ranges');
 await files.openProject(files.current!.id);expect(JSON.stringify(app.project.comp.animationRanges)===expected,'autosave lost ranges');
 const broken=structuredClone(file);broken.comps[broken.main]!.animationRanges!.push({...broken.comps[broken.main]!.animationRanges![0]!});let rejected=false;try{parseProjectFile(JSON.stringify(broken));}catch{rejected=true;}expect(rejected,'invalid archive accepted');
 delete broken.comps[broken.main]!.animationRanges;expect(!loadProjectFile(parseProjectFile(JSON.stringify(broken))).project.comp.animationRanges,'legacy file failed');
});
await check('Selected saved range drives a downloaded frame package after reopen',async()=>{
 share.show('sprite');field('Saved animation',app.project.comp.animationRanges!.find(r=>r.name==='Jump')!.id);field('Sprite output','frames');await wait();
 document.querySelector<HTMLButtonElement>('.share-go')!.click();for(let i=0;i<100&&!document.querySelector('.share-save');i++)await wait();
 const save=document.querySelector<HTMLAnchorElement>('.share-save')!;expect(save,'no saved-range export');const zip=await readZip(new Uint8Array(await(await fetch(save.href)).arrayBuffer()));
 const meta=JSON.parse(new TextDecoder().decode(zip.get('clip.json')));expect(meta.clip==='Jump'&&meta.sourceRange.start===13&&meta.sourceRange.end===24&&!meta.loop&&meta.frames.length===12,'export ignored saved range');share.close();
});
await check('Multi-clip selection packages every saved range with independent settings and cancels atomically',async()=>{
 share.show('sprite');field('Sprite output','frames');await wait();const before=JSON.stringify([...app.project.comps]),history=app.history.peekUndo();
 const ranges=app.project.comp.animationRanges!;
 for(const r of ranges)document.querySelector<HTMLInputElement>(`[aria-label="Export clip ${r.name}"]`)!.click();
 await wait();document.querySelector<HTMLButtonElement>('.share-go')!.click();for(let i=0;i<100&&!document.querySelector('.share-save');i++)await wait();
 const save=document.querySelector<HTMLAnchorElement>('.share-save')!;expect(save,'no batch ZIP');const zip=await readZip(new Uint8Array(await(await fetch(save.href)).arrayBuffer()));
 const index=JSON.parse(new TextDecoder().decode(zip.get('animations.json')));expect(index.clips.length===3&&zip.has('README.txt'),'missing batch index');
 for(const r of ranges){const entry=index.clips.find((c:{id:string})=>c.id===r.id),meta=JSON.parse(new TextDecoder().decode(zip.get(entry.settings)));expect(meta.clip===r.name&&meta.loop===r.loop&&meta.sourceRange.start===r.start+1&&meta.sourceRange.end===r.end&&meta.frames.length===r.end-r.start,'wrong per-clip metadata');expect(meta.frames.every((f:{file:string})=>zip.has(`${entry.folder}/${f.file}`)),'missing frames');}
 expect(before===JSON.stringify([...app.project.comps])&&app.history.peekUndo()===history,'batch edited document');share.close();
 const abort=new AbortController();let pins=0,cancelled=false;try{await exportMultiClip(app.project,ranges.map(r=>r.id),{name:'batch',range:'all',start:0,end:24,columns:4,pivot:'bottom-center',loop:true},false,abort.signal,{pin:async d=>{pins++;await app.residency.pin(d);},unpin:d=>{pins--;app.residency.unpin(d);}},()=>abort.abort());}catch(e){cancelled=(e as Error).name==='AbortError';}expect(cancelled&&pins===0,'cancel returned a batch or leaked pins');
});
await check('Shortening a shot retains saved endpoints and refuses invalid export until repaired',async()=>{
 const jump=app.project.comp.animationRanges!.find(r=>r.name==='Jump')!;app.project.comp.duration=8;app.project.exposures=[{drawing:app.project.exposures[0]!.drawing,length:8}];
 let rejected=false;try{planSpriteSheet(app.project,{name:jump.name,range:'explicit',start:jump.start,end:jump.end,columns:4,loop:jump.loop,pivot:'bottom-center'},false);}catch{rejected=true;}
 expect(rejected&&jump.end===24,'range silently clamped after trim');
});
share.close();document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
