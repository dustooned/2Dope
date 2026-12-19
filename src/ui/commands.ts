import { installPoseTest, poseTest, setPoseTest } from './posetest';
import type { App } from '../app';
import { COMMANDS_HIDDEN_KEY, orderCommands, readCommandPrefs, setCommandHidden, setCommandOrder, type CommandPrefs } from '../core/commandprefs';

/**
 * One registry of option-row commands. Each has a permanent id, the rows (contexts) it shows in,
 * a sort key, and what it does. Rows ask `commandsFor` and drop the ones this device hides;
 * a command only calls App methods, never the DOM.
 */
export type CommandContext =
  | 'select' | 'fill' | 'transform' | 'smudge' | 'paint' | 'time' | 'points' | 'adjust'
  | 'layers' | 'assets' | 'board' | 'motion' | 'toolbar' | 'canvas' | 'frame';

export interface Command {
  /** Namespaced, permanent: renaming the label never changes this. */
  id: `${string}.${string}`;
  label: string;
  /** How Customize and App settings name it, when the chip's label is a symbol such as − or 2. */
  name?: string;
  title: string;
  icon?: string;
  contexts: readonly CommandContext[];
  /** Sort key inside a row; keep gaps of 10 so new commands can slot in. */
  order: number;
  run(app: App): void;
  isOn?(app: App): boolean;
  isEnabled?(app: App): boolean;
  /** Label, title or icon that follow app state; the fields above are the defaults. */
  face?(app: App): { label?: string; title?: string; icon?: string };
  /** Later slices: which parameter group this command shows in this context. */
  variant?(app: App): string;
}

const selected = (a: App) => !!a.spatialSelection;
const unselected = (a: App) => !a.spatialSelection;
const transforming = (a: App) => !!a.transformParams;
const xp = (a: App) => a.transformParams!;
const ROLE_TITLES = { key: 'A key drawing: the main poses of the move', breakdown: 'A breakdown: the drawing that shapes the move between two keys', inbetween: 'An in-between: fills the gaps so the move is smooth' } as const;

