import { ClassicUI } from './ui/classic';
import { StudioUI } from './ui/studio';
import { CornerBubbles } from './ui/corners';
import { AssignmentUI } from './ui/assignment';
import { exportComp as handInComp } from './core/comp';
import { installKeymap } from './ui/keymap';
import { switchRow } from './ui/controls';
import { modeButtons, slidePill } from './ui/modebar';
import { modeArrival } from './ui/modemotion';
import { OnStrip } from './ui/onstrip';
import { AutoHider } from './ui/autohide';
import { startScrollCues } from './ui/scrollcue';
import type { SettingsPage } from './ui/settings';
import { MODES } from './core/modes';
import { GraphUI } from './ui/graph';
import { setEffectCacheBudget, setOutlinePictureSource, setSoundPreload, setSoundSource } from './view/effects';
import { assetPicture, assetStamp, preloadShotSounds, shotSoundSource } from './ui/soundsource';
import { setPictureStamp } from './core/effects';
import { setCaptionFontHooks } from './view/captionfonts';
import { setVideoHooks } from './view/videoframes';
import { CaptionEditor } from './ui/captioneditor';
import { PaintingWorkspaceUI } from './ui/paintingworkspace';
import { FeatherPop } from './ui/featherpop';
import { CanvasViewUI } from './ui/canvasview';
import { ScrubWheelUI } from './ui/scrubwheel';
import { ArtworkAssetsUI } from './ui/artworkassets';
import { EffectsPanel, loadFxPreview } from './ui/effectspanel';
import { setFxPreview } from './view/effects';
import { scrollArrows } from './ui/scrollarrows';
import './style.css';
import type { ShareKind, ShareView } from './ui/share';
import type { MotionPanel } from './ui/motion';
import type { BoardPanel, BoardView } from './ui/board';
import type { StoryPresent } from './ui/present';
import type { ReferenceWindow } from './ui/reference';
import { AudioPlayback } from './audio';
import { AudioTracks } from './ui/audiotracks';
import { mediaPicker } from './ui/media';
import { installClipboard } from './ui/clipboard';
import { onUpdateReady, registerOffline } from './offline';
registerOffline();
onUpdateReady(() => files?.toast('A new version of 2Dope is ready. Reload this page to use it.'));

// Tells the page's start-up watchdog (index.html) that the app code loaded.
(window as unknown as { __2dopeBooted?: boolean }).__2dopeBooted = true;
// A slow load (a cold dev server, a slow network) can arrive after the watchdog spoke: take it back.
for (const d of document.querySelectorAll('div.bootfail')) d.remove();
import { App, type Workspace } from './app';
import type { Tool } from './core/stroke';
import { saveMode, type DeviceMode } from './core/device';
import { buildPanel } from './ui/panel';
import { openStore } from './io/persist';
import { ExportUI } from './ui/exportdialog';
import { FileUI } from './ui/files';
import { CharacterGuidesUI } from './ui/characterguides';
import { showResizeCopy } from './ui/resizecopy';
import { Gallery } from './ui/gallery';
import { installProjectDrop } from './ui/projectdrop';
import { pickBox } from './ui/dialogs';
import { sendToProject, type SendItem, type SendWhere } from './io/sendto';
import { firstRunPending, showFirstRun } from './ui/firstrun';
import { TimeLapse } from './ui/timelapse';
import type { SampleId } from './io/samples';
import { Splitter } from './ui/splitter';
import { wireCanvasAccess } from './ui/canvasdesc';
import { NewProjectUI } from './ui/newdialog';
import { Quick } from './ui/quick';
import { QuickMenu } from './ui/quickmenu';
import { LayerCards } from './ui/layercards';
import { FlipMode } from './ui/flipmode';
import { Bubbles } from './ui/bubbles';
import { TracksSheet } from './ui/sheet';
import { Strip } from './ui/strip';
import { XSheet } from './ui/xsheet';
import { applyIcons, decorate } from './ui/icons';
import { Sidebar } from './ui/sidebar';
import { drawRailState } from './ui/rails';
import { LayersPopover } from './ui/layerspop';
import { boardCues, cueAt } from './core/dialogue';
import { ColorPanel } from './ui/colorpanel';
import { BrushLibrary } from './ui/brushlib';
import { showContextMenu, closeContextMenu } from './ui/contextmenu';
import { SHAPE_CHOICES } from './core/quickshape';
import { applyDisplay } from './core/display';

const $ = <T extends HTMLElement>(sel: string) => {
  const e = document.querySelector<T>(sel);
  if (!e) throw new Error(`missing ${sel}`);
  return e;
};

/** Run `extra` after an existing hook, so several parts of the UI can listen to one event. */
const chain = (prev: () => void, extra: () => void) => () => {
  prev();
  extra();
};

// custom shortcuts go in front of every other key listener, so they are installed first
installKeymap();
const app = new App($<HTMLCanvasElement>('#canvas'), $('#stage'));
applyDisplay(app.display); // text size, contrast, motion: this device's Display settings
/** Panels that open on request load their code the first time (a smaller first download). */
const lazy = <T>(load: () => Promise<T>): (() => Promise<T>) => {
  let pending: Promise<T> | null = null;
  return () => (pending ??= load().catch((e: unknown) => { pending = null; throw e; }));
};
const loadFailed = (e: unknown): void => app.onNotice?.(`That panel could not load. Check the connection and try again. (${(e as Error).message})`);
// Dev-only handle for scripted checks from the console / browser tests.
if (import.meta.env.DEV) (window as unknown as { __2dope: App }).__2dope = app;

// Toolbar
const toolButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-tool]')];
// Full level's extra tools (Smudge, Select, Adjust): the same as their bubbles
const toolXButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-tool-x]')];
const planeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-plane]')];
const partButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-part-eye]')];
const rippleBtn = $<HTMLButtonElement>('#ripple-btn');
rippleBtn.addEventListener('click', () => app.setRipple(!app.ripple));
const syncTools = () => {
  rippleBtn.setAttribute('aria-pressed', String(app.ripple));
  for (const b of partButtons) b.setAttribute('aria-pressed', String(app.partVisible(b.dataset.partEye === 'fill' ? 'fill' : 'line')));
  const selectOn = app.tool === 'fill' && app.fillMode === 'lasso';
  const currentTool = app.adjusting ? 'adjust' : selectOn ? 'select' : app.smudging && app.tool === 'brush' ? 'smudge' : app.tool;
  const painting = app.workspace === 'draw' || app.workspace === 'animate';
  for (const b of [...toolButtons, ...toolXButtons]) {
    const key = (b.dataset.tool ?? b.dataset.toolX) as keyof typeof app.studentUI.tools;
    b.classList.toggle('student-control-hidden', painting && !app.studentUI.tools[key] && key !== currentTool);
  }
  document.querySelector('.colorchip')?.classList.toggle('student-control-hidden', painting && !app.studentUI.tools.color);
  for (const b of planeButtons) b.classList.toggle('student-control-hidden', painting && !app.studentUI.controls.planes);
  document.querySelector('#finger[role=switch]')?.setAttribute('aria-checked', String(app.fingerPaint));
  for (const b of toolButtons) b.setAttribute('aria-pressed', String(b.dataset.tool === app.tool && !(b.dataset.tool === 'brush' && app.smudging) && !(b.dataset.tool === 'fill' && selectOn) && !app.adjusting));
  for (const b of toolXButtons) {
    const k = b.dataset.toolX;
    b.setAttribute('aria-pressed', String(k === 'smudge' ? app.smudging && app.tool === 'brush' : k === 'select' ? selectOn : !!app.adjusting));
  }
  for (const b of planeButtons) b.setAttribute('aria-pressed', String(b.dataset.plane === app.plane));
  const layer = app.project.layer;
  const plane = app.tool === 'fill' ? 'fill' : app.tool === 'pen' ? 'line' : app.plane;
  const selection = app.tool === 'fill' && app.fillMode === 'lasso';
  const path = app.editor.crumbs().map((c) => c.comp.name).join(' › ');
  const drawing = app.blankPage ? 'Blank page' : `Drawing ${app.drawing.num}`;
  const target = app.editingMask ? 'Mask' : selection ? 'Area selection' : app.inkPaint.enabled && plane === 'line' && (app.tool === 'brush' || app.tool === 'pen') && !app.smudging ? 'Ink & Paint' : plane === 'fill' ? 'Colour' : 'Ink';
  const warning = layer.locked ? ' · Locked' : !layer.visible || !app.partVisible(plane) ? ' · Hidden' : '';
  // the simple screen says only where you paint (the comp path only inside a group)
  const simple = !document.body.classList.contains('ui-full');
  const inGroup = app.editor.crumbs().length > 1;
  paintTarget.textContent = app.project.isPlaceholder
    ? simple ? `New layer · ${target}` : `${path} › New layer on paint · ${target}`
    : simple ? `${inGroup ? `${path} › ` : ''}${layer.name} · ${target}${warning}` : `${path} › ${layer.name} · ${drawing} · ${target}${warning}`;
  paintTarget.title = `${paintTarget.textContent}. Open Layers to choose where you draw.`;
  paintTarget.setAttribute('aria-label', `Paint target: ${paintTarget.textContent}`);
  paintTarget.classList.toggle('fill-target', !selection && plane === 'fill' && !app.editingMask);
  paintTarget.classList.toggle('mask-target', app.editingMask);
};
const paintTarget = document.createElement('button');
paintTarget.type = 'button';
paintTarget.className = 'paint-target';
paintTarget.addEventListener('click', () => layerCards.toggle(paintTarget));
document.querySelector('#stage')?.append(paintTarget);

