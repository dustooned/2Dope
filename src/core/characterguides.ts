export interface Proportions { heads: number; shoulders: number; hips: number; torso: number; limbs: number; roundness: number }
export const CHARACTER_PRESETS: {name:string; proportions:Proportions}[] = [
  {name:'Anime / Manga',proportions:{heads:6.5,shoulders:1.8,hips:1.5,torso:.43,limbs:1,roundness:.65}},
  {name:'Heroic Comics',proportions:{heads:8,shoulders:2.6,hips:1.7,torso:.48,limbs:1,roundness:.2}},
  {name:'Cartoon',proportions:{heads:4.5,shoulders:1.7,hips:1.6,torso:.45,limbs:.85,roundness:.85}},
  {name:'Chibi',proportions:{heads:2.5,shoulders:1.2,hips:1.2,torso:.5,limbs:.75,roundness:1}},
];
export interface CharacterGuides {
  canvas?: {width:number;height:number;scale:number;x:number;y:number};
  version:1; proportions:Proportions; view:'turnaround'|'front'|'three-quarter'|'side'|'back';
  display:'silhouette'|'construction'|'gesture'; grid:boolean; opacity:number;
  profiles:{name:string; proportions:Proportions}[];
}
export const PROPORTION_FIELDS = [
  ['heads','Head units',2,9,.1],['shoulders','Shoulder width',.7,3,.05],['hips','Hip width',.6,2.8,.05],
  ['torso','Torso length',.25,.65,.01],['limbs','Limb length',.6,1.4,.05],['roundness','Rounded shapes',0,1,.05],
] as const;
function proportions(raw:unknown):Proportions {
  const r=(raw&&typeof raw==='object'?raw:{}) as Partial<Proportions>,p={...CHARACTER_PRESETS[0]!.proportions};
  for(const [key,,min,max] of PROPORTION_FIELDS){const n=r[key];if(typeof n==='number'&&Number.isFinite(n))p[key]=Math.max(min,Math.min(max,n));}return p;
}
export function readCharacterGuides(raw:unknown):CharacterGuides|undefined {
  if(!raw||typeof raw!=='object'||(raw as CharacterGuides).version!==1)return;
  const r=raw as CharacterGuides;
  const names=new Set<string>(),profiles:CharacterGuides['profiles']=[];
  if(Array.isArray(r.profiles))for(const entry of r.profiles.slice(0,16)){if(!entry||typeof entry.name!=='string')continue;const name=entry.name.trim().slice(0,40),key=name.toLowerCase();if(!name||names.has(key))continue;names.add(key);profiles.push({name,proportions:proportions(entry.proportions)});}
  const c=r.canvas,canvas=c&&[c.width,c.height,c.scale,c.x,c.y].every(Number.isFinite)&&c.width>=1&&c.width<=8192&&c.height>=1&&c.height<=8192&&c.scale>0&&c.scale<=10000&&Math.abs(c.x)<=1e6&&Math.abs(c.y)<=1e6?{width:c.width,height:c.height,scale:c.scale,x:c.x,y:c.y}:undefined;
  return {version:1,...(canvas?{canvas}:{}),proportions:proportions(r.proportions),view:['turnaround','front','three-quarter','side','back'].includes(r.view)?r.view:'turnaround',display:['silhouette','construction','gesture'].includes(r.display)?r.display:'silhouette',grid:r.grid!==false,opacity:typeof r.opacity==='number'&&Number.isFinite(r.opacity)?Math.max(.05,Math.min(.6,r.opacity)):.2,profiles};
}
export function defaultCharacterGuides():CharacterGuides{return readCharacterGuides({version:1})!;}