export const COMMANDS: readonly Command[] = [
  { id:'assets.layout',label:'Align & snap',title:'Align or distribute selected placements and control canvas snapping',icon: 'align', contexts:['assets'],order:40,run:a=>a.openLayout?.(),isEnabled:a=>a.arrangingAssets },
  { id:'paint.restyle',label:'Apply brush to lines',title:'Preview the current brush on complete selected vector lines',icon: 'restyle', contexts:['paint'],order:115,run:a=>a.openVectorRestyle(),isEnabled:a=>a.tool==='pen' },
  { id:'points.restyle',label:'Apply brush to line',title:'Preview the current brush on this editable vector line',icon: 'restyle', contexts:['points'],order:115,run:a=>a.openVectorRestyle() },
  // with something selected
  { id: 'select.transform', label: 'Transform', title: 'Move, size, rotate or flip what is selected (drag the canvas to move)', icon: 'transform', contexts: ['select'], order: 10, run: (a) => a.beginTransform(), isEnabled: selected },
  { id: 'select.fill', label: 'Fill', title: 'Colour everything inside the selection', icon: 'fill', contexts: ['select'], order: 20, run: (a) => a.fillSelectedArea(), isEnabled: selected },
  { id: 'select.copy', label: 'Copy', title: 'Copy what is selected (paste on any drawing)', icon: 'copy', contexts: ['select'], order: 30, run: (a) => a.copyArt(), isEnabled: selected },
  { id: 'select.cut', label: 'Cut', title: 'Copy what is selected and remove it', icon: 'scissors', contexts: ['select'], order: 40, run: (a) => a.cutArt(), isEnabled: selected },
  { id: 'select.duplicate', label: 'Duplicate', title: 'A second copy in place, ready to move', icon: 'layers', contexts: ['select'], order: 50, run: (a) => a.duplicateArt(), isEnabled: selected },
  { id: 'select.copytolayer', label: 'Copy to layer', title: 'Copy what is selected onto a new layer above, on the same frames', icon: 'copylayer', contexts: ['select'], order: 60, run: (a) => a.selectionToNewLayer(false), isEnabled: selected },
  { id: 'select.cuttolayer', label: 'Cut to layer', title: 'Move what is selected onto a new layer above, on the same frames', icon: 'cutlayer', contexts: ['select'], order: 70, run: (a) => a.selectionToNewLayer(true), isEnabled: selected },
  { id: 'select.delete', label: 'Delete', title: 'Remove what is selected', icon: 'trash', contexts: ['select'], order: 80, run: (a) => a.deleteSelectedArt(), isEnabled: selected },
  { id: 'select.invert', label: 'Invert', title: 'Select everything else', icon: 'invert', contexts: ['select'], order: 90, run: (a) => a.invertSelection(), isEnabled: selected },
  { id: 'select.deselect', label: 'Deselect', title: 'Drop the selection', icon: 'deselect', contexts: ['select'], order: 100, run: (a) => a.clearSpatialSelection(), isEnabled: selected },
  { id: 'select.feather', label: 'Feather', title: 'Soften the edge of the selection, so Fill, Delete and moving it fade out at the edge', icon: 'smooth', contexts: ['select'], order: 190, run: (a) => a.openFeather?.(), isEnabled: selected, isOn: (a) => a.selectionFeather > 0 },
  { id: 'select.save', label: 'Save selection', title: 'Keep this selection to load again on any drawing of this project', icon: 'save', contexts: ['select'], order: 200, run: (a) => a.saveSelection(), isEnabled: selected },
  { id: 'select.load', label: 'Load selection', title: 'Select the region you saved, here on this drawing', icon: 'selmask', contexts: ['select'], order: 210, run: (a) => a.loadSelection(), isEnabled: (a) => a.canLoadSelection },
  // with nothing selected
  { id: 'select.tomask', label: 'To mask', title: 'Turn the selection into shape masks on this layer: the layer then shows only what is selected (edit and animate the outlines in Motion)', icon: 'tomask', contexts: ['select'], order: 150, run: (a) => a.selectionToMask(), isEnabled: selected },
  { id: 'select.frommask', label: 'Select mask', title: 'Select what the shape masks of this layer show on this frame', icon: 'selmask', contexts: ['select'], order: 160, run: (a) => a.selectFromMasks(), isEnabled: (a) => a.hasShapeMasks },
  { id: 'select.editmask', label: 'Edit mask', title: 'Edit the shape masks of this layer here on the page: drag points, handles or inside', icon: 'editpoints', contexts: ['select'], order: 170, run: (a) => a.editPageMasks(), isEnabled: (a) => a.layerHasMasks },
  { id: 'select.drawmask', label: 'Draw mask', title: 'Draw a shape mask for this layer with the pen: tap for corners, drag for curves, tap the first point to close', icon: 'draw', contexts: ['select'], order: 180, run: (a) => a.drawPageMask() },
  { id: 'select.reselect', label: 'Reselect', title: 'Bring back the selection you dropped', icon: 'recent', contexts: ['select'], order: 110, run: (a) => a.reselect(), isEnabled: (a) => a.canReselect },
  { id: 'select.moveall', label: 'Move all', title: 'Move, size or rotate the whole drawing', icon: 'transform', contexts: ['select'], order: 120, run: (a) => a.moveAll(), isEnabled: unselected },
  { id: 'select.selectall', label: 'Select all', title: 'Select everything on this drawing', icon: 'selnew', contexts: ['select'], order: 130, run: (a) => a.invertSelection(), isEnabled: unselected },
  // either way
  { id: 'select.paste', label: 'Paste', title: 'Paste what you copied, ready to move', icon: 'paste', contexts: ['select'], order: 140, run: (a) => a.pasteArt(), isEnabled: (a) => a.hasArtClip },

  // Transform: while something is being moved, sized or rotated
  { id: 'transform.apply', label: 'Apply', title: 'Keep it (Enter)', icon: 'check', contexts: ['transform'], order: 10, run: (a) => a.applyTransform(), isEnabled: transforming },
  { id: 'transform.cancel', label: 'Cancel', title: 'Put it back (Esc)', icon: 'close', contexts: ['transform'], order: 20, run: (a) => a.cancelTransform(), isEnabled: transforming },
  { id: 'transform.uniform', label: 'Uniform', title: 'Scale while keeping proportions', icon: 'transform', contexts: ['transform'], order: 1, run: (a) => a.setTransformMode('uniform'), isOn: (a) => a.transformMode === 'uniform', isEnabled: transforming },
  { id: 'transform.freeform', label: 'Freeform', title: 'Stretch width and height independently', icon: 'freeform', contexts: ['transform'], order: 2, run: (a) => a.setTransformMode('freeform'), isOn: (a) => a.transformMode === 'freeform', isEnabled: transforming },
  { id: 'transform.distort', label: 'Distort', title: 'Drag individual corners to tilt the selection', icon: 'distort', contexts: ['transform'], order: 3, run: (a) => a.setTransformMode('distort'), isOn: (a) => a.transformMode === 'distort', isEnabled: transforming },
  { id: 'transform.warp', label: 'Warp', title: 'Bend the selection with a nine-point grid', icon: 'warp', contexts: ['transform'], order: 4, run: (a) => a.setTransformMode('warp'), isOn: (a) => a.transformMode === 'warp', isEnabled: transforming },
  { id: 'transform.snap', label: 'Snapping', title: 'Snap to canvas edges, center and rotation angles', icon: 'snap', contexts: ['transform'], order: 30, run: (a) => a.toggleTransformSnap('snap'), isOn: (a) => a.transformSnap, isEnabled: transforming },
  { id: 'transform.magnetics', label: 'Magnetics', title: 'Constrain dragging to a horizontal or vertical axis', icon: 'magnet', contexts: ['transform'], order: 31, run: (a) => a.toggleTransformSnap('magnetics'), isOn: (a) => a.transformMagnetics, isEnabled: transforming },
  { id: 'transform.smaller', label: '−', name: 'Smaller', title: 'Smaller', contexts: ['transform'], order: 40, run: (a) => a.setTransform({ scale: xp(a).scale / 1.1 }), isEnabled: transforming },
  { id: 'transform.bigger', label: '+', name: 'Bigger', title: 'Bigger', contexts: ['transform'], order: 50, run: (a) => a.setTransform({ scale: xp(a).scale * 1.1 }), isEnabled: transforming },
  { id: 'transform.rotateleft', label: '⟲45', name: 'Rotate left 45°', title: 'Rotate left 45°', contexts: ['transform'], order: 60, run: (a) => a.setTransform({ rotate: xp(a).rotate - 45 }), isEnabled: transforming },
  { id: 'transform.rotateright', label: '⟳45', name: 'Rotate right 45°', title: 'Rotate right 45°', contexts: ['transform'], order: 70, run: (a) => a.setTransform({ rotate: xp(a).rotate + 45 }), isEnabled: transforming },
  { id: 'transform.fliph', label: 'Flip ↔', title: 'Mirror left to right', icon: 'fliph', contexts: ['transform'], order: 80, run: (a) => a.flipTransform('h'), isOn: (a) => !!a.transformParams?.flipH, isEnabled: transforming },
  { id: 'transform.flipv', label: 'Flip ↕', title: 'Mirror top to bottom', icon: 'flipv', contexts: ['transform'], order: 90, run: (a) => a.flipTransform('v'), isOn: (a) => !!a.transformParams?.flipV, isEnabled: transforming },
  { id: 'transform.fit', label: 'Fit', title: 'Fit to the page', icon: 'fit', contexts: ['transform'], order: 100, run: (a) => a.fitTransform(), isEnabled: transforming },
  { id: 'transform.reset', label: 'Reset', title: 'Back to where it started', icon: 'undo', contexts: ['transform'], order: 110, run: (a) => a.resetTransform(), isEnabled: transforming },

  // Timing: how long the drawing stays, and what kind of drawing it is
  ...([1, 2, 3, 4] as const).map((n): Command => ({ id: `time.hold${n}`, label: `${n}`, name: `Hold for ${n}`, title: `Show this drawing for ${n} frame${n > 1 ? 's' : ''} (animators call it “on ${['ones', 'twos', 'threes', 'fours'][n - 1]}”)`, contexts: ['time'], order: n * 10, run: (a) => a.setExposure(n), isOn: (a) => a.currentHold === n })),
  { id: 'time.shorter', label: '−', name: 'One frame shorter', title: 'One frame shorter', contexts: ['time'], order: 50, run: (a) => a.changeHold(-1) },
  { id: 'time.longer', label: '+', name: 'One frame longer', title: 'One frame longer', contexts: ['time'], order: 60, run: (a) => a.changeHold(1) },
  ...([['key', 'Key', 70, 'roleKey'], ['breakdown', 'Breakdown', 80, 'roleBreakdown'], ['inbetween', 'In-between', 90, 'roleInbetween']] as const).map(([r, label, order, icon]): Command => ({ id: `time.${r}`, label, icon, title: ROLE_TITLES[r], contexts: ['time'], order, run: (a) => a.setRole(r), isOn: (a) => a.currentRole === r })),
  { id: 'time.posetest', label: 'Pose test', title: 'Play only the drawings marked Key, each held until the next (Range sets keys and breakdowns). Exports are unchanged.', contexts: ['time'], order: 95, run: (a) => { installPoseTest(a); setPoseTest(a, poseTest() === 'off' ? 'keys' : 'off'); }, isOn: () => poseTest() !== 'off' },

  // Fill
  { id: 'fill.swap', label: 'Swap', title: 'Swap the two colours', icon: 'swap', contexts: ['fill'], order: 10, run: (a) => a.swapColors(), isEnabled: (a) => a.fillStyle !== 'solid' },
  { id: 'fill.selection', label: 'Fill selection', title: 'Colour everything inside the selection', icon: 'fillsel', contexts: ['fill'], order: 20, run: (a) => a.fillSelectedArea(), isEnabled: selected },

  // Smudge
  { id: 'smudge.softer', label: 'Softer', title: 'Carry less paint', icon: 'thinner', contexts: ['smudge'], order: 10, run: (a) => { a.smudgeStrength = Math.max(0.1, a.smudgeStrength - 0.1); } },
  { id: 'smudge.stronger', label: 'Stronger', title: 'Carry more paint', icon: 'thicker', contexts: ['smudge'], order: 20, run: (a) => { a.smudgeStrength = Math.min(1, a.smudgeStrength + 0.1); } },

  // Brush and Vector
  { id: 'paint.inkpaint', label: 'Ink & Paint', title: 'Ink & Paint: fill newly closed areas after inking. Existing paint stays.', icon: 'inkpaint', contexts: ['paint'], order: 10, run: (a) => a.setInkPaint(!a.inkPaint.enabled), isOn: (a) => a.inkPaint.enabled, isEnabled: (a) => a.studentUI.controls.inkPaint, face: (a) => (a.autoPaintSupported ? {} : { title: 'Ink & Paint: this page exceeds the automatic paint limit for this device.' }) },
  { id: 'paint.editpoints', label: 'Edit points', title: 'Drag the corners and bends of a vector line; set its thickness', icon: 'editpoints', contexts: ['paint'], order: 20, run: (a) => { a.enterPointEdit(); }, isEnabled: (a) => a.tool === 'pen' && a.drawing.vectors.some((v) => v.tool === 'pen') },

  { id: 'paint.nextpose', label: 'Next pose', title: 'Copy this vector drawing as the next pose and move its points. Playback fills in the frames between.', icon: 'editpoints', contexts: ['paint'], order: 25, run: (a) => a.nextVectorPose(), isEnabled: (a) => a.workspace === 'animate' && !a.nextPoseBlocked },

  { id: 'paint.objects', label: 'Vector objects', title: 'Edit imported path nodes, fills, strokes and selection groups', icon: 'nodes', contexts: ['paint'], order: 29, run: a => a.openVectorObjects?.(), isEnabled: a => a.drawing.vectors.some(v => !!v.shape) },
  { id: 'paint.svg', label: 'Export SVG', title: "Save this drawing's vector lines as an SVG file", icon: 'svgexport', contexts: ['paint'], order: 30, run: (a) => a.exportVectorSvg(), isEnabled: (a) => a.tool === 'pen' && a.drawing.vectors.some((v) => v.tool === 'pen') },
  { id: 'paint.behind', label: 'Draw behind', title: 'The brush paints under what is already on this drawing, like painting on the back of a cel', icon: 'behind', contexts: ['paint'], order: 33, run: (a) => a.setDrawBehind(!a.drawBehind), isOn: (a) => a.drawBehind, isEnabled: (a) => a.tool === 'brush' },
  { id: 'paint.protect', label: 'Protect colour', title: 'Keep the current colour safe: brush and eraser strokes go around it. Tap again to stop', icon: 'protect', contexts: ['paint'], order: 34, run: (a) => a.setProtectColor(a.protectColor ? null : a.color), isOn: (a) => !!a.protectColor,
    face: (a) => (a.protectColor ? { label: `Protecting ${a.protectColor}`, title: `Strokes leave ${a.protectColor} alone. Tap to stop protecting it` } : {}) },
  { id: 'paint.recolour', label: 'Recolour…', title: 'Change one colour to another in this drawing or on every drawing of this layer', icon: 'recolour', contexts: ['paint'], order: 35, run: (a) => a.openRecolour?.(), isEnabled: (a) => !a.project.layer.locked },
  { id: 'paint.trace', label: 'Trace to vector lines', title: 'Turn this drawing’s Line pixels into vector lines you can reshape; Undo brings the pixels back', icon: 'trace', contexts: ['paint'], order: 32, run: (a) => { a.traceToVectors(); }, isEnabled: (a) => !a.project.layer.locked },
  { id: 'paint.rasterize', label: 'Rasterize imported vectors', title: 'Turn this drawing’s Ink vectors into pixels for painting and erasing; Undo restores the paths', icon: 'rasterize', contexts: ['paint'], order: 31, run: (a) => { a.rasterizeImportedVectors(); }, isEnabled: (a) => a.drawing.vectors.some((v) => !!v.shape) },

  // Editing a vector line's points
  { id: 'points.toggle', label: 'Curved point', name: 'Straight / curved point', title: 'Tap a point first; hold a point to switch it', icon: 'curvept', contexts: ['points'], order: 10, run: (a) => a.togglePoint(), isOn: (a) => a.pointSelMode === 'straight',
    face: (a) => ({ ...(a.pointSelMode === 'straight' ? { label: 'Straight point', icon: 'straightpt' } : {}), ...(a.pointSelMode ? { title: 'Switch this point between straight and curved (or hold the point)' } : {}) }) },
  { id: 'points.simplify', label: 'Simplify', title: 'Fewer points on this line, same shape and width (ends stay)', icon: 'simplify', contexts: ['points'], order: 22, run: (a) => a.simplifyLine() },
  { id: 'points.smooth', label: 'Smooth', title: 'Take the wobble out of this line (ends and width stay)', icon: 'smooth', contexts: ['points'], order: 24, run: (a) => a.simplifyLine(true) },
  { id: 'points.allstraight', label: 'All straight', title: 'Make every point straight: clean lines between the corners', icon: 'allstraight', contexts: ['points'], order: 20, run: (a) => a.straightenAllPoints() },
  { id: 'points.widthscope', label: 'Width: whole line', name: 'Width: whole line, point or sections', title: 'Width for the whole line. Tap to switch: whole line, point, sections', icon: 'wline', contexts: ['points'], order: 30, run: (a) => a.setPointWidthScope(a.pointWidthScope === 'all' ? 'point' : a.pointWidthScope === 'point' ? 'section' : 'all'), isOn: (a) => a.pointWidthScope !== 'all',
    face: (a) => a.pointWidthScope === 'point' ? { label: 'Width: this point', title: 'Width for the chosen point. Tap to switch: whole line, point, sections', icon: 'wpoint' }
      : a.pointWidthScope === 'section' ? { label: 'Width: sections', title: 'Width for the sections you tap. Tap to switch: whole line, point, sections', icon: 'wsection' } : {} },
  { id: 'points.done', label: 'Done', title: 'Finish editing points (Enter, or tap empty canvas)', icon: 'check', contexts: ['points'], order: 40, run: (a) => a.exitPointEdit() },
];