// QuickShape: after a snap, an Edit shape button to switch the shape or keep the stroke
const shapeBtn = document.createElement('button');
shapeBtn.type = 'button';
shapeBtn.className = 'shape-pop';
shapeBtn.hidden = true;
shapeBtn.title = 'Edit shape: change what the stroke snapped to, or keep your own stroke';
document.querySelector('#stage')?.append(shapeBtn);
let shapeTimer = 0;
const syncShape = () => {
  const s = app.lastShape;
  const ok = !!s && app.shapeEditable;
  shapeBtn.hidden = !ok;
  clearTimeout(shapeTimer);
  if (!ok || !s) return;
  const label = s.choice === 'stroke' ? '✎ Your stroke' : (SHAPE_CHOICES.find((c) => c.id === (s.choice as string))?.label ?? s.choice);
  shapeBtn.textContent = `${label}  ·  Edit shape ▾`;
  // it waits a while, then gets out of the way
  shapeTimer = window.setTimeout(() => (shapeBtn.hidden = true), 8000);
};
app.onShapeChange = syncShape;
const openShapeMenu = (anchor: HTMLElement) => {
  if (!app.shapeEditable) return syncShape();
  clearTimeout(shapeTimer);
  const r = anchor.getBoundingClientRect();
  const cur = app.lastShape?.choice;
  showContextMenu(r.left, r.bottom + 4, [
    ...SHAPE_CHOICES.map((c) => ({ label: c.label, checked: cur === c.id, run: () => app.swapShape(c.id) })),
    { sep: true },
    { label: '✎ Keep my stroke', checked: cur === 'stroke', run: () => app.swapShape('stroke') },
    ...(app.lastShape?.rec.tool === 'pen' ? [{ sep: true } as const, { label: '◇ Edit points', run: () => { const id = app.lastShape?.rec.id; app.enterPointEdit(id); } }, { label: 'Points after hold', checked: app.pointsAfterHold, run: () => app.setPointsAfterHold(!app.pointsAfterHold) }, { label: 'New points straight', checked: app.straightDefault, run: () => app.setStraightDefault(!app.straightDefault) }] : [{ sep: true } as const, { label: '◇ Shape handles', checked: app.shapeHandlesOn, run: () => app.setShapeHandles(!app.shapeHandlesOn) }]),
  ]);
};
shapeBtn.addEventListener('click', () => openShapeMenu(shapeBtn));
for (const b of partButtons) b.addEventListener('click', () => app.togglePart(b.dataset.partEye === 'fill' ? 'fill' : 'line'));
for (const b of planeButtons) b.addEventListener('click', () => app.setPlane(b.dataset.plane === 'fill' ? 'fill' : 'line'));
// tapping the tool you already use opens the brush library
for (const b of toolButtons)
  b.addEventListener('click', () => {
    const t = b.dataset.tool as Tool;
    const transforming = app.transforming;
    if (transforming) app.applyTransform();
    if (t === 'brush' && app.smudging) app.setSmudging(false);
    else if (t === 'fill' && app.tool === 'fill' && app.fillMode === 'lasso') app.setFillMode('tap');
    else if (!transforming && t === app.tool && t !== 'fill') brushLib.toggle(b);
    else app.setTool(t);
  });
for (const b of toolXButtons)
  b.addEventListener('click', () => {
    if (b.dataset.toolX === 'smudge') app.setSmudging(true);
    else if (b.dataset.toolX === 'select') {
      app.setTool('fill');
      app.setFillMode('lasso');
      app.onToolChange();
    } else if (!app.adjusting) app.beginAdjust('hsb');
  });
app.onToolChange = syncTools;
syncTools();

const actions: Record<string, () => void> = {
  undo: () => app.undo(),
  redo: () => app.redo(),
  clear: () => app.clearFrame(),
  fit: () => app.fit(),
  actual: () => app.actualSize(),
  flip: () => app.flipView(),
  rotate0: () => app.resetRotation(),
  export: () => app.exportPNG(),
  hide: () => app.toggleUI(),
};
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
  b.addEventListener('click', () => actions[b.dataset.action ?? '']?.());
}

const undoBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-action="undo"]')];
const redoBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-action="redo"]')];
app.history.onChange = () => {
  for (const b of undoBtns) b.disabled = !app.history.canUndo;
  for (const b of redoBtns) b.disabled = !app.history.canRedo;
};
app.history.onChange();
// the first recovery point of a session says where to find it
let recoveryTold = false;
app.history.onBranch = () => {
  if (recoveryTold) return;
  recoveryTold = true;
  app.onNotice?.('Your undone steps are kept. To get them back, press and hold (or right-click) the canvas and choose Bring back undone steps.');
};
// an undo or another edit ends the Edit shape window
app.history.onChange = chain(app.history.onChange, () => {
  if (!shapeBtn.hidden && !app.shapeEditable) shapeBtn.hidden = true;
});

// Icons on every button that asks for one, the brush sidebar, and the colour circle
applyIcons();
const sidebar = new Sidebar(app, $('#sidebar'));
const eyedropBtn = $<HTMLButtonElement>('#eyedrop');
eyedropBtn.addEventListener('click', () => app.armEyedropper());
app.onEyedrop = () => {
  eyedropBtn.setAttribute('aria-pressed', String(app.eyedropArmed));
  document.body.classList.toggle('eyedropping', app.eyedropArmed);
};
app.onBrushChange = chain(app.onBrushChange, () => sidebar.update());
const colorChip = $<HTMLInputElement>('#color-chip');
const syncColor = () => {
  colorChip.value = app.color;
  colorChip.parentElement!.style.setProperty('--chip', app.color);
  // the FILL button's drop shows the colour you paint with
  document.documentElement.style.setProperty('--chip-fill', app.color);
};
colorChip.addEventListener('input', () => app.setColor(colorChip.value));
// the colour circle opens the colour panel (the system picker is one button inside it)
const colorPanel = new ColorPanel(app, colorChip);
colorChip.parentElement!.addEventListener('click', (e) => {
  e.preventDefault();
  colorPanel.toggle(colorChip.parentElement!);
});
app.onColorChange = chain(app.onColorChange, () => {
  syncColor();
  colorPanel.sync();
});
{
  // the same message at most once every few seconds, so a gesture can never flood the screen
  let last = '';
  let lastAt = 0;
  // a notice with a slot replaces the previous one in that slot (switching modes quickly shows one)
  const slots = new Map<string, HTMLElement>();
  app.onNotice = (m, action, slot) => {
    const now = Date.now();
    if (!slot && m === last && now - lastAt < 4000) return;
    last = m;
    lastAt = now;
    if (slot) slots.get(slot)?.remove();
    const t = files?.toast(m, action ? [action] : [], action ? 6000 : 4000);
    if (slot && t) slots.set(slot, t);
  };
}
const layersPop = new LayersPopover(app);
const layersBtn = $<HTMLButtonElement>('#layers-btn');
layersBtn.addEventListener('click', () => layerCards.toggle(layersBtn));
app.openLayers = (anchor) => openLayerCards(anchor);
app.onToolChange = chain(app.onToolChange, () => layersPop.update());
syncColor();

