import type { App } from '../app';
import { CHARACTER_PRESETS, defaultCharacterGuides, PROPORTION_FIELDS, type CharacterGuides } from '../core/characterguides';
import { el } from './dom';
import { decorate } from './icons';

export class CharacterGuidesUI {
  readonly panel=el('section',{class:'character-guide-panel',role:'dialog','aria-label':'Character guides',hidden:''});
  private quick=el('button',{type:'button',class:'character-guide-quick',hidden:'','aria-label':'Hide character guide'},'Hide guide');
  private restore=el('button',{type:'button',class:'character-guide-restore','aria-label':'Show controls',title:'Show controls · drag to move'},'Show controls');
  constructor(private app:App){
    document.body.append(this.panel,this.quick,this.restore);
    this.panel.addEventListener('keydown',e=>{if(e.key==='Escape'){this.hide();e.preventDefault();}e.stopPropagation();});
    this.quick.onclick=()=>this.visibility(!this.app.characterGuideVisible);
    let down:{x:number;y:number;left:number;top:number}|null=null,moved=false;
    this.restore.onpointerdown=e=>{if(e.button!==0)return;const r=this.restore.getBoundingClientRect();down={x:e.clientX,y:e.clientY,left:r.left,top:r.top};moved=false;this.restore.setPointerCapture(e.pointerId);};
    this.restore.onpointermove=e=>{if(!down)return;if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)moved=true;if(!moved)return;this.restore.style.right='auto';this.restore.style.left=`${Math.max(0,Math.min(innerWidth-this.restore.offsetWidth,down.left+e.clientX-down.x))}px`;this.restore.style.top=`${Math.max(0,Math.min(innerHeight-44,down.top+e.clientY-down.y))}px`;};
    this.restore.onpointerup=()=>{down=null;};this.restore.onpointercancel=()=>{down=null;moved=true;};
    this.restore.onclick=e=>{if((!moved||e.detail===0)&&this.app.uiHidden)this.app.toggleUI();moved=false;};
    const previous=app.onProjectLoaded;app.onProjectLoaded=()=>{previous();this.hide();this.app.characterGuidePreview=undefined;this.sync();};
    const change=app.onCharacterGuideChange;app.onCharacterGuideChange=()=>{change();if(!this.panel.hidden)this.render();this.sync();};
    addEventListener('resize',()=>{if(this.restore.style.left)this.restore.style.left=`${Math.max(0,Math.min(innerWidth-this.restore.offsetWidth,parseFloat(this.restore.style.left)))}px`;if(this.restore.style.top)this.restore.style.top=`${Math.max(0,Math.min(innerHeight-44,parseFloat(this.restore.style.top)))}px`;});
    decorate(this.quick,'canvas');this.sync();
  }
  show(){this.panel.hidden=false;this.render();}
  hide(){this.panel.hidden=true;this.app.characterGuidePreview=undefined;this.app.requestRender();}
  private sync(){this.quick.hidden=!this.app.project.characterGuides;this.quick.querySelector('.lbl')!.textContent=this.app.characterGuideVisible?'Hide guide':'Show guide';this.quick.setAttribute('aria-label',this.app.characterGuideVisible?'Hide character guide':'Show character guide');}
  private current(){return structuredClone(this.app.project.characterGuides ?? defaultCharacterGuides());}
  private visibility(on:boolean){if(on&&!this.app.project.characterGuides)this.app.setCharacterGuides(defaultCharacterGuides());this.app.characterGuideVisible=on;this.app.requestRender();this.sync();if(!this.panel.hidden)this.render();}
  private render(){
    const focus=document.activeElement?.getAttribute('aria-label'),p=this.app.project,g=this.current();this.panel.replaceChildren();
    const head=el('header',{}),close=el('button',{type:'button'},'Hide controls');close.onclick=()=>this.hide();
    const focusMode=el('button',{type:'button',class:'icon-only',title:'Focus · hide interface'},'Focus · hide interface');decorate(focusMode,'collapse');focusMode.onclick=()=>{this.hide();if(!this.app.uiHidden)this.app.toggleUI();};
    head.append(el('strong',{},'Character guides'),focusMode,close);this.panel.append(head);
    const message=el('p',{class:'hint',role:'status'});
    const change=(next:CharacterGuides)=>{if(this.app.project!==p)return;this.app.characterGuidePreview=undefined;if(!this.app.setCharacterGuides(next))this.app.requestRender();this.sync();};
    const row=(name:string,input:HTMLElement)=>{const label=el('label',{class:'character-guide-field'});label.append(el('span',{},name),input);this.panel.append(label);};
    const select=(label:string,options:[string,string][],value:string,fn:(v:string)=>void)=>{const input=el('select',{'aria-label':label});for(const [v,text]of options)input.append(el('option',{value:v},text));input.value=value;input.onchange=()=>fn(input.value);row(label,input);};
    const visible=el('input',{type:'checkbox','aria-label':'Show character guide'});visible.checked=!!p.characterGuides&&this.app.characterGuideVisible;visible.onchange=()=>this.visibility(visible.checked);row('Show guide',visible);
    const matched=CHARACTER_PRESETS.findIndex(p=>PROPORTION_FIELDS.every(([k])=>p.proportions[k]===g.proportions[k]));
    select('Starting proportions',[['custom','Custom'],...CHARACTER_PRESETS.map((v,i)=>[String(i),v.name] as [string,string])],matched<0?'custom':String(matched),v=>{if(v!=='custom')change({...g,proportions:{...CHARACTER_PRESETS[Number(v)]!.proportions}});});
    this.panel.append(el('p',{class:'hint'},'Editable starting points, not rules for an art style. Screen-only guides never appear in exports.'));
    for(const [key,label,min,max,step]of PROPORTION_FIELDS){
      const range=el('input',{type:'range',min:String(min),max:String(max),step:String(step),value:String(g.proportions[key]),'aria-label':label}),out=el('output',{},g.proportions[key].toFixed(2));
      const field=el('div',{});field.append(range,out);row(label,field);
      range.oninput=()=>{if(this.app.project!==p)return;const next=this.current();next.proportions[key]=Number(range.value);this.app.characterGuidePreview=next;this.app.requestRender();out.textContent=range.value;};
      range.onchange=()=>{const next=this.current();next.proportions[key]=Number(range.value);change(next);};
      range.onpointercancel=()=>{this.app.characterGuidePreview=undefined;this.app.requestRender();};
    }
    select('Views',[['turnaround','Four-view turnaround'],['front','Front'],['three-quarter','Three-quarter'],['side','Side / profile'],['back','Back']],g.view,v=>change({...g,view:v as CharacterGuides['view']}));
    select('Display',[['silhouette','Silhouette'],['construction','Construction shapes'],['gesture','Gesture lines']],g.display,v=>change({...g,display:v as CharacterGuides['display']}));
    const grid=el('input',{type:'checkbox','aria-label':'Head-unit grid'});grid.checked=g.grid;grid.onchange=()=>change({...g,grid:grid.checked});row('Head-unit grid',grid);
    const opacity=el('input',{type:'range',min:'.05',max:'.6',step:'.05',value:String(g.opacity),'aria-label':'Guide opacity'});opacity.oninput=()=>{if(this.app.project!==p)return;this.app.characterGuidePreview={...g,opacity:Number(opacity.value)};this.app.requestRender();};opacity.onchange=()=>change({...g,opacity:Number(opacity.value)});opacity.onpointercancel=()=>{this.app.characterGuidePreview=undefined;this.app.requestRender();};row('Guide opacity',opacity);
    if(g.profiles.length)select('Saved proportions',[['','Choose a profile'],...g.profiles.map((v,i)=>[String(i),v.name] as [string,string])],'',v=>{if(v!=='')change({...g,proportions:{...g.profiles[Number(v)]!.proportions}});});
    const name=el('input',{type:'text',maxlength:'40','aria-label':'Proportion profile name',placeholder:'My character'});row('Profile name',name);
    const save=el('button',{type:'button'},'Save proportions');save.onclick=()=>{const n=name.value.trim();if(!n){message.textContent='Name the profile first.';return;}if(g.profiles.length>=16||g.profiles.some(v=>v.name.toLowerCase()===n.toLowerCase())){message.textContent='Use a new name. Up to 16 profiles can be saved.';return;}change({...g,profiles:[...g.profiles,{name:n,proportions:{...g.proportions}}]});};
    this.panel.append(save,message,el('p',{class:'hint'},'Neutral proportion studies. Hide the controls to draw over them. Posing handles are a later step.'));
    if(focus)[...this.panel.querySelectorAll<HTMLElement>('[aria-label]')].find(e=>e.getAttribute('aria-label')===focus)?.focus({preventScroll:true});
  }
}
