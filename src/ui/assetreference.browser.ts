import { App } from '../app';
import { Project } from '../core/project';
import { drawingsLayer, newComp } from '../core/comp';
import { ArtworkAssetsUI } from './artworkassets';
import { ReferenceWindow } from './reference';
import { MemoryArtworkStore } from '../io/artworkstore';
import { captureArtwork, packArtwork } from '../io/artwork';

const app = new App(document.querySelector<HTMLCanvasElement>('#canvas')!, document.querySelector<HTMLElement>('#stage')!);
const p = new Project(64,32); app.loadProject(p); app.setWorkspace('draw'); p.comp.background = null;
const art = p.drawing(p.exposures[0]!.drawing); art.line.getContext('2d')!.fillStyle = '#ff0000'; art.line.getContext('2d')!.fillRect(0,0,32,32); art.rev++;
const source = newComp('referenceSource','Turnaround',64,32,12); source.asset = true;
source.layers.push(drawingsLayer('sourceLayer','Character', [{ drawing: art.id, length: 1 }],64,32)); p.comps.set(source.id,source);
const savedBundle = await captureArtwork(p,source.id,async()=>null);
const store = new MemoryArtworkStore(), ref = new ReferenceWindow(app);
const ui = new ArtworkAssetsUI(app,document.querySelector<HTMLElement>('.painting-header')!,store);
let pin = Promise.resolve(); ui.useAsReference = id => pin = ref.useProjectArtwork(id); ui.useSavedReference = b => ref.useSavedArtwork(b); ui.update();
const wait = () => new Promise<void>(r => setTimeout(r,70));
const until = async (test: () => boolean) => { for (let i=0;i<100;i++) { if(test()) return; await wait(); } throw new Error('Timed out'); };
const click = (label: string) => { const b = document.querySelector<HTMLButtonElement>(label === 'Assets' ? 'button[aria-label^="Assets ("]' : `button[aria-label="${label}"]`)!; if (!b || b.disabled) throw new Error(`Missing ${label}`); b.click(); };
const expect = (ok: unknown, msg: string) => { if(!ok) throw new Error(msg); };
const pixels = () => { const cv = document.querySelector<HTMLCanvasElement>('.ref-view')!; return cv.getContext('2d')!.getImageData(0,0,cv.width,cv.height).data; };
let passed=0,failed=0;
async function check(name:string,run:()=>Promise<void>) { try { await run(); passed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`PASS: ${name}`})); } catch(e) { failed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'),{textContent:`FAIL: ${name}: ${e}`})); } }
await check('Use as reference pins project artwork without placing it or changing editor state',async()=>{
  const before=JSON.stringify([...p.comps]),history=app.history.peekUndo(),frame=app.frame;
  click('Assets'); click('Use Turnaround as reference'); await pin;
  expect(ref.open && document.querySelector('.ref-name')!.textContent === 'Turnaround','reference not shown');
  expect(document.activeElement?.getAttribute('aria-label') === 'Reference zoom', 'reference controls did not receive focus');
  expect(pixels().some((v,i)=>i%4===0&&v===255),'red artwork missing');
  expect(before===JSON.stringify([...p.comps])&&history===app.history.peekUndo()&&frame===app.frame,'pin edited project');
});
await check('Zoom, drag, hide/show and project switching keep a pinned snapshot',async()=>{
  const select=document.querySelector<HTMLSelectElement>('[aria-label="Reference zoom"]')!;
  const before=pixels().slice(); select.value='4'; select.dispatchEvent(new Event('change')); expect(pixels().some((v,i)=>v!==before[i]),'zoom had no effect');
  const body=document.querySelector<HTMLElement>('.ref-body')!, zoomed=pixels().slice();
  for(const [type,x] of [['pointerdown',100],['pointermove',150],['pointerup',150]] as const) body.dispatchEvent(new PointerEvent(type,{pointerId:5,clientX:x,clientY:100,bubbles:true}));
  expect(pixels().some((v,i)=>v!==zoomed[i]),'drag did not pan');
  click('Close the reference'); expect(!ref.open,'close did not hide'); ref.toggle();
  app.loadProject(new Project(32,32)); ui.update(); ref.refresh(); await wait();
  expect(ref.open&&document.querySelector('.ref-name')!.textContent==='Turnaround'&&document.querySelector('.ref-count')!.textContent==='1 / 1','snapshot lost at project switch');
  expect(pixels().some((v,i)=>i%4===0&&v===255),'snapshot followed new blank project');
});
await check('My Assets pins saved artwork at another canvas size without importing or placing it',async()=>{
  const bundle=savedBundle;
  await store.put({archive:packArtwork(bundle),card:{id:'saved',name:'Saved turnaround',created:Date.now(),width:64,height:32,fps:12,frames:1,layers:1,thumb:null}});
  const before=JSON.stringify([...app.project.comps]),history=app.history.peekUndo();
  ref.close(); click('Assets'); click('My Assets'); await until(()=>!!document.querySelector('[aria-label="Use saved Saved turnaround as reference"]'));
  click('Use saved Saved turnaround as reference'); await until(()=>ref.open&&document.querySelector('.ref-count')!.textContent==='2 / 2');
  expect(JSON.stringify([...app.project.comps])===before&&app.history.peekUndo()===history,'saved reference imported artwork');
  expect(document.querySelector('.ref-name')!.textContent==='Saved turnaround','wrong library snapshot');
});
await check('Current artwork can be pinned, keyboard-stepped and unpinned; panel fits the viewport',async()=>{
  ref.close(); click('Assets'); click('Use current artwork as reference'); await pin;
  expect(document.querySelector('.ref-count')!.textContent==='3 / 3','current artwork not added');
  const node=document.querySelector<HTMLElement>('.refwin')!;
  node.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true})); expect(document.querySelector('.ref-count')!.textContent==='2 / 3','keyboard stepping failed');
  click('Unpin reference'); expect(document.querySelector('.ref-count')!.textContent==='2 / 2','unpin failed');
  const r=node.getBoundingClientRect(); expect(r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&document.querySelector('.ref-body')!.getBoundingClientRect().height>0,'panel does not fit');
  node.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); expect(!ref.open,'Escape failed');
});
document.querySelector('#summary')!.textContent=`${passed} passed, ${failed} failed`;