// index.html only holds the switch's place in the menu
$('#finger').replaceWith(switchRow({ id: 'finger', label: 'Finger paints', checked: app.fingerPaint, onChange: (on) => app.setFingerPaint(on) }).row);

// Live input readout: useful while tuning pen feel on real devices.
const statsEl = $('#stats');
const viewEl = $('#viewinfo');
app.onStats = () => {
  const s = app.stats;
  statsEl.textContent = `${s.pointerType} · pressure ${s.pressure.toFixed(2)} · tilt ${s.tilt}° · ${s.hz} Hz · ×${s.coalesced.toFixed(1)} coalesced`;
};
setInterval(() => {
  viewEl.textContent = `${Math.round(app.view.zoom * 100)}% · ${Math.round(app.view.rot)}°${app.view.flipped ? ' · flipped' : ''}`;
}, 150);

// Side panel: Brush and X-sheet tabs (Shift+X switches)
buildPanel(app, $('#tab-brush'));

// Brush sections fold away. Tip and Paint start open; the choice is remembered.
{
  const KEY = '2dope.m1.fold';
  let saved: Record<string, boolean> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    // default folding
  }
  $('#tab-brush')
    .querySelectorAll('fieldset')
    .forEach((fs, i) => {
      const legend = fs.querySelector('legend');
      if (!legend) return;
      const title = legend.textContent ?? String(i);
      fs.classList.toggle('collapsed', saved[title] ?? !/^(tip|paint)/i.test(title));
      legend.addEventListener('click', () => {
        fs.classList.toggle('collapsed');
        saved[title] = fs.classList.contains('collapsed');
        try {
          localStorage.setItem(KEY, JSON.stringify(saved));
        } catch {
          // not persisted: fine
        }
      });
    });
}
const xsheet = new XSheet(app, $('#tab-xsheet'));
const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-tab]')];
let dockLayers: ((on:boolean)=>void) | undefined;
let selectedPanelTab: 'layers'|'brush'|'xsheet'='brush';
let panelTabChanged: (()=>void) | undefined;
const showTab = (name: 'layers' | 'brush' | 'xsheet') => {
  selectedPanelTab=name;
  $('#tab-layers').hidden=name!=='layers';
  dockLayers?.(app.interfaceLevel==='full' && name==='layers');
  for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.tab === name));
  $('#tab-brush').hidden = name !== 'brush';
  $('#tab-xsheet').hidden = name !== 'xsheet';
  xsheet.show(name === 'xsheet');
  panelTabChanged?.();
  try {
    localStorage.setItem('2dope.m1.tab', name);
  } catch {
    // not persisted: fine
  }
};
for (const t of tabs) t.addEventListener('click', () => showTab(t.dataset.tab === 'layers' ? 'layers' : t.dataset.tab === 'xsheet' ? 'xsheet' : 'brush'));
app.onToggleXSheet = () => {
  if (document.body.classList.contains('quick')) return;
  showTab($('#tab-xsheet').hidden ? 'xsheet' : 'brush');
  document.body.classList.add('panel-open');
};
try {
  if (localStorage.getItem('2dope.m1.tab') === 'xsheet') showTab('xsheet');
} catch {
  // default tab
}

// Narrow screens: the side panel is an overlay opened from the Panel button; tapping the canvas closes it.
const setPanel = (open: boolean) => {
  if (document.body.classList.contains('panel-open') === open) return;
  document.body.classList.toggle('panel-open', open);
  $('#panel-toggle').setAttribute('aria-expanded', String(open));
  setTimeout(() => app.refit(), 60);
};
const brushLib = new BrushLibrary(app, () => {
  setPanel(true);
  showTab('brush');
});
$('#panel-toggle').addEventListener('click', () => setPanel(!document.body.classList.contains('panel-open')));
$('#stage').addEventListener('pointerdown', () => {if(app.interfaceLevel==='full'&&matchMedia('(min-width:1000px)').matches)return;if(app.workspace!=='time')setPanel(false);}, { capture: true });