/**
 * Context-menu entries this device can hide. The menus still build their own items (with these ids);
 * the registry only names them, so Customize and App settings can list them.
 */
export interface MenuEntry { id: `${string}.${string}`; name: string; contexts: readonly CommandContext[]; order: number }

export const MENU_ENTRIES: readonly MenuEntry[] = [
  ...([
    ['quickmenu', 'QuickMenu'], ['pickcolour', 'Pick this colour'], ['undo', 'Undo'], ['redo', 'Redo'], ['showlines', 'Show ink'], ['showfills', 'Show colour'],
    ['onion', 'Onion skin'], ['newpage', 'New page after the last drawing'], ['scrublock', 'Scrub lock here'], ['overscan', 'Overscan'], ['safeareas', 'Title and action safe'], ['fit', 'Fit view'], ['flipview', 'Flip view'],
  ] as const).map(([k, name], i): MenuEntry => ({ id: `canvas.${k}`, name, contexts: ['canvas'], order: (i + 1) * 10 })),
  ...([
    ['duplicate', 'Duplicate'], ['insertafter', 'Insert frame after'], ['insertbefore', 'Insert frame before'], ['split', 'Split here'], ['filltoend', 'Fill to the end'],
    ['copy', 'Copy'], ['cut', 'Cut'], ['paste', 'Paste (same drawings)'], ['pastenew', 'Paste as new drawings'], ['earlier', 'Move earlier'], ['later', 'Move later'],
    ['clear', 'Clear frame'], ['delete', 'Delete'],
  ] as const).map(([k, name], i): MenuEntry => ({ id: `frame.${k}`, name, contexts: ['frame'], order: (i + 1) * 10 })),
];

