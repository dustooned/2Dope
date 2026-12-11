import type { App } from '../app';
import { readClassicLayout, type ClassicLayout } from '../core/projectinterface';
import { WORKSPACE_NAMES } from '../core/workspacelayout';
import { decorate } from './icons';
import { el } from './dom';
interface Hooks { showTab(tab:ClassicLayout['tab']):void; tab():ClassicLayout['tab']; dockLayers(on:boolean):void; panel(open:boolean):void; panelOpen():boolean; settings(anchor:HTMLElement):void; timeline():void; assignment?:HTMLButtonElement }
/** The traditional dock hosts the existing Brush, X-sheet and Layers editors. */
export class ClassicUI {
  private controls=el('section',{class:'classic-controls','aria-label':'Classic dock settings'});
  private launch=el('button',{type:'button',class:'classic-launch','aria-label':'Classic panels'},'Panels');
  private workspace=el('select',{'aria-label':'Classic workspace'});
  private style=el('select',{'aria-label':'Classic interface style'});
  private edge=el('select',{'aria-label':'Dock side'});
  private width=el('input',{type:'range',min:'240',max:'440',step:'10','aria-label':'Dock width'});
  private personal=readClassicLayout(null);
  private active=false;
  private project:App['project'];
  private syncing=false;
  private compact=matchMedia('(max-height:600px)');
  private options=el('details',{class:'classic-options'});
  constructor(private app:App,panel:HTMLElement,stage:HTMLElement,private hooks:Hooks){
    this.project=app.project;
    try{this.personal=readClassicLayout(JSON.parse(localStorage.getItem('2dope.classic.layout')??'null'));}catch{/* defaults */}
    decorate(this.launch,'layers');this.launch.onclick=()=>{if(!this.blocked())hooks.panel(!hooks.panelOpen());this.update();};
    for(const [value,label]of Object.entries(WORKSPACE_NAMES))this.workspace.append(el('option',{value},label));
    this.workspace.onchange=()=>{if(!this.blocked())app.setWorkspace(this.workspace.value as App['workspace']);};
    for(const [value,label]of [['clean','Minimal'],['studio','Studio'],['full','Classic'],['simple','Simple']] as const)this.style.append(el('option',{value},label));
    this.style.onchange=()=>{if(!this.blocked())app.setInterfaceLevel(this.style.value as App['interfaceLevel']);};
    for(const [value,label]of [['left','Dock left'],['right','Dock right']] as const)this.edge.append(el('option',{value},label));
    this.edge.onchange=()=>this.save({...this.layout(),edge:this.edge.value as ClassicLayout['edge']});
    this.width.oninput=()=>{if(this.blocked())return;document.documentElement.style.setProperty('--classic-width',`${this.width.value}px`);};
    this.width.onchange=()=>this.save({...this.layout(),width:Number(this.width.value)});
    const styles=el('div',{class:'classic-selectors'});styles.append(this.workspace,this.style);
    const arrangement=el('details'),summary=el('summary',{},'Arrange dock');decorate(summary,'dock');arrangement.append(summary,this.edge,el('label',{},'Panel width'),this.width);
    const tools=this.button('Customize tools','layout',()=>hooks.settings(tools));
    const timeline=this.button('Show timeline','time',()=>hooks.timeline());
    const close=this.button('Close panels','close',()=>{hooks.panel(false);this.update();});
    const optionsTitle=el('summary',{},'Workspace options');decorate(optionsTitle,'panel');
    this.options.open=!this.compact.matches;this.options.append(optionsTitle,tools,timeline,arrangement);
    this.controls.append(close,el('h3',{},'Classic workspace'),styles,...(hooks.assignment?[hooks.assignment]:[]),this.options);
    this.compact.addEventListener('change',()=>{this.options.open=!this.compact.matches;});
    hooks.assignment?.addEventListener('click',()=>{if(innerWidth<1000&&hooks.panelOpen()){hooks.panel(false);this.update();}});
    panel.prepend(this.controls);stage.append(this.launch);
    for(const root of [this.controls]){root.addEventListener('keydown',e=>e.stopPropagation());root.addEventListener('keyup',e=>e.stopPropagation());}
    const level=app.onInterfaceLevelChange;app.onInterfaceLevelChange=()=>{level();this.update();};
    const tool=app.onToolChange;app.onToolChange=()=>{tool();this.update();};
    const project=app.onProjectLoaded;app.onProjectLoaded=()=>{project();this.update();};
    const ws=app.onWorkspaceChange;app.onWorkspaceChange=()=>{ws();this.update();};
    this.update();
  }
  private blocked():boolean{return this.app.strokeActive||!!this.app.adjusting||!!this.app.gradEditing||!!document.querySelector('dialog[open]');}
  private layout():ClassicLayout{return this.app.project.projectInterface?.classic??this.personal;}
  private save(layout:ClassicLayout):void{
    if(this.blocked())return;
    const next=readClassicLayout(layout);
    if(this.app.project.projectInterface){this.app.project.projectInterface.classic=next;this.app.onDocChanged();}
    else {this.personal=next;try{localStorage.setItem('2dope.classic.layout',JSON.stringify(next));}catch{this.app.onNotice?.('Dock changed for this session; browser storage could not save it.');}}
    this.update();
  }
  tabChanged():void{if(this.active&&!this.syncing)this.save({...this.layout(),tab:this.hooks.tab()});}
  private button(name:string,icon:string,run:()=>void):HTMLButtonElement{const b=el('button',{type:'button','aria-label':name},name);decorate(b,icon);b.onclick=()=>{if(!this.blocked())run();};return b;}
  update():void{
    const wasActive=this.active;
    const active=this.app.interfaceLevel==='full',entering=active&&(!this.active||this.project!==this.app.project);
    this.active=active;this.project=this.app.project;
    document.body.classList.toggle('classic-space',active);this.controls.hidden=this.launch.hidden=!active;
    if(!active){this.hooks.dockLayers(false);if(wasActive){this.hooks.panel(false);this.hooks.showTab('brush');}return;}
    const cfg=this.layout();document.body.dataset.classicEdge=cfg.edge;document.documentElement.style.setProperty('--classic-width',`${cfg.width}px`);
    this.workspace.value=this.app.workspace;this.style.value='full';this.edge.value=cfg.edge;if(document.activeElement!==this.width)this.width.value=String(cfg.width);
    if(entering){this.syncing=true;this.hooks.showTab(cfg.tab);this.syncing=false;this.hooks.panel(matchMedia('(min-width:1000px)').matches);}
    this.hooks.dockLayers(this.hooks.tab()==='layers');
    this.launch.setAttribute('aria-expanded',String(this.hooks.panelOpen()));
    for(const c of this.controls.querySelectorAll<HTMLButtonElement|HTMLSelectElement|HTMLInputElement>('button,select,input'))c.disabled=this.app.strokeActive||!!this.app.adjusting||!!this.app.gradEditing;
  }
}