const strip = new Strip(app, $('#strip'));
// Draw and Time: a touch-first handle bar on the timeline (closed / half / full, drag or swipe).
const sheet = new TracksSheet(app, $('.stage-col'), $('#strip'), () => setTimeout(() => app.refit(), 60));
drawRailState.onChange = () => { layersPop.update(); strip.update(); };
// Timing tools (holds, marks, onion settings, layer toggles) belong to the Time workspace
$('#tab-xsheet').prepend(strip.timingBar);
// Motion loads the first time its workspace opens. Its hooks are recorded and applied to the panel then.
let motionPanel: MotionPanel | null = null;
const motionHooks: ((m: MotionPanel) => void)[] = [];
const loadMotion = lazy(async () => {
  const { MotionPanel } = await import('./ui/motion');
  const m = motionPanel ?? new MotionPanel(app, $('#motion'));
  if (!motionPanel) { motionPanel = m; for (const hook of motionHooks) hook(m); }
  m.update();
  return m;
});
const motion = {
  /** Wire the Motion panel (now, or when it loads). */
  set(hook: (m: MotionPanel) => void): void { motionHooks.push(hook); if (motionPanel) hook(motionPanel); },
  update(): void { if (motionPanel) motionPanel.update(); else if (app.workspace === 'motion') void loadMotion().catch(loadFailed); },
  group(): void { void loadMotion().then(m => m.group(), loadFailed); },
  split(): void { void loadMotion().then(m => m.split(), loadFailed); },
};
// Story's Export opens Share on the story formats (Storyboard, or Animatic when that was picked last)
const exportStory = (): void => { void loadShare().then(s => s.show(s.lastKind === 'animatic' ? 'animatic' : 'board'), loadFailed); };
// Story → Present: the page fills the screen above the caption and controls (loaded on first use)
let present: StoryPresent | null = null;
const startPresent = (): void => {
  void import('./ui/present').then(({ StoryPresent }) => {
    present ??= new StoryPresent(app, $('#stage'), () => {
      if (!present?.active) { app.fit(); return; }
      const bar = document.querySelector<HTMLElement>('.present-layer .present-bar');
      app.view.fit(app.docW, app.docH, app.viewW, app.viewH, 16, 0, (bar?.offsetHeight ?? 60) + 90);
      app.requestRender();
    });
    present.start();
  }, loadFailed);
};
// Story loads the first time its workspace opens.
let boardPanel: BoardPanel | null = null;
const loadBoard = lazy(async () => {
  const { BoardPanel } = await import('./ui/board');
  if (!boardPanel) {
    const b = new BoardPanel(app, $('#board'), () => exportStory(), () => startPresent());
    b.setAudio(audioPlayback);
    b.setSoundMenu((id) => audioTracks.soundMenu(id));
    b.onView = () => bubbles.update();
    // the canvas gets new room when Story moves beside or under it: fit the page to it
    b.onDock = () => requestAnimationFrame(() => { bubbles.update(); app.fit(); app.requestRender(); });
    boardPanel = b;
  }
  boardPanel.update();
  bubbles.update();
  return boardPanel;
});
const board = {
  update(): void { if (boardPanel) boardPanel.update(); else if (app.workspace === 'board') void loadBoard().catch(loadFailed); },
  get currentView(): BoardView { return boardPanel?.currentView ?? 'panels'; },
  setView(v: BoardView): void { if (boardPanel) boardPanel.setView(v); else void loadBoard().then(b => b.setView(v), loadFailed); },
  // the file picker needs the tap itself, so it only opens once Story is loaded (it is, in Story)
  pickImages(): void { if (boardPanel) boardPanel.pickImages(); else void loadBoard().catch(loadFailed); },
};
// Story and Motion stay out of the first download, then load while the app is idle so they are
// ready before anyone switches to them.
{
  const idle = (run: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 1500 }) : setTimeout(run, 800));
  idle(() => { void loadMotion().catch(() => {}); void loadBoard().catch(() => {}); });
}
app.onFrameChange = chain(app.onFrameChange, () => present?.update());
const audioPlayback = new AudioPlayback(app);
// Sound wave effects read the shot's mixed sound
setSoundSource(shotSoundSource(app, audioPlayback.bank));
setSoundPreload(() => preloadShotSounds(app, audioPlayback.bank));
setOutlinePictureSource(assetPicture(app));
setPictureStamp(assetStamp(app));
motion.set(m => { m.sounds = audioPlayback.bank; });
const audioTracks = new AudioTracks(app, audioPlayback, $('.stage-col'));
// In the tracks sheet, sounds are rows under the layers; their settings open in a floating card.
strip.audio = { active: () => sheet.active, sig: () => audioTracks.railSig(), rows: (t, x, c, w) => audioTracks.railRows(t, x, c, w) };
// Motion lists sounds as rows too (drag to move or trim), so the old audio lane is Board's only
motion.set(m => { m.audio = { sig: () => audioTracks.railSig(), rows: (c, end) => audioTracks.motionRows(c, end) }; });
// Simple screen: the frame buttons join the tracks bar, so the timeline has one row of controls
{
  const placeNav = () => {
    const simple = !document.body.classList.contains('ui-full');
    const want = simple && sheet.active ? sheet.bar : strip.stripBar;
    // the frame buttons bring their own Play and frame count, so the bar's pair steps aside
    sheet.bar.classList.toggle('has-nav', want === sheet.bar);
    if (strip.navRow.parentElement === want) return;
    if (want === sheet.bar) sheet.bar.insertBefore(strip.navRow, sheet.bar.querySelector('.spacer'));
    else strip.stripBar.prepend(strip.navRow);
  };
  new MutationObserver(placeNav).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  placeNav();
}
// Effects card (line boil...): from Motion's fx bubble and layer menu, and the layer cards
const effectsPanel = new EffectsPanel(app);
setFxPreview(loadFxPreview());
effectsPanel.onPreview = (q) => setFxPreview(q);
app.editor.onChange = chain(app.editor.onChange, () => effectsPanel.follow());
app.onToolChange = chain(app.onToolChange, () => effectsPanel.follow());
app.onFrameChange = chain(app.onFrameChange, () => effectsPanel.frameChanged());
if (app.device.lite) setEffectCacheBudget(32 * 1024 * 1024);
app.openEffects = (id) => effectsPanel.show(id);
// Media: pictures, movies and sounds each become a track from frame 1
const media = mediaPicker(app, audioTracks);
app.pickMedia = media;
app.pickAssetMedia = media.pickAssets;
installClipboard(app, $('#stage'), media.importAssets);
{
  const addMedia = document.createElement('button');
  addMedia.type = 'button';
  addMedia.className = 'tracks-add';
  addMedia.textContent = '+ Media';
  decorate(addMedia, 'plus');
  addMedia.title = 'Bring in a picture, movie or sound: each becomes its own track from frame 1';
  addMedia.addEventListener('pointerdown', (e) => e.stopPropagation());
  addMedia.addEventListener('click', (e) => { e.stopPropagation(); app.pickMedia?.(); });
  sheet.bar.insertBefore(addMedia, sheet.bar.querySelector('.spacer'));
}
// the panel's dialogue line showing now, as a subtitle under the picture (Board, and while playing
// with a board): the same lines and timing as the animatic export
const subtitle = $('#subtitle');
let subtitleSig = '';
const showSubtitle = () => {
  const b = app.board;
  const cue = b && (app.workspace === 'board' || app.playing) ? cueAt(boardCues(b.exposures, b.start), app.frame) : null;
  const sig = cue ? `${cue.who}
${cue.text}` : '';
  if (sig === subtitleSig) return;
  subtitleSig = sig;
  subtitle.hidden = !cue;
  subtitle.replaceChildren();
  if (!cue) return;
  if (cue.who) {
    const who = document.createElement('span');
    who.className = 'subtitle-who';
    who.textContent = `${cue.who}: `;
    subtitle.append(who);
  }
  subtitle.append(cue.text);
};

// The handle between the canvas and the timeline; each workspace remembers its own height.
const splitter = new Splitter($('#splitter'), $('.stage-col'), () =>
  app.workspace === 'motion' ? { name: '--motion-h', min: 120, def: 230 } : app.workspace === 'board' ? { name: '--board-h', min: 160, def: 300 } : { name: '--track-h', min: 60, def: 112 },
);

// Workspaces: Draw, Time, Motion. The same project, arranged differently.
// the top bar's and the Menu's mode buttons, from the one list (core/modes.ts)
$('#ws').append(...modeButtons({ icons: true }).map((m) => m.button));
$('#menu-ws').append(...modeButtons().map((m) => m.button));
const wsButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-ws]')];
const WS_KEY = '2dope.m3.ws';
let lastTab: 'brush' | 'xsheet' = 'brush';
let prevWs: Workspace = 'draw';
// View-only preferences: no document changes, history entries or timing edits.
function syncFocus(): void {
  let prefs: { tools?: boolean; timeline?: boolean } = {};
  try { prefs = JSON.parse(localStorage.getItem(`2dope.focus.${app.workspace}`) ?? '{}') ?? {}; } catch { /* defaults */ }
  document.body.classList.toggle('tools-folded', prefs.tools === false);
  document.body.classList.toggle('timeline-folded', prefs.timeline === false && !TracksSheet.WORKSPACES.has(app.workspace));
  $('#focus-tools').setAttribute('aria-expanded', String(prefs.tools !== false && !document.body.classList.contains('bar-collapsed')));
  $('#focus-timeline').setAttribute('aria-expanded', String(prefs.timeline !== false));
  const mode = MODES.find((m) => m.id === app.workspace)!;
  $('#focus-context').textContent = `${mode.label} · ${mode.short}`;
}
for (const part of ['tools', 'timeline'] as const) {
  $(`#focus-${part}`).addEventListener('click', () => {
    if (part === 'timeline' && sheet.active) {
      sheet.toggle();
      $('#focus-timeline').setAttribute('aria-expanded', String(sheet.current !== 'peek'));
      return;
    }
    // Tools: one button for both ways the tools can be put away (folded, or the whole bar hidden)
    if (part === 'tools' && document.body.classList.contains('bar-collapsed')) {
      setBar(false);
      document.body.classList.remove('tools-folded');
    } else document.body.classList.toggle(`${part}-folded`);
    const folded = document.body.classList.contains(`${part}-folded`);
    $(`#focus-${part}`).setAttribute('aria-expanded', String(!folded));
    if (part === 'tools' && folded) setPanel(false);
    try { localStorage.setItem(`2dope.focus.${app.workspace}`, JSON.stringify({ tools: !document.body.classList.contains('tools-folded'), timeline: !document.body.classList.contains('timeline-folded') })); } catch { /* optional */ }
    app.onToolChange(); // the bubbles stand in for folded tools at Full: measure them
    setTimeout(() => app.refit(), 60);
  });
}
syncFocus();
// set once the layer cards exist (applyWorkspace also runs at start-up, before them)
let closePopovers = (): void => {};
const applyWorkspace = () => {
  closePopovers();
  const w = app.workspace;
  document.body.classList.remove('ws-board', 'ws-draw', 'ws-animate', 'ws-time', 'ws-motion');
  document.body.classList.add(`ws-${w}`);
  for (const b of wsButtons) b.setAttribute('aria-pressed', String(b.dataset.ws === w));
  slidePill($('#ws'));
  if (w === 'time') {
    if (prevWs !== 'time') lastTab = $('#tab-xsheet').hidden ? 'brush' : 'xsheet';
    showTab('xsheet');
    setPanel(true);
  } else if ((w === 'draw' || w === 'animate')) {
    if (prevWs === 'time') showTab(lastTab);
    setPanel(false);
  } else {
    setPanel(false);
  }
  syncFocus();
  prevWs = w;
  splitter.restore();
  document.body.classList.toggle('sheet-ws', sheet.active);
  sheet.restore();
  sheet.update();
  if (sheet.active) $('#focus-timeline').setAttribute('aria-expanded', String(sheet.current !== 'peek'));
  motion.update();
  strip.update();
  board.update();
  try {
    localStorage.setItem(WS_KEY, w);
  } catch {
    // not remembered
  }
  // a later switch makes this refit stale: that switch schedules its own
  const generation = app.modeGeneration;
  setTimeout(() => { if (generation === app.modeGeneration) app.refit(); }, 60);
};
app.onWorkspaceChange = applyWorkspace;
new AutoHider(app);
startScrollCues();
for (const b of wsButtons)
  b.addEventListener('click', () => {
    // Quick Animate is a Draw view: picking another workspace leaves it
    if (document.body.classList.contains('quick') && b.dataset.ws !== 'draw') quick.set(false);
    app.setWorkspace(b.dataset.ws as Workspace, { user: true });
  });
