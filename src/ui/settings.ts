import type { App } from '../app';
import { defaultQuickMenu, QUICK_ACTIONS, type QuickMenuPrefs } from '../core/quickmenu';
import { decorate } from './icons';
import { penSettingsSection } from './pensettings';
import { keyboardSection, setKeyMap, setSingleKeys } from './keymap';
import { openGestureControls } from './gesturecontrols';
import { switchRow } from './controls';
import { AUTOHIDE_CHOICES, readAutoHide } from '../core/autohide';
import { workspaceSettings } from './workspacesettings';
import { VIEW_OPTIONS } from './canvasview';
import { commandPrefs, controlInfo, setHidden } from './commands';
import { deviceReducesMotion, TEXT_SCALES, textScaleLabel, type DisplayPrefs, type TextScale } from '../core/display';
import { PROFILE_LIMIT, STUDENT_CONTROLS, STUDENT_PROFILES_KEY, STUDENT_TOOLS, profileName, readStudentProfiles, readStudentSetup, readStudentUI, type StudentSetup } from '../core/studentprefs';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => {
  const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e;
};

/** The pages, in the order of the list. Titles inside the pages keep their old wording. */
export const SETTINGS_PAGES = [
  ['profiles', 'Profiles'], ['interface', 'Customize screen'], ['display', 'Display'], ['tools', 'Tools and controls'], ['drawing', 'Drawing'],
  ['quickmenu', 'QuickMenu'], ['gestures', 'Gestures'], ['pen', 'Pen and tablet'], ['keyboard', 'Keyboard'], ['workspaces', 'Workspace layout'],
] as const;
export type SettingsPage = (typeof SETTINGS_PAGES)[number][0];
/** This device's last opened page: view only, never part of a profile. */
export const SETTINGS_PAGE_KEY = '2dope.settings.page';
const lastPage = (): SettingsPage => {
  try { const v = localStorage.getItem(SETTINGS_PAGE_KEY); return SETTINGS_PAGES.find(([id]) => id === v)?.[0] ?? 'profiles'; } catch { return 'profiles'; }
};
/** A section that was a fold is now a whole page: always open, its summary just the title. */
const asPage = (section: HTMLDetailsElement) => {
  const head = section.querySelector('summary')!;
  head.tabIndex = -1; head.addEventListener('click', e => e.preventDefault());
  section.open = true;
};
/** A stable name for one setting, for tests and for Ask to point at. */
const pref = <T extends HTMLElement>(node: T, id: string): T => { node.dataset.pref = id; return node; };