/** Where a hidden control lives, for App settings. */
export const CONTEXT_NAMES: Partial<Record<CommandContext, string>> = { select: 'Select row', transform: 'Transform row', time: 'Timing row', fill: 'Fill row', smudge: 'Smudge row', paint: 'Brush row', points: 'Edit points row', canvas: 'canvas menu', frame: 'frame menu' };

/** What a menu or list calls the command. */
export function commandName(c: Command): string {
  return c.name ?? c.label;
}

/** Everything a Customize list offers for one row or menu: id and name, in order. */
export function customizable(context: CommandContext): { id: string; name: string }[] {
  return [...commandsIn(context).map((c) => ({ id: c.id, name: commandName(c), order: c.order })), ...MENU_ENTRIES.filter((m) => m.contexts.includes(context))]
    .sort((x, y) => x.order - y.order).map(({ id, name }) => ({ id, name }));
}

/** A hidden control's name and where it lives (App settings), or null when the id is unknown. */
export function controlInfo(id: string): { name: string; where: string } | null {
  const c = commandById(id), m = c ? null : MENU_ENTRIES.find((x) => x.id === id);
  const ctx = c?.contexts[0] ?? m?.contexts[0];
  if (!ctx) return null;
  return { name: c ? commandName(c) : m!.name, where: CONTEXT_NAMES[ctx] ?? ctx };
}