document.body.classList.add('ws-draw');
for (const b of wsButtons) b.setAttribute('aria-pressed', String(b.dataset.ws === 'draw'));
document.body.classList.toggle('sheet-ws', sheet.active);
sheet.restore();
sheet.update();

// Quick Animate (a lighter view of the same project)
let files: FileUI | null = null;
let exporter: ExportUI | null = null;
const loadVideoExport = lazy(async () => new (await import('./ui/videoexport')).VideoExportUI(app, (message) => files?.toast(message), audioPlayback.bank));
// Share: the last mode (preview the movie, check it, make it, save or send it)
let onShareChange = (): void => {};
const timelapse = new TimeLapse(app);
let shareView: ShareView | null = null;
const loadShare = lazy(async () => {
  const { ShareView } = await import('./ui/share');
  shareView = new ShareView(app, {
    timelapse: () => timelapse.show(),
    sounds: audioPlayback.bank,
    backup: () => void files?.exportProject(),
    onOpenChange: () => onShareChange(),
  });
  shareView.onBundle = comp => void loadBundle().then(b => b.show(comp), loadFailed);
  return shareView;
});
const share = {
  get open(): boolean { return shareView?.open ?? false; },
  show(kind?: ShareKind): void { void loadShare().then(s => s.show(kind), loadFailed); },
  close(): void { shareView?.close(); },
};
const quick = new Quick(app, $('#quickbar'), {
  exportPng: () => void app.exportPNG(),
  saveFile: () => void files?.exportProject(),
  exportSeq: () => exporter?.open(),
});
app.onToggleQuick = () => quick.toggle();
$('#enter-quick').addEventListener('click', () => quick.toggle());

// The ☰ button is always on screen (even in Quick Animate and with the interface hidden),
// so there is always a way back to every control.
const dock = $('#dock');
const menu = $('#menu');
const setMenu = (open: boolean) => {
  menu.hidden = !open;
  dock.setAttribute('aria-expanded', String(open));
};
dock.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener(
  'pointerdown',
  (e) => {
    if (!menu.hidden && !menu.contains(e.target as Node) && !dock.contains(e.target as Node)) setMenu(false);
  },
  true,
);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !menu.hidden) setMenu(false);
});
menu.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  // a switch stays in view so its new state can be read; a group button opens its list in place
  if (b && b.getAttribute('role') !== 'switch' && !b.hasAttribute('aria-expanded')) setMenu(false);
});
// The menu's groups (View, Drawing, Interface and device, Help) open in place, one at a time;
// More exports opens on its own. Each stays as it was left until the page reloads.
for (const g of menu.querySelectorAll<HTMLButtonElement>('[data-group]')) {
  g.addEventListener('click', () => {
    const open = g.getAttribute('aria-expanded') !== 'true';
    if (g.classList.contains('menu-group')) {
      for (const other of menu.querySelectorAll<HTMLButtonElement>('.menu-group')) {
        other.setAttribute('aria-expanded', 'false');
        $(`#${other.getAttribute('aria-controls')}`).hidden = true;
      }
    }
    g.setAttribute('aria-expanded', String(open));
    $(`#${g.getAttribute('aria-controls')}`).hidden = !open;
  });
}
const BAR_KEY = '2dope.m1.bar';
const setBar = (collapsed: boolean) => {
  document.body.classList.toggle('bar-collapsed', collapsed);
  $('#focus-tools').setAttribute('aria-expanded', String(!collapsed && !document.body.classList.contains('tools-folded')));
  app.onToolChange();
  try {
    localStorage.setItem(BAR_KEY, collapsed ? '1' : '0');
  } catch {
    // not persisted: fine
  }
  setTimeout(() => app.refit(), 80);
};
const toggleBar = () => setBar(!document.body.classList.contains('bar-collapsed'));
$('#bar-collapse').addEventListener('click', toggleBar);
try {
  if (localStorage.getItem(BAR_KEY) === '1') document.body.classList.add('bar-collapsed');
} catch {
  // default: toolbar shown
}
/** The manual and What's new; a dot on the menu button until new update notes are opened. */
// the manual is a large text, loaded on first use instead of with the app
const manual = () => import('./ui/manual');
function syncNews(): void {
  void manual().then((m) => {
    const news = m.hasNewUpdates();
    dock.classList.toggle('has-news', news);
    menu.querySelector('.news-btn')?.classList.toggle('has-news', news);
    // What's new sits in Help: the dot shows on the group too
    menu.querySelector('.menu-group[data-group="help"]')?.classList.toggle('has-news', news);
  }, () => {});
}
function showManual(at = 'overview'): void {
  setMenu(false);
  // a tab left open across an update cannot fetch the old manual file any more
  manual().then((m) => m.openManual(at, syncNews), () => app.onNotice?.('The manual could not load. Reload 2Dope to open it.'));
}
app.onOpenManual = (section) => showManual(section);
// Ask: find a tool, effect or manual page from a word (the panel and its word lists load on first use)
function showAsk(): void {
  setMenu(false);
  import('./ui/ask').then((m) => m.openAsk(app, { showManual, showSettings: (page) => { closeForQuickMenu(); quickMenu.close(false); quickMenu.settings.show(undefined, page as SettingsPage); } }), () => app.onNotice?.('Ask could not load. Reload 2Dope to open it.'));
}
setTimeout(syncNews, 1000);
try {
  // first time on this device: point at the manual once
  if (!localStorage.getItem('2dope.manual.hinted')) {
    localStorage.setItem('2dope.manual.hinted', '1');
    setTimeout(() => files?.toast('New to 2Dope? The manual explains everything.', [{ label: 'Open manual', run: () => showManual() }], 9000), 1200);
  }
} catch {
  // no storage: no hint
}
let openSettings = (): void => {};
const menuActions: Record<string, () => void> = {
  'import-media': () => app.pickMedia?.(),
  'paste-media': () => app.pasteMedia?.(),
  'copy-visible': () => app.copyVisible?.(),
  settings: () => openSettings(),
  manual: () => showManual(),
  ask: () => showAsk(),
  updates: () => showManual('updates'),
  offline: () => void import('./ui/offlinedialog').then((m) => m.openOfflineDialog((t) => files?.toast(t)), loadFailed),
  quick: () => quick.toggle(),
  reference: () => reference.toggle(),
  panel: () => setPanel(!document.body.classList.contains('panel-open')),
  bar: toggleBar,
  // one place to make files: Share (the menu item and the Share mode open the same screen)
  'export-hub': () => share.show(),
  'export-seq': () => exporter?.open(),
  'export-video': () => void loadVideoExport().then(v => v.open(), loadFailed),
  blender: () => share.show('blender'),
};

menu.querySelectorAll<HTMLButtonElement>('[data-menu]').forEach((b) => b.addEventListener('click', () => menuActions[b.dataset.menu ?? '']?.()));