/** Preferences are drafted locally and applied together, outside document History. */
export class AppSettingsUI {
  private dialog: HTMLDialogElement | null = null;
  constructor(private app: App, private canvas: HTMLCanvasElement, private prefs: () => QuickMenuPrefs, private apply: (prefs: QuickMenuPrefs) => void) {}
  show(anchor?: HTMLElement, focus?: SettingsPage | 'workspace'): void {
    if (this.dialog || this.app.strokeActive || document.querySelector('dialog[open]')) return;
    if (this.app.adjusting || this.app.gradEditing) { this.app.onNotice?.('Finish or cancel the current adjustment before opening App settings.'); return; }
    if (this.app.playing) this.app.togglePlay();
    const d = el('dialog', 'app-settings'); this.dialog = d; d.setAttribute('aria-labelledby', 'app-settings-title');
    const header = el('header', 'app-settings-head'), title = el('h2', '', 'App settings'); title.id = 'app-settings-title';
    const close = el('button', 'icon-only', 'Close'); close.type = 'button'; close.setAttribute('aria-label', 'Close app settings'); decorate(close, 'close');
    header.append(title, close);
    const body = el('div', 'app-settings-body'), section = el('details', 'student-settings-section');
    const liveSetup = (): StudentSetup => readStudentSetup({ ui: this.app.studentUI, level: this.app.interfaceLevel,
      quickMenu: this.prefs(), rangeGesture: this.app.rangeGestureEnabled, inkPaint: this.app.inkPaint.enabled,
      quickShape: this.app.quickShape, fingerPaint: this.app.fingerPaint, quickShapeDelay: this.app.quickShapeDelay, workspaces: this.app.workspaceLayouts });
    const initial = liveSetup();
    let stored: unknown; try { stored = JSON.parse(localStorage.getItem(STUDENT_PROFILES_KEY) ?? 'null'); } catch { /* recover invalid preferences */ }
    const profiles = readStudentProfiles(stored);
    const profileSection = el('section', 'student-profiles');
    const profileTitle = el('h3', '', 'Student profiles');
    const chooser = el('select'); chooser.setAttribute('aria-label', 'Student profile');
    const name = el('input'); name.type = 'text'; name.maxLength = 40; name.setAttribute('aria-label', 'Profile name'); name.placeholder = 'e.g. Background painting';
    const profileActions = el('div', 'student-profile-actions');
    const save = el('button', '', 'Save as new profile'), rename = el('button', '', 'Rename profile'), remove = el('button', '', 'Delete profile');
    for (const b of [save,rename,remove]) b.type = 'button';
    profileActions.append(save,rename,remove);
    const message = el('p', 'student-profile-message'); message.setAttribute('role', 'status');
    profileSection.append(profileTitle, el('p', 'menu-note', 'Choose a profile to preview it. Apply settings updates that profile; Save as new profile keeps a separate setup. Changes and deletion stay in draft until Apply. Profiles save on this browser/device.'), chooser, name, profileActions);
    if (this.app.project.projectInterface) {
      profileSection.append(el('p','menu-note','Tools, interface level and workspace layouts apply only to this project. Pen and device preferences remain personal.'));
      const defaultButton = el('button','','Use applied project setup by default'); defaultButton.type='button';
      defaultButton.onclick=()=>{try{localStorage.setItem('2dope.project-ui.default',JSON.stringify(this.app.captureProjectInterface()));message.textContent='Applied project setup saved as your default for new projects.';}catch{message.textContent='Could not save your default. Free browser storage and try again.';}};
      const clearDefault = el('button','','Use template UI by default'); clearDefault.type='button';clearDefault.onclick=()=>{try{localStorage.removeItem('2dope.project-ui.default');message.textContent='New projects will start with their template UI.';}catch{message.textContent='Could not change the default.';}};
      profileSection.append(defaultButton,clearDefault);
    }
    const workspace = workspaceSettings(initial.workspaces, this.app.workspace);
    pref(workspace.section.querySelector('select')!.closest('label')!, 'workspaces.mode');
    pref(chooser, 'profiles.profile');
    const toolsSection = el('details', 'student-settings-section');
    toolsSection.append(el('summary', '', 'Visible tools and controls'), el('p', 'menu-note', 'Choose what appears in Draw and Animate at your interface level. Shortcuts and QuickMenu remain available. The current tool stays visible until you switch. Brush always stays available.'));
    const toolGrid = el('div', 'student-tools-grid'), toolChecks = new Map<string,HTMLInputElement>(), controlChecks = new Map<string,HTMLInputElement>();
    const checkbox = (label:string, text:string) => {
      const row=el('label','app-settings-check'), input=el('input'); input.type='checkbox'; input.setAttribute('aria-label',label);
      row.append(input,document.createTextNode(text)); return {row,input};
    };
    for (const [id,label] of STUDENT_TOOLS) {
      const {row,input}=checkbox(`Show ${label} tool`,id==='brush'?'Brush (always available)':label);
      if(id==='brush')input.disabled=true; toolChecks.set(id,input); toolGrid.append(pref(row,`tools.tool.${id}`));
    }
    toolsSection.append(toolGrid);
    for (const [id,label] of STUDENT_CONTROLS) { const {row,input}=checkbox(`Show ${label}`,label); controlChecks.set(id,input); toolsSection.append(pref(row,`tools.control.${id}`)); }
    const allTools=el('button','','Show all tools and controls'); allTools.type='button';
    allTools.addEventListener('click',()=>{for(const c of [...toolChecks.values(),...controlChecks.values()])c.checked=true;}); toolsSection.append(allTools);
    // option-row actions hidden on this device (from a row's Customize or a hold); Show applies with Apply
    const hiddenControls=el('section','hidden-controls'),toShow=new Set<string>();
    const renderHidden=()=>{
      hiddenControls.replaceChildren(el('h4','','Hidden controls'));
      const ids=commandPrefs().hidden;
      if(!ids.length){hiddenControls.append(el('p','menu-note','Nothing is hidden. Hold or right-click an action in an options row, or use Customize in a row or menu, to hide it.'));return;}
      hiddenControls.append(el('p','menu-note','Actions hidden from the options rows and menus on this browser/device. Student profiles do not include them.'));
      for(const id of ids){
        const c=controlInfo(id),row=el('div','app-settings-field'),b=el('button','',toShow.has(id)?'Will show':'Show');b.type='button';
        b.setAttribute('aria-label',`Show ${c?.name??id}`);b.setAttribute('aria-pressed',String(toShow.has(id)));
        b.addEventListener('click',()=>{if(toShow.has(id))toShow.delete(id);else toShow.add(id);renderHidden();});
        row.append(el('span','',c?`${c.name} (${c.where})`:id),b);hiddenControls.append(row);
      }
    };
    renderHidden();toolsSection.append(hiddenControls);
    const options=el('details','student-settings-section'); options.append(el('summary','','Drawing options'));
    const levelRow=el('label','app-settings-field'), level=el('select'); level.setAttribute('aria-label','Interface level');
    for(const [value,label] of [['clean','Minimal'],['studio','Studio'],['simple','Simple'],['full','Classic']]){const o=el('option','',label);o.value=value!;level.append(o);} levelRow.append(el('span','','Interface'),level);
    const inkPaint=switchRow({id:'set-inkpaint',label:'Ink & Paint',ariaLabel:'Enable Ink & Paint',help:'Fills colour automatically under your ink'}), quickShape=switchRow({id:'set-quickshape',label:'QuickShape',ariaLabel:'Enable QuickShape',help:'Hold at the end of a stroke to make a shape'}), fingerPaint=switchRow({id:'set-fingerpaint',label:'Finger paints',ariaLabel:'Enable finger painting',help:'Draw with a finger as well as the pen'});
    // how long QuickShape waits: only meaningful while QuickShape is on
    const delayRow=el('label','app-settings-field quickshape-delay'), delay=el('select'); delay.setAttribute('aria-label','QuickShape hold time');
    for(const [ms,label] of [[300,'Short (0.3 s)'],[450,'Normal (0.45 s)'],[700,'Long (0.7 s)'],[1000,'Very long (1 s)']] as const){const o=el('option','',label);o.value=String(ms);delay.append(o);}
    delayRow.append(el('span','','QuickShape hold'),delay);
    const syncDelay=()=>{delay.disabled=!quickShape.checked;delayRow.classList.toggle('off',!quickShape.checked);};
    quickShape.button.addEventListener('click',()=>queueMicrotask(syncDelay));
    const restore = (text: string, run: () => void) => {
      const b = el('button', '', text); b.type = 'button';
      b.addEventListener('click', () => { run(); message.textContent = 'Defaults are in the draft. Apply settings to keep them.'; });
      return b;
    };
    const defaults = readStudentSetup({});
    options.append(pref(inkPaint.row,'drawing.inkPaint'),pref(quickShape.row,'drawing.quickShape'),pref(delayRow,'drawing.quickShapeDelay'),pref(fingerPaint.row,'drawing.fingerPaint'),el('p','menu-note','These switches change drawing behavior. The Tools and controls page only changes which controls are shown. Auto Paint still respects this device’s canvas limits.'),
      restore('Restore drawing defaults',()=>{inkPaint.checked=defaults.inkPaint;quickShape.checked=defaults.quickShape;fingerPaint.checked=defaults.fingerPaint;delay.value=String(defaults.quickShapeDelay);syncDelay();}));
    // device-only, like the pen settings: choosing a profile leaves it alone
    const autoRow = el('label', 'app-settings-field'), autoHide = el('select'); autoHide.setAttribute('aria-label', 'Auto-hide interface');
    for (const [value, label] of AUTOHIDE_CHOICES) { const o = el('option', '', label); o.value = value; autoHide.append(o); }
    autoHide.value = this.app.autoHide; autoRow.append(el('span', '', 'Auto-hide interface'), autoHide);
    const levelSection = el('section', 'settings-interface');
    // everything that shows or hides something on screen, in one place
    const show = switchRow({ id: 'set-quickmenu-button', label: 'QuickMenu button', ariaLabel: 'Show QuickMenu button' });
    const viewNow = this.app.canvasView;
    const viewSwitches = VIEW_OPTIONS.map(([key, label, help]) => ({ key, sw: switchRow({ id: `set-view-${key}`, label, help, checked: viewNow[key] }) }));
    const lefty = switchRow({ id: 'set-lefthanded', label: 'Left-handed', ariaLabel: 'Left-handed layout', help: 'Brush size, opacity and Undo sit on the right, under your free hand', onChange: on => workspace.setAll('brushEdge', on ? 'right' : 'left') });
    const names = switchRow({ id: 'set-toolnames', label: 'Name every tool', help: 'Words beside the icons in every mode and style', onChange: on => workspace.setAll('labels', on) });
    const syncAll = () => { lefty.checked = workspace.all('brushEdge', 'right'); names.checked = workspace.all('labels', true); };
    const jump = (text: string, page: SettingsPage) => {
      const b = el('button', '', text); b.type = 'button'; b.addEventListener('click', () => showPage(page)); return b;
    };
    levelSection.append(el('h3','','Customize screen'),pref(levelRow,'interface.level'),el('p','menu-note','Minimal and Simple share a short tool bar: Minimal is the canvas with corner bubbles, Simple adds mode tabs and names on the tools. Studio and Classic share the full tool bar: Studio is a desk you can fold away, Classic docks the panels. A project made with its own setup keeps that setup in every style.'),
      el('h4','','Layout'),pref(lefty.row,'interface.leftHanded'),pref(names.row,'interface.toolNames'),
      el('h4','','Show on screen'),pref(show.row,'interface.quickmenu'),...viewSwitches.map(v=>pref(v.sw.row,`interface.view-${v.key}`)),
      el('p','menu-note','The canvas options apply to Draw and Animate, on this device, and are also under View there.'),
      jump('Choose which tools show…','tools'),jump('Arrange each mode’s tool bar…','workspaces'),
      el('h4','','While you draw'),pref(autoRow,'interface.autoHide'),el('p','menu-note','Draw and Animate only, on this device. With a pause chosen, the first touch after hiding brings the controls back and draws nothing. While the pen is down hides them only during a stroke. Escape also brings them back.'));
    // device-only keyboard access, like auto-hide: choosing a profile leaves it alone
    const tabFocus = switchRow({ id: 'set-tabfocus', label: 'Tab moves between controls', help: 'For keyboard and screen reader use', checked: this.app.tabMovesFocus });
    levelSection.append(pref(tabFocus.row, 'interface.tabFocus'), el('p', 'menu-note', 'Off: Tab moves between controls while you use the keyboard, and opens Quick Animate after you draw or click. On: Tab always moves between controls; Quick Animate stays on the Quick button and as a QuickMenu action. This option applies to this browser/device.'));
    // device-only display needs (low vision, motion and flashing): choosing a profile leaves them alone
    const shown = this.app.display;
    const displaySection = el('section', 'settings-display');
    const sizeRow = el('label', 'app-settings-field'), textSize = el('select'); textSize.setAttribute('aria-label', 'Text size');
    for (const s of TEXT_SCALES) { const o = el('option', '', s === 1 ? '100% (standard)' : textScaleLabel(s)); o.value = String(s); textSize.append(o); }
    textSize.value = String(shown.textScale); sizeRow.append(el('span', '', 'Text size'), textSize);
    const contrast = switchRow({ id: 'set-contrast', label: 'High contrast', help: 'Brighter text, borders and focus rings', checked: shown.contrast });
    const motion = switchRow({ id: 'set-reducemotion', label: 'Reduce motion', help: deviceReducesMotion() ? 'Your device already asks for less motion' : 'Stops interface animations and smooth glides', checked: shown.motion === 'reduce' });
    const calm = switchRow({ id: 'set-calmflash', label: 'Calm flashing effects', help: 'Hold TV, Glitch and Shake to 2 changes a second while you work', checked: shown.flashing === 'calm' });
    displaySection.append(el('h3', '', 'Display'),
      pref(sizeRow, 'display.textSize'), el('p', 'menu-note', 'Makes the text in menus, settings, the manual, Share and messages bigger. Pinch zoom and your browser’s zoom (Ctrl or ⌘ and +) still make everything bigger.'),
      pref(contrast.row, 'display.contrast'),
      pref(motion.row, 'display.reduceMotion'), el('p', 'menu-note', 'Playback and your animation are not changed.'),
      pref(calm.row, 'display.calmFlashing'), el('p', 'menu-note', 'Only on screen: exports and shared videos keep the effect as you made it. Share warns you when an effect flashes more than 3 times a second.'),
      el('p', 'menu-note', 'These options apply to this browser/device. Student profiles do not include them.'));
    const readDisplayDraft = (): DisplayPrefs => ({ textScale: Number(textSize.value) as TextScale, contrast: contrast.checked, motion: motion.checked ? 'reduce' : 'device', flashing: calm.checked ? 'calm' : 'show' });
    section.setAttribute('aria-labelledby', 'quickmenu-settings-title');
    const h = el('summary', '', 'QuickMenu'); h.id = 'quickmenu-settings-title';
    section.append(h, el('p', 'menu-note', 'Choose six actions, clockwise from the top. Tap QuickMenu or press Q in Draw and Animate. Preferences apply to this browser/device.'));
    const edgeRow = el('label', 'app-settings-field'), edge = el('select'); edge.setAttribute('aria-label', 'QuickMenu button edge');
    for (const [value, label] of [['left', 'Left edge'], ['right', 'Right edge']]) { const o = el('option', '', label); o.value = value!; edge.append(o); }
    edgeRow.append(el('span', '', 'Button position'), edge);
    section.append(pref(edgeRow, 'quickmenu.edge'), el('p', 'menu-note', 'Show or hide the button itself under Customize screen. Q still opens QuickMenu when it is hidden. Empty slots are allowed.'));
    const slots = el('div', 'app-settings-slots');
    const selects: HTMLSelectElement[] = [];
    for (let i = 0; i < 6; i++) {
      const row = el('label', 'app-settings-field'), select = el('select'); select.setAttribute('aria-label', `QuickMenu action ${i + 1}`);
      for (const a of QUICK_ACTIONS) { const o = el('option', '', a.label); o.value = a.id; select.append(o); }
      row.append(el('span', '', `Action ${i + 1}`), select); selects.push(select); slots.append(pref(row, `quickmenu.action${i + 1}`));
    }
    const fill = (prefs: QuickMenuPrefs) => { show.checked = prefs.showButton; edge.value = prefs.edge; selects.forEach((s, i) => { s.value = prefs.actions[i]!; }); };
    fill(this.prefs()); section.append(slots);
    const reset = el('button', '', 'Restore QuickMenu defaults'); reset.type = 'button'; reset.addEventListener('click', () => fill(defaultQuickMenu())); section.append(reset);
    const gestures = el('details', 'student-settings-section'); gestures.setAttribute('aria-labelledby', 'gesture-settings-title');
    const gestureTitle = el('summary', '', 'Gestures'); gestureTitle.id = 'gesture-settings-title';
    const rangeGesture = switchRow({ id: 'set-rangehold', label: 'Hold ruler to set playback range', ariaLabel: 'Hold ruler to set playback range', checked: this.app.rangeGestureEnabled });
    gestures.append(gestureTitle, pref(rangeGesture.row, 'gestures.rangeHold'), el('p', 'menu-note', 'In Flipbook or Clips, hold still on the frame-number ruler, then drag to the other end of your loop. Lift to apply. Quick drags still scrub; use Range → Whole animation to clear the loop. This option applies to this browser/device.'));
    // device-only, like Hidden controls: not part of student profiles
    const pen = penSettingsSection(this.app);
    const keyboard = keyboardSection();
    const gestureBtn = el('button', '', 'Gesture controls…'); gestureBtn.type = 'button'; gestureBtn.addEventListener('click', () => openGestureControls());
    gestures.append(pref(gestureBtn, 'gestures.controls'), restore('Restore ruler gesture default', () => { rangeGesture.checked = defaults.rangeGesture; }));
    // one page each; every control exists from the start, so the draft and Apply see all of them
    const content: Record<SettingsPage, HTMLElement> = {
      profiles: profileSection, interface: levelSection, display: displaySection, tools: toolsSection, drawing: options,
      quickmenu: section, gestures, pen: pen.section, keyboard: keyboard.section, workspaces: workspace.section,
    };
    for (const s of [toolsSection, options, section, gestures, workspace.section]) asPage(s);
    const nav = el('nav', 'settings-nav'); nav.setAttribute('aria-label', 'Settings pages');
    const main = el('div', 'app-settings-main'), pages = new Map<SettingsPage, { tab: HTMLButtonElement; page: HTMLElement }>();
    let current: SettingsPage = focus === 'workspace' ? 'workspaces' : focus ?? lastPage();
    const showPage = (id: SettingsPage) => {
      current = id;
      if (id === 'interface') syncAll(); // the tool bar page can change one mode on its own
      for (const [key, p] of pages) { p.page.hidden = key !== id; if (key === id) p.tab.setAttribute('aria-current', 'page'); else p.tab.removeAttribute('aria-current'); }
      // the pen page sizes its test pad when it opens, so it opens only once it is on screen
      if (id === 'pen') asPage(pen.section);
      body.scrollTop = 0;
      pages.get(id)!.tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    for (const [id, label] of SETTINGS_PAGES) {
      const tab = el('button', '', label); tab.type = 'button'; tab.dataset.page = id;
      const page = el('div', 'settings-page'); page.dataset.page = id; page.append(content[id]);
      tab.addEventListener('click', () => { showPage(id); try { localStorage.setItem(SETTINGS_PAGE_KEY, id); } catch { /* session only */ } });
      pages.set(id, { tab, page }); nav.append(tab); body.append(page);
    }
    main.append(nav, body);
    const readDraft = (): StudentSetup => readStudentSetup({
      ui:{tools:Object.fromEntries([...toolChecks].map(([id,c])=>[id,c.checked])),controls:Object.fromEntries([...controlChecks].map(([id,c])=>[id,c.checked]))},
      level:level.value,quickMenu:{showButton:show.checked,edge:edge.value,actions:selects.map(s=>s.value)},
      rangeGesture:rangeGesture.checked,inkPaint:inkPaint.checked,quickShape:quickShape.checked,fingerPaint:fingerPaint.checked,quickShapeDelay:Number(delay.value),
      workspaces: workspace.read(),
    });
    const fillSetup = (setup:StudentSetup) => {
      workspace.fill(setup.workspaces);syncAll();
      fill(setup.quickMenu);level.value=setup.level;rangeGesture.checked=setup.rangeGesture;
      inkPaint.checked=setup.inkPaint;quickShape.checked=setup.quickShape;fingerPaint.checked=setup.fingerPaint;delay.value=String(setup.quickShapeDelay);syncDelay();
      for(const [id,c] of toolChecks)c.checked=setup.ui.tools[id as keyof StudentSetup['ui']['tools']];
      for(const [id,c] of controlChecks)c.checked=setup.ui.controls[id as keyof StudentSetup['ui']['controls']];
    };
    const selected = () => profiles.profiles.find(p=>p.id===chooser.value);
    const updateProfiles = (id:string) => {
      chooser.replaceChildren();const current=el('option','','Current setup');current.value='';chooser.append(current);
      for(const p of profiles.profiles){const o=el('option','',p.name);o.value=p.id;chooser.append(o);}
      chooser.value=id;const p=selected();rename.disabled=remove.disabled=!p;save.disabled=profiles.profiles.length>=PROFILE_LIMIT;
      name.value=p?.name??'';
    };
    const validName = (except='') => {
      const value=profileName(name.value);
      if(!value){message.textContent='Enter a profile name.';name.focus();return null;}
      if(profiles.profiles.some(p=>p.id!==except&&p.name.toLowerCase()===value.toLowerCase())){message.textContent='Choose a name that is not already used.';name.focus();return null;}
      return value;
    };
    chooser.addEventListener('change',()=>{const p=selected();fillSetup(p?.setup??initial);name.value=p?.name??'';rename.disabled=remove.disabled=!p;message.textContent='Preview only. Apply settings to keep this setup.';});
    save.addEventListener('click',()=>{
      if(profiles.profiles.length>=PROFILE_LIMIT){message.textContent=`Up to ${PROFILE_LIMIT} profiles can be saved on this device.`;return;}
      const value=validName();if(!value)return;
      let n=1;while(profiles.profiles.some(p=>p.id===`profile${n}`))n++;
      const id=`profile${n}`;profiles.profiles.push({id,name:value,setup:readDraft()});updateProfiles(id);message.textContent='New profile is ready. Apply settings to save it.';
    });
    rename.addEventListener('click',()=>{const p=selected();if(!p)return;const value=validName(p.id);if(!value)return;p.name=value;updateProfiles(p.id);message.textContent='Rename is ready. Apply settings to save it.';});
    remove.addEventListener('click',()=>{const p=selected();if(!p)return;profiles.profiles=profiles.profiles.filter(x=>x.id!==p.id);updateProfiles('');message.textContent='Deletion is ready. Apply settings to keep it, or Cancel to restore the profile.';});
    fillSetup(initial);
    const active=profiles.profiles.find(p=>p.id===profiles.active&&JSON.stringify(p.setup)===JSON.stringify(initial));updateProfiles(active?.id??'');
    const footer = el('footer', 'app-settings-foot'), cancel = el('button', '', 'Cancel'), apply = el('button', 'primary', 'Apply settings');
    cancel.type = apply.type = 'button'; footer.append(message, cancel, apply);
    let finished = false;
    const done = () => {
      if (finished) return; finished = true;
      d.close(); d.remove(); this.dialog = null;
      const target = anchor?.isConnected && anchor.getBoundingClientRect().height ? anchor : this.canvas;
      target.focus({ preventScroll: true });
    };
    apply.addEventListener('click', () => {
      if(this.app.strokeActive||this.app.adjusting||this.app.gradEditing){message.textContent='Finish the current drawing edit before applying settings.';return;}
      const setup=readDraft();
      if(setup.inkPaint&&!this.app.autoPaintSupported&&setup.inkPaint!==this.app.inkPaint.enabled){message.textContent='Auto Paint is not available at this canvas size on this device. Turn it off for this setup, or use a smaller canvas.';return;}
      const p=selected();if(p && !this.app.project.projectInterface)p.setup=setup;if(!this.app.project.projectInterface)profiles.active=p?.id??null;
      try{localStorage.setItem(STUDENT_PROFILES_KEY,JSON.stringify(profiles));}catch{message.textContent='This browser could not save profiles. Your draft is still here; free storage and try Apply again, or Cancel.';return;}
      if (!this.app.setWorkspaceLayouts(setup.workspaces)) {
        // Keep profile storage coherent if saving the larger arrangement fails.
        try { if (stored == null) localStorage.removeItem(STUDENT_PROFILES_KEY); else localStorage.setItem(STUDENT_PROFILES_KEY, JSON.stringify(stored)); } catch { /* show the original failure */ }
        message.textContent = 'This browser could not save your workspace. Your draft is still here; try again or Cancel.'; return;
      }
      if(JSON.stringify(setup.ui)!==JSON.stringify(this.app.studentUI))this.app.setStudentUI(readStudentUI(setup.ui));
      if(setup.level!==this.app.interfaceLevel)this.app.setInterfaceLevel(setup.level);
      if(setup.rangeGesture!==this.app.rangeGestureEnabled)this.app.setRangeGestureEnabled(setup.rangeGesture);
      if(setup.quickShape!==this.app.quickShape)this.app.setQuickShape(setup.quickShape);
      if(setup.quickShapeDelay!==this.app.quickShapeDelay)this.app.setQuickShapeDelay(setup.quickShapeDelay);
      if(setup.fingerPaint!==this.app.fingerPaint)this.app.setFingerPaint(setup.fingerPaint);
      if(setup.inkPaint!==this.app.inkPaint.enabled)this.app.setInkPaint(setup.inkPaint);
      for(const id of toShow)setHidden(id,false);
      this.app.setPenPrefs(pen.read());
      this.app.setAutoHide(readAutoHide(autoHide.value));
      // only what was switched here, so a change made from View meanwhile is kept
      for (const { key, sw } of viewSwitches) if (sw.checked !== viewNow[key]) this.app.setCanvasView({ [key]: sw.checked });
      this.app.setTabMovesFocus(tabFocus.checked);
      this.app.setDisplay(readDisplayDraft());
      const keysSaved = setKeyMap(keyboard.read()), singleSaved = setSingleKeys(keyboard.singleKeys());
      if (!keysSaved || !singleSaved) this.app.onNotice?.('This browser could not save your keyboard shortcuts; they work until you reload.');
      this.apply(setup.quickMenu); done();
    });
    close.addEventListener('click', done); cancel.addEventListener('click', done);
    d.addEventListener('cancel', e => { e.preventDefault(); done(); }); d.addEventListener('close', done);
    d.append(header, main, footer); document.body.append(d); d.showModal();
    showPage(current);
    (current === 'profiles' ? chooser : focus === 'quickmenu' ? edge : focus === 'workspace' ? workspace.section.querySelector<HTMLSelectElement>('select')! : pages.get(current)!.tab).focus();
  }
}
