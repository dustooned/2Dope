import { LINEAR } from '../core/anim';
import { App } from '../app';
import { Project } from '../core/project';
import { newEffect, effectPreview, type LayerEffect } from '../core/effects';
import { captureEffects, readPreset } from '../core/presets';
import { drawEffected, effectCacheBudget } from './effects';
import { drawComp, releaseScratch } from './composite';
import { extractDitherPalette } from '../io/ditherpalette';
import { exportSpriteSheet } from '../io/spritesheet';
import { encodePng } from '../io/codec';
import { captureProject, loadProjectFile } from '../io/projectio';
import { Residency } from '../core/residency';
import { domPlaneOps } from './planeops';
import { EffectsPanel } from '../ui/effectspanel';
import { MotionInspector } from '../ui/inspector';
const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!,document.querySelector<HTMLElement>('#stage')!);
const canvas=(w=64,h=64)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const pixels=(c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
const canonical=(v: unknown): string => JSON.stringify(v, (_k,x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))) : x);
const same=(a:Uint8ClampedArray,b:Uint8ClampedArray)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const assert=(ok:unknown,why:string)=>{if(!ok)throw new Error(why);};
const wait=(ms=30)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>unknown){for(let i=0;i<400;i++){if(fn())return;await wait();}throw new Error('Timed out');}
let passed=0,failed=0;
async function check(name:string,run:()=>void|Promise<void>){try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`}));}}
const fx:LayerEffect={...newEffect('dither','d',1),palette:'bw',size:1,params:{pageAnchor:true,motion:'pulse',motionAmount:25,cycle:8}};
const art=canvas(),ag=art.getContext('2d')!;ag.fillStyle='rgba(128,128,128,0.7)';ag.fillRect(3,3,58,58);
const run=(e:LayerEffect,f:number)=>pixels(drawEffected({id:'test',effects:[e]},f,64,64,'all',0,g=>g.drawImage(art,0,0),'same-art')!).slice();
await check('Pulse changes a held drawing, retains soft alpha, closes its loop and scrubs out of order',()=>{
  const a=run(fx,2),b=run(fx,6),again=run(fx,2),loop=run(fx,10);
  assert(!same(a,b)&&same(a,again)&&same(a,loop),'pulse/loop/repeat failed');
  for(let i=3;i<a.length;i+=4)assert(a[i]===pixels(art)[i],'alpha changed');
  const hard=run({...fx,size:2,params:{...fx.params,hard:true}},2);assert([...hard].filter((_,i)=>i%4===3).every(a=>a===0||a===255),'hard alpha');
});
await check('Custom palettes invalidate the effect cache and work in ordered and diffusion methods',()=>{
  for(const method of ['bayer4','floyd','atkinson','woodcut','crosshatch'] as const){const a=run({...fx,method,palette:'custom',customColors:['#ff0000'],params:{motion:'static'}},0);const b=run({...fx,method,palette:'custom',customColors:['#00ff00'],params:{motion:'static'}},0);const i=(20*64+20)*4;assert(a[i]===255&&a[i+1]===0&&b[i]===0&&b[i+1]===255,`${method}: stale palette cache`);}
});
const p=new Project(64,64);p.comp.fps=12;p.comp.duration=16;p.exposures[0]!.length=16;p.layer.effects=[structuredClone(fx)];p.drawing(p.exposures[0]!.drawing).line.getContext('2d')!.drawImage(art,0,0);app.loadProject(p);
await check('Animated sheet cells equal native direct renders, including a mid-cycle excerpt',async()=>{
  const opts={name:'pulse',range:'explicit' as const,start:1,end:9,columns:4,pivot:'bottom-center' as const,loop:true};
  const out=await exportSpriteSheet(p,opts,false,new AbortController().signal,app.residency,()=>{});const img=await createImageBitmap(new Blob([out.png as BlobPart]));const sheet=canvas(img.width,img.height);sheet.getContext('2d')!.drawImage(img,0,0);img.close();
  const direct=canvas();for(let i=0;i<8;i++){const g=direct.getContext('2d')!;g.clearRect(0,0,64,64);drawComp(g,p,p.comp.id,i+1,{export:true,backgrounds:false});assert(same(sheet.getContext('2d')!.getImageData(i%4*64,Math.floor(i/4)*64,64,64).data,pixels(direct)),`cell ${i}`);}
  assert(out.manifest.fps===12&&out.manifest.frames.length===8,'timing metadata');
});
await check('Custom palette, keys, pulse and shading survive standalone and portable preset round trips',async()=>{
  const effect:LayerEffect={...fx,palette:'custom',customColors:['#103050','#f0c090'],method:'woodcut',keys:{threshold:{value:0,keys:[{f:0,v:0,in:LINEAR,out:LINEAR},{f:8,v:20,in:LINEAR,out:LINEAR}]}}};p.layer.effects=[effect];
  const captured=await captureProject(p,{mode:'archive'}).settle(),loaded=loadProjectFile(captured.file).project;
  assert(canonical(loaded.layer.effects)===canonical(p.layer.effects),'project fields lost');const preset=captureEffects(p.layer,0,'palette-look','Palette look');assert(JSON.stringify(readPreset(JSON.parse(JSON.stringify(preset))))===JSON.stringify(preset),'preset lost data');
});
const source=new Project(64,64);source.comp.duration=8;source.exposures[0]!.length=4;const first=source.drawing(source.exposures[0]!.drawing);first.line.getContext('2d')!.fillStyle='#ff0000';first.line.getContext('2d')!.fillRect(0,0,64,64);const second=source.newDrawing();second.line.getContext('2d')!.fillStyle='#00ff00';second.line.getContext('2d')!.fillRect(0,0,64,64);source.exposures.push({drawing:second.id,length:4});source.layer.effects=[{...newEffect('dither','sample',1),palette:'bw'}];
const hold=new Residency(domPlaneOps,async()=>null,4*1024*1024);hold.setProject(source);
await check('Extraction reads undithered parked source frames and builds one stable range palette',async()=>{
  for(const d of [first,second]){const bytes=await encodePng(d.line);d.parked={rev:d.rev,line:{key:null,bytes},fill:null};d.line.width=d.line.height=0;}
  const colors=await extractDitherPalette(source,source.comp.id,source.layer.id,'sample',0,8,2,hold,new AbortController().signal,()=>{},64*1024*1024);
  assert(colors.includes('#ff0000')&&colors.includes('#00ff00')&&colors.length===2,`wrong colors ${colors}`);assert(source.layer.effects![0]!.palette==='bw','document changed while sampling');
});
await check('Extraction cancels, releases failed pins, restores preview/cache and respects memory limits',async()=>{
  const controller=new AbortController(),old=effectCacheBudget;let pins=0,unpins=0;
  effectPreview.set(source.layer.id,source.layer.effects!);const preview=effectPreview.get(source.layer.id);
  try{await extractDitherPalette(source,source.comp.id,source.layer.id,'sample',0,8,2,{pin:async()=>{pins++;},unpin:()=>{unpins++;}},controller.signal,n=>{if(n===1)controller.abort();},64*1024*1024);throw new Error('cancel succeeded');}catch(e){assert(e instanceof DOMException&&e.name==='AbortError','wrong cancel');}
  assert(pins===unpins&&effectCacheBudget===old&&effectPreview.get(source.layer.id)===preview,'cleanup failed');effectPreview.delete(source.layer.id);
  try{await extractDitherPalette(source,source.comp.id,source.layer.id,'sample',0,8,2,hold,new AbortController().signal,()=>{},1);throw new Error('oversize succeeded');}catch(e){assert(String(e).includes('render memory'),'wrong budget error');}
  pins=unpins=0;try{await extractDitherPalette(source,source.comp.id,source.layer.id,'sample',0,8,2,{pin:async()=>{pins++;throw new Error('decode failed');},unpin:()=>{unpins++;}},new AbortController().signal,()=>{},64*1024*1024);throw new Error('failed pin succeeded');}catch(e){assert(String(e).includes('decode failed'),'wrong pin error');}assert(pins===unpins&&effectCacheBudget===old,'failed decode leaked');
});
await check('Concurrent extraction is refused and cancelling releases the job for retry',async()=>{
  const abort=new AbortController();const first=extractDitherPalette(source,source.comp.id,source.layer.id,'sample',0,8,2,hold,abort.signal,()=>{},64*1024*1024);
  try{await extractDitherPalette(source,source.comp.id,source.layer.id,'sample',0,8,2,hold,new AbortController().signal,()=>{},64*1024*1024);throw new Error('overlap allowed');}catch(e){assert(String(e).includes('already running'),'wrong overlap error');}
  abort.abort();try{await first;}catch(e){assert(e instanceof DOMException&&e.name==='AbortError','wrong cancellation');}
  const result=await extractDitherPalette(source,source.comp.id,source.layer.id,'sample',0,8,2,hold,new AbortController().signal,()=>{},64*1024*1024);assert(result.length===2,'retry failed');
});
await check('Effects UI copies drawing palettes, applies custom colors as one Undo, and validates input',()=>{
  app.loadProject(source);const panel=new EffectsPanel(app);panel.show(source.layer.id);const root=document.querySelector<HTMLElement>('.fxpanel:not([hidden])')!;
  const details=root.querySelector<HTMLDetailsElement>('.dither-palette')!;details.open=true;const text=root.querySelector<HTMLTextAreaElement>('textarea[aria-label="Custom dither colors"]')!;
  const click=(name:string)=>[...root.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent===name)!.click();
  text.value='not a color';click('Apply colors');assert(source.layer.effects![0]!.palette==='bw'&&details.textContent!.includes('valid hex'),'bad input applied');
  text.value='#ff0000, #00f';const before=app.history.peekUndo();click('Apply colors');assert(source.layer.effects![0]!.palette==='custom'&&source.layer.effects![0]!.customColors!.join() === '#ff0000,#0000ff'&&app.history.peekUndo()!==before,'custom palette not committed');
  app.history.undo();assert(source.layer.effects![0]!.palette==='bw','Undo lost legacy palette');app.history.redo();panel.show(source.layer.id);click('Use drawing palette');assert(source.layer.effects![0]!.customColors!.length>=2,'default drawing library unavailable');panel.close();
});
await check('Effects extraction UI saves once, cancels, and ignores stale/closed results',async()=>{
  const panel=new EffectsPanel(app);panel.show(source.layer.id);const root=document.querySelector<HTMLElement>('.fxpanel:not([hidden])')!;
  const click=(name:string)=>[...root.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent===name)!.click();
  const details=root.querySelector<HTMLDetailsElement>('.dither-palette')!;details.open=true;
  root.querySelector<HTMLInputElement>('[aria-label="Palette color count"]')!.value='2';const before=app.history.peekUndo();click('Extract palette from range');
  await until(()=>app.history.peekUndo()!==before);assert(source.layer.effects![0]!.customColors!.includes('#ff0000')&&source.layer.effects![0]!.customColors!.includes('#00ff00'),'UI extraction wrong');
  panel.show(source.layer.id);root.querySelector<HTMLDetailsElement>('.dither-palette')!.open=true;const saved=app.history.peekUndo();click('Extract palette from range');click('Cancel extraction');await wait(200);assert(app.history.peekUndo()===saved,'cancel committed');
  click('Extract palette from range');panel.close();await wait(200);assert(app.history.peekUndo()===saved,'closed panel committed');
});
await check('Inspector exposes custom palette, pulse cycle and numeric settings',()=>{
  app.setWorkspace('motion'); const inspector=new MotionInspector(app,document.body,{editClip() {},openSymbol:null,clipPlayback:null,openCameraMove:null});app.editor.select(source.layer.id);inspector.toggle(true);
  const root=document.querySelector<HTMLElement>('.minspector');assert(root,'Inspector root missing');
  const effects=[...root!.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent?.trim()==='Effects');effects?.click();
  assert(root!.querySelector('.dither-palette')&&root!.querySelector('[aria-label="Pulse cycle"]'),'missing dither Inspector controls');
  inspector.toggle(false);
});
// Original algorithm specimens for visual review; the source is a gradient and a shaded circle.
const specimens: {label:string;effect:LayerEffect}[]=[{label:'Bayer',effect:{...fx,params:{pageAnchor:true,motion:'static'}}},{label:'Woodcut',effect:{...fx,method:'woodcut',params:{pageAnchor:true,motion:'static'}}},{label:'Crosshatch',effect:{...fx,method:'crosshatch',params:{pageAnchor:true,motion:'static'}}},{label:'Custom palette',effect:{...fx,palette:'custom',customColors:['#16324f','#f4d35e','#ee964b'],params:{pageAnchor:true,motion:'static'}}}];
for(const {label,effect}of specimens){const image=drawEffected({id:`spec-${label}`,effects:[effect]},0,128,128,'all',0,g=>{const grad=g.createLinearGradient(0,0,128,128);grad.addColorStop(0,'#151515');grad.addColorStop(1,'#eeeeee');g.fillStyle=grad;g.fillRect(0,0,128,128);const radial=g.createRadialGradient(48,44,4,64,64,42);radial.addColorStop(0,'#fff');radial.addColorStop(1,'#222');g.fillStyle=radial;g.beginPath();g.arc(64,64,42,0,Math.PI*2);g.fill();})!;const c=canvas(128,128);c.getContext('2d')!.drawImage(image,0,0);const figure=document.createElement('figure');figure.append(Object.assign(document.createElement('figcaption'),{textContent:label}),c);document.querySelector('#looks')!.append(figure);}
(window as unknown as { ditherProofApp: App }).ditherProofApp=app;
releaseScratch();document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