app.onFrameChange = chain(app.onFrameChange, () => {
  sheet.update();
  audioPlayback.sync();
  audioTracks.update();
  syncTools();
  board.update();
  showSubtitle();
  layersPop.update();
  strip.update();
  xsheet.update();
  quick.update();
  if (app.workspace === 'motion') motion.update();
});
app.onToolChange = chain(app.onToolChange, () => quick.update());
// screen readers: skip link, page heading and a described canvas (mode, frame, layer, tool)
const updateCanvasDesc = wireCanvasAccess(app, $('#canvas'));
app.onFrameChange = chain(app.onFrameChange, updateCanvasDesc);
app.onToolChange = chain(app.onToolChange, updateCanvasDesc);
app.onWorkspaceChange = chain(app.onWorkspaceChange, updateCanvasDesc);
// Draw's flipbook: frames as pages on tracks under the canvas; Draw's default view.
const flipMode = new FlipMode(app, $('#stage'));
// Reference: a floating window of pictures to draw from, or the whole canvas
// the Reference window (a second view of the work) loads the first time it opens
let referenceWindow: ReferenceWindow | null = null;
const reference = {
  toggle(): void { void import('./ui/reference').then(({ ReferenceWindow }) => (referenceWindow ??= new ReferenceWindow(app)).toggle(), loadFailed); },
  refresh(): void { referenceWindow?.refresh(); },
};
app.onFrameChange = chain(app.onFrameChange, () => reference.refresh());
// Bubbles: mode and tool bubbles plus a context bar; the level button steps clean / simple / full.
const layerCards = new LayerCards(app);
dockLayers=on=>layerCards.dock(on?$('#tab-layers'):null);
const openLayerCards=(anchor:HTMLElement)=>{if(app.interfaceLevel==='full'){showTab('layers');setPanel(true);}else layerCards.toggle(anchor);};
closePopovers = () => layerCards.close();
let editWorkspace = (_anchor: HTMLElement): void => {};
const bubbles = new Bubbles(app, $('#stage'), {
  layerCards: (anchor) => openLayerCards(anchor),
  story: {
    controlsInPanel: true,
    view: () => board.currentView,
    setView: (v) => board.setView(v),
    images: () => { if (!app.board) app.createBoard(); board.pickImages(); },
    exportBoard: () => exportStory(),
  },
  motion: { group: () => motion.group(), split: () => motion.split(), controlsInPanel: true },
  editShape: (anchor) => openShapeMenu(anchor),
  flip: { on: () => flipMode.on, set: (on) => flipMode.set(on) },
  share: { open: () => share.open, show: () => share.show() },
  resetUi: () => resetUi(),
  editWorkspace: anchor => editWorkspace(anchor),
  brushLibrary: (anchor) => brushLib.toggle(anchor),
  reference: () => reference.toggle(),
  colorPanel: (anchor) => colorPanel.toggle(anchor),
  layers: (anchor) => layersPop.toggle(anchor),
  fit: () => app.refit(),
});
// the Eyedropper tool lights while armed and goes out after its pick
app.onEyedrop = chain(app.onEyedrop, () => bubbles.update());

