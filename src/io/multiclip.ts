import { exportComp } from '../core/comp';
import { sanitizeName } from './exportplan';
import { exportSpriteFrameFiles, planSpriteSheet, type SpriteOptions } from './spritesheet';
import { writeZip, type ZipFile } from './zip';
import type { Project } from '../core/project';

export function planMultiClip(project: Project, ids: readonly string[], options: SpriteOptions, lite: boolean, budget?: number) {
  const comp=exportComp(project)??project.comp;
  if (!ids.length || new Set(ids).size!==ids.length) throw new Error('Select at least one saved animation, without duplicates.');
  const used=new Set<string>();
  const clips=ids.map(id=>{
    const r=comp.animationRanges?.find(r=>r.id===id); if(!r)throw new Error('A selected animation no longer exists. Select the clips again.');
    const opts={...options,name:r.name,range:'explicit' as const,start:r.start,end:r.end,loop:r.loop,delivery:'frames' as const};
    const plan=planSpriteSheet(project,opts,lite,budget); let folder=sanitizeName(r.name),n=2;
    const base=folder;while(used.has(folder.toLowerCase()))folder=`${base}-${n++}`;used.add(folder.toLowerCase());
    return {id,folder,options:opts,plan};
  });
  const packedLimit=Math.min(...clips.map(c=>c.plan.packedLimit));
  if(clips.reduce((n,c)=>n+c.plan.frames+2,2)>50_000)throw new Error('Too many frame files in one batch. Select fewer clips.');
  if(clips.reduce((n,c)=>n+c.plan.frames*(c.plan.cellWidth*c.plan.cellHeight*4+65536),0)>packedLimit)throw new Error('Selected animations exceed the batch memory limit. Select fewer clips or smaller output cells.');
  return {clips,packedLimit,frames:clips.reduce((n,c)=>n+c.plan.frames,0)};
}
export async function exportMultiClip(project: Project, ids: readonly string[], options: SpriteOptions, lite: boolean, signal: AbortSignal,
  hold: Parameters<typeof exportSpriteFrameFiles>[4], progress: (done:number,total:number)=>void, budget=(lite?120:300)*1024*1024) {
  const batch=planMultiClip(project,ids,options,lite,budget), signature=JSON.stringify([...project.comps]);
  const check=()=>{signal.throwIfAborted();if(JSON.stringify([...project.comps])!==signature)throw new Error('Project changed during export. Try again.');};
  const files:ZipFile[]=[], clips:{id:string;name:string;folder:string;settings:string}[]=[];let bytes=0,done=0;
  for(const clip of batch.clips){
    check();const remaining=Math.min(budget,(lite?64:256)*1024*1024)-4*bytes;
    const result=await exportSpriteFrameFiles(project,clip.options,lite,signal,hold,(n)=>progress(done+n,batch.frames),remaining);check();
    for(const f of result.files){bytes+=f.data.byteLength;if(bytes>batch.packedLimit)throw new Error('Batch memory limit exceeded. Export fewer clips.');files.push({name:`${clip.folder}/${f.name}`,data:f.data});}
    clips.push({id:clip.id,name:clip.plan.name,folder:clip.folder,settings:`${clip.folder}/clip.json`});done+=clip.plan.frames;
  }
  const index={format:'2dope-animation-batch',version:1,clips};
  files.push({name:'animations.json',data:new TextEncoder().encode(JSON.stringify(index,null,2))},{name:'README.txt',data:new TextEncoder().encode('Extract this ZIP. Each animation folder contains numbered transparent PNGs, clip.json and its own GDevelop import instructions. Import each folder as a separate Sprite animation. This is a manual handoff, not a native GDevelop project. Keep filenames, cell dimensions and timing stable when replacing artwork.\n')});
  check();if(files.reduce((n,f)=>n+f.data.byteLength,0)>batch.packedLimit)throw new Error('Batch memory limit exceeded.');const zip=writeZip(files);check();
  return {blob:new Blob([zip as BlobPart],{type:'application/zip'}),manifest:index};
}