/** Every command registered for a row, enabled or not, in order (for a Customize list). */
export function commandsIn(context: CommandContext): Command[] {
  return COMMANDS.filter((c) => c.contexts.includes(context)).sort((x, y) => x.order - y.order);
}

/** The commands a row shows now, in order: hidden ones are left in, the renderer drops them. */
export function commandsFor(context: CommandContext, app: App): Command[] {
  return commandsIn(context).filter((c) => c.isEnabled?.(app) ?? true);
}

/**
 * Put a built row's command chips (`[data-command]`) in the user's order for `context`. Each chip
 * moves into one of the slots the row's command chips already held, so fixed controls (sliders,
 * modes, Customize) stay where the row put them.
 */
export function orderRow(row: HTMLElement, context: CommandContext): void {
  const slots = [...row.querySelectorAll<HTMLElement>(':scope > [data-command]')];
  if (slots.length < 2) return;
  const sorted = orderCommands(commandPrefs(), context, slots.map((el) => ({ id: el.dataset.command!, el }))).map((x) => x.el);
  if (sorted.every((el, i) => el === slots[i])) return;
  const marks = slots.map((el) => { const m = document.createComment('slot'); el.before(m); return m; });
  for (const el of slots) el.remove();
  marks.forEach((m, i) => { m.replaceWith(sorted[i]!); });
}