const paintingUI = new PaintingWorkspaceUI(app, flipMode, $('#stage'), () => {
  flipMode.update(); sheet.update(); strip.update(); bubbles.update(); app.requestRender();
});
paintingUI.editWorkspace = anchor => editWorkspace(anchor);
app.onWorkspaceChange = chain(app.onWorkspaceChange, () => paintingUI.update());
const artworkUI = new ArtworkAssetsUI(app, $('.painting-header'));
artworkUI.useAsReference = async id => {
  const project = app.project;
  const { ReferenceWindow } = await import('./ui/reference');
  if (app.project !== project) return;
  await (referenceWindow ??= new ReferenceWindow(app)).useProjectArtwork(id);
};
artworkUI.useSavedReference = async bundle => {
  const { ReferenceWindow } = await import('./ui/reference');
  await (referenceWindow ??= new ReferenceWindow(app)).useSavedArtwork(bundle);
};
app.importAssetArchive = (file, frame) => artworkUI.importArchive(file, frame);
motion.set(m => { m.makeClip = save => void artworkUI.makeClip(save); });
motion.set(m => { m.clipPlayback = (id, mode) => artworkUI.assets.setClipPlayback(id, mode); });
motion.set(m => { m.removeClip = id => { if (artworkUI.assets.removePlacement(id)) app.onNotice?.('Removed placement. Undo restores it.'); }; });
const loadSymbols = lazy(async () => new (await import('./ui/symbols')).SymbolUI(app, artworkUI.assets, source => artworkUI.openSource(source)));
app.openSymbol = id => void loadSymbols().then(s => s.show(id), loadFailed); motion.set(m => { m.openSymbol = app.openSymbol; });
const loadBundle = lazy(async () => new (await import('./ui/bundle')).BundleUI(app, () => share.show('video')));
const loadVectorObjects = lazy(async () => new (await import('./ui/vectorobjects')).VectorObjectsUI(app));
app.openRecolour = () => {
  void import('./ui/dialogs').then(({ askRecolour }) => askRecolour(app.color, app.color === '#000000' ? '#ffffff' : '#000000')).then((r) => { if (r) void app.recolour(r.from, r.to, r.tol, r.scope); });
};
app.openVectorObjects = id => { void loadVectorObjects().then(v => v.show(id)).catch(e => app.onNotice?.((e as Error).message)); };
const graphUI = new GraphUI(app, $('.workspace'));
motion.set(m => { m.openGraph = () => graphUI.show(); });
app.onWorkspaceChange = chain(app.onWorkspaceChange, () => graphUI.close());
app.onFrameChange = chain(app.onFrameChange, () => graphUI.update());
app.editor.onChange = chain(app.editor.onChange, () => graphUI.update());
const loadLayout = lazy(async () => new (await import('./ui/layout')).LayoutUI(app));
app.openLayout = () => void loadLayout().then(l => l.show(), loadFailed);
const feather = new FeatherPop(app, $('#stage'));
app.openFeather = () => feather.show();
const loadPresets = lazy(async () => new (await import('./ui/presets')).PresetLibraryUI(app));
const loadCameraMoves = lazy(async () => new (await import('./ui/cameramove')).CameraMoveUI(app));
motion.set(m => { m.openCameraMove = () => { effectsPanel.close(); void loadCameraMoves().then(c => c.show(), loadFailed); }; });
const loadCameraBox = lazy(async () => new (await import('./ui/camerabox')).CameraBoxUI(app));
motion.set(m => { m.openCameraBox = () => { effectsPanel.close(); void loadCameraBox().then(c => c.show(), loadFailed); }; });
const loadTitles = lazy(async () => new (await import('./ui/titles')).TitlesUI(app));
app.editTitle = id => void loadTitles().then(t => t.show(id), loadFailed);
app.convertTitle = id => void loadTitles().then(t => t.convert(id), loadFailed);
motion.set(m => { m.openPresets = () => void loadPresets().then(p => p.show('motion'), loadFailed); });
effectsPanel.onPresets = layer => { effectsPanel.close(); void loadPresets().then(p => p.show('effects', layer), loadFailed); };
motion.set(m => { m.openAssets = opener => artworkUI.showAssets(opener); });
motion.set(m => { m.createAsset = () => void artworkUI.createFromSelection(); });
paintingUI.onReset = () => artworkUI.resetLayout();
// a layer tapped in Animate's Layers edits the artwork right there; Edit source goes to Draw
app.editAssetSource = (comp, layer) => artworkUI.openSource(comp, layer, app.workspace === 'animate' && layer !== undefined);
app.onWorkspaceChange = chain(app.onWorkspaceChange, () => artworkUI.update());
app.onFrameChange = chain(app.onFrameChange, () => artworkUI.update());
app.history.onChange = chain(app.history.onChange, () => artworkUI.update());
app.editor.onChange = chain(app.editor.onChange, () => { artworkUI.update(); if (app.arrangingAssets) strip.update(); layerCards.update(); });
app.onToolChange = chain(app.onToolChange, () => { paintingUI.update(); bubbles.update(); });
app.onShapeChange = chain(app.onShapeChange, () => bubbles.update());
app.onFrameChange = chain(app.onFrameChange, () => { bubbles.update(); flipMode.update(); layerCards.update(); });
app.history.onChange = chain(app.history.onChange, () => layerCards.update());
flipMode.onChange = () => { paintingUI.update(); artworkUI.update(); layerCards.close(); bubbles.update(); strip.update(); setTimeout(() => app.refit(), 60); };
app.onToolChange = chain(app.onToolChange, () => flipMode.update());
// Motion (and anywhere else): open a drawing layer frame by frame in Draw's flipbook
app.onFlipKey = (e) => flipMode.onKey(e);
app.openFlipbook = (id) => {
  if (app.workspace !== 'draw' && app.workspace !== 'animate') app.setWorkspace('animate');
  if (id) app.pickLayer(id);
  flipMode.set(true);
};
onShareChange = () => { layerCards.close(); bubbles.update(); };
// key selection in Motion changes what the context bar offers
{
  const edChange = app.editor.onChange;
  app.editor.onChange = () => { edChange(); bubbles.update(); };
}
app.onColorChange = chain(app.onColorChange, () => bubbles.update());
app.onWorkspaceChange = chain(app.onWorkspaceChange, () => { bubbles.update(); flipMode.update(); });
app.onBrushChange = chain(app.onBrushChange, () => quick.update());
app.history.onChange = chain(app.history.onChange, () => quick.update());
app.onThumbs = () => { strip.update(); flipMode.update(); layerCards.update(); };
// Canvas view options (Overscan, safe areas, centre, frame overview) in the painting footer
const canvasViewUI = new CanvasViewUI(app, $('#stage'));
paintingUI.addViewButton(canvasViewUI.button);
const scrubWheelUI = new ScrubWheelUI(app, $('#stage'));
for (const k of ['onThumbs', 'onFrameChange', 'onToolChange', 'onWorkspaceChange'] as const) app[k] = chain(app[k], () => { canvasViewUI.update(); scrubWheelUI.update(); });
// settings not at their usual value, in the stage corner (UX plan step 5)
const onStrip = new OnStrip(app, $('#stage'));
for (const k of ['onToolChange', 'onFrameChange', 'onWorkspaceChange'] as const) app[k] = chain(app[k], () => onStrip.update());
app.editor.onChange = chain(app.editor.onChange, () => onStrip.update());
app.history.onChange = chain(app.history.onChange, () => onStrip.update());
onStrip.update();
// last, once every bar has its new tools: they arrive (docs/DRAW-ENTRY-MOTION-2026-11-29.md)
const arrive = modeArrival(app.workspace, () => app.reduceMotion());
app.onWorkspaceChange = chain(app.onWorkspaceChange, () => arrive(app.workspace));
app.history.onChange = chain(app.history.onChange, () => canvasViewUI.update());
canvasViewUI.update();
// Inside a precomp: the toolbar shows where you are, and ☰ has a way back out.
const crumbBtn = $<HTMLButtonElement>('#crumb');
const backOut = $<HTMLButtonElement>('[data-menu="backout"]');
const showCrumb = () => {
  const crumbs = app.editor.crumbs();
  const inside = crumbs.length > 1;
  crumbBtn.hidden = !inside;
  backOut.hidden = !inside;
  if (inside)
    crumbBtn.textContent = `⤴ ${crumbs
      .map((c) => c.comp.name)
      .slice(1)
      .join(' › ')}`;
};
crumbBtn.addEventListener('click', () => app.editor.exit());
backOut.addEventListener('click', () => app.editor.exit());
app.onCompChanged = () => {
  board.update();
  strip.reset();
  xsheet.reset();
  motion.update();
  showCrumb();
};
app.onProjectLoaded = () => {
  warnIfTooBig();
  showCrumb();
  motion.update();
  strip.reset();
  xsheet.reset();
  quick.update();
};
const closeForQuickMenu = () => { setMenu(false); colorPanel.close(); brushLib.close(); layerCards.close(); layersPop.close(); closeContextMenu(); };
const quickMenu = new QuickMenu(app, $('#stage'), $<HTMLCanvasElement>('#canvas'), {
  beforeOpen: closeForQuickMenu,
  colour: anchor => colorPanel.toggle(anchor),
  brushes: anchor => brushLib.toggle(anchor),
  layers: anchor => openLayerCards(anchor),
  assets: () => artworkUI.library.show(),
});
let corners: CornerBubbles | undefined;
const assignmentUI = new AssignmentUI(app, $('#stage'), {
  beforeOpen: () => { closeForQuickMenu(); quickMenu.close(false); corners?.close(); },
  handIn: () => { const comp = (handInComp(app.project) ?? app.project.comp).id; void loadBundle().then(b => b.show(comp), loadFailed); },
});
{
  const item = document.querySelector<HTMLButtonElement>('[data-assignment]');
  if (item) { assignmentUI.register(item); item.addEventListener('click', () => { setMenu(false); assignmentUI.show(); }); }
}
corners = new CornerBubbles(app, $('#stage'), {
  tools: document.querySelector<HTMLElement>('#studio-tools') ?? undefined,
  assignment: assignmentUI.entry('corner-bubble assignment-bubble'),
  beforeOpen: () => {closeForQuickMenu(); quickMenu.close(false); assignmentUI.close();},
  brushes: a => brushLib.toggle(a), layers: a => openLayerCards(a), colour: a => colorPanel.toggle(a),
  settings: a => quickMenu.settings.show(a, 'workspaces'),
  flip: on => { if(app.workspace !== 'draw' && app.workspace !== 'animate') app.setWorkspace('animate'); flipMode.set(on); },
  story: () => {board.setView('panels');},
});
new StudioUI(app, $('#stage'), {
  assignment: assignmentUI.entry('studio-assignment'),
  beforeOpen: () => {closeForQuickMenu();quickMenu.close(false);assignmentUI.close();},
  brushes:a=>{layerCards.close();colorPanel.close();brushLib.toggle(a);},
  layers:a=>{brushLib.close();colorPanel.close();openLayerCards(a);},
  colour:a=>{brushLib.close();layerCards.close();colorPanel.toggle(a);},
  settings:a=>{closeForQuickMenu();quickMenu.settings.show(a,'workspaces');},
  share:()=>{closeForQuickMenu();share.show();},
});
const classicUI=new ClassicUI(app,$('#panel'),$('#stage'),{
  assignment:assignmentUI.entry('classic-assignment'),
  showTab,tab:()=>selectedPanelTab,dockLayers:on=>dockLayers?.(on),panel:setPanel,panelOpen:()=>document.body.classList.contains('panel-open'),
  settings:anchor=>{closeForQuickMenu();quickMenu.settings.show(anchor,'workspaces');},
  timeline:()=>{document.body.classList.remove('timeline-folded','painting-editor-folded');if(app.workspace==='draw'||app.workspace==='animate')flipMode.set(true);else app.onWorkspaceChange();},
});
panelTabChanged=()=>classicUI.tabChanged();
app.onQuickMenu = () => quickMenu.toggle();
openSettings = () => { closeForQuickMenu(); quickMenu.close(false); quickMenu.settings.show(dock); };
editWorkspace = anchor => { closeForQuickMenu(); quickMenu.close(false); quickMenu.settings.show(anchor, 'workspace'); };
{
  const changed = flipMode.onChange;
  flipMode.onChange = () => { changed(); quickMenu.update(); };
}
// ---------------------------------------------------------------------------------------------
// Device profile: Lite (phones, older tablets) or Full. See core/device.ts.

const device = app.device;
document.body.classList.toggle('lite', device.lite);
document.body.classList.add(`form-${device.form}`);
const deviceInfo = $<HTMLElement>('#device-info');
const MB = 1024 * 1024;
deviceInfo.textContent =
  `${device.lite ? 'Lite' : 'Full'}: ${device.reasons.join('; ')}. ` +
  `Pages up to ${device.limits.maxShort}p, ${Math.round(device.limits.budget / MB)} MB for drawings, ${device.limits.onionMax} onion skins each side, ${device.limits.undoDepth} undo steps.`;
