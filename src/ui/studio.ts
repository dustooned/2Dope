import type { App } from '../app';
import { WORKSPACE_NAMES } from '../core/workspacelayout';
import { decorate } from './icons';
import { el } from './dom';
interface StudioHooks { beforeOpen(): void; brushes(a: HTMLElement): void; layers(a: HTMLElement): void; colour(a: HTMLElement): void; settings(a: HTMLElement): void; share(): void; assignment?: HTMLButtonElement }
/** A persistent creative desk. Painting, panels and history remain the existing app's. */
export class StudioUI {
  private head = el('nav', {class:'studio-head', 'aria-label':'Studio desk'});
  private rail = el('aside', {class:'studio-rail', 'aria-label':'Studio brush controls'});
  private title = el('span', {class:'studio-project'});
  private brush: HTMLButtonElement;
  private workspace = el('select', {'aria-label':'Studio workspace'});
  private style = el('select', {'aria-label':'Studio interface style'});
  private size: HTMLInputElement;
  private opacity: HTMLInputElement;
  private sizeValue = el('output');
  private opacityValue = el('output');
  private compact=matchMedia('(max-height:600px)');
  private toolsOpen=false;
  private railOpen=false;
  private toolsToggle:HTMLButtonElement;
  private railToggle:HTMLButtonElement;
  private wasActive=false;
  private previousProject: App['project'];
  private previousWorkspace: App['workspace'];
  constructor(private app: App, stage: HTMLElement, private hooks: StudioHooks) {
    this.previousProject = app.project; this.previousWorkspace = app.workspace;
    this.title.title = 'Your project';
    for(const [value,label] of Object.entries(WORKSPACE_NAMES))this.workspace.append(el('option',{value},label));
    this.workspace.onchange=()=>{if(this.blocked())return;hooks.beforeOpen();app.setWorkspace(this.workspace.value as App['workspace']);};
    for(const [value,label] of [['clean','Minimal'],['studio','Studio'],['simple','Simple'],['full','Classic']] as const)this.style.append(el('option',{value},label));
    this.style.onchange=()=>{if(this.blocked())return;hooks.beforeOpen();app.setInterfaceLevel(this.style.value as App['interfaceLevel']);};
    this.brush=this.button('Studio brushes','brushes',()=>hooks.brushes(this.brush));
    const layers=this.button('Studio layers','layers',()=>hooks.layers(layers));
    const colour=this.button('Studio colour','palette',()=>hooks.colour(colour));
    const settings=this.button('Customize Studio','layout',()=>hooks.settings(settings));
    const share=this.button('Studio share','export',()=>hooks.share());
    this.toolsToggle=this.button('Toggle Studio tools','more',()=>{hooks.beforeOpen();this.toolsOpen=!this.toolsOpen;this.railOpen=false;this.refreshCompact();});
    this.railToggle=this.button('Toggle Studio brush controls','panel',()=>{hooks.beforeOpen();this.railOpen=!this.railOpen;this.toolsOpen=false;this.refreshCompact();});
    this.head.append(this.title,this.workspace,this.brush,layers,colour,...(hooks.assignment?[hooks.assignment]:[]),settings,share,this.toolsToggle,this.railToggle,this.style);
    const railHead=el('header',{class:'studio-rail-head'}),railClose=this.button('Close brush controls','close',()=>{this.railOpen=false;this.refreshCompact();});
    railHead.append(el('h3',{},'Brush controls'),railClose);
    const chooseBrush=this.button('Studio choose brush','brushes',()=>{this.railOpen=false;this.refreshCompact();hooks.brushes(this.railToggle);});chooseBrush.classList.add('studio-rail-brush');this.rail.append(railHead,chooseBrush);
    const range=(name:string,min:number,max:number,step:number,output:HTMLOutputElement)=>{
      const label=el('label',{},name),input=el('input',{type:'range',min:String(min),max:String(max),step:String(step),'aria-label':`Studio ${name.toLowerCase()}`});
      label.append(output,input);this.rail.append(label);return input;
    };
    this.size=range('Size',1,400,1,this.sizeValue);this.opacity=range('Opacity',0,1,0.01,this.opacityValue);
    this.size.oninput=()=>{if(!this.blocked())app.setBrush({...app.brush,size:Number(this.size.value)},false);};
    this.opacity.oninput=()=>{if(!this.blocked())app.setBrush({...app.brush,opacity:Number(this.opacity.value)},false);};
    const undo=this.button('Studio undo','undo',()=>app.undo()),redo=this.button('Studio redo','redo',()=>app.redo());
    const fit=this.button('Studio fit canvas','fit',()=>app.refit());this.rail.append(undo,redo,fit);
    for(const root of [this.head,this.rail]){root.addEventListener('keydown',e=>e.stopPropagation());root.addEventListener('keyup',e=>e.stopPropagation());}
    stage.append(this.head,this.rail);
    const brushChanged=app.onBrushChange;app.onBrushChange=()=>{brushChanged();this.update();};
    const tool=app.onToolChange;app.onToolChange=()=>{tool();this.update();};
    const level=app.onInterfaceLevelChange;app.onInterfaceLevelChange=()=>{level();hooks.beforeOpen();this.update();};
    const ws=app.onWorkspaceChange;app.onWorkspaceChange=()=>{ws();this.update();};
    const project=app.onProjectLoaded;app.onProjectLoaded=()=>{project();this.update();};
    const stroke=app.onStrokeState;app.onStrokeState=active=>{stroke(active);this.update();};
    this.compact.addEventListener('change',()=>{this.toolsOpen=this.railOpen=false;this.refreshCompact();});
    document.addEventListener('pointerdown',e=>{if(!this.compact.matches||(!this.toolsOpen&&!this.railOpen)||this.head.contains(e.target as Node)||this.rail.contains(e.target as Node)||stage.querySelector('.bub-tools')?.contains(e.target as Node))return;this.toolsOpen=this.railOpen=false;this.refreshCompact();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.interfaceLevel==='studio'&&this.compact.matches&&(this.toolsOpen||this.railOpen)){e.stopPropagation();this.toolsOpen=this.railOpen=false;this.refreshCompact();}},true);
    this.update();
  }
  private refreshCompact():void{this.update();this.app.onToolChange();this.app.refit();}
  private blocked(): boolean {return this.app.strokeActive || !!this.app.adjusting || !!this.app.gradEditing || !!document.querySelector('dialog[open]');}
  private button(name:string,icon:string,run:()=>void):HTMLButtonElement {
    const b=el('button',{type:'button','aria-label':name,title:name},name.replace('Studio ',''));decorate(b,icon);
    b.onclick=()=>{if(this.blocked())return;run();};return b;
  }
  update(): void {
    const active=this.app.interfaceLevel==='studio';
    if(!active||!this.wasActive){this.toolsOpen=this.railOpen=false;}this.wasActive=active;
    document.body.classList.toggle('studio-space',active);document.body.classList.toggle('studio-short',active&&this.compact.matches);
    document.body.classList.toggle('studio-tools-open',active&&this.toolsOpen);document.body.classList.toggle('studio-rail-open',active&&this.railOpen);
    this.toolsToggle.hidden=this.railToggle.hidden=!this.compact.matches;
    this.toolsToggle.setAttribute('aria-controls','studio-tools');this.toolsToggle.setAttribute('aria-expanded',String(this.toolsOpen));this.rail.id='studio-brush-controls';this.railToggle.setAttribute('aria-controls',this.rail.id);this.railToggle.setAttribute('aria-expanded',String(this.railOpen));
    this.head.hidden=!active;
    const painting=this.app.workspace==='draw'||this.app.workspace==='animate'||this.app.workspace==='board';
    this.rail.hidden=!active||!painting||(this.compact.matches&&!this.railOpen);this.brush.hidden=!painting;
    if(!active)return;
    if(this.previousProject!==this.app.project||this.previousWorkspace!==this.app.workspace){this.hooks.beforeOpen();this.previousProject=this.app.project;this.previousWorkspace=this.app.workspace;}
    this.workspace.value=this.app.workspace;this.style.value='studio';
    this.title.textContent=this.app.project.name||'Untitled';
    this.brush.title=`Studio brushes · ${this.app.brush.name}`;
    this.brush.querySelector('.studio-brush-name')?.remove();
    const name=el('span',{class:'studio-brush-name'},this.app.brush.name);this.brush.append(name);
    if(document.activeElement!==this.size)this.size.value=String(this.app.brush.size);
    if(document.activeElement!==this.opacity)this.opacity.value=String(this.app.brush.opacity);
    this.sizeValue.value=`${Math.round(this.app.brush.size)} px`;this.opacityValue.value=`${Math.round(this.app.brush.opacity*100)}%`;
    const layout=this.app.workspaceLayouts[this.app.workspace];this.rail.dataset.edge=layout.brushEdge;
    this.head.dataset.labels=String(layout.labels);
    for(const control of [...this.head.querySelectorAll<HTMLButtonElement|HTMLSelectElement>('button,select'),...this.rail.querySelectorAll<HTMLInputElement|HTMLButtonElement>('button,input')]) control.disabled=this.app.strokeActive||!!this.app.adjusting||!!this.app.gradEditing;
  }
}