/** The command with this id, if it is registered. */
export function commandById(id: string): Command | undefined {
  return COMMANDS.find((c) => c.id === id);
}

// ---------------------------------------------------------------------------------------------
// This device's hidden set

let prefs: CommandPrefs | null = null;
const listeners = new Set<() => void>();

/** The hidden set, read from this browser once and then kept. */
export function commandPrefs(): CommandPrefs {
  if (!prefs) {
    let saved: unknown = null;
    try { saved = JSON.parse(localStorage.getItem(COMMANDS_HIDDEN_KEY) ?? 'null'); } catch { /* unreadable: nothing hidden */ }
    prefs = readCommandPrefs(saved);
  }
  return prefs;
}

/** Hide or show a command on this device; rows listening redraw. */
export function setHidden(id: string, hidden: boolean): void {
  prefs = setCommandHidden(commandPrefs(), id, hidden);
  try { localStorage.setItem(COMMANDS_HIDDEN_KEY, JSON.stringify(prefs)); } catch { /* kept for this session */ }
  for (const f of listeners) f();
}

/**
 * A row's layout from its edit mode: `shown` in order; the row's other commands are hidden.
 * One write, one redraw. An empty `shown` with `reset` puts the built-in row back.
 */
export function setRowLayout(context: CommandContext, shown: string[], reset = false): void {
  let next = commandPrefs();
  const all = customizable(context).map((c) => c.id);
  if (reset) {
    next = setCommandOrder(next, context, []);
    for (const id of all) next = setCommandHidden(next, id, false);
  } else {
    for (const id of all) next = setCommandHidden(next, id, !shown.includes(id));
    next = setCommandOrder(next, context, shown.filter((id) => all.includes(id)));
  }
  prefs = next;
  try { localStorage.setItem(COMMANDS_HIDDEN_KEY, JSON.stringify(prefs)); } catch { /* kept for this session */ }
  for (const f of listeners) f();
}

/** Called after the hidden set changes. Returns a function that stops listening. */
export function onCommandPrefsChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