menu.querySelectorAll<HTMLButtonElement>('[data-device]').forEach((b) => {
  b.setAttribute('aria-pressed', String(b.dataset.device === device.mode));
  b.addEventListener('click', () => {
    const m = b.dataset.device as DeviceMode;
    saveMode(m);
    menu.querySelectorAll<HTMLButtonElement>('[data-device]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (m === device.mode) return;
    files?.toast('The device setting applies when 2Dope opens again.', [{ label: 'Reload now', run: () => location.reload() }], 8000);
  });
});

/** In Lite, a project bigger than this device's pages still opens, with a word of warning. */
function warnIfTooBig(): void {
  const p = app.project;
  if (!device.lite || p.width * p.height <= device.limits.maxPixels) return;
  files?.toast(`This project is ${p.width}×${p.height}, larger than Lite mode makes on this device. It may be slow or run out of memory; keep onion skins low.`, [], 9000);
}

// The strip takes height from the stage, so fit again now that the layout is final.
app.fit();

// Local autosave, versions, recovery. If browser storage is unavailable we still run (memory only).
const { store, persistent } = await openStore();
audioPlayback.bank.source = (path) => store.getAsset(path);
// caption fonts: redraw when a face arrives; project fonts come from the project store
setCaptionFontHooks({ redraw: () => app.requestRender(), source: (path) => store.getAsset(path), project: () => app.project });
// movie layers decode their frames from the stored movie file, and redraw when a frame arrives
setVideoHooks({ redraw: () => app.requestRender(), source: (path) => app.assets(path), project: () => app.project });
// the Letter tool opens the caption editor (new captions and double-taps)
const captionEditor = new CaptionEditor(app);
app.letters.onEdit = (id, isNew) => captionEditor.open(id, isNew);
// a mode switch keeps the words being typed (as Done does) instead of leaving the box behind
app.finishPanels = () => { if (captionEditor.openLayer) captionEditor.close(); return captionEditor.openLayer === null; };
// a tap on a mode button lands on that mode's main list: Motion's layers, Story's panels (else the canvas)
app.modeFocus = (w) => w === 'motion' ? document.querySelector<HTMLElement>('#motion .mscroll') : w === 'board' ? document.querySelector<HTMLElement>('.board-cards') : null;
app.history.onChange = chain(app.history.onChange, () => captionEditor.refresh());
app.onFrameChange = chain(app.onFrameChange, () => captionEditor.frameChanged());
files = new FileUI(app, store, persistent);
const characterGuidesUI = new CharacterGuidesUI(app);
document.querySelector('[data-character-guides]')?.addEventListener('click',()=>{setMenu(false);characterGuidesUI.show();});
document.querySelector('[data-file="resize-copy"]')?.addEventListener('click',()=>showResizeCopy(app,files!));
artworkUI.library.openProject = file => files!.importFile(file, 'keep'); // Open as project always makes a new one
app.onDocChanged = chain(app.onDocChanged, () => audioPlayback.invalidate());
app.onDocChanged = chain(app.onDocChanged, () => reference.refresh());
app.onDocChanged = chain(app.onDocChanged, () => timelapse.changed());
if (import.meta.env.DEV) (window as unknown as { __files: FileUI }).__files = files;
exporter = new ExportUI(app, $<HTMLDialogElement>('#export'), (msg) => files?.toast(msg));
const newUI = new NewProjectUI(app.device.lite ? app.device.limits : null);
newUI.captureInterface = () => app.captureProjectInterface();
const gallery = new Gallery(files, newUI, $('#gallery'));
installProjectDrop(files, gallery, (dropped) => void media.importAssets(dropped, app.frame));
gallery.onAbout = () => showManual('about');
// every new project starts with its setup (size, frame rate, name), the first one too; on a
// device's very first start, the welcome screen comes first (interface, then blank or a sample)
let firstSample: SampleId | null = null;
let choseNewSetup = false;
files.askNew = async () => {
  if (firstRunPending()) {
    const r = await showFirstRun(app.interfaceLevel === 'full' ? 'full' : 'simple');
    if (r.level !== app.interfaceLevel) bubbles.setLevel(r.level);
    if (r.start !== 'blank') { firstSample = r.start; return null; }
  }
  const setup = await newUI.open(null);
  choseNewSetup = !!setup;
  return setup;
};
// Send to project: a layer (with its linked art layers) or an asset, copied into another project
// without opening it: pick the project, then where (its start, or its asset library)
async function sendToFlow(item: SendItem, label: string): Promise<void> {
  const f = files;
  if (!f || app.strokeActive) return;
  const others = (await f.store.listProjects()).filter((m) => m.id !== f.current?.id).sort((a, b) => b.opened - a.opened);
  if (!others.length) { f.toast('Make another project first, then send things to it.', [], 5000); return; }
  const target = await pickBox(`Send ${label} to`, others.map((m) => ({ label: m.name, value: m.id, hint: `${m.width}×${m.height} · ${m.frames > 1 ? `${m.frames} frames` : 'still'}` })));
  const meta = others.find((m) => m.id === target);
  if (!target || !meta) return;
  const where = await pickBox<SendWhere>(`Where in “${meta.name}”?`, [
    { label: 'Start of the animation', value: 'start', hint: item.kind === 'asset' ? 'Placed at frame 1' : 'As a layer, exactly as it is, from frame 1' },
    { label: 'Asset library', value: 'library', hint: 'Ready to place, not placed yet' },
  ]);
  if (!where) return;
  try {
    const r = await sendToProject(app.project, item, f.store, target, where, app.residency);
    f.toast(`Sent ${r.name} to “${r.target}”${where === 'library' ? ' (in its assets)' : ''}${r.scaled ? ', scaled to fit its page' : ''}.`, [{ label: 'Open project', run: () => void f.openProject(target) }], 8000);
  } catch (e) {
    f.toast(`Could not send ${label}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
layerCards.sendTo = (layers, name) => void sendToFlow({ kind: 'layer', layers }, name);
artworkUI.sendTo = (comp, name) => void sendToFlow({ kind: 'asset', comp }, name);
const showGallery = () => void gallery.open();
$('#open-gallery').addEventListener('click', showGallery);
document.querySelectorAll('[data-file="projects"]').forEach((b) => b.addEventListener('click', showGallery));
document.querySelectorAll('[data-file="new"]').forEach((b) =>
  b.addEventListener('click', async () => {
    const opts = await newUI.open(null);
    if (opts) await files?.newProject(opts);
  }),
);
if (import.meta.env.DEV) (window as unknown as { __gallery: Gallery }).__gallery = gallery;
$('#export-seq').addEventListener('click', () => share.show());
$('#focus-export').addEventListener('click', () => share.show());
if (import.meta.env.DEV) (window as unknown as { __export: ExportUI }).__export = exporter;
await files.start();
if (firstSample) await files.addSample(firstSample);
// Restore the view only after the project is available; no file schema or document edits.
try {
  const saved = localStorage.getItem(WS_KEY);
  if (!choseNewSetup && (saved === 'draw' || saved === 'animate' || saved === 'time' || saved === 'motion' || saved === 'board')) app.setWorkspace(saved);
} catch { /* default Draw */ }
if (!persistent) files.toast('Browser storage is unavailable here (private window?), so your work will not survive closing this tab. Export a .2dope file to keep it.');

/**
 * Hold the interface button: everything back to the starting layout (Simple), whatever got
 * folded, opened or switched on. The drawing, the project and undo are untouched.
 */
// bars that scroll sideways get arrows at their ends (tap to move along, hold to keep going)
for (const bar of document.querySelectorAll<HTMLElement>('.bub-ctx, .nav-row, .topbar, .focusbar, .layer-toggles, .xs-acts')) scrollArrows(bar);

function resetUi(): void {
  if (app.strokeActive) return;
  paintingUI.reset();
  if (app.playing) app.togglePlay();
  share.close();
  quick.set(false);
  flipMode.set(true);
  layerCards.close();
  layersPop.close?.();
  colorPanel.close();
  brushLib.close();
  app.setMaskEditing(false);
  if (app.transforming) app.cancelTransform();
  app.setGuideEdit(false);
  setPanel(false);
  try {
    for (const ws of ['draw', 'time', 'motion', 'board']) localStorage.removeItem(`2dope.focus.${ws}`);
    localStorage.removeItem('2dope.focus');
  } catch { /* optional */ }
  document.body.classList.remove('tools-folded', 'timeline-folded', 'bar-collapsed', 'ui-hidden');
  if (sheet.active) sheet.set('half');
  syncFocus();
  setTimeout(() => app.fit(), 120);
  files?.toast('Screen reset to the starting layout. Your work is unchanged.');
}

