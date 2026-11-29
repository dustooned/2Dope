import { cloneBrush, PRESETS } from '../core/brush';
import type { Drawing } from '../core/project';
import { strokeLength, type StrokeRecord } from '../core/stroke';
import { OnionCache } from '../view/onion';
import { DabWalker, dabBounds, type Dab } from './dabs';
import { RasterEngine, drawDab, makeCanvas, type Rect } from './raster';
let passed=0,failed=0;
function check(text:string,ok:boolean,detail=''){const li=document.createElement('li');li.textContent=`${ok?'PASS':'FAIL'}: ${text}${detail&&!ok?` (${detail})`:''}`;document.querySelector('#results')!.append(li);if(ok)passed++;else failed++;}
function report(text:string){const li=document.createElement('li');li.textContent=`Measured: ${text}`;document.querySelector('#results')!.append(li);}
function hash(a:Uint8ClampedArray):string{let n=2166136261;for(const b of a)n=Math.imul(n^b,16777619);return (n>>>0).toString(16);}
// Original document-sized grain implementation, kept only for pixel/texture regression checks.
function legacyStamp(engine:RasterEngine):void {
  const scratch=makeCanvas(engine.width,engine.height),s=scratch.getContext('2d')!;
  const internal=engine as unknown as {clip:(b:ReturnType<typeof dabBounds>)=>Rect|null;stamp:(ctx:CanvasRenderingContext2D,d:Dab,tip:HTMLCanvasElement,grain:number,paper:CanvasPattern|null,alphaScale?:number)=>void};
  internal.stamp=(ctx,d,tip,grain,paper,alphaScale=1)=>{
    if(grain<=0 || !paper){drawDab(ctx,d,tip,alphaScale);return;}
    const r=internal.clip(dabBounds(d));if(!r)return;
    s.clearRect(r.x,r.y,r.w,r.h);drawDab(s,d,tip,alphaScale);s.save();s.globalCompositeOperation='destination-out';s.globalAlpha=Math.min(.95,grain)*(1-.25*d.pressure);s.fillStyle=paper;s.fillRect(r.x,r.y,r.w,r.h);s.restore();
    ctx.save();ctx.globalAlpha=1;ctx.drawImage(scratch,r.x,r.y,r.w,r.h,r.x,r.y,r.w,r.h);ctx.restore();
  };
}
try {
  const engine=new RasterEngine(1920,1080);
  for(const [name,size] of [['Pencil',8],['Pencil',128],['Textured Paint',48],['Textured Paint',128],['Ink',10]] as const) {
    const brush=cloneBrush(PRESETS.find(b=>b.name===name)!);brush.size=size;
    const rec:StrokeRecord={id:'perf',tool:'brush',brush,color:'#1e5070',seed:1979,points:Array.from({length:241},(_,i)=>({x:100+i*6.5,y:500+Math.sin(i/14)*210,pressure:.3+.6*Math.sin(i/240*Math.PI),tiltX:20+i/240*50,tiltY:8,t:i*4}))};
    const target=engine.bound;target.getContext('2d')!.clearRect(0,0,1920,1080);engine.begin(rec);
    const walker=new DabWalker(brush,rec.seed),times:number[]=[];let dabs=0;
    for(let i=0;i<rec.points.length;i+=8){const batch=rec.points.slice(i,i+8).flatMap(p=>walker.push(p));dabs+=batch.length;const t=performance.now();engine.addDabs(batch);engine.displaySource();times.push(performance.now()-t);await new Promise(r=>setTimeout(r,0));}
    const t=performance.now(),commit=engine.commit(),duration=performance.now()-t;
    const pixels=target.getContext('2d')!.getImageData(0,0,1920,1080).data,signature=hash(pixels);
    check(`${name} ${size}px makes a finite, undoable stroke`,!!commit && strokeLength(rec.points)>1000 && commit.after.data.some((n,i)=>i%4===3 && n>0));
    report(`${name} ${size}px: ${dabs} dabs; input batches median ${[...times].sort((a,b)=>a-b)[15]!.toFixed(1)}ms, worst ${Math.max(...times).toFixed(1)}ms; commit ${duration.toFixed(1)}ms; pixels ${signature}`);
    {
      const old=new RasterEngine(1920,1080);legacyStamp(old);old.begin(rec);const walk=new DabWalker(brush,rec.seed);old.addDabs(rec.points.flatMap(p=>walk.push(p)));old.commit();
      const before=old.bound.getContext('2d')!.getImageData(0,0,1920,1080).data;let alpha=0,mass=0,error=0,count=0,maxPremul=0;
      for(let i=0;i<before.length;i+=4){alpha=Math.max(alpha,Math.abs(before[i+3]!-pixels[i+3]!));mass+=before[i+3]!;error+=Math.abs(before[i+3]!-pixels[i+3]!);if(before[i+3]||pixels[i+3])count++;for(let c=0;c<3;c++)maxPremul=Math.max(maxPremul,Math.abs(before[i+c]!*before[i+3]!/255-pixels[i+c]!*pixels[i+3]!/255));}
      report(`Reference ${name} ${size}px: old ${hash(before)}, max alpha error ${alpha}, relative alpha error ${(error/Math.max(1,mass)).toFixed(5)}, max premultiplied RGB error ${maxPremul.toFixed(1)}, marked ${count}`);
      check(`${name} ${size}px retains original grain phase, coverage and color within canvas rounding`,alpha<=2 && maxPremul<=2.05 && error/Math.max(1,mass)<.0001);
    }
  }
  // A pixel brush hardens only what changed each frame: the live picture and the committed pixels
  // must match a stroke that was hardened once, whole.
  for (const symmetry of [false, true]) {
    const brush=cloneBrush(PRESETS.find(b=>b.name==='Pixel Ink')!);brush.size=7;
    const rec:StrokeRecord={id:'pixel',tool:'brush',brush,color:'#1e5070',seed:7,points:Array.from({length:121},(_,i)=>({x:40+i*3,y:150+Math.sin(i/9)*90,pressure:.4+.5*Math.sin(i/120*Math.PI),tiltX:0,tiltY:0,t:i*4})),...(symmetry?{sym:{mode:'vertical' as const,cx:256,cy:150}}:{})};
    const run=(frames:boolean)=>{const e=new RasterEngine(512,300),w=new DabWalker(brush,rec.seed);e.begin(rec);
      for(let i=0;i<rec.points.length;i+=6){e.addDabs(rec.points.slice(i,i+6).flatMap(p=>w.push(p)));if(frames)e.displaySource();}
      const live=e.displaySource().getContext('2d')!.getImageData(0,0,512,300).data;e.commit();
      return {live,done:e.bound.getContext('2d')!.getImageData(0,0,512,300).data};};
    const differs=(a:Uint8ClampedArray,b:Uint8ClampedArray)=>{let n=0;for(let i=3;i<a.length;i+=4)if(Math.abs(a[i]!-b[i]!)>2)n++;return n;};
    const inked=(a:Uint8ClampedArray)=>{let n=0;for(let i=3;i<a.length;i+=4)if(a[i])n++;return n;};
    const once=run(false),again=run(false),each=run(true);
    const live=differs(each.live,once.live),done=differs(each.done,once.done),noise=differs(again.done,once.done);
    check(`Pixel brush hardened frame by frame matches one pass${symmetry?' with symmetry':''}`,live===0&&done===0&&inked(once.done)>500,`live ${live} px, committed ${done} px differ; two one-pass runs differ by ${noise}; ${inked(once.done)} inked`);
  }
  // Undo pixels are read after the stroke, from copies: they must be what the canvas held just
  // before and just after that stroke, however much is painted over it before they are read.
  {
    const engine=new RasterEngine(512,300),target=engine.bound,g=target.getContext('2d')!;
    g.fillStyle='rgba(200,40,90,0.37)';g.fillRect(60,40,300,200);
    const all=()=>new Uint8ClampedArray(g.getImageData(0,0,512,300).data);
    const cut=(data:Uint8ClampedArray,r:{x:number;y:number;w:number;h:number})=>{const out=new Uint8ClampedArray(r.w*r.h*4);for(let y=0;y<r.h;y++)out.set(data.subarray(((r.y+y)*512+r.x)*4,((r.y+y)*512+r.x+r.w)*4),y*r.w*4);return out;};
    // alpha exact; colour within the canvas's own rounding (it differs between two reads of one canvas)
    const same=(a:Uint8ClampedArray,b:Uint8ClampedArray)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i+=4){if(a[i+3]!==b[i+3])return false;for(let k=0;k<3;k++)if(Math.abs(a[i+k]!*a[i+3]!-b[i+k]!*b[i+3]!)/255>1.5)return false;}return true;};
    const draw=(tool:'brush'|'eraser',y:number,seed:number)=>{const brush=cloneBrush(PRESETS.find(b=>b.name==='Ink')!);brush.size=14;
      const rec:StrokeRecord={id:`undo${seed}`,tool,brush,color:'#1e5070',seed,points:Array.from({length:61},(_,i)=>({x:30+i*7,y:y+Math.sin(i/7)*30,pressure:.8,tiltX:0,tiltY:0,t:i*4}))};
      const walk=new DabWalker(brush,seed);engine.begin(rec);engine.addDabs(rec.points.flatMap(p=>walk.push(p)));engine.displaySource();return engine.commit();};
    // twelve strokes at once: more than may wait unread, and each overlaps the one before
    const kept=Array.from({length:12},(_,i)=>{const was=all(),c=draw('brush',60+i*16,100+i)!;return {c,was,is:all()};});
    g.clearRect(0,0,512,300);
    const wrong=kept.filter(k=>!same(k.c.before.data,cut(k.was,k.c.rect))||!same(k.c.after.data,cut(k.is,k.c.rect))).length;
    check('Undo pixels read later match the canvas around each stroke',wrong===0,`${wrong} of ${kept.length} strokes differ`);
    check('A stroke changes the pixels it reports',!same(kept[0]!.c.before.data,kept[0]!.c.after.data));
    check('An eraser over empty paper leaves no Undo step',draw('eraser',150,7)===null);
    const soon=draw('brush',150,8)!;await new Promise(r=>setTimeout(r,1500));
    check('Undo pixels are in memory shortly after the stroke',(engine as unknown as {unread:unknown[]}).unread.length===0&&soon.before.width===soon.rect.w);
  }
  // Onion ghosts laid onto one sheet look as they did drawn one by one.
  {
    const cache=new OnionCache(256,160);
    const drawings=Array.from({length:9},(_,i)=>{const line=makeCanvas(256,160),g=line.getContext('2d')!;g.strokeStyle='#000';g.lineWidth=12;g.beginPath();g.moveTo(10+i*22,10);g.lineTo(60+i*18,150);g.stroke();return {id:`g${i}`,rev:0,line,fill:null,vectors:[],parked:null} as unknown as Drawing;});
    const list=drawings.map((d,i)=>({d,color:i%2?'#ff3b5c':'#2f7bff',alpha:.4*Math.pow(.55,i%4)}));
    const one=makeCanvas(256,160),o=one.getContext('2d')!;o.fillStyle='#fff';o.fillRect(0,0,256,160);o.drawImage(cache.composite(list)!,0,0);
    const each=makeCanvas(256,160),e=each.getContext('2d')!;e.fillStyle='#fff';e.fillRect(0,0,256,160);for(const x of list){e.globalAlpha=x.alpha;e.drawImage(cache.ghost(x.d,x.color)!,0,0);}
    const a=o.getImageData(0,0,256,160).data,b=e.getImageData(0,0,256,160).data;let worst=0;for(let i=0;i<a.length;i++)worst=Math.max(worst,Math.abs(a[i]!-b[i]!));
    check('Onion sheet matches ghosts drawn one by one',worst<=3,`worst channel difference ${worst}`);
    const first=cache.composite(list);drawings[0]!.line.getContext('2d')!.fillRect(0,0,30,30);drawings[0]!.rev=1;
    const after=cache.composite(list)!.getContext('2d')!.getImageData(5,5,1,1).data[3]!;
    check('Onion sheet follows an edited drawing',first!==null&&after>0);
  }
}catch(error){check(String(error),false);}
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
