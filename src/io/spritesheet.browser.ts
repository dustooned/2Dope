import { Project } from '../core/project';
import { newEffect, readEffects, param, effectsKey } from '../core/effects';
import { BUILTIN_PRESETS, readPreset, captureEffects } from '../core/presets';
import { drawComp, releaseScratch } from '../view/composite';
import { drawEffected, effectCacheBudget } from '../view/effects';
import { newComp, compLayer } from '../core/comp';
import { exportSpriteSheet, planSpriteSheet, type SpriteOptions } from './spritesheet';
import { readZip } from './zip';
import { captureProject, loadProjectFile } from './projectio';
let passed = 0, failed = 0;
const assert = (v: unknown, message: string) => { if (!v) throw new Error(message); };
async function check(name: string, run: () => void | Promise<void>) { try { await run(); passed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `PASS: ${name}` })); } catch(e) { failed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `FAIL: ${name}: ${e}` })); } }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pixels = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((n,i) => n === b[i]);
const opts: SpriteOptions = { name: 'walk', range: 'all', start: 0, end: 8, columns: 4, pivot: 'bottom-center', loop: true };
const fx = { ...newEffect('dither', 'pixel', 1), palette: 'bw' as const, method: 'bayer2' as const, size: 1, params: { pageAnchor: true } };
function art(left: number, hard = false, anchored = true, shadow = false) {
  const e = { ...fx, size: 2, params: { pageAnchor: anchored, hard } };
  const effects = shadow ? [{ ...newEffect('shadow', 's', 1), amount: 3, size: 0, params: { opacity: 0 } }, e] : [e];
  const c = drawEffected({ id: 'test', effects }, 0, 32, 24, 'all', 0, g => { g.fillStyle = 'rgba(128,128,128,0.7)'; g.fillRect(left, 4, 24-left, 14); })!;
  return { px: pixels(c).slice(), w: c.width };
}
await check('Changing sprite bounds keeps page phase in soft alpha and Hard edges', () => {
  for (const hard of [false,true]) {
    const a = art(2,hard), b = art(4,hard);
    for(let y=4;y<18;y++) for(let x=4;x<24;x++) { const i=(y*a.w+x)*4; assert(same(a.px.slice(i,i+4), b.px.slice(i,i+4)), 'page phase shifted'); }
    const alphas = new Set(Array.from(a.px).filter((_,i)=>i%4===3));
    assert(hard ? [...alphas].every(a=>a===0||a===255) : [...alphas].some(a=>a>0&&a<255), 'wrong alpha');
  }
});
await check('Legacy mode retains crop-relative phase; page anchor survives padding', () => {
  const a=art(2,false,false), b=art(4,false,false); let differences=0;
  for(let y=4;y<18;y++) for(let x=4;x<24;x++) if(a.px[(y*a.w+x)*4]!==b.px[(y*b.w+x)*4]) differences++;
  assert(differences>0,'legacy unexpectedly changed');
  const plain=art(2), padded=art(2,false,true,true), pad=(padded.w-plain.w)/2;
  for(let y=4;y<18;y++) for(let x=2;x<24;x++) assert(same(plain.px.slice((y*plain.w+x)*4,(y*plain.w+x)*4+4),padded.px.slice(((y+pad)*padded.w+x+pad)*4,((y+pad)*padded.w+x+pad)*4+4)), 'padding moved page phase');
});
const p=new Project(64,64); p.comp.fps=12; p.comp.duration=8; p.comp.background='#fff';
p.layer.exposures=[];
for(let i=0;i<4;i++) {
  const d=p.newDrawing(), g=d.line.getContext('2d')!;
  g.fillStyle='rgba(128,128,128,0.7)'; g.fillRect(6+i*2,8,28-i*2,40);
  g.fillStyle=['#f00','#0f0','#00f','#ff0'][i]!;g.fillRect(28,50,8,6);
  d.rev++;p.layer.exposures.push({drawing:d.id,length:[2,2,1,3][i]!});
}
p.layer.effects=[fx];
const hold={ pin:async(_d: unknown)=>{},unpin:(_d: unknown)=>{} };
let exported: Awaited<ReturnType<typeof exportSpriteSheet>>;
await check('12 FPS walk A A B B C D D D exports transparent 4 × 2 PNG + versioned JSON', async()=>{
  exported=await exportSpriteSheet(p,opts,false,new AbortController().signal,hold,()=>{});
  const files=await readZip(new Uint8Array(await exported.blob.arrayBuffer()));
  assert(files.size===2 && files.has('walk.png') && files.has('walk.json'),'ZIP pair');
  const m=JSON.parse(new TextDecoder().decode(files.get('walk.json')));
  assert(m.version===1&&m.clip==='walk'&&m.fps===12&&m.loop&&m.grid.frameCount===8&&m.pivot.x===32&&m.pivot.y===64,'metadata');
  const img=await createImageBitmap(new Blob([exported.png as BlobPart])); const c=canvas(img.width,img.height);c.getContext('2d')!.drawImage(img,0,0);img.close();
  assert(c.width===256&&c.height===128,'dimensions');
  const g=c.getContext('2d')!, direct=canvas(64,64), dg=direct.getContext('2d')!;
  const cells: Uint8ClampedArray[]=[];
  for(let i=0;i<8;i++){ dg.clearRect(0,0,64,64);drawComp(dg,p,p.comp.id,i,{export:true,backgrounds:false}); const cell=g.getImageData(i%4*64,Math.floor(i/4)*64,64,64).data; assert(same(cell,pixels(direct)),`cell ${i} differs from direct render`);cells.push(cell); }
  assert(same(cells[0]!,cells[1]!)&&same(cells[2]!,cells[3]!)&&same(cells[5]!,cells[6]!)&&same(cells[6]!,cells[7]!)&&!same(cells[1]!,cells[2]!), 'hold timing');
  assert(cells.every(c=>c[3]===0),'background is not transparent');
  // Captured by the local proof runner for an actual Godot import.
  (window as unknown as { spriteProof: unknown }).spriteProof={ png: Array.from(exported.png), manifest:m };
  document.body.append(Object.assign(document.createElement('img'),{src:URL.createObjectURL(new Blob([exported.png as BlobPart])),alt:'Verified 12 FPS walk sheet'}));
});
await check('Playback range, partial row and explicit middle-of-hold excerpt keep source ticks',async()=>{
  p.comp.playbackRange={start:1,end:6};
  const r=await exportSpriteSheet(p,{...opts,range:'playback',pivot:'center',loop:false},false,new AbortController().signal,hold,()=>{});
  assert(r.manifest.frames.map(f=>f.sourceFrame).join(',')==='2,3,4,5,6'&&!r.manifest.loop&&r.manifest.pivot.y===32,'range metadata');
  const img=await createImageBitmap(new Blob([r.png as BlobPart]));const c=canvas(img.width,img.height); c.getContext('2d')!.drawImage(img,0,0);img.close();assert(c.getContext('2d')!.getImageData(64,64,192,64).data.every(v=>v===0),'unused cells not empty');
  assert(planSpriteSheet(p,{...opts,range:'explicit',start:2,end:5},false).frames===3,'explicit range');
});
await check('Nested transformed sprite with shape mask packs exactly like direct rendering',async()=>{
  const root=newComp('root','Nested',64,64,12);root.duration=8;const place=compLayer('placed','Sprite',p.comp,root);place.transform.rotation.value=10;
  const { newShapeMask, ellipsePath }=await import('../core/shapemask');
  // Use the source layer mask, including alpha, before transforming the nested page.
  p.layer.shapeMasks=[newShapeMask(ellipsePath(30,32,25,27),'Sprite mask')];
  root.layers=[place];p.comps.set(root.id,root);const previous=p.main;p.main=p.activeComp=root.id;
  try { const r=await exportSpriteSheet(p,opts,false,new AbortController().signal,hold,()=>{});const img=await createImageBitmap(new Blob([r.png as BlobPart]));const c=canvas(img.width,img.height);c.getContext('2d')!.drawImage(img,0,0);img.close();const direct=canvas(64,64);drawComp(direct.getContext('2d')!,p,root.id,4,{export:true,backgrounds:false});assert(same(c.getContext('2d')!.getImageData(0,64,64,64).data,pixels(direct)),'nested mismatch'); }
  finally{p.main=p.activeComp=previous;p.layer.shapeMasks=undefined;}
});
await check('Cancellation and failed residency release pins and restore cache; retry succeeds',async()=>{
  const abort=new AbortController();let pins=0,unpins=0;const cache=effectCacheBudget;
  try{await exportSpriteSheet(p,opts,false,abort.signal,{pin:async()=>{pins++;},unpin:()=>{unpins++;}},n=>{if(n===2)abort.abort();});throw new Error('cancel succeeded');}catch(e){assert(e instanceof DOMException&&e.name==='AbortError','wrong cancel error');}
  assert(pins===unpins&&effectCacheBudget===cache,'cancel leaked');pins=unpins=0;
  try{await exportSpriteSheet(p,opts,false,new AbortController().signal,{pin:async()=>{pins++;throw new Error('decode failed');},unpin:()=>{unpins++;}},()=>{});throw new Error('failure succeeded');}catch(e){assert(String(e).includes('decode failed'),'wrong error');}
  assert(pins===unpins&&effectCacheBudget===cache,'decode leaked');
  await exportSpriteSheet(p,opts,true,new AbortController().signal,hold,()=>{});
});
await check('Legacy settings and new game preset survive project and preset round trips',async()=>{
  const old=readEffects([{...fx,params:undefined}])![0]!;
  assert(!param(old,'pageAnchor'),'legacy anchor default');
  assert(effectsKey({id:'x',effects:[old]},0)!==effectsKey({id:'x',effects:[fx]},0),'cache signature unchanged');
  const preset=BUILTIN_PRESETS.find(p=>p.id==='game-pixels')!;const read=readPreset(JSON.parse(JSON.stringify(preset)));assert(read.kind==='effects'&&param(read.effects[0]!,'pageAnchor'),'preset dropped anchor');
  p.layer.effects=[fx];const captured=await captureProject(p,{mode:'archive'}).settle();const loaded=loadProjectFile(captured.file).project;
  assert(param(loaded.layer.effects![0]!,'pageAnchor'),'file dropped anchor');
  const saved=readPreset(JSON.parse(JSON.stringify(captureEffects(p.layer,0,'saved','My game'))));assert(saved.kind==='effects'&&param(saved.effects[0]!,'pageAnchor'),'saved preset dropped anchor');
});
await check('Parked drawing pixels are decoded through real Residency before packing',async()=>{
  const { Residency }=await import('../core/residency');const { domPlaneOps }=await import('../view/planeops');const { encodePng }=await import('./codec');
  for(const e of p.layer.exposures){const d=p.drawing(e.drawing);const bytes=await encodePng(d.line);d.parked={rev:d.rev,line:{key:null,bytes},fill:null};d.line.width=d.line.height=0;}
  const residency=new Residency(domPlaneOps,async()=>null,4*1024*1024);residency.setProject(p);
  const r=await exportSpriteSheet(p,opts,false,new AbortController().signal,residency,()=>{});
  assert(r.png.length===exported.png.length&&r.png.every((v,i)=>v===exported.png[i]),'parked export differs');
});
await check('Oversized sheet is refused before any pixels are pinned',async()=>{
  let pins=0;try{await exportSpriteSheet(p,{...opts,columns:256},true,new AbortController().signal,{pin:async()=>{pins++;},unpin:()=>{}},()=>{});throw new Error('oversize succeeded');}catch(e){assert(String(e).includes('device limit'),'wrong oversize error');}assert(!pins,'allocated before preflight');
});
// Real Share controls, native Make/Cancel/Save flow on this disposable origin.
await check('Share Sprite Sheet controls, range preview, Make, Save and invalid-range recovery',async()=>{
  const win=(document.querySelector('#app') as HTMLIFrameElement).contentWindow as Window & {__2dope:any;__files:any};
  const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
  const until=async(fn:()=>unknown)=>{for(let i=0;i<600;i++){if(fn())return;await wait(100);}throw new Error('UI timeout');};
  await until(()=>{win.document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d=>d.close());return win.__files?.current;});await wait(500);
  const app=win.__2dope;await win.__files.newProject({name:'Sprite UI',width:64,height:64});win.document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d=>d.close());win.document.body.classList.remove('gallery-open');
  app.project.comp.duration=8;app.project.comp.fps=12;app.project.comp.playbackRange={start:2,end:7};
  app.project.layer.exposures[0].length=8; app.project.drawing(app.project.layer.exposures[0].drawing).line.getContext('2d').fillRect(10,10,20,40);
  app.project.layer.effects=[{...fx,params:undefined}]; app.openEffects(app.project.layer.id);
  const panel=win.document.querySelector<HTMLElement>('.fxpanel')!;
  [...panel.querySelectorAll<HTMLButtonElement>('.fx-mode button')].find(b=>b.textContent==='Advanced')!.click();
  const toggle=panel.querySelector<HTMLButtonElement>('[aria-label="Page-anchored ordered pattern"]')!;
  assert(toggle?.getAttribute('aria-checked')==='false','new option must be opt-in');
  toggle.click(); assert(app.project.layer.effects[0].params.pageAnchor===true,'toggle did not apply');
  app.history.undo(); assert(!app.project.layer.effects[0].params?.pageAnchor,'toggle did not undo');
  app.history.redo(); assert(app.project.layer.effects[0].params.pageAnchor===true,'toggle did not redo');
  panel.querySelector<HTMLButtonElement>('.fx-x')?.click();
  win.document.querySelector<HTMLButtonElement>('.bub-modes [data-mode="share"]')!.click();await until(()=>win.document.querySelector('.share:not([hidden]) .share-kinds button'));
  const doc=win.document;doc.querySelector<HTMLButtonElement>('[data-share-kind="sprite"]')!.click();
  const select=(label:string,value:string)=>{const e=doc.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;e.value=value;e.dispatchEvent(new Event('change'));};
  select('Frame range','playback');assert(doc.querySelector('.share-summary')!.textContent!.includes('frames 3–7'),'range summary');
  doc.querySelector<HTMLButtonElement>('.share-play')!.click();await wait(260);assert(app.frame>=2&&app.frame<7,'preview outside range');doc.querySelector<HTMLButtonElement>('.share-play')!.click();
  select('Loop','false');select('Fixed pivot','center');
  doc.querySelector<HTMLButtonElement>('.share-first')!.click();doc.querySelector<HTMLButtonElement>('.share-play')!.click();await wait(650);
  assert(app.frame===6&&doc.querySelector('.share-play')!.getAttribute('aria-label')==='Play','play once did not stop');
  const columns=doc.querySelector<HTMLInputElement>('input[aria-label="Columns"]')!;columns.value='256';columns.dispatchEvent(new Event('input'));assert(doc.querySelector<HTMLButtonElement>('.share-go')!.disabled,'oversize allowed');
  select('Frame range','explicit');const restoredColumns=doc.querySelector<HTMLInputElement>('input[aria-label="Columns"]')!;restoredColumns.value='4';restoredColumns.dispatchEvent(new Event('input'));
  const end=doc.querySelector<HTMLInputElement>('input[aria-label="End frame"]')!;end.value='99';end.dispatchEvent(new Event('input'));assert(doc.querySelector<HTMLButtonElement>('.share-go')!.disabled,'bad range enabled');end.value='7';end.dispatchEvent(new Event('input'));
  doc.querySelector<HTMLButtonElement>('.share-go')!.click();doc.querySelector<HTMLButtonElement>('.share-go')!.click();
  await until(()=>doc.querySelector('.share-status')?.textContent?.startsWith('Stopped.'));assert(!doc.querySelector('.share-save'),'cancel exposed file');
  doc.querySelector<HTMLButtonElement>('.share-go')!.click();await until(()=>doc.querySelector('.share-save'));
  const zip=await readZip(new Uint8Array(await (await fetch(doc.querySelector<HTMLAnchorElement>('.share-save')!.href)).arrayBuffer()));
  const manifest=JSON.parse(new TextDecoder().decode(zip.get('walk.json')));assert(!manifest.loop&&manifest.pivot.y===32&&manifest.sourceRange.start===3&&manifest.sourceRange.end===7,'UI choices not exported');
  assert(doc.querySelector<HTMLAnchorElement>('.share-save')!.download.endsWith('-sprites.zip'),'wrong file');assert(doc.querySelector('img[alt="Exported transparent sprite grid"]'),'missing PNG preview');
  doc.querySelector<HTMLButtonElement>('.share-back')!.click();
});
releaseScratch();document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
