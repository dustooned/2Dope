import type { App } from '../app';
import { CORNERS, BUBBLE_GROUPS, PROJECT_UI_DEFAULT, templateInterface, type BubbleGroup, type Corner } from '../core/projectinterface';
import { WORKSPACE_NAMES } from '../core/workspacelayout';
import { MODES } from '../core/modes';
import { decorate } from './icons';
import { el } from './dom';
interface Hooks { /** The real (customizable) tool bar: Minimal docks it in the Tools corner. */ tools?: HTMLElement; brushes(a: HTMLElement): void; layers(a: HTMLElement): void; colour(a: HTMLElement): void; settings(a: HTMLElement): void; flip(on: boolean): void; story(): void; beforeOpen(): void; assignment?: HTMLButtonElement }
const icons = {tools:'brush', brushes:'brushes', layers:'layers', colour:'palette', playback:'play', setup:'layout'};
/** Minimal outside a project space: the corners and the brush row are this device's choice. */
export const MINIMAL_CORNERS_KEY = '2dope.minimal.corners';
export const MINIMAL_BRUSH_ROW_KEY = '2dope.minimal.brushRow';
const DEFAULT_CORNERS: Record<Corner, BubbleGroup> = {'top-left':'tools','top-right':'brushes','bottom-left':'playback','bottom-right':'layers'};
function deviceCorners(): Record<Corner, BubbleGroup> {
  try {
    const v = JSON.parse(localStorage.getItem(MINIMAL_CORNERS_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(CORNERS.map(c => [c, (BUBBLE_GROUPS as readonly unknown[]).includes(v[c]) ? v[c] : DEFAULT_CORNERS[c]])) as Record<Corner, BubbleGroup>;
  } catch { return {...DEFAULT_CORNERS}; }
}
const readFlag = (key: string) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } };
/** Four anchored menus over the same canvas, using the existing editing commands. */
export class CornerBubbles {
  private root = el('div', {class:'corner-space'});
  private popup: HTMLElement | null = null;
  private trigger: HTMLButtonElement | null = null;
  private signature = '';
  /** Where the tool bar goes back to when Minimal ends. */
  private toolsHome: Comment | null = null;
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
  /** The corners: the project's own in a project space, otherwise this device's. */
  private corners(): Record<Corner, BubbleGroup> {
    return this.app.project.projectInterface?.bubbles ?? deviceCorners();
  }
  private setCorner(corner: Corner, group: BubbleGroup): void {
    const setup = this.app.project.projectInterface;
    if (setup) { setup.bubbles[corner] = group; this.app.onDocChanged(); }
    else { const next = {...deviceCorners(), [corner]: group}; try { localStorage.setItem(MINIMAL_CORNERS_KEY, JSON.stringify(next)); } catch { /* this session only */ } }
    this.signature = ''; this.update();
  }
  update(): void {
    // Minimal is one interface for every project: corner bubbles over the canvas
    const active = this.app.interfaceLevel === 'clean';
    this.root.hidden = !active; document.body.classList.toggle('minimal-space', active);
    document.body.classList.toggle('minimal-brush-row', active && readFlag(MINIMAL_BRUSH_ROW_KEY));
    if (!active) this.close();
    const bubbles = this.corners();
    const signature = JSON.stringify([active,this.app.workspace,bubbles]);
    if (signature === this.signature) return; this.signature = signature;
    this.close(); this.dockTools(null); this.root.replaceChildren();
    if (!active) return;
    if (this.app.workspace === 'animate') this.hooks.flip(true);
    if (this.app.workspace === 'board') this.hooks.story();
    for (const corner of CORNERS) {
      const group = bubbles[corner];
      // Tools are one tap away: the tool bar itself sits in its corner, with Undo and Redo
      if (group === 'tools' && this.hooks.tools && this.app.workspace !== 'time') { this.root.append(this.toolDock(corner)); continue; }
      const name = group === 'setup' ? 'Space setup' : group.charAt(0).toUpperCase()+group.slice(1);
      const b = this.button(name, icons[group], () => this.open(corner,b));
      b.className = 'corner-bubble'; b.dataset.corner = corner; b.title = name; b.setAttribute('aria-expanded','false'); b.setAttribute('aria-haspopup','dialog');
      this.root.append(b);
    }
    // The assignment sits at the top edge, between the corners, only while the project has one.
    if (this.hooks.assignment) { this.hooks.assignment.dataset.corner = 'top-center'; this.root.append(this.hooks.assignment); }
  }
  /** The tool bar in a corner: a slim column of the mode's tools (Edit tool bar changes them),
   *  then Undo, Redo and this corner's menu (Customize this space). */
  private toolDock(corner: Corner): HTMLElement {
    const dock = el('div', {class: 'corner-dock', role: 'group', 'aria-label': 'Tools'}); dock.dataset.corner = corner;
    this.dockTools(dock);
    const mini = el('div', {class: 'corner-mini'});
    const undo = this.button('Undo', 'undo', () => this.app.undo()), redo = this.button('Redo', 'redo', () => this.app.redo());
    const more = this.button('Tools menu', 'gear', () => this.open(corner, more));
    // the mode is one tap away too: its icon shows where you are
    const here = MODES.find(m => m.id === this.app.workspace) ?? MODES[1]!;
    const mode = this.button(`Mode: ${here.label}`, here.icon, () => this.open(corner, mode, true));
    mode.classList.add('corner-mode');
    for (const [b, t] of [[undo, 'Undo'], [redo, 'Redo'], [mode, `Mode: ${here.label}. Tap to switch to Story, Draw, Animate, Timing or Motion`], [more, 'Tools menu: Colour, Customize this space']] as const) b.title = t;
    for (const b of [mode, more]) { b.setAttribute('aria-expanded','false'); b.setAttribute('aria-haspopup','dialog'); }
    mini.append(undo, redo, mode, more);
    dock.append(mini);
    return dock;
  }
  /** Move the tool bar into the dock (or back where it lives, with `null`). */
  private dockTools(dock: HTMLElement | null): void {
    const tools = this.hooks.tools;
    if (!tools) return;
    if (dock) {
      if (!this.toolsHome && tools.parentNode) { this.toolsHome = document.createComment('tool bar'); tools.parentNode.insertBefore(this.toolsHome, tools); }
      tools.classList.add('in-corner'); dock.prepend(tools); document.body.dataset.minimalTools = dock.dataset.corner ?? '';
    } else if (this.toolsHome) {
      tools.classList.remove('in-corner'); this.toolsHome.replaceWith(tools); this.toolsHome = null; delete document.body.dataset.minimalTools;
    }
  }
  private button(label: string, icon: string, run: () => void): HTMLButtonElement {
    const b = el('button',{type:'button','aria-label':label},label); decorate(b,icon);
    b.onclick = () => { if (!this.app.strokeActive && !document.querySelector('dialog[open]') && !this.app.adjusting && !this.app.gradEditing) run(); }; return b;
  }
  close(focus = false): void { this.popup?.remove(); this.popup = null; this.trigger?.setAttribute('aria-expanded','false'); if(focus)this.trigger?.focus(); this.trigger = null; }
  /** The modes as a list: the current one marked. */
  private modeList(p: HTMLElement): void {
    const list = el('div', {class: 'corner-modes', role: 'group', 'aria-label': 'Mode'});
    for (const m of MODES) {
      const b = this.button(m.label, m.icon, () => { this.close(); this.app.setWorkspace(m.id, { user: true }); });
      b.title = m.help; b.setAttribute('aria-pressed', String(m.id === this.app.workspace));
      list.append(b);
    }
    p.append(list);
  }
  private open(corner: Corner, trigger: HTMLButtonElement, modesOnly = false): void {
    if (this.trigger === trigger) {this.close(true); return;}
    this.close(); this.hooks.beforeOpen(); this.trigger = trigger; trigger.setAttribute('aria-expanded','true');
    const p = el('section',{class:'corner-popup',role:'dialog','aria-label':'Creative space menu'}); p.dataset.corner = corner;
    // Isolate form typing from canvas shortcuts.
    p.addEventListener('keydown', e => e.stopPropagation()); p.addEventListener('keyup', e => e.stopPropagation());
    this.popup = p; this.root.append(p);
    const group = this.corners()[corner];
    const header=el('header',{class:'corner-popup-head'});
    header.append(el('h3',{},modesOnly ? 'Mode' : group === 'setup' ? 'Make this space yours' : group.charAt(0).toUpperCase()+group.slice(1)),this.button('Close menu','close',()=>this.close(true)));
    p.append(header);
    if (modesOnly) { p.classList.add('corner-popup-modes'); this.modeList(p); p.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); return; }
    // without the tool column (Timing), the Tools corner carries the modes itself
    if (group === 'tools' && !trigger.closest('.corner-dock')) this.modeList(p);
    const action = (label:string, icon:string, run:()=>void) => p.append(this.button(label,icon,()=>{this.close();run();}));
    if(group === 'tools' && trigger.closest('.corner-dock')) {
      action('Colour','palette',()=>this.hooks.colour(trigger));
    } else if(group === 'tools') {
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
      else { action(this.app.canvasView.overview && !document.body.classList.contains('flipmode') ? 'Hide frames strip' : 'Show frames strip','frames',()=>{
        const shown = this.app.canvasView.overview && !document.body.classList.contains('flipmode');
        if (!shown && document.body.classList.contains('flipmode')) this.hooks.flip(false);
        this.app.setCanvasView({ overview: !shown }); this.close();
      }); action('New drawing','flipbook',()=>this.app.flipAddFrame(true)); action(document.body.classList.contains('flipmode') ? 'Hide flipbook' : 'Show flipbook','flipbook',()=>this.hooks.flip(!document.body.classList.contains('flipmode'))); }
    }
    // Setup remains reachable from every bubble, even when all four have been reassigned.
    const details=el('details'), summary=el('summary',{},'Customize this space');details.append(summary);p.append(details);
    const assignment=el('select',{'aria-label':'This corner opens'});
    for(const value of BUBBLE_GROUPS)assignment.append(el('option',{value},value));assignment.value=group;
    assignment.onchange=()=>this.setCorner(corner, assignment.value as typeof group);
    details.append(el('label',{},'This corner opens'),assignment);
    // the full Brush settings row is optional here: the Brushes corner already has brush, size and opacity
    const row=el('label',{class:'corner-check'}),rowBox=el('input',{type:'checkbox'});rowBox.checked=readFlag(MINIMAL_BRUSH_ROW_KEY);
    rowBox.onchange=()=>{try{localStorage.setItem(MINIMAL_BRUSH_ROW_KEY,rowBox.checked?'1':'0');}catch{/* session */}this.update();};
    row.append(rowBox,'Show the Brush settings row');details.append(row);
    const style=el('select',{'aria-label':'Interface style'});
    for(const [value,label] of [['clean','Minimal'],['studio','Studio'],['simple','Simple'],['full','Classic']] as const)style.append(el('option',{value},label));style.value=this.app.interfaceLevel;
    style.onchange=()=>this.app.setInterfaceLevel(style.value as App['interfaceLevel']);details.append(el('label',{},'Interface style'),style);
    const settings=this.button('Customize screen','layout',()=>{this.close();this.hooks.settings(trigger);});
    const space=!!this.app.project.projectInterface;
    const save=space?this.button('Use this setup by default','save',()=>{try {localStorage.setItem(PROJECT_UI_DEFAULT,JSON.stringify(this.app.captureProjectInterface()));this.app.onNotice?.('Your setup is now the default for new projects.');}catch{this.app.onNotice?.('Could not save your default. Free browser storage and try again.');}}):null;
    const reset=space?this.button('Restore template UI','reset',()=>{const setup=templateInterface(this.app.project.purpose??'draw');this.app.project.projectInterface=setup;this.app.studentUI=setup.ui;this.app.workspaceLayouts=setup.workspaces;this.app.setInterfaceLevel(setup.level);this.app.onToolChange();})
      :this.button('Reset the corners','reset',()=>{try{localStorage.removeItem(MINIMAL_CORNERS_KEY);}catch{/* nothing saved */}this.close();this.signature='';this.update();});
    details.append(settings,...(save?[save]:[]),reset);
    const modes=el('select',{'aria-label':'Workspace'});for(const [value,label] of Object.entries(WORKSPACE_NAMES))modes.append(el('option',{value},label));modes.value=this.app.workspace;modes.onchange=()=>this.app.setWorkspace(modes.value as App['workspace']);details.append(modes);

    p.querySelector<HTMLElement>('button,select')?.focus();
  }
}
