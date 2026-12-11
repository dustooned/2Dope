import type { App } from '../app';
import { CORNERS, BUBBLE_GROUPS, PROJECT_UI_DEFAULT, templateInterface, type Corner } from '../core/projectinterface';
import { WORKSPACE_NAMES } from '../core/workspacelayout';
import { decorate } from './icons';
import { el } from './dom';
interface Hooks { brushes(a: HTMLElement): void; layers(a: HTMLElement): void; colour(a: HTMLElement): void; settings(a: HTMLElement): void; flip(on: boolean): void; story(): void; beforeOpen(): void; assignment?: HTMLButtonElement }
const icons = {tools:'brush', brushes:'brushes', layers:'layers', colour:'palette', playback:'play', setup:'layout'};
/** Four anchored menus over the same canvas, using the existing editing commands. */
export class CornerBubbles {
  private root = el('div', {class:'corner-space'});
  private popup: HTMLElement | null = null;
  private trigger: HTMLButtonElement | null = null;
  private signature = '';
  constructor(private app: App, stage: HTMLElement, private hooks: Hooks) {
    stage.append(this.root);
    const update = () => this.update();
    const tool = app.onToolChange; app.onToolChange = () => { tool(); update(); };
    const level = app.onInterfaceLevelChange; app.onInterfaceLevelChange = () => { level(); update(); };
    const project = app.onProjectLoaded; app.onProjectLoaded = () => { project(); this.close(); this.signature = ''; update(); };
    const workspace = app.onWorkspaceChange; app.onWorkspaceChange = () => { workspace(); this.close(); update(); };
    const stroke = app.onStrokeState; app.onStrokeState = active => { stroke(active); if (active) this.close(); };
    document.addEventListener('pointerdown', e => { if (!this.root.contains(e.target as Node)) this.close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.popup) { e.stopPropagation(); this.close(true); } }, true);
    window.addEventListener('resize', () => this.close());
    this.update();
  }
  update(): void {
    const active = this.app.interfaceLevel === 'clean' && !!this.app.project.projectInterface;
    this.root.hidden = !active; document.body.classList.toggle('minimal-space', active);
    if (!active) this.close();
    const setup = this.app.project.projectInterface;
    const signature = JSON.stringify([active,this.app.workspace,setup?.bubbles]);
    if (signature === this.signature) return; this.signature = signature;
    this.close(); this.root.replaceChildren();
    if (!active || !setup) return;
    if (this.app.workspace === 'animate') this.hooks.flip(true);
    if (this.app.workspace === 'board') this.hooks.story();
    for (const corner of CORNERS) {
      const group = setup.bubbles[corner];
      const b = this.button(group === 'setup' ? 'Space setup' : group.charAt(0).toUpperCase()+group.slice(1), icons[group], () => this.open(corner,b));
      b.className = 'corner-bubble'; b.dataset.corner = corner; b.setAttribute('aria-expanded','false'); b.setAttribute('aria-haspopup','dialog');
      this.root.append(b);
    }
    // The assignment sits at the top edge, between the corners, only while the project has one.
    if (this.hooks.assignment) { this.hooks.assignment.dataset.corner = 'top-center'; this.root.append(this.hooks.assignment); }
  }
  private button(label: string, icon: string, run: () => void): HTMLButtonElement {
    const b = el('button',{type:'button','aria-label':label},label); decorate(b,icon);
    b.onclick = () => { if (!this.app.strokeActive && !document.querySelector('dialog[open]') && !this.app.adjusting && !this.app.gradEditing) run(); }; return b;
  }
  close(focus = false): void { this.popup?.remove(); this.popup = null; this.trigger?.setAttribute('aria-expanded','false'); if(focus)this.trigger?.focus(); this.trigger = null; }
  private open(corner: Corner, trigger: HTMLButtonElement): void {
    if (this.trigger === trigger) {this.close(true); return;}
    this.close(); this.hooks.beforeOpen(); this.trigger = trigger; trigger.setAttribute('aria-expanded','true');
    const p = el('section',{class:'corner-popup',role:'dialog','aria-label':'Creative space menu'}); p.dataset.corner = corner;
    // Isolate form typing from canvas shortcuts.
    p.addEventListener('keydown', e => e.stopPropagation()); p.addEventListener('keyup', e => e.stopPropagation());
    this.popup = p; this.root.append(p);
    const group = this.app.project.projectInterface!.bubbles[corner];
    const header=el('header',{class:'corner-popup-head'});
    header.append(el('h3',{},group === 'setup' ? 'Make this space yours' : group.charAt(0).toUpperCase()+group.slice(1)),this.button('Close menu','close',()=>this.close(true)));
    p.append(header);
    const action = (label:string, icon:string, run:()=>void) => p.append(this.button(label,icon,()=>{this.close();run();}));
    if(group === 'tools') {
      for(const [tool,label] of [['brush','Brush'],['eraser','Eraser'],['fill','Bucket fill'],['pen','Vector']] as const) {
        if (this.app.studentUI.tools[tool] && this.app.workspaceLayouts[this.app.workspace].tools.includes(tool)) action(label,tool,()=>{this.app.setSmudging(false);this.app.setTool(tool);if(tool === 'fill')this.app.setFillMode('tap');});
      }
      if(this.app.workspaceLayouts[this.app.workspace].tools.includes('select') && this.app.studentUI.tools.select) action('Selection','select',()=>{this.app.setTool('fill');this.app.setFillMode('lasso');});
      if(this.app.workspaceLayouts[this.app.workspace].tools.includes('smudge') && this.app.studentUI.tools.smudge) action('Smudge','smudge',()=>this.app.setSmudging(true));
      action('Colour','palette',()=>this.hooks.colour(trigger));
      action('Undo','undo',()=>this.app.undo()); action('Redo','redo',()=>this.app.redo());
    }
    if(group === 'brushes') {
      action('Choose a brush','brushes',()=>this.hooks.brushes(trigger));
      for(const [key,label,min,max,step] of [['size','Brush size',1,400,1],['opacity','Brush opacity',0,1,0.01]] as const) {
        const row=el('label',{},label), slider=el('input',{type:'range',min:String(min),max:String(max),step:String(step),'aria-label':label}); slider.value=String(this.app.brush[key]);
        slider.oninput=()=>this.app.setBrush({...this.app.brush,[key]:Number(slider.value)},false); row.append(slider);p.append(row);
      }
    }
    if(group === 'layers') {
      action('Open layers','layers',()=>this.hooks.layers(trigger));
      if(this.app.workspace==='draw'||this.app.workspace==='animate'){
        action('Show animation layers','time',()=>this.hooks.flip(true));
        action('New animation layer','addlayer',()=>{this.hooks.flip(true);this.app.addFlipTrack();});
      }
    }
    if(group === 'colour') action('Choose colour','palette',()=>this.hooks.colour(trigger));
    if(group === 'playback') {
      action('Play / pause','play',()=>this.app.togglePlay());
      action('Previous drawing / panel','prev',()=>this.app.prevDrawing()); action('Next drawing / panel','next',()=>this.app.nextDrawing());
      if(this.app.workspace === 'board') action('Panel and dialogue','board',()=>this.hooks.story());
      else { action('New drawing','flipbook',()=>this.app.flipAddFrame(true)); action(document.body.classList.contains('flipmode') ? 'Hide flipbook' : 'Show flipbook','flipbook',()=>this.hooks.flip(!document.body.classList.contains('flipmode'))); }
    }
    // Setup remains reachable from every bubble, even when all four have been reassigned.
    const details=el('details'), summary=el('summary',{},'Customize this space');details.append(summary);p.append(details);
    const assignment=el('select',{'aria-label':'This corner opens'});
    for(const value of BUBBLE_GROUPS)assignment.append(el('option',{value},value));assignment.value=group;
    assignment.onchange=()=>{const setup=this.app.project.projectInterface!;setup.bubbles[corner]=assignment.value as typeof group;this.app.onDocChanged();this.signature='';this.update();};
    details.append(el('label',{},'This corner opens'),assignment);
    const style=el('select',{'aria-label':'Interface style'});
    for(const [value,label] of [['clean','Minimal'],['studio','Studio'],['simple','Simple'],['full','Classic']] as const)style.append(el('option',{value},label));style.value=this.app.interfaceLevel;
    style.onchange=()=>this.app.setInterfaceLevel(style.value as App['interfaceLevel']);details.append(el('label',{},'Interface style'),style);
    const settings=this.button('Tools and workspace layout','layout',()=>{this.close();this.hooks.settings(trigger);});
    const save=this.button('Use this setup by default','save',()=>{try {localStorage.setItem(PROJECT_UI_DEFAULT,JSON.stringify(this.app.captureProjectInterface()));this.app.onNotice?.('Your setup is now the default for new projects.');}catch{this.app.onNotice?.('Could not save your default. Free browser storage and try again.');}});
    const reset=this.button('Restore template UI','reset',()=>{const setup=templateInterface(this.app.project.purpose??'draw');this.app.project.projectInterface=setup;this.app.studentUI=setup.ui;this.app.workspaceLayouts=setup.workspaces;this.app.setInterfaceLevel(setup.level);this.app.onToolChange();});
    details.append(settings,save,reset);
    const modes=el('select',{'aria-label':'Workspace'});for(const [value,label] of Object.entries(WORKSPACE_NAMES))modes.append(el('option',{value},label));modes.value=this.app.workspace;modes.onchange=()=>this.app.setWorkspace(modes.value as App['workspace']);details.append(modes);

    p.querySelector<HTMLElement>('button,select')?.focus();
  }
}
