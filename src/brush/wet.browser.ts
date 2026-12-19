import { cloneBrush, dyn, PRESETS } from '../core/brush';
import { strokeLength, type StrokeRecord } from '../core/stroke';
import { dabsForStroke } from './dabs';
import { RasterEngine, makeCanvas } from './raster';
import { App } from '../app';
import { Project } from '../core/project';
import { buildPanel } from '../ui/panel';
import { captureProject, loadProjectFile } from '../io/projectio';
import { parseProjectFile, stringifyProjectFile } from '../io/schema';
const assert=(ok:unknown,why:string)=>{if(!ok)throw new Error(why);};
let passed=0,failed=0;
async function check(name:string,run:()=>void|Promise<void>){try{await run();passed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`}));}catch(e){failed++;document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`}));}}
const brush=cloneBrush(PRESETS.find(b=>b.name==='Watercolor')!);Object.assign(brush,{size:20,grain:0,hardness:1,flow:.7,smoothing:0,opacity:1,taperStart:0,taperEnd:0});brush.sizeDyn=dyn('off');brush.opacityDyn=dyn('off');brush.flowDyn=dyn('off');
const rec:StrokeRecord={id:'wet',tool:'brush',color:'#ff0000',seed:7,brush,points:Array.from({length:48},(_,i)=>({x:15+i*3,y:32,pressure:1,tiltX:0,tiltY:0,t:i*8}))};
function paint(record=rec,chunk=1000,mask:Uint8Array|null=null,w=180,h=64){
  const cv=makeCanvas(w,h),g=cv.getContext('2d')!;g.fillStyle='#0000ff';g.fillRect(0,0,55,h);
  const before=g.getImageData(0,0,w,h),engine=new RasterEngine(w,h);engine.bind(cv);engine.begin(record,mask);
  const dabs=dabsForStroke(record.brush,record.seed,record.points,strokeLength(record.points));for(let i=0;i<dabs.length;i+=chunk)engine.addDabs(dabs.slice(i,i+chunk));
  const commit=engine.commit();return {cv,g,before,commit,pixels:g.getImageData(0,0,w,h).data};
}
await check('Picked-up blue travels beyond the source patch; legacy pull resets to red',()=>{
  const live=paint(),legacy=paint({...rec,brush:{...brush,wetLive:undefined}}),k=(32*180+75)*4;
  assert(live.pixels[k+2]!>legacy.pixels[k+2]!+10,'no carried pigment past source');
});
await check('Input batch boundaries and deterministic replay produce identical pixels',()=>{
  const a=paint().pixels,b=paint(rec,1).pixels,c=paint(rec,7).pixels;
  assert(a.every((v,i)=>v===b[i]&&v===c[i]),'event batch changed wet rendering');
});
await check('Symmetry copies keep separate pigment paths across input batches',()=>{
  const record={...rec,sym:{mode:'vertical' as const,cx:90,cy:32}};
  const a=paint(record).pixels,b=paint(record,1).pixels;
  assert(a.every((v,i)=>v===b[i]),'symmetry reservoir changed at input boundary');
});
await check('Selection excludes both colour pickup and painting; eraser ignores watercolor',()=>{
  const mask=new Uint8Array(180*64);for(let y=0;y<64;y++)for(let x=65;x<180;x++)mask[y*180+x]=1;
  const a=paint(rec,5,mask);assert(a.pixels[(32*180+75)*4+2]===0,'unselected blue contaminated paint');
  assert(a.pixels[2]===255,'unselected source changed');
  const eraser={...rec,tool:'eraser' as const};const b=paint(eraser),c=paint({...eraser,brush:{...brush,wetLive:undefined}});assert(b.pixels.every((v,i)=>v===c.pixels[i]),'wet settings changed eraser');
});
await check('Stroke snapshots restore exact original and committed pixels for Undo/Redo',()=>{
  const a=paint();assert(a.commit,'missing commit');a.g.putImageData(a.commit!.before,a.commit!.rect.x,a.commit!.rect.y);assert(a.g.getImageData(0,0,180,64).data.every((v,i)=>v===a.before.data[i]),'Undo pixels differ');
  a.g.putImageData(a.commit!.after,a.commit!.rect.x,a.commit!.rect.y);assert(a.g.getImageData(0,0,180,64).data.every((v,i)=>v===a.pixels[i]),'Redo pixels differ');
});
await check('1080p wet stroke reads tiles, never a full page at pen-down',()=>{
  const cv=makeCanvas(1920,1080),g=cv.getContext('2d')!,engine=new RasterEngine(1920,1080);engine.bind(cv);let max=0,reads=0;
  const original=g.getImageData.bind(g);g.getImageData=((x:number,y:number,w:number,h:number)=>{max=Math.max(max,w*h);reads++;return original(x,y,w,h);}) as typeof g.getImageData;
  const start=performance.now();engine.begin(rec);assert(reads===0,'pen-down read pixels');engine.addDabs(dabsForStroke(rec.brush,rec.seed,rec.points,strokeLength(rec.points)));const ms=performance.now()-start;
  assert(reads>0&&max<=4096,'read beyond tile budget');engine.cancel();
  document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`Measured: 1080p wet stroke ${ms.toFixed(1)} ms, ${reads} tile reads, largest ${max*4} bytes`}));
});
await check('Native project roundtrip retains opt-in wet parameters',async()=>{
  const p=new Project(180,64);p.drawing(p.exposures[0]!.drawing).vectors.push(structuredClone(rec));
  const {file}=await captureProject(p).settle();const restored=loadProjectFile(parseProjectFile(stringifyProjectFile(file))).project;
  const b=restored.drawing(restored.exposures[0]!.drawing).vectors[0]!.brush;
  assert(b.wetLive===true&&b.wetWater===brush.wetWater&&b.wetLoad===brush.wetLoad,'archive lost wet behavior');
});
await check('Watercolor panel edits future brush settings without changing the document',async()=>{
  const key='2dope.m0.brush',old=localStorage.getItem(key),stage=document.createElement('div'),canvas=document.createElement('canvas'),panel=document.createElement('div');
  stage.append(canvas);document.body.append(stage,panel);
  try {
    const app=new App(canvas,stage);app.loadProject(new Project(128,128));app.setBrush(cloneBrush(brush));buildPanel(app,panel);
    const undo=app.history.peekUndo();
    const row=(label:string)=>[...panel.querySelectorAll('label')].find(e=>e.textContent?.startsWith(label))!;
    const water=row('Water').querySelector<HTMLInputElement>('input[type="range"]')!;water.value='.8';water.dispatchEvent(new Event('input'));
    const load=row('Paint load').querySelector<HTMLInputElement>('input[type="range"]')!;load.value='.3';load.dispatchEvent(new Event('input'));
    const on=[...panel.querySelectorAll('label')].find(e=>e.textContent?.includes('Carry wet paint'))!.querySelector<HTMLInputElement>('input')!;on.click();
    assert(app.brush.wetWater===.8&&app.brush.wetLoad===.3&&app.brush.wetLive===false,'controls did not apply');
    assert(app.history.peekUndo()===undo,'tuning brush edited document');
  } finally {if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);stage.remove();panel.remove();}
});
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
