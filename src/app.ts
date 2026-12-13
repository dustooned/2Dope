import { readClassicLayout, templateInterface } from './core/projectinterface';
import { isLessonGuide } from './core/concepts';
import { readCharacterGuides, type CharacterGuides } from './core/characterguides';
import { paintCharacterGuides } from './view/characterguides';
import { hashBytes } from './io/hash';
import { gradientAt, type Grad } from './fill/gradient';
import { ACTION_SAFE, CANVAS_VIEW_KEY, readCanvasView, safeRect, TITLE_SAFE, type CanvasView } from './core/canvasview';
import { assistPoint, DEFAULT_GUIDE, guideDirections, guideLines, pickDirection, vanishingPoints, type Guide } from './core/guides';
import { adjustHex, applyBlur, applyHSB, isNoHSB, keepOutside, NO_HSB, RADIAL_COPIES, symmetryCopies, type HSB, type SymmetryMode } from './core/adjust';
import { loadGrain, loadTip } from './brush/raster';
import { allStraight, anchorsOf, cubicSpan, simplifyPoints, smoothPoints, defaultHandles, joinStrokes, movePoint, nearestStroke, scaleSections, scaleWidthAt, sectionAt, setPointMode, snapTarget, type Handles, type PointMode } from './core/vecedit';
import { celMembers, groupOf, isPainted, moveGroup, PAINTED_MAX, paintedLead, railTracks, setPainted, stackAt, syncExposures } from './core/cellink';
import { cloneBrush, PRESETS, type BrushSettings } from './core/brush';
import { readBrush } from './core/brushlib';
import { History, type Command } from './core/history';
import { AUTO_PAINT_KEY, autoPaintLimit, newlyEnclosed, readInkPaint } from './fill/autopaint';
import { newSeed } from './core/rng';
import { newStrokeId, strokeLength, type StrokePoint, type StrokeRecord, type Tool } from './core/stroke';
import { DabWalker } from './brush/dabs';
import { maskCanvas } from './brush/clip';
import { colorRegion } from './fill/wand';
import { clipStrokeToMask, eraseVectorsInMask } from './core/vectorclip';
import { prepareVectorStroke, transformVector, assertVectorBudget, selectionClip, vectorSelected, MAX_STYLE_POINTS, multiply as mulAffine, type VectorClip } from './core/vectorstyle';
import { showVectorRestyle } from './ui/vectorrestyle';
import { makeCanvas, putPixels, RasterEngine } from './brush/raster';
import { paintDrawing, planeCanvas, Project, type Drawing, type Plane, type Role } from './core/project';
import { adoptSnaps, snapDrawings, type DrawingSnap } from './core/transfer';
import { newerElsewhere, receive, share, type ShareHead } from './io/crosstab';
import { Residency, type AssetSource } from './core/residency';
import { domPlaneOps } from './view/planeops';
import { IDENTITY, isIdentity, matrixFor, transformMask, type Interpolation, type Rect, type XParams } from './core/selxform';
import { deformation, type TransformMode } from './core/transformmesh';
import { MaskEditor } from './maskedit';
import { insidePath, masksAt, MAX_MASKS, newShapeMask, nextMaskName, type MaskPath } from './core/shapemask';
import { areaOutlines, pathOutlines } from './core/maskconvert';
import { maskCoverage } from './view/shapemask';
import { featherArea } from './fill/feather';
import { decodeSelection, encodeSelection, type SavedSelection } from './core/savedselection';
import { brushMask, DEFAULT_FILL, fillFrom, leftoverHoles, polygonMask, prepareFill, type Area, type FillMap, type FillOptions } from './fill/fill';
import { currentProfile, type Profile } from './core/device';
import { editPoint, rippleComp, rippleExposures } from './core/ripple';
import { SYMMETRY_NAMES } from './core/onstates';
import { MAX_MARKERS, markerAt, rippleMarkers, withMarker, type Marker } from './core/markers';
import { durationLabel, frameLabel, type FrameFormat } from './core/timecode';
import { compLayer, compLength, drawingsLayer, frameContent, invert, newComp, opacityAt, paintLayerForCaption, partOf, PART_LABEL, vectorTweenAt, worldMatrix, type BlendMode, type Comp, type CompLayer, type DrawingsLayer, type Layer, type PartName } from './core/comp';
import { tweenStrokes } from './core/vectortween';
import { LetterTool } from './lettertool';
import { captionValue, MAX_CAPTION_CHARS, type BalloonStyle, type CaptionKey, type CaptionSpec, type CaptionTrack } from './lettering/spec';
import { artClipCanvas, artClipMask, clearedPixels, stampArtClip, type ArtClip } from './artclip';
import { beginTransformDrag, dragTransform, drawTransformHandles, fitParams, insideTransformFrame, paintTransform, patchParams, restoreTransform, transformChange, transformFrame, transformGrab, transformedPoints, transformSize, type TransformFrame, type TransformOptions, type TransformState } from './drawtransform';
import { MAX_COMPS, MAX_DRAWINGS, MAX_FRAMES, MAX_LAYERS } from './io/schema';
import type { SoundAsset } from './core/audio';
import { playbackBounds, playFrame, PREVIEW_MODE_KEY, readPreviewMode, RANGE_GESTURE_KEY, readRangeGesture, type PlaybackRange, type PreviewMode } from './core/playback';
import { AUTOHIDE_KEY, autoHideSentence, readAutoHide, type AutoHideChoice } from './core/autohide';
import { FINGER_PAINT_KEY, STUDENT_UI_KEY, readStudentUI, type StudentUI, type InterfaceLevel, readQuickShapeDelay, type QuickShapeDelay } from './core/studentprefs';
import { WORKSPACE_LAYOUT_KEY, readWorkspaceLayouts, type WorkspaceLayouts } from './core/workspacelayout';
import { canvasCursorCss, ERASER_BUTTONS, mapPressure, PEN_PREFS_KEY, PenProbe, readPenPrefs, type PenPrefs, type PenSample } from './core/pen';
import { BRUSH_PREFS_KEY, readBrushPreferences, rememberBrush, recalledBrush, usedBrush, favoriteBrush, forgetBrush, renameBrush } from './core/brushprefs';
import { setKey, staticProp, valueAt, type Prop } from './core/anim';
import { boardCues } from './core/dialogue';
import { HOLD_MS, HOLD_SLOP, showContextMenu, swallowNextClick, type CtxItem } from './ui/contextmenu';
import { showCustomize } from './ui/customize';
import { decorate } from './ui/icons';

/** A screen you can touch (tablets, phones, touch laptops): the canvas menu gets its own button. */
const touchScreen = (): boolean => (navigator.maxTouchPoints || 0) > 0 || (typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches);
import { guardTouchContextMenus } from './ui/touchcontext';
import { CompEditor } from './compedit';
import { clipGroups, drawClipGroup, drawComp, drawEditingLayer, drawLayerAround, drawLayersAround, type DrawingSource } from './view/composite';
import { setFxPlaying } from './view/effects';
import { setCalmEffects } from './core/effects';
import { applyDisplay, DISPLAY_KEY, ownsPinch, readDisplay, reducesMotion, type DisplayPrefs } from './core/display';
import { drawMotionOverlay, drawPageMasks } from './view/overlay';
import {
  addAfter,
  commonHold,
  adjustHolds,
  drawingAt,
  duplicateAt,
  duplicateBlock,
  exposeAt,
  insertAt,
  moveBlock,
  setNote,
  locate,
  neighborDrawings,
  nextDrawing,
  prevDrawing,
  removeAt,
  removeIndices,
  setHolds,
  repeatCycle,
  type TweenEase,
  shiftBlock,
  setCaption,
  startOf,
  addFrameHere,
  fillHold,
  type CaptionField,
  totalFrames,
  type Edit,
  type Exposure,
} from './core/timeline';
import { Smoother, smoothStroke } from './brush/smoothing';
import { eraseVectors, VECTOR_ERASE_NAMES, vectorWidths, type VectorErase } from './core/vectorcut';
import { traceLines } from './core/trace';
import { applyChange, hexToRgb, near, recolourPixels, rgbHex, shiftColour, type PixelChange } from './core/recolour';
import { vectorsToSvg } from './io/svg';
import { drawingBox } from './view/contentbox';
import { releaseVideos } from './view/videoframes';
import { constrainShape, editShape, fitAs, moveHandle, pressureProfile, recognizeShape, sampleProfile, SHAPE_CHOICES, SHAPE_NAMES, shapeHandles, shapeOutline, type Shape, type ShapeChoice, type ShapeHandle } from './core/quickshape';
import { drawVectorStroke, clearVectorRenderCache, hasVisibleVectorStroke } from './brush/vector';
import { DEFAULT_ONION, OnionCache, type OnionSettings } from './view/onion';
import type { ScriptPanel } from './core/script';
import { renumberScenes } from './core/scenes';
import { copyStoryPanels, identifyPanels, migrateStoryComp, storyId, storyShots } from './core/story';
import { snapRotation, Viewport } from './view/viewport';
import { saveAnimationRange as updatedAnimationRange, type AnimationRange } from './core/animationranges';

const BRUSH_KEY = '2dope.m0.brush';
const COLOR_KEY = '2dope.m0.color';
const ONION_KEY = '2dope.m1.onion';
const FILL_KEY = '2dope.m1.fill';
/** A point a dragged vector point can snap onto (an end of its line, or a point inside it). */
type SnapPoint = { x: number; y: number; id: string; end: 'start' | 'end' | null };

const FLIPBOOK_KEY = '2dope.flipbook';
const TAB_FOCUS_KEY = '2dope.keyboard.tabMovesFocus';
const PAINT_OVER_KEY = '2dope.paintOver';
const DRAW_MOTION_KEY = '2dope.drawMotion';
const FILL_MODE_KEY = '2dope.fill.mode';
const FILL_STYLE_KEY = '2dope.fill.style';
const COLOR2_KEY = '2dope.color2';
const LAYERS_KEY = '2dope.draw.layers';
/** How far the Overscan paper and dimming reach past the page (document pixels). */
const PASTEBOARD = 100_000;
const BOARD_ALPHA_KEY = '2dope.draw.boardAlpha';
const RIPPLE_KEY = '2dope.ripple';
/** Shared with the X-sheet's frame-number setting (it was there first). */
const TIME_FORMAT_KEY = '2dope.m1.framefmt';
const LAYERS_ALPHA_KEY = '2dope.draw.layersAlpha';
const VECTOR_ERASE_KEY = '2dope.eraser.vector';
const QUICKSHAPE_KEY = '2dope.quickshape';
/** QuickShape: how far the pen may wander (screen px) while it rests; how long is `quickShapeDelay`. */
const QUICKSHAPE_DELAY_KEY = '2dope.quickshape.delay';
/** Two one-finger taps this close in time (ms) and space (px) are a double-tap: the canvas menu. */
const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 30;
const SHAPE_SLOP = 5;
const FILL_ACROSS_KEY = '2dope.fill.across';
const FILL_REFER_KEY = '2dope.fill.refer';
const SYMMETRY_KEY = '2dope.symmetry';
const SELECT_SHAPE_KEY = '2dope.select.shape';
const WAND_KEY = '2dope.select.threshold';
const AUTO_GAP_KEY = '2dope.select.autogap';
const GUIDE_KEY = '2dope.guide';
const ASSIST_KEY = '2dope.guide.assist';

/** Fill tool: region fill, temporary lasso selection, or leftover cleanup. */
export type FillMode = 'tap' | 'lasso' | 'leftover';
/** Selection modes. */
export type SelectShape = 'free' | 'poly' | 'rect' | 'ellipse' | 'auto' | 'color';

/** An inclusive pixel box (x1 < 0 = empty). */
interface Box4 {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const emptyBox = (): Box4 => ({ x0: Infinity, y0: Infinity, x1: -1, y1: -1 });
function grow4(b: Box4, r: Box4): void {
  b.x0 = Math.min(b.x0, r.x0);
  b.y0 = Math.min(b.y0, r.y0);
  b.x1 = Math.max(b.x1, r.x1);
  b.y1 = Math.max(b.y1, r.y1);
}

/** One drawing's part of a fill's undo step. */
interface FillEntry {
  d: Drawing;
  target: HTMLCanvasElement;
  rect: { x: number; y: number; w: number; h: number };
  before: ImageData;
  after: ImageData;
}

interface LiveStroke {
  autoPaint?: AutoPaintStroke;
  record: StrokeRecord;
  /** The drawing being painted (fixed for the whole stroke). */
  drawing: Drawing;
  /** The plane canvas being painted, and which plane it is. */
  canvas: HTMLCanvasElement;
  plane: Plane;
  pointerId: number;
  t0: number;
  smoother: Smoother;
  walker: DabWalker;
  lastRaw: StrokePoint;
  predicted: StrokePoint[];
  /** Where the pen last came to rest (screen px), for QuickShape's hold. */
  still: { x: number; y: number };
  /** Assisted drawing: where the stroke began and the guide direction it settled on. */
  assist?: { x: number; y: number; dir: number | null };
  /** Set once QuickShape snapped the stroke: the recognised shape and the pen point at the snap. */
  shape?: { base: Shape; grab: StrokePoint; now: StrokePoint; constrain: boolean; profile: number[]; raw: StrokePoint[]; final?: Shape };
  /** The selection a raster stroke paints inside, fixed at pen-down (never while editing a mask). */
  clip: Uint8Array | null;
}

/** A temporary spatial selection and the drawing context it belongs to. */
interface SpatialSel { project: Project; comp: string; layer: string; drawing: Drawing; frame: number; area: Area; points: [number, number][]; exact?: boolean;
  /** Feathered: the hard selection it was softened from, and by how much (page px). */
  base?: Area; feather?: number }

interface AutoPaintStroke { color: string; selection: Uint8Array | null; mask: Drawing | null }

interface TouchInfo {
  x: number;
  y: number;
  sx: number;
  sy: number;
  /** Last one-finger pan position; rebased when a multi-touch gesture ends. */
  px?: number;
  py?: number;
}

interface PinchState {
  a: number;
  b: number;
  startDist: number;
  startAng: number;
  startZoom: number;
  startRot: number;
  anchor: DOMPoint;
}

type NavMode = 'pan' | 'rotate' | 'zoom';

interface NavDrag {
  mode: NavMode;
  pointerId: number;
  lastX: number;
  lastY: number;
  startX: number;
  startY: number;
  startRot: number;
  startAng: number;
}

/** Frames another 2Dope tab copied: the exposures (drawing ids and holds) and their drawings' pictures. */
export interface FramesBody { items: Exposure[]; snaps: Map<string, DrawingSnap> | null; stack?: Map<string, string[]> | null }

export interface InputStats {
  pointerType: string;
  pressure: number;
  tilt: number;
  hz: number;
  coalesced: number;
}

/** Draw: the canvas and flipbook strip. Time: the X-sheet. Motion: layers, keys and the comp's result. */
export type { Workspace } from './core/workspace';
import { isPaintingWorkspace, type Workspace } from './core/workspace';
import { gestureOn } from './ui/gesturestore';
import { MODES } from './core/modes';

/** Which remembered view a mode uses: the drawing view, Motion's comp view, or none (Story). */
type ViewGroup = 'drawing' | 'motion';
const viewGroup = (w: Workspace): ViewGroup | null => w === 'motion' ? 'motion' : w === 'board' ? null : 'drawing';
type ViewState = { x: number; y: number; zoom: number; rot: number; flipped: boolean };
interface ViewRecord { project: Project; comp: string; view: ViewState; fitSig: string }
/** A view easing from one framing to another (docs/DRAW-ENTRY-MOTION-2026-11-29.md, beat 2). */
interface Glide { from: ViewState; to: ViewState; t0: number; ms: number }
const modeLabel = (w: Workspace): string => MODES.find((m) => m.id === w)?.label ?? w;

export class App {
  project = new Project(1920, 1080);
  workspace: Workspace = 'draw';
  /** Shared layer/key edits for Motion and Animate asset arrangement. */
  readonly editor = new CompEditor(this);
  onWorkspaceChange: () => void = () => {};
  private motionPointer: number | null = null;
  /**
   * Where each view was left: one record for the drawing view (Draw, Animate and Timing share it)
   * and one for Motion's comp view. In memory only (a Project has no id and comp ids repeat), and
   * dropped when another project opens; a record for another comp is not restored.
   */
  private viewRecords: Partial<Record<ViewGroup, ViewRecord>> = {};
  /** The view easing to a new framing after Motion ↔ a drawing mode; null when still. */
  private glide: Glide | null = null;
  /** Reduced motion: switches jump straight to their end (the system setting; replaceable in tests). */
  reduceMotion: () => boolean = () => reducesMotion(this.display);
  /** This device's Display settings: text size, high contrast, reduced motion, calm flashing. */
  display: DisplayPrefs = readDisplay(loadJSON<unknown>(DISPLAY_KEY));
  setDisplay(p: DisplayPrefs): void {
    if (JSON.stringify(p) === JSON.stringify(this.display)) return;
    this.display = p; saveJSON(DISPLAY_KEY, p);
    if (typeof document !== 'undefined') applyDisplay(p);
    this.requestRender();
  }
  /** Goes up on every mode switch; late work started for an older switch checks it and stops. */
  modeGeneration = 0;
  /** True while setWorkspace is changing mode (render and input see the switch as one step). */
  changingMode = false;
  /** UI hook: run before a switch to finish edits the app cannot see (caption words). False keeps the mode. */
  finishPanels: () => boolean = () => true;
  /** UI hook: the element a user switch focuses (null: the canvas). */
  modeFocus: (w: Workspace) => HTMLElement | null = () => null;
  private arrangeProject: Project | null = null;
  private arrangeComp = '';
  get arrangingAssets(): boolean {
    return this.workspace === 'animate' && this.arrangeProject === this.project && this.arrangeComp === this.project.activeComp && !this.project.comp.asset;
  }
  private isAssetPlacement(l: Layer): l is CompLayer {
    return l.kind === 'comp' && this.project.comps.get(l.comp)?.asset === true;
  }
  get placedAsset(): CompLayer | null {
    const l = this.editor.primary;
    return this.arrangingAssets && l && this.isAssetPlacement(l) ? l : null;
  }
  /** Draw opens this source's paint stack; Animate keeps placement/track controls. */
  get drawAssetPlacement(): CompLayer | null {
    const l=this.editor.primary;
    return this.workspace==='draw' && !this.project.comp.asset && l && this.isAssetPlacement(l) ? l : null;
  }
  /** Return keyboard navigation to the drawing surface without moving the page. */
  focusCanvas(): void { this.canvas.focus({ preventScroll: true }); }
  setArrangeAssets(on: boolean, selected?: string): void {
    if (on && (this.workspace !== 'animate' || this.project.comp.asset || this.strokeActive)) return;
    if (on && this.playing) this.togglePlay();
    if (on && this.xf) this.applyTransform();
    const was = this.arrangingAssets;
    this.editor.gestureEnd(true); this.motionPointer = null;
    this.arrangeProject = on ? this.project : null; this.arrangeComp = on ? this.project.activeComp : '';
    if (on) {
      this.leaveBlankPage(); this.exitPointEdit(); this.clearSpatialSelection();
      if (this.adjusting) this.applyAdjust();
      if (this.gradEdit) this.applyGradEdit();
      const l = selected ? this.editor.layer(selected) : null;
      this.editor.select(l && this.isAssetPlacement(l) ? l.id : null);
      if (!was && !this.project.comp.layers.some(l => this.isAssetPlacement(l))) this.onNotice?.('Nothing is placed in this shot yet. Open Assets and place one, then Move assets can arrange it.');
    } else if (was) this.editor.select(null);
    if (was !== this.arrangingAssets) this.fit();
    this.updateCursor(); this.onToolChange(); this.onFrameChange(); this.requestRender();
  }
  duplicatePlacedAsset(): void {
    const l = this.placedAsset;
    if (!l || this.strokeActive) return;
    this.editor.duplicate(l.id);
  }
  readonly raster = new RasterEngine(1920, 1080);
  /** Comp dimensions in Motion/asset arrangement; drawing-page dimensions while painting. */
  get docW(): number {
    return this.workspace === 'motion' || this.arrangingAssets ? this.project.comp.width : this.project.width;
  }

  get docH(): number {
    return this.workspace === 'motion' || this.arrangingAssets ? this.project.comp.height : this.project.height;
  }

  /** UI hook: a different comp is open (entered or left a precomp). */
  onCompChanged: () => void = () => {};

  /** Called by the editor after it opened another comp. */
  onCompChange(): void {
    this.editor.parallaxCompare = false;
    this.selection = [];
    this.lockFrame = null;
    this.onionCache.clear();
    if (this.workspace === 'motion') this.fit();
    this.onCompChanged();
  }

  /**
   * Switch workspace (Story / Draw / Animate / Timing / Motion): the same project, a different
   * arrangement. `user` is a tap on a mode button: only then does the switch say so (one notice,
   * with Undo when finishing an edit made an undo step) and move focus to the mode's main target.
   * Share, the asset shelf, the Inspector, symbols and the flipbook switch quietly. Returns false
   * when the mode did not change.
   */
  setWorkspace(w: Workspace, o: { user?: boolean } = {}): boolean {
    if (this.gradEdit) this.applyGradEdit();
    if (w === this.workspace || this.live || this.changingMode) return false;
    const top = this.history.peekUndo();
    if (!this.finishModes()) {
      if (o.user) this.onNotice?.(`Finish the current edit first (Apply or Cancel), then switch to ${modeLabel(w)}.`);
      return false;
    }
    this.changingMode = true;
    try { this.changeMode(w); } finally { this.changingMode = false; }
    this.requestRender();
    this.onFrameChange();
    this.onWorkspaceChange();
    if (o.user) {
      const made = this.history.peekUndo();
      const undo = made && made !== top ? { label: 'Undo', run: () => { if (this.history.peekUndo() === made) this.undo(); } } : undefined;
      this.onNotice?.(undo ? `Switched to ${modeLabel(w)}. Kept: ${made!.label}.` : `Switched to ${modeLabel(w)}.`, undo, 'mode');
      const target = this.modeFocus(w);
      (target?.offsetParent ? target : this.canvas).focus({ preventScroll: true });
    }
    return true;
  }

  /**
   * Finish what is half done before leaving a mode: the gradient, a transform, an adjustment,
   * point edits (one undo step each, as Apply / Done would), then edits held by panels (caption
   * words). False when something could not be finished; the mode then stays.
   */
  finishModes(): boolean {
    if (this.gradEdit) this.applyGradEdit();
    this.settleTemporaryEdits();
    if (!this.finishPanels()) return false;
    return !this.gradEdit && !this.xf && !this.adjusting && !this.ve;
  }

  private changeMode(w: Workspace): void {
    this.modeGeneration++;
    // a glide still running ends where it was going, so the view record below is the real one
    this.finishGlide();
    const before = this.viewState();
    // leaving Draw another way ends painting a frame (Done is no longer there)
    if (w !== 'draw') this.paintingFrame = null;
    this.lassoDraft = [];
    if (this.editor.anchorEditing) this.editor.setAnchorEditing(false);
    if (this.editor.pathEditing) this.editor.setPathEditing(false);
    this.editor.masks.stop();
    if (this.playing) this.togglePlay();
    this.editor.parallaxCompare = false;
    if (w === 'motion') this.leaveBlankPage();
    this.editor.gestureEnd(true);
    const arranged = this.arrangingAssets;
    this.arrangeProject = null;
    this.motionPointer = null;
    const was = this.workspace;
    // Draw, Animate and Timing look at the same page; Motion looks at the comp; Story has no
    // record (it carries the view it was given). Arranging assets frames the comp, not the page.
    const from = viewGroup(was), to = viewGroup(w);
    if (from && from !== to && !arranged) this.viewRecords[from] = this.viewRecord();
    this.workspace = w;
    if (w === 'board') this.enterBoard();
    else if (was === 'board') this.leaveBoard();
    const saved = to && from !== to ? this.viewRecords[to] : undefined;
    if (saved && saved.project === this.project && saved.comp === this.project.activeComp) {
      Object.assign(this.view, saved.view); this.fitSig = saved.fitSig;
    } else if ((was === 'motion') !== (w === 'motion') || arranged) this.fit();
    // the framing changes only between Motion and a drawing mode: ease there instead of jumping
    if (from && to && from !== to) this.glideFrom(before);
  }

  private viewState(): ViewState {
    const { x, y, zoom, rot, flipped } = this.view;
    return { x, y, zoom, rot, flipped };
  }

  /**
   * Ease the view from `from` to where it is now, drawn by the app each frame (the canvas element
   * is never scaled, so the drawing stays sharp). A flip, reduced motion or no change jumps.
   */
  private glideFrom(from: ViewState, ms = 180): void {
    const to = this.viewState();
    const same = from.x === to.x && from.y === to.y && from.zoom === to.zoom && from.rot === to.rot;
    if (same || from.flipped !== to.flipped || this.reduceMotion()) return;
    Object.assign(this.view, from);
    // the clock starts on the first frame: building the new mode's controls can take longer than the glide
    const glide: Glide = { from, to, t0: -1, ms };
    this.glide = glide;
    const step = (now: number) => {
      if (this.glide !== glide) return;
      if (glide.t0 < 0) glide.t0 = now;
      const k = Math.min(1, (now - glide.t0) / glide.ms);
      if (k >= 1) { this.finishGlide(); return; }
      const e = 1 - Math.pow(1 - k, 3);
      const f = glide.from, t = glide.to; // `to` moves if the layout re-fits while gliding
      const turn = ((((t.rot - f.rot) % 360) + 540) % 360) - 180;
      this.view.x = f.x + (t.x - f.x) * e;
      this.view.y = f.y + (t.y - f.y) * e;
      this.view.zoom = f.zoom + (t.zoom - f.zoom) * e;
      this.view.rot = f.rot + turn * e;
      this.requestRender();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    // a background tab gets few or no frames: land anyway
    setTimeout(() => { if (this.glide === glide) this.finishGlide(); }, ms + 400);
    this.requestRender();
  }

  /** Jump a glide to its end: a touch, a wheel, a key or another switch never waits for it. */
  finishGlide(): void {
    const g = this.glide;
    if (!g) return;
    this.glide = null;
    Object.assign(this.view, g.to);
    this.requestRender();
  }

  /** True while the view is easing after a mode switch. */
  get gliding(): boolean {
    return this.glide !== null;
  }

  private viewRecord(): ViewRecord {
    const { x, y, zoom, rot, flipped } = this.view;
    return { project: this.project, comp: this.project.activeComp, view: { x, y, zoom, rot, flipped }, fitSig: this.fitSig };
  }

  /**
   * Leaving a workspace keeps work in progress instead of stranding it behind controls the next
   * workspace does not show: a transform, an adjustment and point edits are kept (one undo step
   * each, as Apply / Done would), so Undo can still take them back.
   */
  private settleTemporaryEdits(): void {
    if (this.xf) this.applyTransform();
    if (this.adjusting) this.applyAdjust();
    if (this.ve) this.exitPointEdit();
  }

  /** Current frame, 0-based. */
  frame = 0;
  playing = false;
  /** Selected exposures (indices into the timeline); empty means "the current drawing". */
  selection: number[] = [];
  /** Onion skin settings (saved per device). */
  onion: OnionSettings = { ...DEFAULT_ONION, ...(loadJSON<Partial<OnionSettings>>(ONION_KEY) ?? {}) };
  /** Scrub lock: the home frame to snap back to after flipping, or null. */
  lockFrame: number | null = null;
  /** True while the user is scrubbing or flipping (strip drag, Shift+arrows). */
  scrubbing = false;
  /** Fires when the frame or the timeline changes. */
  onFrameChange: () => void = () => {};
  /** Fires when the document itself changed (drawing, timeline, fps): autosave listens. */
  onDocChanged: () => void = () => {};
  /** Fires right before a destructive edit, while the old state is still intact. */
  onRisky: (label: string) => void = () => {};
  /** Fires when a stroke starts or ends (Quick Animate hides its controls while drawing). */
  onStrokeState: (active: boolean) => void = () => {};
  /** Keyboard hooks owned by the layout: Quick Animate (Tab) and the X-sheet (Shift+X). */
  onToggleQuick: () => void = () => {};
  /** ? opens the manual. */
  onOpenManual: (section?: string) => void = () => {};
  onToggleXSheet: () => void = () => {};
  /** Fires after a different project replaced the current one. */
  onProjectLoaded: () => void = () => {};
  /** What this device can take (phone / weak tablet → Lite). Read once at start; see core/device.ts. */
  readonly device: Profile = currentProfile();
  readonly history = new History(this.device.limits.undoDepth);
  readonly view = new Viewport();
  /** Where parked drawings' stored images are read from (the library sets this). */
  assets: AssetSource = async () => null;
  /** Keeps only the drawings that matter in memory (see core/residency.ts). */
  readonly residency = new Residency(domPlaneOps, (k) => this.assets(k), this.device.limits.budget);
  /** Fires when timeline thumbnails changed (a parked drawing came back or was redrawn). */
  onThumbs: () => void = () => {};

  brush: BrushSettings;
  color: string;
  tool: Tool = 'brush';
  /** Which pixel plane brushes and the eraser write to. Fill always sits under line. */
  plane: Plane = 'line';
  fillOptions: FillOptions = { ...DEFAULT_FILL, ...(loadJSON<Partial<FillOptions>>(FILL_KEY) ?? {}) };
  /** Optional combined workflow. Existing Line/Fill pixels and file schema are unchanged. */
  inkPaint = readInkPaint(loadJSON<unknown>(AUTO_PAINT_KEY));
  get autoPaintSupported(): boolean { return this.docW * this.docH <= autoPaintLimit(this.device.lite); }
  setInkPaint(enabled: boolean): void {
    if (this.strokeActive) return;
    if (enabled && !this.autoPaintSupported) { this.onNotice?.(`Auto Paint supports up to ${autoPaintLimit(this.device.lite).toLocaleString()} pixels on this device. Use a smaller canvas.`); return; }
    this.inkPaint.enabled = enabled;
    if (enabled) { this.setSmudging(false); this.setPlane('line'); if (this.tool !== 'brush' && this.tool !== 'pen') this.setTool('brush'); }
    saveJSON(AUTO_PAINT_KEY, this.inkPaint); this.onToolChange();
  }
  setInkColor(ink: string): void {
    if (this.strokeActive || !/^#[0-9a-f]{6}$/i.test(ink)) return;
    this.inkPaint.ink = ink; saveJSON(AUTO_PAINT_KEY, this.inkPaint); this.onToolChange();
  }
  fingerPaint = loadJSON<unknown>(FINGER_PAINT_KEY) === true;
  studentUI = readStudentUI(loadJSON<unknown>(STUDENT_UI_KEY));
  workspaceLayouts = readWorkspaceLayouts(loadJSON<unknown>(WORKSPACE_LAYOUT_KEY));
  captureProjectInterface(): import('./core/projectinterface').ProjectInterface {
    return { version: 1, classic: structuredClone(this.project.projectInterface?.classic ?? readClassicLayout(loadJSON<unknown>('2dope.classic.layout'))), level: this.interfaceLevel, ui: structuredClone(this.studentUI), workspaces: structuredClone(this.workspaceLayouts),
      bubbles: structuredClone(this.project.projectInterface?.bubbles ?? templateInterface('draw').bubbles) };
  }
  saveProjectInterface(): void {
    if (!this.project.projectInterface) return;
    this.project.projectInterface = this.captureProjectInterface();
    this.onDocChanged();
  }
  setWorkspaceLayouts(value: WorkspaceLayouts): boolean {
    if (this.strokeActive || this.adjusting || this.gradEditing) return false;
    const next = readWorkspaceLayouts(value);
    if (JSON.stringify(next) === JSON.stringify(this.workspaceLayouts)) return true;
    try { if (!this.project.projectInterface) localStorage.setItem(WORKSPACE_LAYOUT_KEY, JSON.stringify(next)); }
    catch { this.onNotice?.('Your workspace could not be saved. Free browser storage and try again.'); return false; }
    this.preserveCanvasView();
    this.workspaceLayouts = next;
    this.saveProjectInterface();
    this.onToolChange(); this.requestRender();
    return true;
  }
  interfaceLevel: InterfaceLevel = (() => { try { const v = localStorage.getItem('2dope.ui.level'); return v === 'studio' || v === 'clean' || v === 'full' ? v : 'simple'; } catch { return 'simple'; } })();
  onInterfaceLevelChange: () => void = () => {};
  setStudentUI(value: StudentUI): void {
    if (this.strokeActive) return;
    this.studentUI = readStudentUI(value); if (this.project.projectInterface) this.saveProjectInterface(); else saveJSON(STUDENT_UI_KEY, this.studentUI); this.onToolChange();
  }
  setInterfaceLevel(level: InterfaceLevel): void {
    if (this.strokeActive) return;
    this.interfaceLevel = level;
    this.saveProjectInterface();
    try { if (!this.project.projectInterface) localStorage.setItem('2dope.ui.level', level); } catch { /* session preference */ }
    this.onInterfaceLevelChange();
  }
  setFingerPaint(enabled: boolean): void {
    if (this.strokeActive) return;
    const changed = this.fingerPaint !== enabled;
    this.fingerPaint = enabled; saveJSON(FINGER_PAINT_KEY, enabled); this.onToolChange();
    if (changed) this.onNotice?.(enabled ? 'Finger paints on' : 'Finger paints off');
  }
  /** This device's pen setup: pressure curve, tilt, eraser end and side button. */
  penPrefs: PenPrefs = readPenPrefs(loadJSON<unknown>(PEN_PREFS_KEY));
  /** What the pen has shown it reports (App settings → Pen and tablet). */
  readonly penProbe = new PenProbe();
  /** The tool (and Smudge) to return to when the pen turns back from its eraser end. */
  private penTool: { tool: Tool; smudging: boolean } | null = null;
  /** The pen's side button did something else (pan, zoom, erase): its context menu stays closed. */
  private barrelUsed = false;
  setPenPrefs(p: PenPrefs): void {
    this.penPrefs = readPenPrefs(p); saveJSON(PEN_PREFS_KEY, this.penPrefs);
    this.updateCursor();
  }
  uiHidden = false;
  /** Set by ui/autohide.ts while the interface is hidden for drawing; separate from Hide interface. */
  autoHidden = false;
  /** This device's auto-hide choice. */
  autoHide: AutoHideChoice = readAutoHide(loadJSON<unknown>(AUTOHIDE_KEY));
  /** This device: Tab always moves between controls (keyboard access) instead of opening Quick Animate. */
  tabMovesFocus = loadJSON<unknown>(TAB_FOCUS_KEY) === true;
  setTabMovesFocus(on: boolean): void {
    if (on === this.tabMovesFocus) return;
    this.tabMovesFocus = on; saveJSON(TAB_FOCUS_KEY, on);
    this.onNotice?.(on ? 'Tab now always moves between controls.' : 'Tab opens Quick Animate again after you draw or click.');
  }
  /** Mouse, pen or touch has been used this session; until then Tab moves focus, for keyboard-only use. */
  private pointerUsed = false;
  /** The last input was a key rather than a pointer. A click on the canvas leaves focus (and its ring) where it was. */
  private lastInputKey = true;
  /** Tab should move focus rather than run the Quick Animate shortcut. */
  private tabNavigates(target: Element | null): boolean {
    return this.tabMovesFocus || !this.pointerUsed || (this.lastInputKey && !!target && target !== document.body && target.matches(':focus-visible'));
  }
  setAutoHide(choice: AutoHideChoice): void {
    if (choice === this.autoHide) return;
    this.autoHide = choice; saveJSON(AUTOHIDE_KEY, choice);
    this.onNotice?.(autoHideSentence(choice));
  }
  /** A stroke is being drawn right now. */
  get penDown(): boolean {
    return this.live !== null || this.smudge !== null || this.waits.length > 0;
  }

  readonly stats: InputStats = { pointerType: '-', pressure: 0, tilt: 0, hz: 0, coalesced: 1 };
  onStats: () => void = () => {};
  onToolChange: () => void = () => {};
  onBrushChange: () => void = () => {};
  brushPreferences = readBrushPreferences(loadJSON<unknown>(BRUSH_PREFS_KEY));

  private readonly ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private fitted = false;
  private needsRender = true;
  /** Scratch for Alpha Lock's live preview. */
  private lockScratch: HTMLCanvasElement | null = null;
  /** Last marching-ants redraw (the selection outline crawls). */
  private antsAt = 0;
  private live: LiveStroke | null = null;
  private readonly touches = new Map<number, TouchInfo>();
  private pinch: PinchState | null = null;
  private transformPinch: { owner: TransformState; a: number; b: number; dist: number; base: XParams } | null = null;
  private tapSession: { start: number; maxTouches: number; moved: boolean; view: { x: number; y: number; zoom: number; rot: number }; x?: number; y?: number } | null = null;
  /** The last one-finger tap (for a double-tap). */
  private lastFingerTap: { at: number; x: number; y: number } | null = null;
  /** Three-finger scrub (clear the drawing): the fingers' mean x, its turning points, and whether it fired. */
  private scrub3: { startX: number; lastX: number; extreme: number; dir: 0 | 1 | -1; turns: number; done: boolean } | null = null;
  private nav: NavDrag | null = null;
  private readonly held = new Set<string>();
  private readonly lengthCache = new WeakMap<StrokeRecord, number>();
  private moveCount = 0;
  private coalescedCount = 0;
  private statsWindow = performance.now();
  private playClock = { t0: 0, f0: 0 };
  /** What Play does at the end of the range (this device). */
  previewMode: PreviewMode = readPreviewMode(loadJSON<string>(PREVIEW_MODE_KEY));
  /** While playing: a drawing to show on the layer you draw on instead of its own (the pose test, ui/posetest). */
  playDrawing: (() => Drawing | null) | null = null;

  setPreviewMode(mode: PreviewMode): void {
    if (mode === this.previewMode) return;
    this.previewMode = mode;
    saveJSON(PREVIEW_MODE_KEY, mode);
    if (this.playing) this.playClock = { t0: performance.now(), f0: this.frame };
    this.onFrameChange();
  }

  /** The frame playback will show `ahead` frames from now, so its pictures can be readied. */
  private playAhead(ahead: number): number {
    const since = Math.floor(((performance.now() - this.playClock.t0) * this.project.fps) / 1000);
    return playFrame(this.playClock.f0, Math.max(0, since) + ahead, this.playbackRange, this.previewMode).frame;
  }
  private spacePanned = false;
  private fillScratch: HTMLCanvasElement | null = null;
  private readonly onionCache = new OnionCache(1920, 1080);
  private thumbsChanged = false;
  /** Undo/redo wait for parked drawings to come back; this keeps them in order. */
  private historyChain: Promise<void> = Promise.resolve();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly stage: HTMLElement,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
    this.ctx = ctx;
    this.clampOnion();
    // Merge over the default so brushes saved by older builds gain new fields.
    this.brush = readBrush(loadJSON<unknown>(BRUSH_KEY)) ?? cloneBrush(PRESETS[0]!);
    this.brushPreferences = usedBrush(rememberBrush(this.brushPreferences, this.brush), this.brush.name);
    if (this.brush.tipImage) void loadTip(this.brush.tipImage);
    if (this.brush.dual?.tipImage) void loadTip(this.brush.dual.tipImage);
    if (this.brush.grainImage) void loadGrain(this.brush.grainImage);
    this.color = loadJSON<string>(COLOR_KEY) ?? '#1d1d24';
    this.bindEvents();
    this.resize();
    this.residency.onReady = () => this.requestRender();
    this.residency.onThumb = () => (this.thumbsChanged = true);
    this.residency.setProject(this.project);
    const loop = (now: number) => {
      if (this.playing) this.tickPlayback(now);
      if (!this.needsRender && !this.live && !this.playing && this.spatial && now - this.antsAt > 90) {
        this.antsAt = now;
        if (this.spatialSelection) this.needsRender = true;
      }
      if (this.needsRender) this.render();
      if (this.thumbsChanged) {
        this.thumbsChanged = false;
        this.onThumbs();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** True while a stroke is being drawn (autosave waits for it to end). */
  get strokeActive(): boolean {
    return this.live !== null || this.waits.length > 0 || this.fillG !== null || this.wandG !== null || this.fillBusy || this.xf !== null || !!this.shapeDrag || !!this.ve?.drag || !!this.ve?.hdrag || this.smudge !== null || this.editor.dragging;
  }

  get viewW(): number {
    return this.stage.clientWidth;
  }

  get viewH(): number {
    return this.stage.clientHeight;
  }

  requestRender(): void {
    this.needsRender = true;
  }

  /** The Letter tool is on (captions: tap, draw balloons and tails, move, edit). */
  lettering = false;
  readonly letters = new LetterTool(this);

  /** The caption on the active layer, if it is a caption layer. */
  get selectedCaption(): CaptionSpec | null {
    const l = this.project.isPlaceholder ? null : this.project.layer;
    return l?.kind === 'drawings' && l.caption ? l.caption : null;
  }

  /** Change the selected caption's balloon style (sound effects drop their tails). One undo step. */
  setCaptionStyle(style: BalloonStyle): void {
    const id = this.project.activeLayer;
    this.editor.edit('Caption style', c => {
      const l = c.layers.find(x => x.id === id);
      if (l?.kind !== 'drawings' || !l.caption) return;
      const next = { ...l.caption, style };
      if (style === 'sfx') next.tails = [];
      if (style !== 'custom') delete next.path;
      l.caption = next;
    });
    this.onToolChange();
  }

  /** Animate the selected caption from the playhead: Fade in, Pop in, Type on, or Fade out (ending here). Keys show in Motion. One undo step. */
  captionPreset(kind: 'fadeIn' | 'popIn' | 'typeOn' | 'fadeOut'): void {
    const id = this.project.activeLayer, layer = this.project.comp.layers.find(x => x.id === id);
    if (layer?.kind !== 'drawings' || !layer.caption) return;
    const lf = Math.max(0, this.frame - layer.start), chars = [...layer.caption.text].length;
    const track = (c: CaptionSpec, key: CaptionKey, pairs: [number, number][]) => {
      let p = (c.keys?.[key] ?? { value: captionValue(c, key), keys: [] }) as unknown as Prop<number>;
      for (const [f, v] of pairs) p = setKey(p, Math.max(0, f), v, 'linear');
      return p as unknown as CaptionTrack;
    };
    const label = { fadeIn: 'Fade caption in', popIn: 'Pop caption in', typeOn: 'Type caption on', fadeOut: 'Fade caption out' }[kind];
    this.editor.edit(label, c => {
      const l = c.layers.find(x => x.id === id);
      if (l?.kind !== 'drawings' || !l.caption) return;
      const cap = structuredClone(l.caption), keys = { ...cap.keys };
      if (kind === 'fadeIn') { keys.textOpacity = track(cap, 'textOpacity', [[lf, 0], [lf + 8, 100]]); keys.balloonOpacity = track(cap, 'balloonOpacity', [[lf, 0], [lf + 8, 100]]); }
      else if (kind === 'fadeOut') { keys.textOpacity = track(cap, 'textOpacity', [[lf - 8, 100], [lf, 0]]); keys.balloonOpacity = track(cap, 'balloonOpacity', [[lf - 8, 100], [lf, 0]]); }
      else if (kind === 'popIn') keys.balloon = track(cap, 'balloon', [[lf, 0], [lf + 6, 112], [lf + 9, 100]]);
      else keys.reveal = track(cap, 'reveal', [[lf, 0], [lf + Math.max(6, Math.round(chars * 1.2)), 100]]);
      cap.keys = keys;
      l.caption = cap;
    });
    this.onNotice?.(`${label}: the keys are on the caption's rows in Motion.`);
  }

  /**
   * A caption from a Story dialogue line: from the line's start to its end on the animatic
   * clock, fading in and out with it (keys on the caption's own rows). One Undo step.
   */
  captionFromDialogue(panel: number, who: string, text: string): string | null {
    const b = this.board;
    if (!b?.exposures) return null;
    const words = text.trim(), name = who.trim();
    const cue = boardCues(b.exposures, b.start).find(c => c.panel === panel && c.text.trim() === words && c.who.trim() === name);
    if (!words || !cue) { this.onNotice?.('Write the line first, then make its caption.'); return null; }
    this.setFrame(cue.start);
    const id = this.letters.create({ x: this.project.width / 2, y: this.project.height * 0.72 }, 'speech', true, false);
    if (!id) return null;
    const len = Math.max(2, cue.end - cue.start), fade = Math.min(4, Math.floor(len / 3));
    const track = (pairs: [number, number][]) => pairs.reduce((q, [f, v]) => setKey(q, f, v), staticProp(100) as Prop<number>) as unknown as CaptionTrack;
    const pairs: [number, number][] = fade > 0 ? [[0, 0], [fade, 100], [len - fade, 100], [len, 0]] : [[0, 100], [len - 1, 100], [len, 0]];
    this.editor.edit('Caption from dialogue', c => {
      const l = c.layers.find(x => x.id === id);
      if (l?.kind !== 'drawings' || !l.caption) return;
      l.name = `Caption · ${name || words}`.slice(0, 60);
      l.caption = { ...l.caption, text: words.slice(0, MAX_CAPTION_CHARS), keys: { ...l.caption.keys, textOpacity: track(pairs), balloonOpacity: track(pairs) } };
    });
    this.history.combine(2, 'Caption from dialogue');
    this.onNotice?.(`Caption added for ${name || 'this line'}, showing frames ${cue.start + 1}–${cue.end}. Use the Letter tool to move it or aim its tail.`);
    return id;
  }

  /** Open a caption layer to edit: select it, show its handles (Draw and Animate) and its panel. */
  /** Delete a caption layer (one Undo step). */
  deleteCaption(id = this.project.activeLayer): void {
    const l = this.project.comp.layers.find(x => x.id === id);
    if (l?.kind !== 'drawings' || !l.caption || l.locked) return;
    this.letters.transforming = null; this.letters.shapeEditing = null; this.letters.shapeTarget = null; this.letters.pathTarget = null;
    this.editor.deleteLayers([id]);
    this.onNotice?.('Caption deleted. Undo brings it back.');
    this.requestRender();
  }

  /** A caption as an SVG file (balloon and letters as shapes), at the playhead. */
  async exportCaptionSvg(id: string): Promise<void> {
    const c = this.project.comp, l = c.layers.find(x => x.id === id);
    if (l?.kind !== 'drawings' || !l.caption) return;
    const { captionSvg } = await import('./io/captionsvg');
    const text = await captionSvg(this.project, l.caption, this.frame - l.start);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    a.download = `${(l.caption.text.split('\n')[0] ?? '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'caption'}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    this.onNotice?.('Caption exported as SVG: the balloon and the letters as shapes.');
  }

  /**
   * Turn a caption into vector paths on its drawing (balloon, tails and every letter as shapes
   * you can select, move and recolour), drawn as it looks at the playhead. It stops being a live
   * caption: one Undo step brings it back.
   */
  async convertCaptionToVectors(id: string): Promise<boolean> {
    const c = this.project.comp, l = c.layers.find(x => x.id === id);
    if (l?.kind !== 'drawings' || !l.caption || l.locked || this.strokeActive || this.playing) return false;
    const caption = l.caption;
    // an animated caption becomes still shapes: say so first (its keys and moving letters stop)
    const keyed = Object.values(caption.keys ?? {}).some(t => t && t.keys.length);
    const moving = (['shake', 'wave', 'jitter'] as const).some(k => (caption.values?.[k] ?? 0) > 0);
    if (keyed || moving) {
      const { confirmBox } = await import('./ui/dialogs');
      if (!(await confirmBox('Convert an animated caption?', `“${l.name}” animates (${[keyed ? 'keyframes' : '', moving ? 'moving letters' : ''].filter(Boolean).join(' and ')}). As vector shapes it keeps how it looks at this frame and stops animating. Undo brings the live caption back.`, 'Convert'))) return false;
    }
    const [{ captionSvg }, { importVectorDocument }] = await Promise.all([import('./io/captionsvg'), import('./io/vectorimport')]);
    const text = await captionSvg(this.project, caption, this.frame - l.start, { forVectors: true });
    const missing = Number(/data-missing-letters="(\d+)"/.exec(text)?.[1] ?? 0);
    let strokes: StrokeRecord[];
    try { strokes = importVectorDocument(text).strokes; } catch (e) { this.onNotice?.(`This caption could not become vector lines: ${(e as Error).message}`); return false; }
    // the caption may have changed while its fonts loaded
    const live = this.project.comp.layers.find(x => x.id === id);
    if (this.project.comp !== c || live?.kind !== 'drawings' || live.caption !== caption) return false;
    if (this.project.activeLayer !== id) this.focusLayer(id);
    const d = this.drawing, before = d.vectors, after = [...before, ...strokes];
    try { assertVectorBudget([...this.project.drawings.values()].flatMap(x => x === d ? after : x.vectors)); } catch (e) { this.onNotice?.((e as Error).message); return false; }
    this.editor.edit('Convert caption to vector lines', cc => { const x = cc.layers.find(y => y.id === id); if (x?.kind === 'drawings') delete x.caption; });
    const apply = (lines: StrokeRecord[]) => { d.vectors = lines; this.touch(d); };
    apply(after);
    this.history.push({ label: 'Convert caption to vector lines', drawings: [d], do: () => apply(after), undo: () => apply(before) });
    this.history.combine(2, 'Convert caption to vector lines');
    this.onDocChanged(); this.requestRender(); this.onToolChange();
    this.onNotice?.(`The caption is now ${strokes.length} vector shapes on “${live.name}”. Undo brings the live caption back.${missing ? ` ${missing} letter${missing === 1 ? '' : 's'} in a font whose shapes could not be read were left out.` : ''}`);
    return true;
  }

  editCaption(id: string): void {
    const l = this.project.comp.layers.find(x => x.id === id);
    if (l?.kind !== 'drawings' || !l.caption) return;
    if (this.project.activeLayer !== id) this.focusLayer(id);
    this.editor.select(id);
    if ((this.workspace === 'draw' || this.workspace === 'animate') && !this.lettering) this.setLettering(true);
    this.letters.onEdit?.(id, false);
  }

  setLettering(on: boolean): void {
    if (on) {
      if (this.xf) this.applyTransform();
      if (this.arrangingAssets) this.setArrangeAssets(false);
      if (this.adjusting) this.applyAdjust();
      if (this.ve) this.exitPointEdit();
      if (this.eyedropArmed) this.armEyedropper(false);
      this.smudging = false;
    }
    this.lettering = on;
    if (!on) this.letters.transforming = null;
    this.onToolChange();
    this.requestRender();
  }

  setTool(t: Tool): void {
    if (this.editor.masks.onPage) this.stopPageMasks();
    this.lettering = false;
    this.letters.transforming = null;
    if (this.xf) this.applyTransform();
    if (this.arrangingAssets) this.setArrangeAssets(false);
    if (this.adjusting) this.applyAdjust();
    if (this.gradEdit) this.applyGradEdit();
    if (this.fillG) this.endFill(true);
    if (t !== 'fill' && this.lassoDraft.length) {
      this.lassoDraft = [];
      this.requestRender();
    }
    if (t !== 'brush') this.smudging = false;
    if (t !== 'pen') this.exitPointEdit();
    this.tool = t;
    // Vector ink belongs to Line; the bucket always writes to Fill.
    if (t === 'pen') this.plane = 'line';
    else if (t === 'fill') this.plane = 'fill';
    this.onToolChange();
  }

  setPlane(p: Plane): void {
    if (this.arrangingAssets) this.setArrangeAssets(false);
    if (this.fillG) this.endFill(true);
    this.plane = p;
    // Choosing where to paint must not replace a brush, eraser or smudge tool.
    // Vector and bucket cannot paint on the opposite plane; use the raster brush there.
    if ((this.tool === 'pen' && p === 'fill') || (this.tool === 'fill' && p === 'line')) return this.setTool('brush');
    this.onToolChange();
  }

  togglePlane(): void {
    this.setPlane(this.plane === 'line' ? 'fill' : 'line');
  }

  fillOptionsChanged(): void {
    saveJSON(FILL_KEY, this.fillOptions);
  }

  // -------------------------------------------------------------------------------------------
  // Fill tool: tap or drag across areas, lasso around areas, or scrub up leftovers. The line art
  // is read once per drawing (a prepared map) and reused until the lines change.

  /** What the eraser does to vector lines on the Line plane: cut up to crossings, remove whole lines, or nothing. */
  vectorErase: VectorErase = ((m) => (m && m in VECTOR_ERASE_NAMES ? m : 'crossing'))(loadJSON<VectorErase>(VECTOR_ERASE_KEY));

  /** QuickShape: hold at the end of a brush or pen stroke to snap it to a line, arc, ellipse, rectangle or polygon. */
  quickShape = loadJSON<boolean>(QUICKSHAPE_KEY) ?? true;
  private shapeTimer = 0;
  /** The shape the current stroke snapped to (for a label while drawing), or null. */
  get snappedShape(): string | null {
    return this.live?.shape ? SHAPE_NAMES[this.live.shape.base.kind] : null;
  }

  setQuickShape(on: boolean): void {
    this.quickShape = on;
    saveJSON(QUICKSHAPE_KEY, on);
    this.onToolChange();
  }

  /** How long the pen must rest before QuickShape snaps (App settings → Drawing options). */
  quickShapeDelay: QuickShapeDelay = readQuickShapeDelay(loadJSON<unknown>(QUICKSHAPE_DELAY_KEY));

  setQuickShapeDelay(ms: QuickShapeDelay): void {
    this.quickShapeDelay = readQuickShapeDelay(ms);
    saveJSON(QUICKSHAPE_DELAY_KEY, this.quickShapeDelay);
  }

  /** (Re)start the hold timer while the pen moves; a resting pen snaps the stroke. */
  private armShape(e: PointerEvent): void {
    const live = this.live;
    if (!live || live.shape || !this.quickShape || live.record.tool === 'eraser') return;
    if (this.shapeTimer && Math.hypot(e.clientX - live.still.x, e.clientY - live.still.y) <= SHAPE_SLOP) return;
    live.still = { x: e.clientX, y: e.clientY };
    clearTimeout(this.shapeTimer);
    this.shapeTimer = window.setTimeout(() => {
      this.shapeTimer = 0;
      this.snapShape();
    }, this.quickShapeDelay);
  }

  private snapShape(): void {
    const live = this.live;
    if (!live || live.shape) return;
    const pts = [...live.record.points, live.lastRaw];
    const base = recognizeShape(pts);
    if (!base) return;
    // the shape keeps the pressure you drew with, start to end
    live.shape = { base, grab: live.lastRaw, now: live.lastRaw, constrain: false, profile: pressureProfile(base, pts), raw: pts.map((q) => ({ ...q })) };
    this.redrawShape();
  }

  /**
   * The last snapped shape while it can still be changed (Edit shape): the hand-drawn points, the
   * stroke it became and its undo step. Cleared by any other stroke or edit.
   */
  lastShape: { raw: StrokePoint[]; choice: ShapeChoice | 'stroke'; rec: StrokeRecord; drawing: Drawing; plane: Plane; canvas: HTMLCanvasElement; cmd: ReturnType<History['peekUndo']>; autoPaint?: AutoPaintStroke; clip: Uint8Array | null; shape: Shape | null; profile: number[] } | null = null;
  /** Main shows or hides the Edit shape button. */
  onShapeChange: () => void = () => {};

  /** Shape handles: drag the points of a snapped brush shape to reshape it (vector lines use their own points). */
  shapeHandlesOn = loadJSON<boolean>('2dope.shape.handles') ?? true;
  private shapeDrag: { id: number; handle: string; base: Shape; off: { x: number; y: number }; start: { x: number; y: number }; moved: boolean; pending: Shape | null; raf: number; perfect: boolean; at: { x: number; y: number } } | null = null;

  setShapeHandles(on: boolean): void {
    this.shapeHandlesOn = on;
    saveJSON('2dope.shape.handles', on);
    this.onToolChange();
    this.requestRender();
  }

  /** The handles to show right now, or null. */
  private activeHandles(): { shape: Shape; handles: ShapeHandle[] } | null {
    const s = this.lastShape;
    if (!this.shapeHandlesOn || !s?.shape || s.rec.tool === 'pen' || s.choice === 'stroke' || this.tool !== 'brush') return null;
    if (!this.shapeEditable || this.ve || this.xf || this.playing || this.live || this.adjusting) return null;
    return { shape: s.shape, handles: shapeHandles(s.shape, 28 / this.view.zoom) };
  }

  /** A pointer-down on a handle starts reshaping; false when it missed them all. */
  private shapeHandleDown(e: PointerEvent): boolean {
    if (this.shapeDrag || (e.pointerType === 'touch' && this.touches.size > 1)) return false;
    const a = this.activeHandles();
    if (!a) return false;
    const p = this.toPoint(e, e.timeStamp);
    let best: ShapeHandle | null = null;
    let bd = (e.pointerType === 'touch' ? 36 : 24) / this.view.zoom;
    for (const h of a.handles) {
      const d = Math.hypot(h.x - p.x, h.y - p.y);
      if (d <= bd) { bd = d; best = h; }
    }
    if (!best) return false;
    this.shapeDrag = { id: e.pointerId, handle: best.id, base: a.shape, off: { x: best.x - p.x, y: best.y - p.y }, start: { x: p.x, y: p.y }, moved: false, pending: null, raf: 0, perfect: false, at: { x: p.x, y: p.y } };
    this.requestRender();
    return true;
  }

  private shapeDragMove(e: PointerEvent): void {
    const d = this.shapeDrag;
    if (!d) return;
    const p = this.toPoint(e, e.timeStamp);
    if (!d.moved && Math.hypot(p.x - d.start.x, p.y - d.start.y) < 3 / this.view.zoom) return;
    d.moved = true;
    d.at = { x: p.x, y: p.y };
    d.pending = moveHandle(d.base, d.handle, { x: p.x + d.off.x, y: p.y + d.off.y }, e.shiftKey || d.perfect);
    if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; this.applyShapeDrag(); });
  }

  /** Redraw the shape for the latest handle position (one undo step stays in place of the last). */
  private applyShapeDrag(): void {
    const d = this.shapeDrag;
    if (!d?.pending) return;
    const shape = d.pending;
    d.pending = null;
    const s = this.lastShape;
    if (!s || !this.shapeEditable || !this.residency.isReady(s.drawing)) return;
    if (s.autoPaint?.mask && !this.residency.isReady(s.autoPaint.mask)) return;
    this.replaceShape(s, this.shapeStrokePoints(shape, s.profile, s.raw[s.raw.length - 1]!), SHAPE_NAMES[shape.kind], shape.kind, shape, s.profile);
  }

  private shapeDragEnd(cancelled: boolean): void {
    const d = this.shapeDrag;
    if (!d) return;
    if (d.raf) { cancelAnimationFrame(d.raf); d.raf = 0; }
    if (cancelled) d.pending = d.moved ? d.base : null;
    this.applyShapeDrag();
    this.shapeDrag = null;
    this.requestRender();
  }

  private drawShapeHandles(g: CanvasRenderingContext2D): void {
    const a = this.activeHandles() ?? (this.shapeDrag && this.lastShape?.shape ? { shape: this.lastShape.shape, handles: shapeHandles(this.lastShape.shape, 28 / this.view.zoom) } : null);
    if (!a) return;
    const z = this.view.zoom;
    const by = new Map(a.handles.map((h) => [h.id, h]));
    g.save();
    g.lineWidth = 1.5 / z;
    g.strokeStyle = '#4aa3ff';
    if (a.shape.kind === 'rect' || a.shape.kind === 'ellipse') {
      // the box the handles sit on, and the stem to the turn handle
      const ring = ['-1,-1', '0,-1', '1,-1', '1,0', '1,1', '0,1', '-1,1', '-1,0'].map((k) => by.get(k)!);
      g.beginPath();
      ring.forEach((h, i) => (i ? g.lineTo(h.x, h.y) : g.moveTo(h.x, h.y)));
      g.closePath();
      g.stroke();
      const top = by.get('0,-1')!, rot = by.get('rot')!;
      g.beginPath();
      g.moveTo(top.x, top.y);
      g.lineTo(rot.x, rot.y);
      g.stroke();
    } else if (a.shape.kind === 'arc') {
      // the chord shows what stays put while the middle bends it
      g.beginPath();
      g.moveTo(by.get('start')!.x, by.get('start')!.y);
      g.lineTo(by.get('end')!.x, by.get('end')!.y);
      g.stroke();
    }
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const grow = coarse ? 1.35 : 1;
    // a dark halo under the blue line so the box and handles read on light and dark paint alike
    g.save();
    g.lineWidth = 4 / z;
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    for (const h of a.handles) {
      const r = (h.role === 'edge' ? 7 : 9) * grow / z;
      g.beginPath();
      if (h.role === 'edge') g.rect(h.x - r, h.y - r, r * 2, r * 2); else g.arc(h.x, h.y, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    for (const h of a.handles) {
      const live = this.shapeDrag?.handle === h.id;
      const r = ((h.role === 'edge' ? 7 : 9) * grow * (live ? 1.25 : 1)) / z;
      g.beginPath();
      if (h.role === 'edge') g.rect(h.x - r, h.y - r, r * 2, r * 2);
      else if (h.role === 'bend') { g.moveTo(h.x, h.y - r * 1.2); g.lineTo(h.x + r * 1.2, h.y); g.lineTo(h.x, h.y + r * 1.2); g.lineTo(h.x - r * 1.2, h.y); g.closePath(); }
      else g.arc(h.x, h.y, r, 0, Math.PI * 2);
      g.fillStyle = live || h.role === 'rotate' ? '#4aa3ff' : '#fff';
      g.fill();
      g.stroke();
    }
    g.restore();
  }

  /** Is the Edit shape menu still valid (nothing done since the snap)? */
  get shapeEditable(): boolean {
    const s = this.lastShape;
    return !!s && !this.live && this.history.peekUndo() === s.cmd && this.project.drawings.get(s.drawing.id) === s.drawing &&
      (this.editingMask ? this.maskDrawing : this.drawing) === s.drawing && (this.editingMask ? 'line' : this.plane) === s.plane;
  }

  /**
   * Edit shape: replace the last snapped shape with the stroke fitted as another shape (or the
   * hand-drawn line itself). The pressure you drew with is kept. One undo step replaces another.
   */
  swapShape(choice: ShapeChoice | 'stroke'): void {
    const s = this.lastShape;
    if (!s || !this.shapeEditable || !this.residency.isReady(s.drawing)) {
      this.lastShape = null;
      this.onShapeChange();
      return;
    }
    if (choice === s.choice) return;
    if (s.autoPaint?.mask && !this.residency.isReady(s.autoPaint.mask)) {
      void this.residency.ensure(s.autoPaint.mask); this.onNotice?.('Loading the layer mask. Try Edit shape again in a moment.'); return;
    }
    let pts: StrokePoint[];
    let shape: Shape | null = null;
    let profile = s.profile;
    if (choice === 'stroke') pts = s.raw.map((q) => ({ ...q }));
    else {
      const fitted = fitAs(choice, s.raw);
      if (!fitted) {
        this.onNotice?.(`This stroke cannot make a ${(SHAPE_CHOICES.find((c) => c.id === choice)?.label ?? choice).replace(/^\S+\s/, '').toLowerCase()}.`);
        return;
      }
      shape = fitted;
      profile = pressureProfile(fitted, s.raw);
      pts = this.shapeStrokePoints(fitted, profile, s.raw[s.raw.length - 1]!);
    }
    const label = choice === 'stroke' ? 'Keep my stroke' : (SHAPE_CHOICES.find((c) => c.id === choice)?.label ?? choice).replace(/^\S+\s/, '');
    this.replaceShape(s, pts, label, choice, shape, profile);
  }

  /** The stroke points of a shape: its outline carrying the pressure profile and the last tilt. */
  private shapeStrokePoints(shape: Shape, profile: number[], last: StrokePoint): StrokePoint[] {
    const outline = shapeOutline(shape, Math.max(1, 2 / this.view.zoom));
    const n = Math.max(1, outline.length - 1);
    return outline.map((q, i) => ({ x: q.x, y: q.y, pressure: sampleProfile(profile, i / n), tiltX: last.tiltX, tiltY: last.tiltY, t: i }));
  }

  /**
   * Swap the snapped shape's stroke for `pts` as one undo step in place of the old one (used by
   * Edit shape and by dragging a shape handle). False when nothing changed.
   */
  private replaceShape(s: NonNullable<App['lastShape']>, pts: StrokePoint[], label: string, choice: ShapeChoice | 'stroke', shape: Shape | null, profile: number[]): boolean {
    const rec: StrokeRecord = { ...s.rec, id: newStrokeId(), points: pts };
    // a vector replacement stays inside the selection the shape was drawn in (its copies too)
    const strokes = rec.tool === 'pen' ? this.clipToSelection([rec, ...this.symmetryVectors(rec)], s.clip) : [];
    if (rec.tool === 'pen' && !strokes.length) {
      this.onNotice?.('That shape would be outside the selection.');
      return false;
    }
    // take the old shape away, then commit the new one
    this.history.undo();
    const d = s.drawing;
    const oldVectors = d.vectors;
    if (rec.tool === 'pen') {
      const ids = new Set(strokes.map((v) => v.id));
      d.vectors = [...d.vectors, ...strokes];
      this.recordInk(
        {
          label: `Vector ${label.toLowerCase()}`,
          drawings: [d],
          do: () => {
            d.vectors = [...d.vectors, ...strokes];
            this.touch(d);
          },
          undo: () => {
            d.vectors = d.vectors.filter((v) => !ids.has(v.id));
            this.touch(d);
          },
        },
        d, s.autoPaint, oldVectors,
      );
    } else {
      this.raster.bind(s.canvas);
      // the replacement stays inside the selection the shape was drawn in
      this.raster.begin(rec, s.clip);
      const walker = new DabWalker(rec.brush, rec.seed);
      for (const q of pts) this.raster.addDabs(walker.push(q));
      const c = this.raster.commit(false);
      if (c) {
        const canvas = s.canvas;
        this.recordInk({
          label,
          drawings: [d],
          do: () => {
            putPixels(canvas, c.rect, c.after);
            this.touch(d);
          },
          undo: () => {
            putPixels(canvas, c.rect, c.before);
            this.touch(d);
          },
        }, d, s.autoPaint, oldVectors, c);
      }
    }
    s.rec = rec;
    s.choice = choice;
    s.shape = shape;
    s.profile = profile;
    s.cmd = this.history.peekUndo();
    this.residency.updateThumb(d);
    this.requestRender();
    this.onShapeChange();
    // a new shape is a new line: keep editing its points instead of dropping out
    if (rec.tool === 'pen' && (this.ve || this.pointsAfterHold)) {
      this.ve = null;
      this.enterPointEdit(strokes.find((v) => v.id === rec.id || v.id.startsWith(`${rec.id}~`))?.id ?? strokes[0]!.id);
    }
    return true;
  }

  /** Re-render the snapped stroke for the current pen position (resize/turn) and constrain state. */
  private redrawShape(shift = false): void {
    const live = this.live;
    const sh = live?.shape;
    if (!live || !sh) return;
    // perfect first (circle, square, regular polygon), then drag the second point; lines snap their angle last
    const perfect = sh.constrain || shift;
    let s = editShape(perfect ? constrainShape(sh.base) : sh.base, sh.grab, sh.now, perfect);
    if (perfect && (s.kind === 'line' || s.kind === 'polyline')) s = constrainShape(s);
    sh.final = s;
    const last = live.lastRaw;
    const outline = shapeOutline(s, Math.max(1, 2 / this.view.zoom));
    const rec = live.record;
    const n = Math.max(1, outline.length - 1);
    rec.points = outline.map((q, i) => ({ x: q.x, y: q.y, pressure: sampleProfile(sh.profile, i / n), tiltX: last.tiltX, tiltY: last.tiltY, t: i }));
    live.predicted = [];
    if (rec.tool !== 'pen') {
      this.raster.begin(rec);
      live.walker = new DabWalker(rec.brush, rec.seed);
      for (const q of rec.points) this.raster.addDabs(live.walker.push(q));
    }
    this.requestRender();
  }

  /** Make every vector line on this drawing thicker or thinner (×k), one undo step. */
  scaleVectorWidth(k: number): void {
    const d = this.drawing;
    if (this.live || !d.vectors.length || !Number.isFinite(k) || k <= 0) return;
    const before = d.vectors;
    const after = before.map((v) => ({ ...v, brush: { ...v.brush, size: Math.max(0.5, Math.min(400, v.brush.size * k)) } }));
    this.history.push(
      {
        label: k > 1 ? 'Thicker vector lines' : 'Thinner vector lines',
        drawings: [d],
        do: () => {
          d.vectors = after;
          this.touch(d);
          this.residency.updateThumb(d);
        },
        undo: () => {
          d.vectors = before;
          this.touch(d);
          this.residency.updateThumb(d);
        },
      },
      false,
    );
  }

  setVectorErase(m: VectorErase): void {
    if (!(m in VECTOR_ERASE_NAMES)) m = 'crossing';
    this.vectorErase = m;
    saveJSON(VECTOR_ERASE_KEY, m);
    this.onToolChange();
  }

  /** Region fill, lasso selection, or leftover cleanup. */
  fillMode: FillMode = loadJSON<FillMode>(FILL_MODE_KEY) ?? 'tap';
  /** Temporary spatial selection, independent of the timeline's exposure selection. */
  /** `exact`: the mask is the selection (Automatic, combined, Select contents); the points are only its box. */
  private spatial: SpatialSel | null = null;
  private lassoDraft: [number, number][] = [];
  /** A Select press inside the selection became a move: it applies on lift (one Undo step). */
  private quickMove: { x: number; y: number } | null = null;

  get spatialSelection(): Area | null {
    const s = this.spatial;
    if (!s) return null;
    if (s.project !== this.project || s.comp !== this.project.comp.id || s.layer !== this.project.activeLayer || s.frame !== this.frame || s.drawing !== this.drawing || this.blankPage) {
      this.spatial = null;
      this.cancelTransform();
      return null;
    }
    return s.area;
  }

  /** Is this page point inside the current selection? */
  insideSelection(x: number, y: number): boolean {
    const a = this.spatialSelection, ix = Math.floor(x), iy = Math.floor(y);
    if (!a || ix < a.x0 || iy < a.y0 || ix > a.x1 || iy > a.y1) return false;
    return !!a.mask[iy * this.docW + ix];
  }

  clearSpatialSelection(): void {
    if (this.fillG || this.fillBusy || this.wandG) return;
    // Reselect can bring it back while you stay on this drawing
    if (this.spatialSelection) this.lastSpatial = this.spatial;
    this.lassoDraft = [];
    this.spatial = null;
    this.requestRender();
    this.onToolChange();
  }

  /** The selection Deselect last dropped, for Reselect (only on the drawing and frame it belongs to). */
  private lastSpatial: SpatialSel | null = null;

  /** Is there a dropped selection that belongs here, and nothing selected now? */
  get canReselect(): boolean {
    const s = this.lastSpatial;
    return !!s && !this.spatialSelection && s.project === this.project && s.comp === this.project.comp.id && s.layer === this.project.activeLayer && s.frame === this.frame && s.drawing === this.drawing && !this.blankPage;
  }

  /** How soft the selection's edge is now (page px; 0 = hard). */
  get selectionFeather(): number { return this.spatialSelection ? this.spatial?.feather ?? 0 : 0; }

  /** Feather: soften the selection's edge by `px` (0 hardens it again). Fill, Delete, Copy, Cut
   *  and moving it then fade at the edge. Opens its slider through `openFeather`. */
  featherSelection(px: number): void {
    const s = this.spatial;
    if (!s || !this.spatialSelection || this.xf || this.strokeActive) return;
    const base = s.base ?? s.area;
    const area = featherArea(base, px, this.docW, this.docH);
    s.area = area; s.exact = true;
    if (area === base) { delete s.base; delete s.feather; } else { s.base = base; s.feather = Math.round(px); }
    this.requestRender();
    this.onToolChange();
  }
  openFeather: (() => void) | null = null;

  /** The selection kept by Save selection: one per project, loadable on any drawing. It is saved
   * with the project (`project.savedSelection`); this is the decoded copy. */
  private savedSel: { project: Project; from?: SavedSelection; area: Area; base?: Area; feather?: number; points: [number, number][] } | null = null;
  private savedSelection(): App['savedSel'] {
    const p = this.project, k = this.savedSel;
    if (k && k.project === p && (!p.savedSelection || k.from === p.savedSelection)) return k;
    const f = p.savedSelection, base = f && decodeSelection(f, this.docW, this.docH);
    if (!f || !base) return k && k.project === p ? k : null;
    const area = f.feather ? featherArea(base, f.feather, this.docW, this.docH) : base;
    return this.savedSel = { project: p, from: f, area, ...(f.feather ? { base, feather: f.feather } : {}), points: f.points.map(q => [q[0], q[1]]) };
  }
  get canLoadSelection(): boolean { return !!this.savedSelection() && !this.blankPage && !this.xf; }
  saveSelection(): void {
    const s = this.spatial;
    if (!s || !this.spatialSelection) return;
    const points = s.points.map(p => [p[0], p[1]] as [number, number]);
    const from = encodeSelection(s.base ?? s.area, this.docW, s.feather ?? 0, points) ?? undefined;
    this.project.savedSelection = from;
    this.savedSel = { project: this.project, from, area: s.area, base: s.base, feather: s.feather, points };
    this.onNotice?.(from ? 'Selection saved with the project. Load it on any drawing (Select · More · Load selection).'
      : 'Selection saved until you close the project (it is too detailed to keep in the file). Load it on any drawing (Select · More · Load selection).');
    this.onDocChanged();
    this.onToolChange();
  }
  /** Load the saved selection on this drawing (to edit the same region on another frame). */
  loadSelection(): void {
    const k = this.savedSelection();
    if (!k || !this.canLoadSelection || this.strokeActive) return;
    if (this.spatialSelection) this.lastSpatial = this.spatial;
    this.spatial = { project: this.project, comp: this.project.comp.id, layer: this.project.activeLayer, drawing: this.drawing, frame: this.frame,
      area: k.area, points: k.points.map(p => [p[0], p[1]]), exact: true, ...(k.base ? { base: k.base, feather: k.feather } : {}) };
    if (this.tool !== 'fill' || this.fillMode !== 'lasso') { this.setTool('fill'); this.setFillMode('lasso'); }
    this.requestRender();
    this.onToolChange();
  }

  /** Bring back the selection Deselect dropped. */
  reselect(): void {
    if (!this.canReselect || this.strokeActive) return;
    this.spatial = this.lastSpatial;
    this.lastSpatial = null;
    this.requestRender();
    this.onToolChange();
  }

  /** Vector point editing: one vector line of this drawing, its anchor points draggable, its width adjustable. */
  private ve: {
    d: Drawing; id: string; sel: number | null;
    /** Chosen sections (span k runs from anchor k to anchor k + 1), for section thickness. */
    sections: Set<number>;
    /** Dragging one of a curved point's Bezier handles. */
    hdrag: { id: number; k: number; which: 'in' | 'out'; anchors: number[]; base: StrokeRecord; before: StrokeRecord[]; h: Handles } | null;
    drag: {
      id: number; k: number; x: number; y: number; anchors: number[]; base: StrokeRecord; before: StrokeRecord[]; moved: boolean; timer: number;
      /** Points of this drawing's vector lines a dragged point can snap onto. */
      cands: SnapPoint[]; snapped: SnapPoint | null;
    } | null;
  } | null = null;
  /** Straight or curved, per line and anchor point index (unset = the default below). */
  private pointModes = new Map<string, Map<number, PointMode>>();
  /** Bezier handles a curved point was given (unset = as drawn). */
  private pointHandles = new Map<string, Map<number, Handles>>();
  /** A line's anchors, found once and kept while its point count stays the same, so editing never adds or drops points. */
  private anchorCache = new Map<string, { n: number; anchors: number[] }>();

  private anchorsFor(rec: StrokeRecord): number[] {
    if(rec.controls) return rec.controls.anchors;
    const c = this.anchorCache.get(rec.id);
    if (c && c.n === rec.points.length) return c.anchors;
    const anchors = anchorsOf(rec.points);
    this.anchorCache.set(rec.id, { n: rec.points.length, anchors });
    return anchors;
  }

  /** Handles of anchor k: the ones set, or the line as drawn; a straight point has none. */
  private handlesOf(rec: StrokeRecord, anchors: number[], k: number): Handles {
    const pi = anchors[k]!;
    if (this.modeOf(rec.id, pi) === 'straight') return { inx: 0, iny: 0, outx: 0, outy: 0 };
    return this.pointHandles.get(rec.id)?.get(pi) ?? rec.controls?.handles[pi] ?? defaultHandles(rec.points, anchors, k);
  }
  /** New points start straight (sharp corners) instead of curved. */
  straightDefault = loadJSON<boolean>('2dope.points.straight') ?? false;
  /** Dragged points snap onto other points of this drawing's vector lines. */
  snapPoints = loadJSON<boolean>('2dope.points.snap') ?? true;
  /** Dropping a line's end onto another line's end joins them into one line. */
  mergeOnSnap = loadJSON<boolean>('2dope.points.merge') ?? true;

  setSnapPoints(on: boolean): void {
    this.snapPoints = on;
    saveJSON('2dope.points.snap', on);
    this.onToolChange();
  }

  setMergeOnSnap(on: boolean): void {
    this.mergeOnSnap = on;
    saveJSON('2dope.points.merge', on);
    this.onToolChange();
  }

  /** Show a vector line's points right after a hold snaps it (QuickShape). */
  pointsAfterHold = loadJSON<boolean>('2dope.points.afterHold') ?? true;

  setStraightDefault(on: boolean): void {
    this.straightDefault = on;
    saveJSON('2dope.points.straight', on);
    this.onToolChange();
  }

  setPointsAfterHold(on: boolean): void {
    this.pointsAfterHold = on;
    saveJSON('2dope.points.afterHold', on);
    this.onToolChange();
  }

  private modeOf(id: string, pointIndex: number): PointMode {
    const rec=this.ve?.d.vectors.find(v=>v.id===id);
    return this.pointModes.get(id)?.get(pointIndex) ?? rec?.controls?.modes[pointIndex] ?? (this.straightDefault ? 'straight' : 'curve');
  }

  /** The chosen point's mode (the last one touched), or null when none is chosen. */
  get pointSelMode(): PointMode | null {
    const ve = this.ve;
    return ve && ve.sel !== null ? this.modeOf(ve.id, ve.sel) : null;
  }

  /** Switch a point between straight and curved (hold it, or use the chip). */
  togglePoint(pointIndex = this.ve?.sel ?? -1): void {
    const ve = this.ve;
    const rec = this.pointStroke;
    if (!ve || !rec) return;
    const anchors = this.anchorsFor(rec);
    const k = anchors.indexOf(pointIndex);
    if (k < 0) return;
    const mode: PointMode = this.modeOf(rec.id, pointIndex) === 'straight' ? 'curve' : 'straight';
    const before = ve.d.vectors;
    let modes = this.pointModes.get(rec.id);
    if (!modes) this.pointModes.set(rec.id, (modes = new Map()));
    modes.set(pointIndex, mode);
    ve.sel = pointIndex;
    this.replaceStroke({ ...rec, points: setPointMode(rec.points, anchors, k, mode) });
    this.pushVectors(mode === 'straight' ? 'Straight point' : 'Curved point', ve.d, before);
    this.onToolChange();
  }

  /** Every point of the line straight: a clean polyline through its corners. */
  straightenAllPoints(): void {
    const ve = this.ve;
    const rec = this.pointStroke;
    if (!ve || !rec) return;
    const anchors = this.anchorsFor(rec);
    const before = ve.d.vectors;
    this.pointModes.set(rec.id, new Map(anchors.map((i) => [i, 'straight' as PointMode])));
    this.pointHandles.delete(rec.id);
    this.replaceStroke({ ...rec, points: allStraight(rec.points, anchors) });
    this.pushVectors('Straight lines', ve.d, before);
    this.onToolChange();
  }
  /**
   * Simplify (fewer points) or Smooth (less wobble) the line being edited, within a tolerance that
   * follows its weight. Endpoints and the width profile stay; its authored handles start over.
   */
  simplifyLine(smooth = false): void {
    const ve = this.ve;
    const rec = this.pointStroke;
    if (!ve || !rec || rec.points.length < 3) return;
    const tol = Math.max(1, Math.min(6, rec.brush.size * 0.15));
    const points = smooth ? smoothPoints(rec.points, tol) : simplifyPoints(rec.points, tol, rec.style ? undefined : vectorWidths(rec, strokeLength(rec.points)));
    if (!smooth && points.length === rec.points.length) { this.onNotice?.('This line is already as simple as it gets at this tolerance.'); return; }
    const before = ve.d.vectors;
    this.pointModes.delete(rec.id);
    this.pointHandles.delete(rec.id);
    this.anchorCache.delete(rec.id);
    ve.sel = null;
    ve.sections.clear();
    this.replaceStroke({ ...rec, controls: undefined, points });
    this.pushVectors(smooth ? 'Smooth line' : 'Simplify line', ve.d, before);
    this.onToolChange();
  }

  /** This drawing's vector lines as an SVG file (centrelines with their colour and width). */
  /** Draw behind: brush strokes go under what is already on this plane. For this session. */
  drawBehind = false;
  setDrawBehind(on: boolean): void {
    this.drawBehind = on; this.raster.behind = on;
    this.onNotice?.(on ? 'Draw behind is on: the brush paints under what is already there.' : 'Draw behind is off.');
    this.onToolChange();
  }

  /** A colour that brush and eraser strokes leave alone (null = none). For this session. */
  protectColor: string | null = null;
  setProtectColor(hex: string | null): void {
    const rgb = hex ? hexToRgb(hex) : null;
    this.protectColor = rgb ? rgbHex(rgb) : null; this.raster.protect = rgb;
    this.onNotice?.(rgb ? `Protecting ${this.protectColor}: strokes paint and erase around it.` : 'No colour is protected.');
    this.onToolChange();
  }

  /** Opens the Recolour dialog (set by the UI). */
  openRecolour: (() => void) | null = null;

  /**
   * Change one colour to another in this drawing, or in every drawing on this layer: Line and
   * Colour pixels (shading within the tolerance follows) and vector line colours. One Undo step.
   * Resolves to the number of drawings changed.
   */
  async recolour(fromHex: string, toHex: string, tol: number, scope: 'drawing' | 'layer'): Promise<number> {
    const from = hexToRgb(fromHex), to = hexToRgb(toHex);
    if (!from || !to || this.strokeActive || this.project.layer.locked) return 0;
    if (this.playing) this.togglePlay();
    const p = this.project;
    const ids = scope === 'drawing' ? [this.drawing.id] : [...new Set(p.layer.exposures.map((e) => e.drawing))];
    const ds = ids.map((id) => p.drawings.get(id)).filter((d): d is Drawing => !!d);
    await Promise.all(ds.map((d) => this.residency.pin(d)));
    try {
      const pixels: { d: Drawing; canvas: HTMLCanvasElement; c: PixelChange }[] = [], vectors: { d: Drawing; before: StrokeRecord[]; after: StrokeRecord[] }[] = [];
      for (const d of ds) {
        for (const canvas of [d.line, d.fill].filter((c): c is HTMLCanvasElement => !!c)) {
          const g = canvas.getContext('2d')!, img = g.getImageData(0, 0, canvas.width, canvas.height);
          const c = recolourPixels(img.data, from, to, tol);
          if (c) { g.putImageData(img, 0, 0); pixels.push({ d, canvas, c }); }
        }
        let changed = false;
        const after = d.vectors.map((v) => {
          const rgb = v.shape ? null : hexToRgb(v.color);
          if (!rgb || !near(rgb[0], rgb[1], rgb[2], from, tol)) return v;
          changed = true; return { ...v, color: rgbHex(shiftColour(rgb, from, to)) };
        });
        if (changed) { vectors.push({ d, before: d.vectors, after }); d.vectors = after; }
      }
      const touched = [...new Set([...pixels.map((x) => x.d), ...vectors.map((x) => x.d)])];
      if (!touched.length) { this.onNotice?.(`No ${fromHex} found${scope === 'layer' ? ' on this layer' : ' in this drawing'}. Try a higher tolerance.`); return 0; }
      const apply = (which: 'old' | 'next') => {
        for (const x of pixels) { const g = x.canvas.getContext('2d')!, img = g.getImageData(0, 0, x.canvas.width, x.canvas.height); applyChange(img.data, x.c, which); g.putImageData(img, 0, 0); }
        for (const x of vectors) x.d.vectors = which === 'old' ? x.before : x.after;
        for (const d of touched) { this.touch(d); this.residency.updateThumb(d); }
        this.onDocChanged(); this.requestRender();
      };
      for (const d of touched) { this.touch(d); this.residency.updateThumb(d); }
      this.history.push({ label: 'Recolour', drawings: touched, do: () => apply('next'), undo: () => apply('old') });
      this.onDocChanged(); this.requestRender();
      this.onNotice?.(`Recoloured ${fromHex} to ${toHex} in ${touched.length} drawing${touched.length === 1 ? '' : 's'}.`);
      return touched.length;
    } finally {
      for (const d of ds) this.residency.unpin(d);
    }
  }

  /** Save the shot's exposure sheet as a printable PDF (frames down, drawing layers across). */
  async exportXSheetPdf(): Promise<void> {
    const { xsheetData, xsheetPdf } = await import('./io/xsheetpdf');
    const p = this.project, frames = Math.max(1, this.compEnd);
    const title = p.comp.name && p.comp.name !== 'Untitled' ? p.comp.name : p.name || 'Exposure sheet';
    const { pdf, pages } = xsheetPdf(xsheetData(p.comp, (id) => p.drawings.get(id)?.num, frames, title));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([pdf as BlobPart], { type: 'application/pdf' }));
    a.download = `${title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'x-sheet'}-xsheet.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    this.onNotice?.(`X-sheet saved: ${frames} frames on ${pages} page${pages === 1 ? '' : 's'}.`);
  }

  exportVectorSvg(): void {
    const lines = this.drawing.vectors.filter((v) => v.tool === 'pen');
    if (!lines.length) { this.onNotice?.('This drawing has no vector lines to export.'); return; }
    const title = `${this.project.layer.name} · frame ${this.frame + 1}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([vectorsToSvg(lines, this.docW, this.docH, title)], { type: 'image/svg+xml' }));
    a.download = `${title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'vector-lines'}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    this.onNotice?.(`${lines.length} vector line${lines.length === 1 ? '' : 's'} exported as SVG. Brush styles and the width profile's shape are not part of plain SVG; each line keeps its average width.`);
  }

  private wBase: { before: StrokeRecord[]; rec: StrokeRecord } | null = null;

  get pointEditing(): boolean {
    this.veValid();
    return this.ve !== null;
  }

  /** The line being edited, if any. */
  get pointStroke(): StrokeRecord | null {
    const ve = this.ve;
    return ve ? ve.d.vectors.find((v) => v.id === ve.id) ?? null : null;
  }

  private veValid(): void {
    const ve = this.ve;
    if (ve && (ve.d !== this.drawing || this.blankPage || !ve.d.vectors.some((v) => v.id === ve.id))) {
      this.ve = null;
      this.wBase = null;
    }
  }

  /** Edit the points of a vector line on this drawing (the given one, or the last drawn). */
  enterPointEdit(strokeId?: string): boolean {
    if (this.titlePaintBlocked()) return false;
    if (this.live || this.xf || this.playing) return false;
    if (this.project.layer.locked) { this.onNotice?.(`“${this.project.layer.name}” is locked. Unlock it in Layers to edit its points.`); return false; }
    const d = this.drawing;
    if (!this.residency.isReady(d)) { this.onNotice?.('This drawing is still loading. Try again in a moment.'); return false; }
    const pens = d.vectors.filter((v) => v.tool === 'pen');
    const rec = (strokeId ? pens.find((v) => v.id === strokeId) : null) ?? pens[pens.length - 1];
    if (!rec) {
      this.onNotice?.('Draw a line with the Vector pen first, then edit its points.');
      return false;
    }
    if (rec.shape) {
      this.openVectorObjects?.(rec.id);
      return !!this.openVectorObjects;
    }
    this.ve = { d, id: rec.id, sel: null, drag: null, sections: new Set(), hdrag: null };
    this.requestRender();
    this.onToolChange();
    return true;
  }

  exitPointEdit(): void {
    if (!this.ve) return;
    this.commitPointWidth();
    // a point or handle still being dragged keeps where it is, as one undo step like letting go (no snap join)
    const ve = this.ve, vd = ve.drag, hd = ve.hdrag;
    if (vd) { clearTimeout(vd.timer); if (vd.moved) this.pushVectors('Move point', ve.d, vd.before); }
    if (hd) {
      let m = this.pointHandles.get(hd.base.id);
      if (!m) this.pointHandles.set(hd.base.id, (m = new Map()));
      m.set(hd.anchors[hd.k]!, hd.h);
      this.pushVectors('Curve handle', ve.d, hd.before);
    }
    this.ve = null;
    this.requestRender();
    this.onToolChange();
  }

  private replaceStroke(rec: StrokeRecord): void {
    const ve = this.ve;
    if (!ve) return;
    ve.d.vectors = ve.d.vectors.map((v) => (v.id === rec.id ? rec : v));
    this.touch(ve.d);
    this.requestRender();
  }

  commitVectorObjects(d: Drawing, rev: number, expected: string, next: StrokeRecord[]): boolean {
    if (this.drawing !== d || d.rev !== rev || JSON.stringify(d.vectors) !== expected || this.project.layer.locked || this.live || this.xf || this.playing) throw new Error('The drawing changed. Reopen Vector objects.');
    if (JSON.stringify(next) === expected) return true;
    const before = d.vectors; d.vectors = structuredClone(next); this.touch(d); this.requestRender();
    return this.pushVectors('Edit vector objects', d, before);
  }

  private pushVectors(label: string, d: Drawing, before: StrokeRecord[]): boolean {
    if (d.vectors === before) return false;
    const after = d.vectors.map(v=>{
      if(before.includes(v) || v.shape)return v;
      const anchors=this.anchorsFor(v);
      return {...v,controls:{anchors:[...anchors],modes:Object.fromEntries(anchors.map(i=>[i,this.modeOf(v.id,i)])),handles:Object.fromEntries(anchors.map((i,k)=>[i,{...this.handlesOf(v,anchors,k)}]))}};
    });
    try {assertVectorBudget([...this.project.drawings.values()].flatMap(drawing=>drawing===d?after:drawing.vectors));}
    catch(e){d.vectors=before;this.pointModes.clear();this.pointHandles.clear();this.anchorCache.clear();this.touch(d);this.requestRender();this.onNotice?.((e as Error).message);return false;}
    d.vectors=after;
    const sync=()=>{this.pointModes.clear();this.pointHandles.clear();this.anchorCache.clear();this.touch(d);this.requestRender();this.onToolChange();this.onDocChanged();};
    this.history.push({
      label,
      drawings: [d],
      do: () => { d.vectors = after; sync(); },
      undo: () => { d.vectors = before; sync(); },
    });
    this.residency.updateThumb(d);
    this.onDocChanged();
    return true;
  }

  /** Width changes the whole line, or only around the chosen point. Remembered per device. */
  pointWidthScope: 'all' | 'point' | 'section' = ((v) => (v === 'point' || v === 'section' ? v : 'all'))(loadJSON<string>('2dope.points.widthScope'));

  setPointWidthScope(s: 'all' | 'point' | 'section'): void {
    this.pointWidthScope = s;
    saveJSON('2dope.points.widthScope', s);
    this.onToolChange();
  }

  /** Changes when the chosen point or sections change (not while a width is being pulled). */
  get pointChoiceSig(): string {
    const ve = this.ve;
    return ve ? `${ve.sel}|${[...ve.sections].join(',')}` : '';
  }

  /** What the width readout shows: the line's size, or the chosen point's multiplier. */
  get pointWidthLabel(): string {
    const rec = this.pointStroke;
    if (!rec) return '';
    const sel = this.ve?.sel ?? null;
    if (this.pointWidthScope === 'section') {
      const n = this.ve?.sections.size ?? 0;
      return n ? `${n} section${n === 1 ? '' : 's'}` : 'tap the line';
    }
    if (this.pointWidthScope === 'point') return sel === null ? 'tap a point' : `\u00d7${(Math.round((rec.points[sel]?.w ?? 1) * 100) / 100).toString()}`;
    return `${Math.round(rec.brush.size * 10) / 10} px`;
  }

  /** Thickness, live (from the meter): `f` times the width the gesture started with. */
  setPointWidthLive(f: number): void {
    const rec = this.pointStroke;
    const ve = this.ve;
    if (!rec || !ve) return;
    const sel = ve.sel;
    if (!this.pointWidthReady(false)) return;
    if (!this.wBase) this.wBase = { before: ve.d.vectors, rec };
    const b = this.wBase.rec;
    if (this.pointWidthScope === 'point' && sel !== null) {
      const anchors = this.anchorsFor(b);
      const k = anchors.indexOf(sel);
      if (k >= 0) this.replaceStroke({ ...b, points: scaleWidthAt(b.points, anchors, k, f) });
    } else if (this.pointWidthScope === 'section') {
      this.replaceStroke({ ...b, points: scaleSections(b.points, this.anchorsFor(b), [...ve.sections], f) });
    } else this.replaceStroke({ ...b, brush: { ...b.brush, size: Math.max(0.5, Math.min(400, b.brush.size * f)) } });
    this.onToolChange();
  }

  /** Is there something to make thicker or thinner? `tell` explains what to tap (once per gesture). */
  pointWidthReady(tell = true): boolean {
    const ve = this.ve;
    if (!ve || !this.pointStroke) return false;
    if (this.pointWidthScope === 'point' && ve.sel === null) {
      if (tell) this.onNotice?.('Tap a point first, then make it thicker or thinner.');
      return false;
    }
    if (this.pointWidthScope === 'section' && !ve.sections.size) {
      if (tell) this.onNotice?.('Tap the line between two points to choose a section (tap more for several).');
      return false;
    }
    return true;
  }

  commitPointWidth(): void {
    const w = this.wBase;
    const ve = this.ve;
    this.wBase = null;
    if (w && ve) this.pushVectors(this.pointWidthScope === 'point' ? 'Point width' : this.pointWidthScope === 'section' ? 'Section width' : 'Line width', ve.d, w.before);
  }

  /** One step thinner or thicker. */
  nudgePointWidth(f: number): void {
    if (!this.pointWidthReady()) return;
    this.setPointWidthLive(f);
    this.commitPointWidth();
  }

  private drawPointEdit(g: CanvasRenderingContext2D): void {
    this.veValid();
    const rec = this.pointStroke;
    if (!rec || !rec.points.length) return;
    const z = this.view.zoom;
    const anchors = this.ve?.drag?.anchors ?? this.anchorsFor(rec);
    g.save();
    g.lineWidth = 1.5 / z;
    g.strokeStyle = '#4aa3ff';
    g.beginPath();
    rec.points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.stroke();
    // chosen sections glow
    const ve = this.ve;
    if (ve?.sections.size) {
      g.save();
      g.lineWidth = 10 / z;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(255, 210, 74, 0.55)';
      for (const k of ve.sections) {
        const a0 = anchors[k], a1 = anchors[k + 1];
        if (a0 === undefined || a1 === undefined) continue;
        g.beginPath();
        for (let i = a0; i <= a1; i++) (i === a0 ? g.moveTo : g.lineTo).call(g, rec.points[i]!.x, rec.points[i]!.y);
        g.stroke();
      }
      g.restore();
    }
    // a chosen curved point shows its Bezier handles
    const sk = ve && ve.sel !== null ? anchors.indexOf(ve.sel) : -1;
    if (ve && sk >= 0 && this.modeOf(rec.id, ve.sel!) === 'curve') {
      const a = rec.points[ve.sel!]!;
      const h = ve.hdrag?.h ?? this.handlesOf(rec, anchors, sk);
      for (const w of ['in', 'out'] as const) {
        if ((w === 'in' && sk === 0) || (w === 'out' && sk === anchors.length - 1)) continue;
        const hx = a.x + (w === 'in' ? h.inx : h.outx), hy = a.y + (w === 'in' ? h.iny : h.outy);
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(hx, hy);
        g.stroke();
        g.beginPath();
        g.arc(hx, hy, 7 / z, 0, Math.PI * 2);
        g.fillStyle = '#4aa3ff';
        g.fill();
      }
    }
    anchors.forEach((i, k) => {
      const p = rec.points[i]!;
      g.beginPath();
      g.arc(p.x, p.y, 9 / z, 0, Math.PI * 2);
      const straight = this.modeOf(rec.id, i) === 'straight';
      g.fillStyle = this.ve?.drag?.k === k || this.ve?.sel === i ? '#4aa3ff' : '#fff';
      if (straight) {
        // straight points are squares, curved ones circles
        g.beginPath();
        const h = 8 / z;
        g.rect(p.x - h, p.y - h, h * 2, h * 2);
      }
      g.fill();
      g.stroke();
    });
    // the point it will snap onto
    const s = this.ve?.drag?.snapped;
    if (s) {
      g.beginPath();
      g.arc(s.x, s.y, 14 / z, 0, Math.PI * 2);
      g.lineWidth = 2.5 / z;
      g.strokeStyle = s.end && this.mergeOnSnap ? '#4ade80' : '#ffd24a';
      g.stroke();
    }
    g.restore();
  }

  private xf: TransformState | null = null;

  private transformPreview = 0;

  get transforming(): boolean {
    return this.xf !== null;
  }

  /** A drag inside the selection with Select is moving it (it applies on lift). */
  get quickMoving(): boolean {
    return this.quickMove !== null;
  }

  get transformParams(): XParams | null {
    return this.xf ? { ...this.xf.params } : null;
  }

  /** Smudge (with the Brush tool): strokes drag the paint under them along instead of adding paint. */
  smudging = false;
  /** How much paint each smudge dab carries, 0..1. */
  smudgeStrength = 0.7;
  private smudge: { id: number; d: Drawing; canvas: HTMLCanvasElement; before: ImageData; last: { x: number; y: number }; box: { x0: number; y0: number; x1: number; y1: number }; dab: HTMLCanvasElement; clip: HTMLCanvasElement | null } | null = null;
  /** The selection as an alpha canvas for Smudge, reused between strokes. */
  private smudgeClip: HTMLCanvasElement | null = null;

  setSmudging(on: boolean): void {
    if (on) this.lettering = false;
    if (on && this.xf) this.applyTransform();
    this.smudging = on;
    if (on && this.tool !== 'brush') this.setTool('brush');
    this.onToolChange();
  }

  private beginSmudge(e: PointerEvent): void {
    if (this.blankPage) return;
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    const canvas = planeCanvas(d, this.plane);
    const p = this.toPoint(e, e.timeStamp);
    const dab = this.smudge?.dab ?? document.createElement('canvas');
    // a selection is a stencil for smudging too (fixed at pen-down)
    const sel = this.spatialSelection;
    const clip = sel ? (this.smudgeClip = maskCanvas(sel.soft ?? sel.mask, this.docW, this.docH, this.smudgeClip ?? undefined)) : null;
    this.smudge = { id: e.pointerId, d, canvas, before: canvas.getContext('2d')!.getImageData(0, 0, this.docW, this.docH), last: { x: p.x, y: p.y }, box: { x0: p.x, y0: p.y, x1: p.x, y1: p.y }, dab, clip };
    this.onStrokeState(true);
  }

  /** One smudge dab: the paint under the last spot, carried (softly, round) to this spot. */
  private smudgeDab(x: number, y: number, pressure: number): void {
    const s = this.smudge!;
    const r = Math.max(2, (this.brush.size / 2) * (0.5 + 0.5 * pressure));
    const size = Math.ceil(r * 2);
    const dab = s.dab;
    if (dab.width !== size || dab.height !== size) { dab.width = size; dab.height = size; }
    const dg = dab.getContext('2d')!;
    dg.globalCompositeOperation = 'source-over';
    dg.clearRect(0, 0, size, size);
    dg.drawImage(s.canvas, s.last.x - r, s.last.y - r, size, size, 0, 0, size, size);
    // a soft round edge, so smudges blend in
    dg.globalCompositeOperation = 'destination-in';
    const grad = dg.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    dg.fillStyle = grad;
    dg.fillRect(0, 0, size, size);
    // clipped: whole-pixel placement, so the selection edge stays hard
    let dx = x - r, dy = y - r;
    if (s.clip) {
      dx = Math.round(dx);
      dy = Math.round(dy);
      dg.drawImage(s.clip, -dx, -dy);
    }
    const g = s.canvas.getContext('2d')!;
    g.globalAlpha = this.smudgeStrength;
    g.drawImage(dab, dx, dy);
    g.globalAlpha = 1;
    s.last = { x, y };
    s.box = { x0: Math.min(s.box.x0, x - r), y0: Math.min(s.box.y0, y - r), x1: Math.max(s.box.x1, x + r), y1: Math.max(s.box.y1, y + r) };
  }

  private moveSmudge(e: PointerEvent): void {
    const s = this.smudge;
    if (!s) return;
    const events = e.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) {
      const p = this.toPoint(ev, ev.timeStamp);
      const step = Math.max(1, this.brush.size / 8);
      const n = Math.max(1, Math.ceil(Math.hypot(p.x - s.last.x, p.y - s.last.y) / step));
      const from = { ...s.last };
      for (let k = 1; k <= n; k++) this.smudgeDab(from.x + ((p.x - from.x) * k) / n, from.y + ((p.y - from.y) * k) / n, p.pressure || 0.5);
    }
    this.touch(s.d);
    this.requestRender();
  }

  private endSmudge(cancel: boolean): void {
    const s = this.smudge;
    if (!s) return;
    this.smudge = null;
    this.onStrokeState(false);
    const g = s.canvas.getContext('2d')!;
    if (cancel) {
      g.putImageData(s.before, 0, 0);
      this.touch(s.d);
      this.requestRender();
      return;
    }
    const x = Math.max(0, Math.floor(s.box.x0)), y = Math.max(0, Math.floor(s.box.y0));
    const w = Math.min(this.docW, Math.ceil(s.box.x1)) - x, h = Math.min(this.docH, Math.ceil(s.box.y1)) - y;
    if (w <= 0 || h <= 0) return;
    const rect = { x, y, w, h };
    const before = new ImageData(w, h);
    for (let row = 0; row < h; row++) {
      const from = ((y + row) * this.docW + x) * 4;
      before.data.set(s.before.data.subarray(from, from + w * 4), row * w * 4);
    }
    const after = g.getImageData(x, y, w, h);
    // nothing moved (all of it outside the selection, or on empty paper): no undo step
    if (after.data.every((v, i) => v === before.data[i])) return;
    const d = s.d, canvas = s.canvas;
    this.history.push({
      label: 'Smudge',
      drawings: [d],
      do: () => { putPixels(canvas, rect, after); this.touch(d); },
      undo: () => { putPixels(canvas, rect, before); this.touch(d); },
    });
    this.touch(d);
    this.residency.updateThumb(d);
    this.requestRender();
  }

  /** Eyedropper armed: the next tap on the canvas picks the colour you see there. */
  eyedropArmed = false;
  onEyedrop: () => void = () => {};

  armEyedropper(on = !this.eyedropArmed): void {
    this.eyedropArmed = on;
    this.onEyedrop();
  }

  /** The colour on screen at a client point (what you see: every layer shown). */
  private sampleScreen(cx: number, cy: number): string | null {
    const r = this.canvas.getBoundingClientRect();
    // the same mapping the renderer uses: CSS pixels from the canvas corner, times the device ratio
    const sx = Math.round((cx - r.left) * this.dpr);
    const sy = Math.round((cy - r.top) * this.dpr);
    if (sx < 0 || sy < 0 || sx >= this.canvas.width || sy >= this.canvas.height) return null;
    this.render();
    const d = this.ctx.getImageData(sx, sy, 1, 1).data;
    const hex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${hex(d[0]!)}${hex(d[1]!)}${hex(d[2]!)}`;
  }

  /**
   * ColorDrop: the colour dragged onto the canvas and let go fills the area there, on
   * this drawing's Fill (inside a selection, if there is one). One undo step.
   */
  colorDropAt(cx: number, cy: number): boolean {
    if (this.titlePaintBlocked()) return false;
    if (this.strokeActive || this.playing || this.project.layer.locked || this.blankPage) return false;
    const d = this.drawing;
    if (!this.residency.isReady(d)) return false;
    const r = this.canvas.getBoundingClientRect();
    const p = this.view.screenToDoc(cx - r.left, cy - r.top);
    const x = Math.floor(p.x), y = Math.floor(p.y);
    if (x < 0 || y < 0 || x >= this.docW || y >= this.docH) return false;
    const before = planeCanvas(d, 'fill').getContext('2d')!.getImageData(0, 0, this.docW, this.docH);
    const res = fillFrom(this.fillMapFor(d), x, y, false, this.spatialSelection?.mask);
    if (!res) return false;
    this.paintMask(d, res.mask, res, this.rgbOf(this.color), this.gradFor(res));
    this.touchFill(d);
    if (this.fillStyle !== 'solid') {
      this.startGradEdit(d, res, before, res, this.defaultGrad(res), this.spatialSelection, 'Gradient ColorDrop');
      return true;
    }
    this.pushFill('ColorDrop', [this.fillEntry(d, before, res)]);
    this.residency.updateThumb(d);
    this.requestRender();
    return true;
  }

  /** Select the whole drawing and start transforming it (move / scale / rotate everything). */
  moveAll(): void {
    if (this.strokeActive || this.playing || this.project.layer.locked || this.blankPage) return;
    const W = this.docW, H = this.docH;
    const points: [number, number][] = [[0, 0], [W, 0], [W, H], [0, H]];
    const area = polygonMask(points, W, H);
    if (!area) return;
    this.spatial = { project: this.project, comp: this.project.comp.id, layer: this.project.activeLayer, drawing: this.drawing, frame: this.frame, area, points };
    if (!this.beginTransform(true)) this.spatial = null;
  }

  toggleDrawTransform(): void {
    if (this.xf) { this.applyTransform(); return; }
    if (this.lassoDraft.length) this.finishLasso();
    // a caption has no pixels to transform: it gets a Transform box that moves, scales and turns it whole
    if (this.selectedCaption && !this.spatialSelection) {
      const id = this.project.activeLayer;
      if (this.letters.transforming === id) { this.letters.setTransforming(null); return; }
      this.setLettering(true);
      this.letters.setTransforming(id);
      this.onNotice?.('Drag inside the box to move the caption, a corner to scale it, the round handle to turn it. Tap Transform again (or Enter) when done.');
      return;
    }
    if (this.arrangingAssets) this.setArrangeAssets(false);
    if (this.adjusting) this.applyAdjust();
    if (this.gradEdit) this.applyGradEdit();
    if (this.ve) this.exitPointEdit();
    if (this.eyedropArmed) this.armEyedropper(false);
    if (this.spatialSelection) this.beginTransform();
    else this.selectContents(true);
  }

  /** Select: exactly what the current drawing has (Line, Fill, vector lines), ready to move. */
  selectContents(forWholeTransform = false): boolean {
    if (this.strokeActive || this.playing || this.project.layer.locked || this.blankPage) return false;
    const d = this.drawing;
    if (!this.residency.isReady(d)) return false;
    const W = this.docW, H = this.docH;
    const scratch = makeCanvas(W, H);
    const sg = scratch.getContext('2d')!;
    sg.drawImage(d.line, 0, 0);
    if (d.fill) sg.drawImage(d.fill, 0, 0);
    for (const v of d.vectors) drawVectorStroke(sg, v, this.lengthOf(v));
    const px = sg.getImageData(0, 0, W, H).data;
    const mask = new Uint8Array(W * H);
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!px[(y * W + x) * 4 + 3]) continue;
        mask[y * W + x] = 1;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    if (x1 < 0) {
      this.onNotice?.('Nothing on this drawing to select.');
      return false;
    }
    // the box around it marks the selection on screen; the mask is exact
    const points: [number, number][] = [[x0, y0], [x1 + 1, y0], [x1 + 1, y1 + 1], [x0, y1 + 1]];
    if (!forWholeTransform) { this.setTool('fill'); this.setFillMode('lasso'); }
    this.spatial = { project: this.project, comp: this.project.comp.id, layer: this.project.activeLayer, drawing: d, frame: this.frame, area: { mask, x0, y0, x1, y1 }, points, exact: true };
    if (!this.beginTransform(forWholeTransform) && forWholeTransform) this.spatial = null;
    this.onToolChange();
    this.requestRender();
    return true;
  }

  /** Start moving / scaling / rotating / flipping the selection. */
  beginTransform(whole = false): boolean {
    if (this.titlePaintBlocked()) return false;
    const s = this.spatial;
    const area = this.spatialSelection;
    if (!s || !area || this.xf || this.strokeActive || this.playing) return false;
    if (this.project.layer.locked) { this.onNotice?.(`“${this.project.layer.name}” is locked. Unlock it in Layers to move it.`); return false; }
    const d = this.drawing;
    if (!this.residency.isReady(d)) { this.onNotice?.('This drawing is still loading. Try again in a moment.'); return false; }
    const W = this.docW, H = this.docH;
    this.xf = {
      d, area, points: s.points.map((p) => [p[0], p[1]]), pivot: [(area.x0 + area.x1 + 1) / 2, (area.y0 + area.y1 + 1) / 2], params: { ...IDENTITY },
      baseLine: d.line.getContext('2d')!.getImageData(0, 0, W, H), baseFill: d.fill ? d.fill.getContext('2d')!.getImageData(0, 0, W, H) : null,
      vectors: d.vectors, region: null, drag: null, whole, nodes: null,
    };
    this.requestRender();
    this.onToolChange();
    return true;
  }

  setTransform(patch: Partial<XParams>, notify = true): void {
    const x = this.xf;
    if (!x) return;
    x.params = patchParams(x.params, patch);
    if (notify || !x.drag) this.renderTransform();
    else this.queueTransformPreview();
    if (notify) this.onToolChange();
  }

  /** Flip is a mirror about the selection's centre; flipping twice returns to the start. */
  flipTransform(axis: 'h' | 'v'): void {
    const x = this.xf;
    if (!x) return;
    this.setTransform(axis === 'h' ? { flipH: !x.params.flipH } : { flipV: !x.params.flipV });
  }

  private renderTransform(): void {
    if (this.transformPreview) {
      cancelAnimationFrame(this.transformPreview);
      this.transformPreview = 0;
    }
    const x = this.xf;
    if (!x) return;
    if (paintTransform(x, this.docW, this.docH, this.transformInterpolation, (v) => this.lengthOf(v)))
      this.onNotice?.('Distort and Warp turn the selected vectors into ink pixels when applied.');
    if (!x.region) return;
    this.residency.touch(x.d);
    this.requestRender();
  }

  private queueTransformPreview(): void {
    if (!this.transformPreview) this.transformPreview = requestAnimationFrame(() => this.renderTransform());
  }

  /** The selection outline where the transform would leave it. */
  private transformedPoints(): [number, number][] | null {
    return this.xf ? transformedPoints(this.xf) : null;
  }

  private get transformOptions(): TransformOptions {
    return { mode: this.transformMode, interpolation: this.transformInterpolation, snap: this.transformSnap, magnetics: this.transformMagnetics, snapDistance: this.transformSnapDistance };
  }

  private transformFrame(): TransformFrame | null {
    return this.xf ? transformFrame(this.xf, this.transformMode, this.view.zoom) : null;
  }

  private drawTransformHandles(g: CanvasRenderingContext2D): void {
    const x = this.xf, f = this.transformFrame();
    if (!x || !f) return;
    drawTransformHandles(g, x, f, this.transformMode, {
      zoom: this.view.zoom, dpr: this.dpr, docW: this.docW, docH: this.docH,
      screenW: this.canvas.width / this.dpr, screenH: this.canvas.height / this.dpr,
      toScreen: (p) => this.view.docToScreen(p[0], p[1]),
    });
  }

  cancelTransform(): void {
    const x = this.xf;
    if (!x) return;
    cancelAnimationFrame(this.transformPreview);
    this.transformPreview = 0;
    this.xf = null;
    this.transformPinch = null;
    this.quickMove = null;
    if (x.whole) this.spatial = null;
    if (restoreTransform(x)) this.touch(x.d);
    this.requestRender();
    this.onToolChange();
  }

  applyTransform(): void {
    const x = this.xf;
    if (!x) return;
    if (this.transformPreview) this.renderTransform();
    const region = x.region;
    if (!region || (isIdentity(x.params) && !x.nodes)) {
      this.cancelTransform();
      return;
    }
    const pts = transformedPoints(x);
    this.xf = null;
    this.transformPinch = null;
    const d = x.d, W = this.docW, H = this.docH;
    const { lineBefore, lineAfter, fillBefore, fillAfter } = transformChange(x, region, W);
    const vBefore = x.vectors, vAfter = d.vectors;
    const selBefore = x.whole ? null : this.spatial;
    let area: Area | null = null;
    if (selBefore && (selBefore.exact || x.nodes)) {
      const matrix = matrixFor(x.params, x.pivot[0], x.pivot[1]);
      const warp = x.nodes && deformation(x.area, x.nodes, matrix);
      const mask = transformMask(x.area.mask, W, H, matrix, region, warp ? warp.inverse : undefined);
      area = boxOf(mask, W, H);
    } else if (selBefore) area = polygonMask(pts, W, H);
    const selAfter = selBefore && area ? { ...selBefore, area, exact: selBefore.exact || !!x.nodes, points: selBefore.exact || x.nodes ? boxPoints(area) : pts } : null;
    this.spatial = selAfter;
    this.history.push({
      label: 'Transform selection',
      drawings: [d],
      do: () => {
        putPixels(d.line, region, lineAfter);
        if (fillAfter && d.fill) putPixels(d.fill, region, fillAfter);
        d.vectors = vAfter;
        this.spatial = selAfter;
        this.touch(d);
      },
      undo: () => {
        putPixels(d.line, region, lineBefore);
        if (fillBefore && d.fill) putPixels(d.fill, region, fillBefore);
        d.vectors = vBefore;
        this.spatial = selBefore;
        this.touch(d);
      },
    });
    this.touch(d);
    this.requestRender();
    this.onToolChange();
  }

  // -------------------------------------------------------------------------------------------
  // Selection: Freehand, Rectangle, Ellipse or Automatic; New, Add or Subtract;
  // Invert; Copy, Cut, Paste, Duplicate and Delete what is selected.

  selectShape: SelectShape = loadJSON<SelectShape>(SELECT_SHAPE_KEY) ?? 'free';
  selectOp: 'new' | 'add' | 'subtract' = 'new';
  /** Shift (add) or Alt (subtract) held when a selection began: applies to that selection only. */
  private opOverride: 'add' | 'subtract' | null = null;
  transformMode: TransformMode = 'uniform';
  transformInterpolation: Interpolation = 'bilinear';
  transformSnap = false;
  transformMagnetics = false;
  transformSnapDistance = 8;

  get transformDimensions(): { width: number; height: number; angle: number } | null {
    return this.xf ? transformSize(this.xf) : null;
  }

  setTransformDimension(field: 'width' | 'height' | 'angle', value: number): void {
    const x = this.xf, size = this.transformDimensions;
    if (!x || x.drag || !size || !Number.isFinite(value)) return;
    if (field === 'angle') this.setTransform({ rotate: value });
    else if (value > 0) {
      const factor = value / size[field];
      if (this.transformMode === 'uniform') this.setTransform({ scale: x.params.scale * factor });
      else if (field === 'width') this.setTransform({ sx: (x.params.sx ?? 1) * factor });
      else this.setTransform({ sy: (x.params.sy ?? 1) * factor });
    }
  }

  setTransformSnapDistance(value: number): void {
    if (Number.isFinite(value)) this.transformSnapDistance = Math.max(2, Math.min(32, Math.round(value)));
  }

  setTransformMode(mode: TransformMode): void {
    if (!this.xf || this.xf.drag) return;
    this.transformMode = mode;
    this.requestRender();
    this.onToolChange();
  }

  setTransformInterpolation(value: Interpolation): void {
    if (!this.xf) return;
    this.transformInterpolation = value;
    if (this.xf.region) this.renderTransform();
    this.onToolChange();
  }

  toggleTransformSnap(kind: 'snap' | 'magnetics'): void {
    if (kind === 'snap') this.transformSnap = !this.transformSnap;
    else this.transformMagnetics = !this.transformMagnetics;
    this.onToolChange();
    this.onNotice?.(kind === 'snap' ? `Snapping ${this.transformSnap ? 'on' : 'off'}` : `Magnetics ${this.transformMagnetics ? 'on' : 'off'}`);
  }
  /** Copied art (Copy / Cut): the selected pixels of Line and Fill, and the vector lines inside. */
  private artClip: ArtClip | null = null;

  setSelectShape(s: SelectShape): void {
    if (this.selectShape !== s) {
      if (this.fillG?.mode === 'lasso') this.endFill(true);
      this.lassoDraft = [];
      this.requestRender();
    }
    this.selectShape = s;
    saveJSON(SELECT_SHAPE_KEY, s);
    this.onToolChange();
  }

  /** Corners of the polygon or tapped path being drawn (0 when none). */
  get selectDraftPoints(): number {
    return this.lassoDraft.length;
  }

  /** Close the polygon being drawn into a selection (needs 3 corners). */
  closeSelectDraft(): void {
    if (this.lassoDraft.length >= 3) this.finishLasso();
    else this.onNotice?.('A polygon needs at least 3 corners.');
  }

  /** Take back the last corner of the polygon being drawn. */
  undoSelectPoint(): void {
    if (!this.lassoDraft.length) return;
    this.lassoDraft = this.lassoDraft.slice(0, -1);
    this.requestRender();
    this.onToolChange();
  }

  /** Drop the polygon being drawn. */
  cancelSelectDraft(): void {
    if (!this.lassoDraft.length) return;
    this.lassoDraft = [];
    this.opOverride = null;
    this.requestRender();
    this.onToolChange();
  }

  setSelectOp(o: 'new' | 'add' | 'subtract'): void {
    this.selectOp = o;
    this.onToolChange();
  }

  get hasArtClip(): boolean {
    return this.artClip !== null;
  }

  /** The far corner of a square (or circle's box) from a, toward b, as big as the longer side. */
  private squareEnd(a: [number, number], b: [number, number]): [number, number] {
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.max(Math.abs(dx), Math.abs(dy));
    return [a[0] + (dx < 0 ? -m : m), a[1] + (dy < 0 ? -m : m)];
  }

  /** The outline of a rectangle or ellipse dragged from a to b. */
  private shapePoints(a: [number, number], b: [number, number]): [number, number][] {
    if (this.selectShape === 'rect') return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];
    const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rx = Math.abs(b[0] - a[0]) / 2, ry = Math.abs(b[1] - a[1]) / 2;
    return Array.from({ length: 64 }, (_, i) => [cx + rx * Math.cos((i / 64) * Math.PI * 2), cy + ry * Math.sin((i / 64) * Math.PI * 2)] as [number, number]);
  }

  /** Put an area into the selection the way selectOp says (a new one, added, or taken away). */
  private takeSelection(area: Area | null, points: [number, number][], exact: boolean, prev: Area | null = this.spatialSelection): void {
    const W = this.docW, H = this.docH;
    let out = area, pts = points, ex = exact;
    const op = this.opOverride ?? this.selectOp;
    this.opOverride = null;
    if (prev && area && op !== 'new') {
      const mask = new Uint8Array(W * H);
      const add = op === 'add';
      for (let i = 0; i < mask.length; i++) mask[i] = add ? prev.mask[i]! | area.mask[i]! : prev.mask[i]! & (area.mask[i]! ^ 1);
      out = boxOf(mask, W, H);
      pts = out ? boxPoints(out) : [];
      ex = true;
    } else if (!area && op === 'subtract') return;
    this.spatial = out ? { project: this.project, comp: this.project.comp.id, layer: this.project.activeLayer, drawing: this.drawing, frame: this.frame, area: out, points: pts, exact: ex } : null;
  }

  /** Automatic selection: tap an area (the same areas Fill finds between your lines). */
  private autoSelect(fx: number, fy: number): void {
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    const r = fillFrom(prepareFill(this.lineAlpha(d), this.docW, this.docH, { ...this.fillOptions, gap: this.autoGap }), Math.floor(fx), Math.floor(fy), false);
    if (!r) {
      this.onNotice?.('Tap inside an area between lines to select it.');
      return;
    }
    this.takeSelection({ mask: r.mask, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }, boxPoints(r), true);
    this.requestRender();
    this.onToolChange();
  }

  /** Colour selection threshold, 0..1 (how different a colour may be and still be taken). */
  wandThreshold = loadJSON<number>(WAND_KEY) ?? 0.15;
  /** A colour selection in progress: drag sideways to change the threshold, lift to keep it. */
  /** Colour (`px`) or Automatic (`alpha`): press, then slide sideways before lifting to adjust. */
  private wandG: { pointerId: number; kind: 'color' | 'auto'; px: Uint8ClampedArray | null; alpha: Uint8Array | null; x: number; y: number; clientX: number; t0: number; prev: SpatialSel | null } | null = null;
  /** Automatic: close gaps in the lines up to this many pixels (slide right for more). */
  autoGap = loadJSON<number>(AUTO_GAP_KEY) ?? DEFAULT_FILL.gap;
  /** Screen pixels of sideways slide per pixel of Automatic gap closing. */
  private static readonly AUTO_PX_PER_GAP = 14;
  /** Screen pixels of sideways drag per 1% of threshold. */
  private static readonly WAND_PX_PER_PERCENT = 2;

  /** The drawing as you see it (Fill, Line, vector lines), as RGBA, for the colour wand. */
  private visiblePixels(d: Drawing): Uint8ClampedArray {
    const W = this.docW, H = this.docH;
    const c = makeCanvas(W, H);
    const g = c.getContext('2d')!;
    if (d.fill) g.drawImage(d.fill, 0, 0);
    g.drawImage(d.line, 0, 0);
    for (const v of d.vectors) drawVectorStroke(g, v, this.lengthOf(v));
    return g.getImageData(0, 0, W, H).data;
  }

  /** Colour selection: tap a colour; drag sideways (before lifting) to take more or fewer shades. */
  private beginWand(e: PointerEvent, fx: number, fy: number): void {
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    this.wandG = { pointerId: e.pointerId, kind: 'color', px: this.visiblePixels(d), alpha: null, x: fx, y: fy, clientX: e.clientX, t0: this.wandThreshold, prev: this.spatialSelection ? this.spatial : null };
    this.onStrokeState(true);
    this.wandAt(this.wandThreshold);
  }

  /** Automatic: tap an area between lines; slide sideways before lifting to close bigger gaps
   *  (right, when the selection leaks through a gap) or follow the lines exactly (left). */
  private beginAuto(e: PointerEvent, fx: number, fy: number): void {
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    this.wandG = { pointerId: e.pointerId, kind: 'auto', px: null, alpha: this.lineAlpha(d), x: fx, y: fy, clientX: e.clientX, t0: this.autoGap, prev: this.spatialSelection ? this.spatial : null };
    this.onStrokeState(true);
    this.autoAt(this.autoGap);
  }

  private autoAt(gap: number): void {
    const g = this.wandG;
    if (!g?.alpha) return;
    this.autoGap = Math.max(0, Math.min(24, Math.round(gap)));
    const map = prepareFill(g.alpha, this.docW, this.docH, { ...this.fillOptions, gap: this.autoGap });
    const r = fillFrom(map, Math.floor(g.x), Math.floor(g.y), false);
    this.spatial = g.prev;
    this.takeSelection(r ? { mask: r.mask, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 } : null, r ? boxPoints(r) : [], true, g.prev?.area ?? null);
    this.requestRender();
    this.onToolChange();
  }

  /** Select the colour region at this threshold (combined with the selection from before the tap). */
  private wandAt(t: number): void {
    const g = this.wandG;
    if (!g?.px) return;
    this.wandThreshold = Math.max(0, Math.min(1, Math.round(t * 100) / 100));
    const r = colorRegion(g.px, this.docW, this.docH, g.x, g.y, this.wandThreshold);
    this.spatial = g.prev;
    this.takeSelection(r, r ? boxPoints(r) : [], true, g.prev?.area ?? null);
    this.requestRender();
    this.onToolChange();
  }

  private wandMove(e: PointerEvent): void {
    const g = this.wandG;
    if (!g) return;
    if (g.kind === 'auto') {
      const next = Math.max(0, Math.min(24, Math.round(g.t0 + (e.clientX - g.clientX) / App.AUTO_PX_PER_GAP)));
      if (next !== this.autoGap) {
        this.autoAt(next);
        this.onNotice?.(next ? `Close gaps up to ${next} px` : 'Follow the lines exactly (no gap closing)');
      }
      return;
    }
    const t = g.t0 + (e.clientX - g.clientX) / (App.WAND_PX_PER_PERCENT * 100);
    const next = Math.max(0, Math.min(1, Math.round(t * 100) / 100));
    if (next !== this.wandThreshold) {
      this.wandAt(next);
      this.onNotice?.(`Threshold ${Math.round(next * 100)}%`);
    }
  }

  private endWand(cancel: boolean): void {
    const g = this.wandG;
    if (!g) return;
    this.wandG = null;
    this.onStrokeState(false);
    if (cancel) this.spatial = g.prev;
    else if (g.kind === 'auto') saveJSON(AUTO_GAP_KEY, this.autoGap);
    else saveJSON(WAND_KEY, this.wandThreshold);
    if (!cancel && !this.spatial) this.onNotice?.(g.kind === 'auto' ? 'Tap inside an area between lines to select it.' : 'Nothing of that colour to select here.');
    this.requestRender();
    this.onToolChange();
  }

  /** Invert: select everything that was not selected (everything, when nothing was). */
  /** Ctrl+A: the whole page as a selection, so Delete, Cut, Fill and Transform act on all of it. */
  selectCanvas(): void {
    if (this.strokeActive || this.xf || this.blankPage || this.fillG || this.wandG) return;
    if (this.project.layer.locked) { this.onNotice?.(`“${this.project.layer.name}” is locked. Unlock it in Layers to select on it.`); return; }
    const W = this.docW, H = this.docH;
    const area = boxOf(new Uint8Array(W * H).fill(1), W, H);
    const op = this.selectOp;
    this.selectOp = 'new';
    this.takeSelection(area, area ? boxPoints(area) : [], true);
    this.selectOp = op;
    this.requestRender();
    this.onToolChange();
  }

  invertSelection(): void {
    if (this.strokeActive || this.xf) return;
    const W = this.docW, H = this.docH;
    const prev = this.spatialSelection;
    const mask = new Uint8Array(W * H).fill(1);
    if (prev) for (let i = 0; i < mask.length; i++) if (prev.mask[i]) mask[i] = 0;
    const area = boxOf(mask, W, H);
    const op = this.selectOp;
    this.selectOp = 'new';
    this.takeSelection(area, area ? boxPoints(area) : [], true);
    this.selectOp = op;
    this.requestRender();
    this.onToolChange();
  }

  /** Does the layer you draw on have shape masks that show now? */
  get hasShapeMasks(): boolean {
    const l = this.project.isPlaceholder ? null : this.project.layer;
    return !!l && masksAt(l.shapeMasks, this.editor.frameOf(l)).length > 0;
  }

  /**
   * Select what the drawing layer's shape masks show at this frame (feather and grow/shrink
   * included; half-covered pixels count). Uses the selection mode, so it can add or take away.
   */
  selectFromMasks(): boolean {
    if (this.strokeActive || this.xf || this.blankPage) return false;
    const l = this.project.isPlaceholder ? null : this.project.layer;
    const now = l ? masksAt(l.shapeMasks, this.editor.frameOf(l)) : [];
    if (!l || !now.length) { this.onNotice?.('This layer has no shape masks. Add one in Motion (Inspector, Masks), or turn a selection into one.'); return false; }
    const W = this.docW, H = this.docH;
    const px = maskCoverage(now, W, H, { scale: 1, x: 0, y: 0 }).getContext('2d')!.getImageData(0, 0, W, H).data;
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3]! >= 128 ? 1 : 0;
    const area = boxOf(mask, W, H);
    if (!area) { this.onNotice?.('The masks show nothing on this frame.'); return false; }
    this.takeSelection(area, boxPoints(area), true);
    this.requestRender();
    this.onToolChange();
    return true;
  }

  /**
   * Turn the selection into shape masks on the drawing layer (one Undo step): each selected piece
   * becomes an Add mask and each hole in one a Subtract mask, outlined along the pixels. The layer
   * then shows only what was selected, on every frame; edit or key the outlines in Motion.
   */
  selectionToMask(): boolean {
    if (this.strokeActive || this.xf) return false;
    const a = this.spatialSelection;
    if (!a) return false;
    const l = this.project.isPlaceholder ? null : this.project.layer;
    if (!l || !MaskEditor.eligible(l) || l.locked) { this.onNotice?.('Choose an unlocked drawing layer first.'); return false; }
    const room = MAX_MASKS - (l.shapeMasks?.length ?? 0);
    if (room <= 0) { this.onNotice?.(`A layer can have up to ${MAX_MASKS} shape masks. Remove one in Motion first.`); return false; }
    const all = areaOutlines(a, this.docW, this.docH, 64);
    if (!all.length) { this.onNotice?.('The selection is too small to outline.'); return false; }
    const outs = all.slice(0, room);
    let names = l.shapeMasks ?? [];
    const masks = outs.map((o) => {
      const m = newShapeMask(o.path, nextMaskName(names), o.hole ? 'subtract' : 'add');
      names = [...names, m];
      return m;
    });
    const ok = this.editor.edit(masks.length > 1 ? 'Shape masks from selection' : 'Shape mask from selection', (c) => {
      const x = c.layers.find((y) => y.id === l.id);
      if (x) x.shapeMasks = [...(x.shapeMasks ?? []), ...masks];
    });
    if (!ok) return false;
    const left = all.length - outs.length;
    this.onNotice?.(`${masks.length === 1 ? 'A shape mask now shows' : `${masks.length} shape masks now show`} only the selected area of this layer${left ? ` (${left} smaller piece${left === 1 ? '' : 's'} left out: a layer holds ${MAX_MASKS} masks)` : ''}. Edit or animate ${masks.length === 1 ? 'it' : 'them'} in Motion.`);
    this.requestRender();
    this.onToolChange();
    return true;
  }

  /** The selected pixels of a plane within the selection's box (unselected pixels see-through). */
  private cutOut(canvas: HTMLCanvasElement, a: Area): ImageData {
    const rect = { x: a.x0, y: a.y0, w: a.x1 - a.x0 + 1, h: a.y1 - a.y0 + 1 };
    const img = canvas.getContext('2d')!.getImageData(rect.x, rect.y, rect.w, rect.h);
    for (let y = 0; y < rect.h; y++)
      for (let x = 0; x < rect.w; x++) {
        const i = (rect.y + y) * this.docW + rect.x + x, o = (y * rect.w + x) * 4 + 3;
        if (!a.mask[i]) img.data[o] = 0;
        else if (a.soft) img.data[o] = Math.round(img.data[o]! * a.soft[i]! / 255);
      }
    return img;
  }

  /** Vector lines that lie wholly inside the selection. */
  private vectorsInside(d: Drawing, a: Area): StrokeRecord[] {
    return d.vectors.filter(v=>vectorSelected(v,a.mask,this.docW,this.docH));
  }

  /** Copy what is selected (Line, Fill and the vector lines inside), to paste on any drawing. */
  copyArt(): boolean {
    const a = this.spatialSelection;
    const d = this.drawing;
    if (!a || !this.residency.isReady(d)) return false;
    if (this.xf) this.applyTransform();
    const sel = this.spatialSelection ?? a;
    this.artClip = {
      rect: { x: sel.x0, y: sel.y0, w: sel.x1 - sel.x0 + 1, h: sel.y1 - sel.y0 + 1 },
      line: this.cutOut(d.line, sel),
      fill: d.fill ? this.cutOut(d.fill, sel) : null,
      vectors: structuredClone(this.vectorsInside(d, sel)),
    };
    this.onNotice?.('Copied. Paste it on any drawing, any frame.');
    this.onToolChange();
    return true;
  }

  /** Copy the whole drawing at the playhead (nothing selected): paste it on any drawing, any frame. */
  copyWholeDrawing(): boolean {
    if (this.strokeActive || this.xf || this.blankPage || !this.residency.isReady(this.drawing)) return false;
    const was = this.project.layer.locked;
    if (was) return false;
    this.selectCanvas();
    const ok = !!this.spatialSelection && this.copyArt();
    this.clearSpatialSelection();
    if (ok) this.onNotice?.('Copied the whole drawing. Paste puts it on any drawing, any frame, ready to move.');
    return ok;
  }

  /** A transparent system clipboard representation of the current editable art copy. */
  clipboardArtwork(): HTMLCanvasElement | null {
    return this.artClip ? artClipCanvas(this.artClip, (v) => this.lengthOf(v)) : null;
  }

  /** Delete what is selected (one undo step). The selection stays. */
  deleteSelectedArt(label = 'Delete selected'): void {
    if (this.titlePaintBlocked()) return;
    const a = this.spatialSelection;
    const d = this.drawing;
    if (!a || this.strokeActive || this.project.layer.locked || !this.residency.isReady(d)) return;
    if (this.xf) this.cancelTransform();
    const { rect, steps } = clearedPixels(d, a, this.docW);
    const gone = new Set(this.vectorsInside(d, a).map((v) => v.id));
    const vBefore = d.vectors, vAfter = d.vectors.filter((v) => !gone.has(v.id));
    this.history.push({
      label,
      drawings: [d],
      do: () => { for (const s of steps) putPixels(s.c, rect, s.after); d.vectors = vAfter; this.touch(d); },
      undo: () => { for (const s of steps) putPixels(s.c, rect, s.before); d.vectors = vBefore; this.touch(d); },
    }, false);
  }

  cutArt(): void {
    if (this.copyArt()) this.deleteSelectedArt('Cut');
  }

  /** Paste the copied art onto this drawing where it was, selected and ready to move. */
  pasteArt(): void {
    if (this.titlePaintBlocked()) return;
    const clip = this.artClip;
    if (!clip) {
      this.onNotice?.('Copy a selection first.');
      return;
    }
    if (this.strokeActive || this.project.layer.locked || this.blankPage) return;
    if (this.xf) this.applyTransform();
    if (this.project.isPlaceholder) this.project.editLayer();
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    const r = clip.rect;
    const { steps, added } = stampArtClip(d, clip);
    const vBefore = d.vectors, vAfter = [...d.vectors, ...added];
    d.vectors = vAfter;
    this.history.push({
      label: 'Paste',
      drawings: [d],
      do: () => { for (const s of steps) putPixels(s.c, r, s.after); d.vectors = vAfter; this.touch(d); },
      undo: () => { for (const s of steps) putPixels(s.c, r, s.before); d.vectors = vBefore; this.touch(d); },
    });
    this.touch(d);
    // what was pasted is the selection, so it can be moved straight away
    const W = this.docW;
    const mask = artClipMask(clip, added.length > 0, W, this.docH);
    const area = boxOf(mask, W, this.docH);
    if (area) {
      this.spatial = { project: this.project, comp: this.project.comp.id, layer: this.project.activeLayer, drawing: d, frame: this.frame, area, points: boxPoints(area), exact: true };
      this.setTool('fill');
      this.setFillMode('lasso');
      this.beginTransform();
    }
    this.onToolChange();
  }

  /**
   * Copy (or cut) what is selected onto a new layer just above, in the same place and on the same
   * frames: the new layer copies this one's timing, position and settings, and shows the copy
   * wherever this layer shows this drawing. One undo step.
   */
  selectionToNewLayer(cut = false): void {
    if (cut && this.titlePaintBlocked()) return;
    const a = this.spatialSelection;
    const d = this.drawing;
    const src = this.project.isPlaceholder ? null : this.project.layer;
    if (!a || !src || src.kind !== 'drawings' || this.strokeActive || !this.residency.isReady(d)) return;
    if (cut && src.locked) {
      this.onNotice?.(`“${src.name}” is locked. Unlock it in Layers to cut from it.`);
      return;
    }
    if (this.xf) this.applyTransform();
    const sel = this.spatialSelection ?? a;
    const label = cut ? 'Cut to new layer' : 'Copy to new layer';
    const rect = { x: sel.x0, y: sel.y0, w: sel.x1 - sel.x0 + 1, h: sel.y1 - sel.y0 + 1 };
    const nd = this.project.newDrawing();
    putPixels(nd.line, rect, this.cutOut(d.line, sel));
    if (d.fill) putPixels(planeCanvas(nd, 'fill'), rect, this.cutOut(d.fill, sel));
    nd.vectors = structuredClone(this.vectorsInside(d, sel)).map((v) => ({ ...v, id: newStrokeId() }));
    // wherever this layer shows another drawing, the new layer shows nothing
    const others = src.exposures.some((e) => e.drawing !== d.id) ? this.project.newDrawing() : null;
    const newId = this.project.newId('L');
    const made = this.editor.edit(label, (cc) => {
      const at = cc.layers.findIndex((l) => l.id === src.id);
      const l = cc.layers[at];
      if (!l || l.kind !== 'drawings') return;
      const copy = structuredClone(l);
      copy.id = newId;
      copy.name = `${l.name} selection`;
      copy.locked = false;
      delete copy.title; // a selected fragment is paint, not an editable text snapshot
      delete copy.cel; // its own layer, not linked
      copy.exposures = l.exposures.map((e) => ({ drawing: e.drawing === d.id ? nd.id : others!.id, length: e.length }));
      cc.layers.splice(at, 0, copy);
    });
    if (!made) return;
    const added = this.history.peekUndo();
    if (cut) this.deleteSelectedArt('Cut');
    if (this.history.peekUndo() !== added) this.history.combine(2, label);
    this.residency.updateThumb(nd);
    this.spatial = null;
    this.focusLayer(newId);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
    this.onToolChange();
  }

  /** Copy and paste in place: a second copy of what is selected, ready to move. */
  duplicateArt(): void {
    if (this.copyArt()) this.pasteArt();
  }

  /** Transform: scale the selection to fit the page, centred. */
  fitTransform(): void {
    if (this.xf) this.setTransform(fitParams(this.xf, this.docW, this.docH));
  }

  resetTransform(): void {
    if (this.xf) {
      this.xf.nodes = null;
      this.setTransform({ ...IDENTITY, sx: 1, sy: 1 });
    }
  }

  /** Direct fill uses the selection itself, never line detection or following drawings. */
  fillSelectedArea(): void {
    if (this.titlePaintBlocked()) return;
    const area = this.spatialSelection;
    if (!area || this.strokeActive || this.playing) return;
    if (this.project.layer.locked) { this.onNotice?.(`“${this.project.layer.name}” is locked. Unlock it in Layers to fill it.`); return; }
    const d = this.drawing;
    if (!this.residency.isReady(d)) { this.onNotice?.('This drawing is still loading. Try again in a moment.'); return; }
    const before = planeCanvas(d, 'fill').getContext('2d')!.getImageData(0, 0, this.docW, this.docH);
    this.paintMask(d, area.mask, area, this.rgbOf(this.color), this.gradFor(area), area);
    this.touchFill(d);
    if (this.fillStyle !== 'solid') {
      this.startGradEdit(d, area, before, area, this.defaultGrad(area), area, 'Gradient fill selected area');
      return;
    }
    this.pushFill('Fill selected area', [this.fillEntry(d, before, area)]);
  }
  /** Also fill the same spot on this many following drawings (0 = this drawing only). */
  fillAcross = Math.max(0, Math.min(12, loadJSON<number>(FILL_ACROSS_KEY) ?? 0));

  /** Fill also stops at the lines of the other visible drawing layers (ink on one layer, colour on another). */
  fillRefer = loadJSON<boolean>(FILL_REFER_KEY) ?? false;

  setFillRefer(on: boolean): void {
    this.fillRefer = on;
    saveJSON(FILL_REFER_KEY, on);
    this.fillMapCache = null;
    this.onToolChange();
  }

  /** The other layers' drawings whose lines a fill at comp frame `f` reads (with fillRefer on). */
  private referDrawings(f: number): Drawing[] {
    const self = this.project.layer.id;
    // a Reference layer wins: its lines are the edges, even while it is hidden
    const refs = this.project.comp.layers.some((l) => l.kind === 'drawings' && l.reference && l.id !== self);
    if (!refs && !this.fillRefer) return [];
    const out: Drawing[] = [];
    for (const l of this.project.comp.layers) {
      if (l.kind !== 'drawings' || l.id === self || l.guide) continue;
      if (refs ? !l.reference : !l.visible) continue;
      const id = drawingAt(l.exposures, f - l.start);
      const d = id ? this.project.drawings.get(id) : undefined;
      if (d?.parked) void this.residency.ensure(d).then(() => this.requestRender());
      if (d && !d.parked && d.line.width === this.docW && d.line.height === this.docH) out.push(d);
    }
    return out;
  }

  /** Make a layer the Reference layer (one per shot), or turn it off. One undo step. */
  setReference(id: string, on: boolean): void {
    this.editor.edit(on ? 'Reference layer' : 'Reference off', (c) => {
      for (const l of c.layers) {
        if (l.kind !== 'drawings') continue;
        if (on && l.id === id) l.reference = true;
        else delete l.reference;
      }
    });
    this.fillMapCache = null;
    this.onToolChange();
  }

  // -------------------------------------------------------------------------------------------
  // Adjustments: Hue / Saturation / Brightness and Gaussian Blur on the current
  // drawing (Line and Fill; Hue / Saturation / Brightness recolours vector lines too). Previewed
  // live from a kept copy of the drawn area; Apply is one undo step.

  adjusting: {
    kind: 'hsb' | 'blur'; d: Drawing; rect: Rect | null; planes: { c: HTMLCanvasElement; before: ImageData }[]; vectors: StrokeRecord[]; hsb: HSB; blur: number;
    /** The selection it is limited to (a copy), or null for the whole drawing. */
    mask: Uint8Array | null;
    /** A feathered selection's weights: the edge changes partly. */
    soft?: Uint8Array;
    /** The vector lines, split on the selection edge; only parts inside change colour. */
    parts: { rec: StrokeRecord; inside: boolean }[];
  } | null = null;
  private adjustTimer = 0;
  /** Largest blur radius (px); the kept area is padded so the blur can spread. */
  static readonly BLUR_MAX = 40;

  beginAdjust(kind: 'hsb' | 'blur'): void {
    if (this.xf) this.applyTransform();
    if (this.titlePaintBlocked()) return;
    if (this.strokeActive) return;
    if (this.adjusting) {
      if (this.adjusting.kind === kind) return;
      this.applyAdjust();
    }
    if (this.blankPage) {
      this.onNotice?.('Draw something first, then adjust it.');
      return;
    }
    const d = this.drawing;
    if (!this.residency.isReady(d)) {
      this.onNotice?.('This drawing is still loading. Try again in a moment.');
      return;
    }
    // with a selection, only what is inside it changes (pixels and the parts of vector lines)
    const mask = this.spatialSelection?.mask.slice() ?? null;
    const parts = d.vectors.flatMap((v) => {
      if (!mask) return [{ rec: v, inside: true }];
      const inside = clipStrokeToMask(v, mask, this.docW, this.docH);
      if (inside.length === 1 && inside[0] === v) return [{ rec: v, inside: true }];
      if (!inside.length) return [{ rec: v, inside: false }];
      // outside pieces are numbered from 0 too, so give them their own ids
      const outside = clipStrokeToMask(v, mask, this.docW, this.docH, 'outside').map((o) => ({ ...o, id: o.id.replace('~c', '~o') }));
      return [...inside.map((rec) => ({ rec, inside: true })), ...outside.map((rec) => ({ rec, inside: false }))];
    });
    // the drawn area (both planes, inside the selection), padded for the blur's spread
    const pad = kind === 'blur' ? Math.ceil(App.BLUR_MAX * 1.8) : 0;
    let box: { x0: number; y0: number; x1: number; y1: number } | null = null;
    for (const c of [d.line, d.fill]) {
      if (!c) continue;
      const px = c.getContext('2d')!.getImageData(0, 0, this.docW, this.docH).data;
      for (let y = 0; y < this.docH; y++)
        for (let x = 0; x < this.docW; x++) {
          if (!px[(y * this.docW + x) * 4 + 3] || (mask && mask[y * this.docW + x] !== 1)) continue;
          if (!box) box = { x0: x, y0: y, x1: x, y1: y };
          else {
            if (x < box.x0) box.x0 = x;
            if (x > box.x1) box.x1 = x;
            if (y < box.y0) box.y0 = y;
            if (y > box.y1) box.y1 = y;
          }
        }
    }
    const rect: Rect | null = box ? { x: Math.max(0, box.x0 - pad), y: Math.max(0, box.y0 - pad), w: 0, h: 0 } : null;
    if (rect && box) {
      rect.w = Math.min(this.docW, box.x1 + 1 + pad) - rect.x;
      rect.h = Math.min(this.docH, box.y1 + 1 + pad) - rect.y;
    }
    if (!rect && !(kind === 'hsb' && parts.some((p) => p.inside))) {
      this.onNotice?.(mask ? 'Nothing is drawn inside the selection. Select some of the drawing, or Deselect to adjust all of it.' : 'Draw something first, then adjust it.');
      return;
    }
    void this.residency.pin(d);
    const planes = rect ? [d.line, d.fill].filter((c): c is HTMLCanvasElement => !!c).map((c) => ({ c, before: c.getContext('2d')!.getImageData(rect.x, rect.y, rect.w, rect.h) })) : [];
    const soft = this.spatialSelection?.soft;
    this.adjusting = { kind, d, rect, planes, vectors: d.vectors, hsb: { ...NO_HSB }, blur: 0, mask, parts, ...(soft ? { soft: soft.slice() } : {}) };
    this.onToolChange();
  }

  /** Change the adjustment; the preview follows (coalesced). */
  setAdjust(patch: Partial<HSB> & { blur?: number }): void {
    const a = this.adjusting;
    if (!a) return;
    const { blur, ...hsb } = patch;
    a.hsb = { ...a.hsb, ...hsb };
    if (blur !== undefined) a.blur = Math.max(0, Math.min(App.BLUR_MAX, blur));
    clearTimeout(this.adjustTimer);
    // setTimeout, not rAF: it must also run in a background tab
    this.adjustTimer = window.setTimeout(() => this.previewAdjust(), 0);
  }

  private previewAdjust(): void {
    const a = this.adjusting;
    if (!a) return;
    for (const p of a.planes) {
      const out = new ImageData(p.before.width, p.before.height);
      if (a.kind === 'hsb') applyHSB(p.before.data, out.data, a.hsb);
      else applyBlur(p.before.data, out.data, p.before.width, p.before.height, a.blur);
      if (a.mask) keepOutside(out.data, p.before.data, a.mask, this.docW, a.rect!, a.soft);
      p.c.getContext('2d')!.putImageData(out, a.rect!.x, a.rect!.y);
    }
    if (a.kind === 'hsb') a.d.vectors = isNoHSB(a.hsb) ? a.vectors : a.parts.map((p) => (p.inside ? { ...p.rec, color: adjustHex(p.rec.color, a.hsb) } : p.rec));
    a.d.rev += 1;
    this.residency.touch(a.d);
    this.requestRender();
  }

  /** Keep the adjustment (one undo step). */
  applyAdjust(): void {
    const a = this.adjusting;
    if (!a) return;
    clearTimeout(this.adjustTimer);
    this.previewAdjust();
    this.adjusting = null;
    this.residency.unpin(a.d);
    const unchanged = a.kind === 'hsb' ? isNoHSB(a.hsb) : a.blur < 1;
    if (unchanged) {
      this.onToolChange();
      return;
    }
    const d = a.d;
    const rect = a.rect;
    const steps = a.planes.map((p) => ({ c: p.c, before: p.before, after: p.c.getContext('2d')!.getImageData(rect!.x, rect!.y, rect!.w, rect!.h) }));
    const vBefore = a.vectors;
    const vAfter = d.vectors;
    this.history.push({
      label: a.kind === 'hsb' ? 'Hue, saturation, brightness' : 'Gaussian blur',
      drawings: [d],
      do: () => { for (const s of steps) putPixels(s.c, rect!, s.after); d.vectors = vAfter; this.touch(d); },
      undo: () => { for (const s of steps) putPixels(s.c, rect!, s.before); d.vectors = vBefore; this.touch(d); },
    });
    this.touch(d);
    this.onToolChange();
  }

  /** Put the drawing back as it was. */
  cancelAdjust(): void {
    const a = this.adjusting;
    if (!a) return;
    clearTimeout(this.adjustTimer);
    this.adjusting = null;
    for (const p of a.planes) p.c.getContext('2d')!.putImageData(p.before, a.rect!.x, a.rect!.y);
    a.d.vectors = a.vectors;
    a.d.rev += 1;
    this.residency.touch(a.d);
    this.residency.unpin(a.d);
    this.requestRender();
    this.onToolChange();
  }

  // -------------------------------------------------------------------------------------------
  // Drawing Guide: symmetry. Brushes and the eraser mirror live; vector lines get
  // mirrored copies when they are finished.

  symmetry: SymmetryMode = loadJSON<SymmetryMode>(SYMMETRY_KEY) ?? 'off';

  setSymmetry(m: SymmetryMode): void {
    const changed = this.symmetry !== m;
    this.symmetry = m;
    saveJSON(SYMMETRY_KEY, m);
    this.requestRender();
    this.onToolChange();
    if (changed) this.onNotice?.(m === 'off' ? 'Symmetry off' : `Symmetry on: ${SYMMETRY_NAMES[m]}`);
  }

  /** Motion's Auto-key: every change writes a key at the playhead. Says so, like the other switches. */
  setAutoKey(on: boolean): void {
    if (this.editor.autoKey === on) return;
    this.editor.autoKey = on;
    this.editor.onChange();
    this.onNotice?.(on ? 'Auto-key on: every change you make writes a key here' : 'Auto-key off');
  }

  /** The sentence for a layer's Alpha Lock or Clipping mask switch (one per toggle, UX plan step 5). */
  announceLayerFlag(key: 'clip' | 'alphaLock', on: boolean): void {
    if (key === 'alphaLock') this.onNotice?.(on ? 'Alpha Lock on: brushes change only pixels that already have paint' : 'Alpha Lock off');
    else this.onNotice?.(on ? 'Clipping mask on: this layer shows only where the layer below has paint' : 'Clipping mask off');
  }

  /** A vector line's symmetry copies (its own lines), none without symmetry. */
  /** Vector lines kept to a selection mask (unchanged without one). */
  private vectorClipCache = new WeakMap<Uint8Array,VectorClip>();
  private vectorClipProblem: string | null = null;
  private clipToSelection(strokes: StrokeRecord[], clip: Uint8Array | null, authored = true): StrokeRecord[] {
    try {
      const ready=strokes.map(v=>{
        const r=prepareVectorStroke(v);
        if(!authored || !r.style || r.controls)return r;
        const anchors=anchorsOf(r.points);
        return {...r,controls:{anchors,modes:Object.fromEntries(anchors.map(i=>[i,this.straightDefault?'straight' as const:'curve' as const])),handles:Object.fromEntries(anchors.map((i,k)=>[i,defaultHandles(r.points,anchors,k)]))}};
      });
      this.vectorClipProblem=null;
      if(!clip)return ready;
      let compiled=this.vectorClipCache.get(clip);
      // Live stroke selections are immutable snapshots. Encode once, not once per pointer sample.
      if(!compiled && ready.some(v=>v.style || v.clips)) {compiled=selectionClip(clip,this.docW,this.docH);this.vectorClipCache.set(clip,compiled);}
      return ready.flatMap(v=>clipStrokeToMask(v,clip,this.docW,this.docH,'inside',compiled));
    } catch(e) {this.vectorClipProblem=e instanceof Error?e.message:'The vector brush could not be prepared.';return [];}
  }

  private symmetryVectors(rec: StrokeRecord): StrokeRecord[] {
    const sym = rec.sym;
    if (!sym || sym.mode === 'off') return [];
    if((rec.style || rec.brush.vectorStyle) && rec.points.length>MAX_STYLE_POINTS)return [];
    const n = symmetryCopies(sym.mode, sym.cx, sym.cy, 0, 0, 0).length;
    const out: StrokeRecord[] = [];
    const ready=prepareVectorStroke(rec);
    for (let k = 1; k < n; k++) {
      const o=symmetryCopies(sym.mode,sym.cx,sym.cy,0,0,0)[k]!;
      const x=symmetryCopies(sym.mode,sym.cx,sym.cy,1,0,0)[k]!;
      const y=symmetryCopies(sym.mode,sym.cx,sym.cy,0,1,0)[k]!;
      out.push({...transformVector(ready,[x.x-o.x,x.y-o.y,y.x-o.x,y.y-o.y,o.x,o.y]),id:newStrokeId(),sym:undefined});
    }
    return out;
  }

  // -------------------------------------------------------------------------------------------
  // Drawing guides: grid, isometric, 1- and 2-point perspective; Assisted drawing
  // keeps strokes on the guide; Edit guide drags the horizon and vanishing points (or the grid size).

  guide: Guide = { ...DEFAULT_GUIDE, ...(loadJSON<Partial<Guide>>(GUIDE_KEY) ?? {}) };
  assist = loadJSON<boolean>(ASSIST_KEY) ?? false;
  guideEdit = false;
  private guideDrag: { id: number; what: 'horizon' | 'vp1' | 'left' | 'right' | 'size'; y0: number; size0: number } | null = null;

  setGuide(patch: Partial<Guide>): void {
    this.guide = { ...this.guide, ...patch };
    saveJSON(GUIDE_KEY, this.guide);
    if (this.guide.mode === 'off') this.guideEdit = false;
    this.requestRender();
    this.onToolChange();
  }

  setAssist(on: boolean): void {
    this.assist = on;
    saveJSON(ASSIST_KEY, on);
    this.onToolChange();
  }

  setGuideEdit(on: boolean): void {
    this.guideEdit = on && this.guide.mode !== 'off';
    this.requestRender();
    this.onToolChange();
  }

  private drawGuide(g: CanvasRenderingContext2D): void {
    const gd = this.guide;
    if (gd.mode === 'off' || this.workspace === 'motion' || this.workspace === 'board') return;
    const W = this.docW, H = this.docH;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    g.lineWidth = 1 / this.view.zoom;
    g.strokeStyle = this.guideEdit ? 'rgba(74, 163, 255, 0.55)' : 'rgba(74, 163, 255, 0.3)';
    g.beginPath();
    for (const [x1, y1, x2, y2] of guideLines(gd, W, H)) { g.moveTo(x1, y1); g.lineTo(x2, y2); }
    g.stroke();
    g.restore();
    if (this.guideEdit) {
      // handles: the vanishing points and the horizon
      const z = this.view.zoom;
      g.save();
      g.lineWidth = 2 / z;
      g.strokeStyle = '#4aa3ff';
      g.fillStyle = '#fff';
      for (const [x, y] of vanishingPoints(gd, W, H)) { g.beginPath(); g.arc(x, y, 12 / z, 0, Math.PI * 2); g.fill(); g.stroke(); }
      if (gd.mode === 'persp1' || gd.mode === 'persp2') { g.beginPath(); g.moveTo(0, gd.horizon * H); g.lineTo(W, gd.horizon * H); g.stroke(); }
      g.restore();
    }
  }

  /** Edit guide: a press grabs a vanishing point, the horizon, or (grids) the size. */
  private beginGuideDrag(e: PointerEvent): void {
    const p = this.toPoint(e, e.timeStamp);
    const gd = this.guide, W = this.docW, H = this.docH;
    const r = 30 / this.view.zoom;
    let what: 'horizon' | 'vp1' | 'left' | 'right' | 'size' = 'size';
    if (gd.mode === 'persp1' || gd.mode === 'persp2') {
      const vps = vanishingPoints(gd, W, H);
      const near = vps.findIndex(([x, y]) => Math.hypot(p.x - x, p.y - y) <= r);
      what = near < 0 ? 'horizon' : gd.mode === 'persp1' ? 'vp1' : near === 0 ? 'left' : 'right';
    }
    this.guideDrag = { id: e.pointerId, what, y0: p.y, size0: gd.size };
  }

  private moveGuideDrag(e: PointerEvent): void {
    const d = this.guideDrag;
    if (!d) return;
    const p = this.toPoint(e, e.timeStamp);
    const W = this.docW, H = this.docH;
    if (d.what === 'size') this.setGuide({ size: Math.max(8, Math.min(400, Math.round(d.size0 + (d.y0 - p.y) / 2))) });
    else if (d.what === 'horizon') this.setGuide({ horizon: Math.max(-0.5, Math.min(1.5, p.y / H)) });
    else this.setGuide({ [d.what]: Math.max(-2, Math.min(3, p.x / W)), horizon: Math.max(-0.5, Math.min(1.5, p.y / H)) });
  }

  /** The symmetry guide lines (document space). */
  private drawSymmetryGuide(g: CanvasRenderingContext2D): void {
    if (this.symmetry === 'off' || this.workspace === 'motion' || this.workspace === 'board') return;
    const cx = this.docW / 2, cy = this.docH / 2;
    const R = Math.hypot(this.docW, this.docH);
    g.save();
    g.lineWidth = 1.5 / this.view.zoom;
    g.setLineDash([8 / this.view.zoom, 6 / this.view.zoom]);
    g.strokeStyle = 'rgba(74, 163, 255, 0.8)';
    g.beginPath();
    const ray = (t: number) => { g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R); };
    if (this.symmetry === 'vertical' || this.symmetry === 'quadrant') { g.moveTo(cx, 0); g.lineTo(cx, this.docH); }
    if (this.symmetry === 'horizontal' || this.symmetry === 'quadrant') { g.moveTo(0, cy); g.lineTo(this.docW, cy); }
    if (this.symmetry === 'radial') for (let k = 0; k < RADIAL_COPIES; k++) ray(-Math.PI / 2 + (k * 2 * Math.PI) / RADIAL_COPIES);
    g.stroke();
    g.restore();
  }

  setFillMode(m: FillMode): void {
    if (this.fillG) this.endFill(true);
    if (m !== 'lasso' && this.lassoDraft.length) {
      this.lassoDraft = [];
      this.requestRender();
    }
    this.fillMode = m;
    saveJSON(FILL_MODE_KEY, m);
    this.onToolChange();
  }

  setFillAcross(n: number): void {
    this.fillAcross = Math.max(0, Math.min(12, Math.round(n)));
    saveJSON(FILL_ACROSS_KEY, this.fillAcross);
    this.onToolChange();
  }

  private fillMapCache: { d: Drawing; rev: number; key: string; map: FillMap } | null = null;
  private fillG: {
    pointerId: number;
    /** Rectangle / Ellipse: a second finger made it a square / circle; `raw` is the pointer's own point. */
    square?: boolean;
    raw?: [number, number];
    d: Drawing;
    mode: FillMode;
    /** Path of the lasso / leftover brush, or the drag's last point. */
    points: [number, number][];
    /** Seeds that filled something (replayed on the following drawings). */
    seeds: [number, number][];
    /** The fill plane before the gesture (for one undo step and for cancelling). */
    before: ImageData | null;
    selection: Area | null;
    /** Pixels filled so far in this gesture (a drag does not refill them). */
    painted: Uint8Array;
    box: Box4;
    /** Gradient fills: the area the gesture began in, and the direction dragged (null = the default). */
    area?: Area;
    grad?: Grad | null;
  } | null = null;
  private fillBusy = false;

  // -------------------------------------------------------------------------------------------
  // Gradient fills: Solid, Linear or Radial from the colour to the second colour. A tap fills the
  // area top to bottom (radial: from its centre); a drag sets the direction (radial: centre to edge).

  fillStyle: 'solid' | 'linear' | 'radial' = (() => { const v = loadJSON<string>(FILL_STYLE_KEY); return v === 'linear' || v === 'radial' ? v : 'solid'; })();
  color2 = loadJSON<string>(COLOR2_KEY) ?? '#ffffff';

  setFillStyle(s: 'solid' | 'linear' | 'radial'): void {
    // switching between Linear and Radial reshapes the gradient being edited; Solid keeps it
    if (this.gradEdit && s === 'solid') this.applyGradEdit();
    this.fillStyle = s;
    if (this.gradEdit) this.repaintGradEdit();
    saveJSON(FILL_STYLE_KEY, s);
    this.onToolChange();
  }

  setColor2(c: string): void {
    this.color2 = c;
    saveJSON(COLOR2_KEY, c);
    if (this.gradEdit) this.repaintGradEdit();
    this.onToolChange();
  }

  /** The two gradient colours change places. */
  swapColors(): void {
    const a = this.color;
    this.setColor(this.color2);
    this.setColor2(a);
  }

  /**
   * A gradient just filled, still adjustable: its start and end handles show on
   * the canvas; drag one to move it, drag the line to move both. Done, a tap elsewhere or another
   * tool keeps it (one undo step); Cancel puts the area back.
   */
  private gradEdit: { d: Drawing; area: Area; before: ImageData; box: Box4; grad: Grad; sel: Area | null; label: string; drag: { id: number; what: 'start' | 'end' | 'move'; x: number; y: number; g0: Grad } | null } | null = null;

  get gradEditing(): boolean {
    return this.gradEdit !== null;
  }

  private startGradEdit(d: Drawing, area: Area, before: ImageData, box: Box4, grad: Grad, sel: Area | null, label: string): void {
    this.gradEdit = { d, area, before, box: { ...box }, grad: { ...grad }, sel, label, drag: null };
    this.residency.updateThumb(d);
    this.requestRender();
    this.onToolChange();
  }

  /** Paint the area again with the gradient as it is now (and the current two colours). */
  private repaintGradEdit(): void {
    const ge = this.gradEdit;
    if (!ge) return;
    const a = ge.area;
    const rect = { x: a.x0, y: a.y0, w: a.x1 - a.x0 + 1, h: a.y1 - a.y0 + 1 };
    const back = new ImageData(rect.w, rect.h);
    for (let y = 0; y < rect.h; y++) {
      const from = ((rect.y + y) * this.docW + rect.x) * 4;
      back.data.set(ge.before.data.subarray(from, from + rect.w * 4), y * rect.w * 4);
    }
    putPixels(planeCanvas(ge.d, 'fill'), rect, back);
    this.paintMask(ge.d, a.mask, a, this.rgbOf(this.color), { ...ge.grad, kind: this.fillStyle === 'radial' ? 'radial' : 'linear' }, ge.sel);
    this.touchFill(ge.d);
  }

  /** Keep the gradient (one undo step). */
  applyGradEdit(): void {
    const ge = this.gradEdit;
    if (!ge) return;
    this.gradEdit = null;
    this.pushFill(ge.label, [this.fillEntry(ge.d, ge.before, ge.box)]);
    this.residency.updateThumb(ge.d);
    this.requestRender();
    this.onToolChange();
  }

  /** Put the area back as it was before the gradient. */
  cancelGradEdit(): void {
    const ge = this.gradEdit;
    if (!ge) return;
    this.gradEdit = null;
    const rect = { x: ge.box.x0, y: ge.box.y0, w: ge.box.x1 - ge.box.x0 + 1, h: ge.box.y1 - ge.box.y0 + 1 };
    const back = new ImageData(rect.w, rect.h);
    for (let y = 0; y < rect.h; y++) {
      const from = ((rect.y + y) * this.docW + rect.x) * 4;
      back.data.set(ge.before.data.subarray(from, from + rect.w * 4), y * rect.w * 4);
    }
    putPixels(planeCanvas(ge.d, 'fill'), rect, back);
    this.touchFill(ge.d);
    this.residency.updateThumb(ge.d);
    this.requestRender();
    this.onToolChange();
  }

  /** Which gradient handle a document point is on (start, end, the line between), if any. */
  private gradHit(x: number, y: number): 'start' | 'end' | 'move' | null {
    const ge = this.gradEdit;
    if (!ge) return null;
    const r = 26 / this.view.zoom;
    const g = ge.grad;
    if (Math.hypot(x - g.x1, y - g.y1) <= r) return 'end';
    if (Math.hypot(x - g.x0, y - g.y0) <= r) return 'start';
    // near the line between them: move the whole gradient
    const dx = g.x1 - g.x0, dy = g.y1 - g.y0, len2 = dx * dx + dy * dy || 1;
    const t = ((x - g.x0) * dx + (y - g.y0) * dy) / len2;
    if (t > 0 && t < 1 && Math.hypot(x - (g.x0 + dx * t), y - (g.y0 + dy * t)) <= r * 0.6) return 'move';
    return null;
  }

  private moveGradDrag(e: PointerEvent): void {
    const ge = this.gradEdit;
    const d = ge?.drag;
    if (!ge || !d) return;
    const p = this.toPoint(e, e.timeStamp);
    const dx = p.x - d.x, dy = p.y - d.y;
    const g = { ...d.g0 };
    if (d.what === 'start' || d.what === 'move') { g.x0 += dx; g.y0 += dy; }
    if (d.what === 'end' || d.what === 'move') { g.x1 += dx; g.y1 += dy; }
    ge.grad = g;
    this.repaintGradEdit();
  }

  /** The handles on the canvas (document space). */
  private drawGradHandles(g: CanvasRenderingContext2D): void {
    const ge = this.gradEdit;
    if (!ge) return;
    const z = this.view.zoom;
    const gr = ge.grad;
    g.save();
    g.lineWidth = 2 / z;
    g.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    g.setLineDash([]);
    if (this.fillStyle === 'radial') {
      g.setLineDash([6 / z, 5 / z]);
      g.beginPath();
      g.arc(gr.x0, gr.y0, Math.hypot(gr.x1 - gr.x0, gr.y1 - gr.y0), 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    for (const [w, c] of [[4, 'rgba(0,0,0,0.45)'], [2, '#fff']] as const) {
      g.lineWidth = w / z;
      g.strokeStyle = c;
      g.beginPath();
      g.moveTo(gr.x0, gr.y0);
      g.lineTo(gr.x1, gr.y1);
      g.stroke();
    }
    const knob = (x: number, y: number, fill: string) => {
      g.beginPath();
      g.arc(x, y, 11 / z, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.beginPath();
      g.arc(x, y, 8 / z, 0, Math.PI * 2);
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 1.5 / z;
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.beginPath();
      g.arc(x, y, 11 / z, 0, Math.PI * 2);
      g.stroke();
    };
    knob(gr.x0, gr.y0, this.color);
    knob(gr.x1, gr.y1, this.color2);
    g.restore();
  }

  /** The default gradient of an area: top to bottom, or from its centre to its farthest corner. */
  private defaultGrad(a: { x0: number; y0: number; x1: number; y1: number }): Grad {
    const cx = (a.x0 + a.x1 + 1) / 2, cy = (a.y0 + a.y1 + 1) / 2;
    if (this.fillStyle === 'radial') return { kind: 'radial', x0: cx, y0: cy, x1: a.x1 + 1, y1: a.y1 + 1 };
    return { kind: 'linear', x0: cx, y0: a.y0, x1: cx, y1: a.y1 + 1 };
  }

  /** The gradient a fill of this area uses now (null = solid colour). */
  private gradFor(a: { x0: number; y0: number; x1: number; y1: number }, dragged?: Grad | null): Grad | null {
    if (this.fillStyle === 'solid') return null;
    return dragged ? { ...dragged, kind: this.fillStyle } : this.defaultGrad(a);
  }

  /** The line art of a drawing as a fill map (line plane + vector strokes). */
  private fillMapOf(d: Drawing, frame = this.frame): FillMap {
    return prepareFill(this.lineAlpha(d, frame), this.docW, this.docH, this.fillOptions);
  }

  /** The lines that close Fill and Automatic areas, as alpha (with "use other layers", theirs too). */
  private lineAlpha(d: Drawing, frame = this.frame): Uint8Array {
    this.fillScratch ??= makeCanvas(this.docW, this.docH);
    const sg = this.fillScratch.getContext('2d', { willReadFrequently: true })!;
    sg.clearRect(0, 0, this.docW, this.docH);
    // with "use other layers", their lines at this frame close the areas too
    for (const o of [d, ...this.referDrawings(frame)]) {
      sg.drawImage(o.line, 0, 0);
      for (const v of o.vectors) drawVectorStroke(sg, v, this.lengthOf(v));
    }
    const px = sg.getImageData(0, 0, this.docW, this.docH).data;
    const alpha = new Uint8Array(this.docW * this.docH);
    for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3]!;
    return alpha;
  }

  /** Compare only committed current-drawing ink, reconstructing pre-stroke raster pixels. */
  private inkAlpha(d: Drawing, vectors: StrokeRecord[], before?: { rect: Rect; before: ImageData }): Uint8Array {
    this.fillScratch ??= makeCanvas(this.docW, this.docH);
    const g = this.fillScratch.getContext('2d', { willReadFrequently: true })!;
    g.clearRect(0, 0, this.docW, this.docH); g.drawImage(d.line, 0, 0);
    if (before) g.putImageData(before.before, before.rect.x, before.rect.y);
    for (const v of vectors) drawVectorStroke(g, v, this.lengthOf(v));
    const rgba = g.getImageData(0, 0, this.docW, this.docH).data, alpha = new Uint8Array(this.docW * this.docH);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3]!;
    return alpha;
  }

  private automaticPaint(d: Drawing, ctx: AutoPaintStroke, oldVectors: StrokeRecord[], raster?: { rect: Rect; before: ImageData }): FillEntry | null {
    if (!this.autoPaintSupported) throw new Error('This page exceeds the Auto Paint limit for this device. Ink was kept; use a smaller canvas for automatic paint.');
    const beforeAlpha = this.inkAlpha(d, oldVectors, raster), afterAlpha = this.inkAlpha(d, d.vectors);
    const area = newlyEnclosed(beforeAlpha, afterAlpha, this.docW, this.docH);
    if (!area) return null;
    if (ctx.mask && !this.residency.isReady(ctx.mask)) throw new Error('The layer mask is still loading. Ink was kept; automatic paint was skipped.');
    const mask = ctx.mask ? this.inkAlpha(ctx.mask, ctx.mask.vectors) : null;
    const rect = { x: area.x0, y: area.y0, w: area.x1 - area.x0 + 1, h: area.y1 - area.y0 + 1 };
    const before = d.fill?.getContext('2d')!.getImageData(rect.x, rect.y, rect.w, rect.h) ?? new ImageData(rect.w, rect.h);
    const after = new ImageData(new Uint8ClampedArray(before.data), rect.w, rect.h), rgb = this.rgbOf(ctx.color);
    let count = 0;
    for (let y = 0; y < rect.h; y++) for (let x = 0; x < rect.w; x++) {
      const i = (rect.y + y) * this.docW + rect.x + x, o = (y * rect.w + x) * 4;
      if (!area.mask[i] || (ctx.selection && !ctx.selection[i]) || mask?.[i] === 255 || before.data[o + 3]! > 0) continue;
      after.data[o] = (rgb >> 16) & 255; after.data[o + 1] = (rgb >> 8) & 255; after.data[o + 2] = rgb & 255; after.data[o + 3] = 255; count++;
    }
    if (!count) return null;
    const target = planeCanvas(d, 'fill'); putPixels(target, rect, after);
    return { d, target, rect, before, after };
  }

  /** Both planes are final before History/autosave is notified. Redo never reruns detection. */
  private recordInk(cmd: Command, d: Drawing, ctx: AutoPaintStroke | undefined, oldVectors: StrokeRecord[], raster?: { rect: Rect; before: ImageData }): void {
    let fill: FillEntry | null = null;
    if (ctx) try { fill = this.automaticPaint(d, ctx, oldVectors, raster); }
    catch (e) { this.onNotice?.(e instanceof Error ? e.message : 'Automatic paint could not finish. Ink was kept.'); }
    const patch = fill;
    this.history.push(patch ? {
      label: 'Ink & Paint', drawings: [d],
      do: () => { putPixels(patch.target, patch.rect, patch.after); cmd.do(); },
      undo: () => { putPixels(patch.target, patch.rect, patch.before); cmd.undo(); },
    } : cmd);
    this.touch(d);
  }

  /** The current drawing's fill map, reused while its lines stay the same. */
  private fillMapFor(d: Drawing): FillMap {
    const key = `${JSON.stringify(this.fillOptions)}|${d.vectors.length}|${this.referDrawings(this.frame)
      .map((o) => `${o.id}:${o.rev}:${o.vectors.length}`)
      .join(',')}`;
    const c = this.fillMapCache;
    if (c && c.d === d && c.rev === d.rev && c.key === key) return c.map;
    const map = this.fillMapOf(d);
    this.fillMapCache = { d, rev: d.rev, key, map };
    return map;
  }

  /** Mark a drawing changed by a fill: its lines did not change, so its fill map stays valid. */
  private touchFill(d: Drawing): void {
    const c = this.fillMapCache;
    const keep = c !== null && c.d === d && c.rev === d.rev;
    this.touch(d);
    if (keep && c) c.rev = d.rev;
  }

  private rgbOf(color: string): number {
    return parseInt(color.replace('#', ''), 16) & 0xffffff;
  }

  /** Paint mask pixels (inside `box`) in one colour on a drawing's fill plane; returns the changed box. */
  private paintMask(d: Drawing, mask: Uint8Array, box: Box4, rgb: number, grad: Grad | null = null, sel?: Area | null): void {
    const selection = sel !== undefined ? sel : this.fillG?.selection;
    const selMask = selection?.mask, soft = selection?.soft;
    const target = planeCanvas(d, 'fill');
    const tg = target.getContext('2d')!;
    const rect = { x: box.x0, y: box.y0, w: box.x1 - box.x0 + 1, h: box.y1 - box.y0 + 1 };
    const img = tg.getImageData(rect.x, rect.y, rect.w, rect.h);
    const before = soft ? img.data.slice() : img.data;
    const [r, g, b] = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
    const c2 = this.rgbOf(this.color2);
    const [r2, g2, b2] = [(c2 >> 16) & 255, (c2 >> 8) & 255, c2 & 255];
    for (let yy = 0; yy < rect.h; yy++) {
      for (let xx = 0; xx < rect.w; xx++) {
        const i = (rect.y + yy) * this.docW + rect.x + xx;
        if (!mask[i] || (selMask && !selMask[i])) continue;
        const o = (yy * rect.w + xx) * 4;
        if (grad) {
          const t = gradientAt(grad, rect.x + xx + 0.5, rect.y + yy + 0.5);
          img.data[o] = r + (r2 - r) * t;
          img.data[o + 1] = g + (g2 - g) * t;
          img.data[o + 2] = b + (b2 - b) * t;
        } else {
          img.data[o] = r;
          img.data[o + 1] = g;
          img.data[o + 2] = b;
        }
        const w = soft ? soft[i]! / 255 : 1;
        if (w < 1) {
          // a feathered edge: the new colour goes over what was there at the edge's weight
          const oldA = before[o + 3]! / 255, outA = w + oldA * (1 - w);
          for (let k = 0; k < 3; k++) img.data[o + k] = outA > 0 ? (img.data[o + k]! * w + before[o + k]! * oldA * (1 - w)) / outA : 0;
          img.data[o + 3] = Math.round(outA * 255);
        } else img.data[o + 3] = 255;
      }
    }
    putPixels(target, rect, img);
  }

  private beginFill(e: PointerEvent): void {
    if (this.fillBusy || this.fillG) return;
    if (this.gradEdit) this.applyGradEdit();
    if (this.project.isPlaceholder) this.project.editLayer();
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    const p = this.toPoint(e, e.timeStamp);
    if (this.fillMode === 'lasso' && !this.lassoDraft.length) this.opOverride = e.shiftKey ? 'add' : e.altKey ? 'subtract' : null;
    // Press inside the selection and drag: the selected art moves with the pen or finger, and lifting
    // applies it, so moving needs no trip to Transform (Colour keeps its drag for how many shades).
    if (this.fillMode === 'lasso' && !this.lassoDraft.length && !this.opOverride && this.selectOp === 'new' && this.selectShape !== 'color' && this.insideSelection(p.x, p.y) && this.beginTransform()) {
      this.quickMove = { x: p.x, y: p.y };
      this.onDown(e);
      return;
    }
    if (this.fillMode === 'lasso' && this.selectShape === 'auto') {
      this.beginAuto(e, p.x, p.y);
      return;
    }
    if (this.fillMode === 'lasso' && this.selectShape === 'color') {
      this.beginWand(e, p.x, p.y);
      return;
    }
    const before = this.fillMode === 'lasso' ? null : planeCanvas(d, 'fill').getContext('2d')!.getImageData(0, 0, this.docW, this.docH);
    this.fillG = { pointerId: e.pointerId, d, mode: this.fillMode, points: [[p.x, p.y]], seeds: [], before, selection: this.spatialSelection, painted: new Uint8Array(this.fillMode === 'lasso' ? 0 : this.docW * this.docH), box: emptyBox() };
    if (this.fillMode === 'tap') this.fillSeed(p.x, p.y, false);
    this.onStrokeState(true);
    this.requestRender();
  }

  /** One seed of a tap or drag fill (skipped where this gesture already filled). */
  private fillSeed(fx: number, fy: number, exact: boolean): void {
    const g = this.fillG;
    if (!g) return;
    const x = Math.floor(fx);
    const y = Math.floor(fy);
    if (x < 0 || y < 0 || x >= this.docW || y >= this.docH || g.painted[y * this.docW + x]) return;
    const r = fillFrom(this.fillMapFor(g.d), x, y, exact, g.selection?.mask);
    if (!r) return;
    if (!g.area) g.area = r;
    this.paintMask(g.d, r.mask, r, this.rgbOf(this.color), this.gradFor(r, g.grad));
    for (let yy = r.y0; yy <= r.y1; yy++) for (let xx = r.x0; xx <= r.x1; xx++) if (r.mask[yy * this.docW + xx]) g.painted[yy * this.docW + xx] = 1;
    grow4(g.box, r);
    g.seeds.push([x, y]);
    this.touchFill(g.d);
  }

  private fillMove(e: PointerEvent): void {
    const g = this.fillG;
    if (!g) return;
    const events = e.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) {
      const p = this.toPoint(ev, ev.timeStamp);
      const last = g.points[g.points.length - 1]!;
      if (g.mode === 'tap' && this.fillStyle !== 'solid' && g.area) {
        // gradient: the drag is its direction (radial: centre to edge), shown live
        const [sx, sy] = g.points[0]!;
        if (Math.hypot(p.x - sx, p.y - sy) < 6 / this.view.zoom) continue;
        g.grad = { kind: this.fillStyle, x0: sx, y0: sy, x1: p.x, y1: p.y };
        const a = g.area;
        const rect = { x: a.x0, y: a.y0, w: a.x1 - a.x0 + 1, h: a.y1 - a.y0 + 1 };
        const back = new ImageData(rect.w, rect.h);
        for (let y = 0; y < rect.h; y++) {
          const from = ((rect.y + y) * this.docW + rect.x) * 4;
          back.data.set(g.before!.data.subarray(from, from + rect.w * 4), y * rect.w * 4);
        }
        putPixels(planeCanvas(g.d, 'fill'), rect, back);
        this.paintMask(g.d, a.mask, a, this.rgbOf(this.color), g.grad);
        this.touchFill(g.d);
      } else if (g.mode === 'tap') {
        // drag fill: every area the finger passes over, sampled every 2 px so thin areas are not skipped
        const steps = Math.max(1, Math.ceil(Math.hypot(p.x - last[0], p.y - last[1]) / 2));
        for (let k = 1; k <= steps; k++) this.fillSeed(last[0] + ((p.x - last[0]) * k) / steps, last[1] + ((p.y - last[1]) * k) / steps, true);
        g.points[g.points.length - 1] = [p.x, p.y];
      } else if (g.mode === 'lasso' && (this.selectShape === 'rect' || this.selectShape === 'ellipse')) {
        g.raw = [p.x, p.y];
        g.points[1] = g.square ? this.squareEnd(g.points[0]!, g.raw) : g.raw;
      }
      else if (g.mode === 'lasso' && this.selectShape === 'poly') g.points = [[p.x, p.y]];
      else if (Math.hypot(p.x - last[0], p.y - last[1]) >= 1.5 / this.view.zoom) g.points.push([p.x, p.y]);
    }
    this.requestRender();
  }

  /** Radius of the leftover brush (document px): half the brush size, at least 4. */
  private leftoverRadius(): number {
    return Math.max(4, this.brush.size / 2);
  }

  private endFill(cancel: boolean): void {
    const g = this.fillG;
    if (!g) return;
    this.fillG = null;
    this.onStrokeState(false);
    const d = g.d;
    if (g.mode === 'lasso') {
      if (!cancel) {
        if (this.selectShape === 'poly') {
          // a corner: press where it goes (drag to place it exactly), lift to set it; the first dot closes
          const v = g.points.at(-1)!;
          const first = this.lassoDraft[0];
          if (first && this.lassoDraft.length >= 3 && Math.hypot(v[0] - first[0], v[1] - first[1]) <= 18 / this.view.zoom) this.finishLasso();
          else {
            const last = this.lassoDraft.at(-1);
            if (!last || Math.hypot(v[0] - last[0], v[1] - last[1]) > 2 / this.view.zoom) this.lassoDraft = [...this.lassoDraft, v];
          }
        } else if (this.selectShape === 'free') {
          const [sx, sy] = this.lassoDraft[0] ?? g.points[0]!;
          const [ex, ey] = g.points.at(-1)!;
          const closing = this.lassoDraft.length >= 3 && Math.hypot(ex - sx, ey - sy) <= 14 / this.view.zoom;
          const hadDraft = this.lassoDraft.length > 0;
          this.lassoDraft = [...this.lassoDraft, ...g.points];
          if (closing || (!hadDraft && g.points.length >= 3)) this.finishLasso();
        } else if (g.points.length > 1) {
          const pts = this.shapePoints(g.points[0]!, g.points.at(-1)!);
          const area = polygonMask(pts, this.docW, this.docH);
          if (area) this.takeSelection(area, pts, false);
        }
      }
      this.requestRender();
      // a new selection stays a selection; Transform is its own action
      this.onToolChange();
      return;
    }
    const target = planeCanvas(d, 'fill');
    if (cancel) {
      target.getContext('2d')!.putImageData(g.before!, 0, 0);
      this.touchFill(d);
      return;
    }
    const color = this.rgbOf(this.color);
    if (g.mode === 'leftover') {
      const brush = brushMask(g.points, this.leftoverRadius(), this.docW, this.docH);
      if (brush) {
        const rad = this.leftoverRadius();
        const fillPx = target.getContext('2d')!.getImageData(0, 0, this.docW, this.docH).data;
        const holes = leftoverHoles(fillPx, this.fillMapFor(d).alpha, this.docW, this.docH, brush, {
          threshold: this.fillOptions.threshold,
          maxArea: Math.max(64, Math.round(Math.PI * rad * rad * 3)),
          under: this.fillOptions.under,
          fallback: color,
        });
        for (const hole of holes) {
          const m = new Uint8Array(this.docW * this.docH);
          const box = emptyBox();
          for (const i of hole.pixels) {
            if (g.selection && !g.selection.mask[i]) continue;
            m[i] = 1;
            const x = i % this.docW;
            grow4(box, { x0: x, y0: (i - x) / this.docW, x1: x, y1: (i - x) / this.docW });
          }
          if (box.x1 >= 0) {
            this.paintMask(d, m, box, hole.rgb);
            grow4(g.box, box);
          }
        }
      }
    }
    if (g.box.x1 < 0) {
      this.requestRender();
      return;
    }
    this.touchFill(d);
    // a gradient on one area: its handles stay up to adjust (Fill across fills straight away)
    if (g.mode === 'tap' && this.fillStyle !== 'solid' && g.area && !(this.fillAcross > 0 && !g.selection)) {
      this.startGradEdit(d, g.area, g.before!, g.box, g.grad ?? this.defaultGrad(g.area), g.selection, 'Gradient fill');
      return;
    }
    const entries = [this.fillEntry(d, g.before!, g.box)];
    const label = g.mode === 'leftover' ? 'Fill leftovers' : g.seeds.length > 1 ? 'Drag fill' : 'Fill';
    if (this.fillAcross > 0 && !g.selection && g.mode !== 'leftover') void this.fillFollowing(d, g.seeds, color, entries, label, g.grad ?? null);
    else this.pushFill(label, entries);
  }

  private finishLasso(): void {
    const points = this.lassoDraft;
    this.lassoDraft = [];
    const area = polygonMask(points, this.docW, this.docH);
    if (area) this.takeSelection(area, points, false);
    this.requestRender();
    this.onToolChange();
  }

  /** Before / after of the changed box of a drawing's fill plane (the plane already shows "after"). */
  private fillEntry(d: Drawing, before: ImageData, box: Box4): FillEntry {
    const target = planeCanvas(d, 'fill');
    const rect = { x: box.x0, y: box.y0, w: box.x1 - box.x0 + 1, h: box.y1 - box.y0 + 1 };
    const b = new ImageData(rect.w, rect.h);
    for (let y = 0; y < rect.h; y++) {
      const from = ((rect.y + y) * before.width + rect.x) * 4;
      b.data.set(before.data.subarray(from, from + rect.w * 4), y * rect.w * 4);
    }
    return { d, target, rect, before: b, after: target.getContext('2d')!.getImageData(rect.x, rect.y, rect.w, rect.h) };
  }

  private pushFill(label: string, entries: FillEntry[]): void {
    this.history.push({
      label,
      drawings: entries.map((e) => e.d),
      do: () => {
        for (const e of entries) {
          putPixels(e.target, e.rect, e.after);
          this.touchFill(e.d);
        }
      },
      undo: () => {
        for (const e of entries) {
          putPixels(e.target, e.rect, e.before);
          this.touchFill(e.d);
        }
      },
    });
  }

  /** Repeat a fill at the same spot on the next drawings (distinct, holds skipped). One undo step for all. */
  private async fillFollowing(first: Drawing, seeds: [number, number][], rgb: number, entries: FillEntry[], label: string, grad: Grad | null = null): Promise<void> {
    this.fillBusy = true;
    try {
      const ex = this.project.exposures;
      const next = neighborDrawings(ex, this.lf, 0, this.fillAcross)
        .after.map((n) => this.project.drawing(n.drawing))
        .filter((x) => x !== first);
      const layer = this.project.layer;
      for (const d of next) {
        await this.residency.pin(d);
        try {
          // the other layers are read at this drawing's own frame
          const at = ex.findIndex((e, i) => e.drawing === d.id && startOf(ex, i) > this.lf);
          const map = this.fillMapOf(d, layer.start + (at >= 0 ? startOf(ex, at) : this.lf));
          const target = planeCanvas(d, 'fill');
          const before = target.getContext('2d')!.getImageData(0, 0, this.docW, this.docH);
          const box = emptyBox();
          const painted = new Uint8Array(this.docW * this.docH);
          const results = seeds.map(([x, y], k) => (painted[y * this.docW + x] ? null : fillFrom(map, x, y, k > 0)));
          for (const r of results) {
            if (!r) continue;
            this.paintMask(d, r.mask, r, rgb, this.gradFor(r, grad));
            for (let yy = r.y0; yy <= r.y1; yy++) for (let xx = r.x0; xx <= r.x1; xx++) if (r.mask[yy * this.docW + xx]) painted[yy * this.docW + xx] = 1;
            grow4(box, r);
          }
          if (box.x1 >= 0) {
            this.touch(d);
            entries.push(this.fillEntry(d, before, box));
          }
        } finally {
          this.residency.unpin(d);
        }
      }
    } finally {
      this.fillBusy = false;
      this.pushFill(entries.length > 1 ? `${label} (${entries.length} drawings)` : label, entries);
    }
  }

  private tintCache: { area: Area; canvas: HTMLCanvasElement } | null = null;

  /** An exact selection (Automatic, combined) shows as a light tint over what is selected. */
  private drawSelectionTint(g: CanvasRenderingContext2D, a: Area): void {
    if (this.tintCache?.area !== a) {
      const W = this.docW, H = this.docH;
      const c = makeCanvas(W, H);
      const cg = c.getContext('2d')!;
      const img = cg.createImageData(W, H);
      for (let i = 0; i < a.mask.length; i++) if (a.mask[i]) { img.data[i * 4] = 255; img.data[i * 4 + 1] = 90; img.data[i * 4 + 2] = 138; img.data[i * 4 + 3] = 70; }
      cg.putImageData(img, 0, 0);
      this.tintCache = { area: a, canvas: c };
    }
    g.drawImage(this.tintCache.canvas, 0, 0);
  }

  /** The lasso or leftover path while the pen is down (document space, on top of the drawing). */
  private drawFillPath(g: CanvasRenderingContext2D): void {
    // the Letter tool's stroke and tail handles (document space)
    if (this.lettering) this.letters.drawOverlay(g);
    const selected = this.spatialSelection ? this.spatial : null;
    if (selected?.exact && !this.fillG && !this.xf) this.drawSelectionTint(g, selected.area);
    const free = this.fillG?.mode === 'lasso' && (this.selectShape === 'free' || this.selectShape === 'poly') ? this.fillG.points : [];
    const tip = this.selectShape === 'poly' && this.lassoDraft.length && !free.length && this.polyTip ? [this.polyTip] : [];
    const draft = this.lassoDraft.length || free.length === 1 ? [...this.lassoDraft, ...free, ...tip] : [];
    if (draft.length) {
      const z = this.view.zoom;
      g.save();
      g.strokeStyle = '#ff5a8a';
      g.lineWidth = 1.5 / z;
      g.setLineDash([6 / z, 4 / z]);
      g.beginPath();
      g.moveTo(...draft[0]!);
      for (const p of draft.slice(1)) g.lineTo(...p);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.arc(...draft[0]!, 6 / z, 0, 2 * Math.PI);
      g.fillStyle = '#fff';
      g.fill();
      g.stroke();
      g.restore();
      return;
    }
    let f = this.fillG ?? (selected ? { mode: 'lasso', points: this.transformedPoints() ?? selected.points } : null);
    if (f && this.fillG && f.mode === 'lasso' && (this.selectShape === 'rect' || this.selectShape === 'ellipse') && f.points.length > 1) f = { ...f, points: this.shapePoints(f.points[0]!, f.points[f.points.length - 1]!) };
    if (!f || f.mode === 'tap' || f.points.length < 2) return;
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(f.points[0]![0], f.points[0]![1]);
    for (const p of f.points) g.lineTo(p[0], p[1]);
    if (f.mode === 'lasso') {
      g.closePath();
      g.fillStyle = 'rgba(255, 90, 138, 0.12)';
      g.fill();
      if (!this.fillG) {
        // marching ants: dark and light dashes crawling round the selection
        const z = this.view.zoom;
        const dash = 6 / z;
        const off = ((performance.now() / 60) % 12) / z;
        g.lineWidth = 1.5 / z;
        g.setLineDash([dash, dash]);
        g.lineDashOffset = -off;
        g.strokeStyle = '#111';
        g.stroke();
        g.lineDashOffset = -off - dash;
        g.strokeStyle = '#fff';
        g.stroke();
        g.restore();
        this.drawTransformHandles(g);
        return;
      }
      g.setLineDash([6 / this.view.zoom, 4 / this.view.zoom]);
      g.lineWidth = 1.5 / this.view.zoom;
      g.strokeStyle = '#ff5a8a';
    } else {
      g.lineWidth = this.leftoverRadius() * 2;
      g.strokeStyle = 'rgba(255, 90, 138, 0.3)';
    }
    g.stroke();
    g.restore();
  }

  setBrush(b: BrushSettings, recall = true): void {
    this.brushPreferences = rememberBrush(this.brushPreferences, this.brush);
    this.brush = cloneBrush(recall ? recalledBrush(this.brushPreferences, b) : b);
    this.brushPreferences = usedBrush(this.brushPreferences, b.name);
    if (b.tipImage) void loadTip(b.tipImage);
    if (b.dual?.tipImage) void loadTip(b.dual.tipImage);
    if (b.grainImage) void loadGrain(b.grainImage);
    if(b.vectorStyle) this.setTool('pen');
    this.brushChanged();
  }

  brushChanged(): void {
    this.brushPreferences = rememberBrush(this.brushPreferences, this.brush);
    saveJSON(BRUSH_PREFS_KEY, this.brushPreferences);
    saveJSON(BRUSH_KEY, this.brush);
    this.onBrushChange();
  }

  openVectorRestyle(): void { showVectorRestyle(this); }

  /** A reviewable preview without mutating the document or exposing draft art to autosave. */
  previewVectorRestyle(defaultWeight = false): { count:number; paint(g:CanvasRenderingContext2D):void; apply():boolean } | null {
    if(this.live || this.xf || this.playing || this.blankPage || this.editingMask || this.project.layer.locked) {
      this.onNotice?.('Finish the current action and choose an unlocked drawing to restyle lines.');return null;
    }
    const d=this.drawing;
    if(!this.residency.isReady(d)) {this.onNotice?.('This drawing is still loading.');return null;}
    const mask=this.spatialSelection?.mask;
    const id=this.pointStroke?.id;
    const chosen=d.vectors.filter(v=>v.tool==='pen' && !v.shape && (id?v.id===id:!!mask && vectorSelected(v,mask,this.docW,this.docH)));
    if(!chosen.length) {this.onNotice?.('Edit a vector line’s points, or select complete vector lines on the canvas, then apply a brush.');return null;}
    const before=d.vectors, project=this.project, comp=project.activeComp, layer=project.activeLayer, frame=this.frame;
    const selected=new Set(chosen);
    let after:StrokeRecord[];
    try {
      after=before.flatMap(v=>{
        if(!selected.has(v))return [v];
        const brush=cloneBrush(this.brush);
        if(!defaultWeight) {
          // Reapplying a nib uses document units. Preserve uniform weight exactly and use
          // area-equivalent weight after stretching; directional widths cannot all match.
          const m=v.style?.matrix,scale=m?Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2])):1;
          brush.size=v.brush.size*scale;brush.sizeDyn=structuredClone(v.brush.sizeDyn);brush.taperStart=v.brush.taperStart*scale;brush.taperEnd=v.brush.taperEnd*scale;
          if(brush.vectorStyle && brush.size>4096)throw new Error('This transformed line exceeds the brush weight limit. Preview using the brush’s weight instead.');
        }
        const points=v.points.map(p=>{const {u:_,...q}=p;return defaultWeight?{...q,w:1}:q;});
        const next=prepareVectorStroke({...v,style:undefined,brush,points});
        if(!mask)return [next];
        // The canvas selection is a restriction on the edit, not permission to discard the
        // original brush outside it. Keep both appearances under complementary saved clips.
        const outside=clipStrokeToMask(v,mask,this.docW,this.docH,'outside').map(r=>({...r,id:newStrokeId()}));
        const inside=clipStrokeToMask(next,mask,this.docW,this.docH).map((r,i)=>({...r,id:i?newStrokeId():v.id}));
        return [...outside,...inside];
      });
      assertVectorBudget([...this.project.drawings.values()].flatMap(drawing=>drawing===d?after:drawing.vectors));
    } catch(e) {this.onNotice?.(e instanceof Error?e.message:'The brush could not be applied.');return null;}
    return {count:chosen.length,
      paint:(g)=>{g.save();g.scale(g.canvas.width/this.docW,g.canvas.height/this.docH);paintDrawing(g,{...d,vectors:after});g.restore();},
      apply:()=>{
        if(this.project!==project || project.activeComp!==comp || project.activeLayer!==layer || this.frame!==frame || this.drawing!==d || d.vectors!==before || project.layer.locked || this.editingMask) {this.onNotice?.('The drawing changed. Open the brush preview again.');return false;}
        d.vectors=after;return this.pushVectors('Apply vector brush',d,before);
      }};
  }

  toggleBrushFavorite(name: string): void {
    this.brushPreferences = favoriteBrush(this.brushPreferences, name);
    saveJSON(BRUSH_PREFS_KEY, this.brushPreferences);
  }

  renameBrushPreferences(from: string, to: string): void {
    this.brushPreferences = renameBrush(this.brushPreferences, from, to);
    if (this.brush.name === from) {
      this.brush.name = to;
      this.brushChanged();
    } else saveJSON(BRUSH_PREFS_KEY, this.brushPreferences);
  }

  forgetBrushPreferences(name: string): void {
    if (this.brush.name === name) this.setBrush(PRESETS[0]!);
    this.brushPreferences = forgetBrush(this.brushPreferences, name);
    saveJSON(BRUSH_PREFS_KEY, this.brushPreferences);
  }

  setColor(c: string): void {
    this.color = c;
    saveJSON(COLOR_KEY, c);
    if (this.gradEdit) this.repaintGradEdit();
    this.onColorChange();
  }

  /** Opens the Layers popover next to a button (set by main). */
  openLayers: ((anchor: HTMLElement) => void) | null = null;
  /** Draw inside an asset's source, on one of its layers; set by the shell (Assets). */
  editAssetSource: ((comp: string, layer?: string) => void) | null = null;
  /** Open a layer's Effects card; set by the shell. */
  openEffects: ((layerId: string) => void) | null = null;
  /** Open the media picker (pictures, movies, sounds); set by the shell. */
  pickMedia: (() => void) | null = null;
  pasteMedia: (() => void) | null = null;
  copyVisible: (() => void) | null = null;
  pickAssetMedia: (() => void) | null = null;
  importAssetArchive: ((file: File, frame: number) => Promise<void>) | null = null;

  /** Shows a short message to the person (the file UI sets it to a toast), with an optional fix button. */
  /** `slot`: a newer notice with the same slot replaces this one (mode switches do not pile up). */
  onNotice: ((message: string, action?: { label: string; run: () => void }, slot?: string) => void) | null = null;
  editTitle: ((id?: string) => void) | null = null;
  openSymbol: ((id: string) => void) | null = null;
  openVectorObjects: ((id?: string) => void) | null = null;
  openLayout: (() => void) | null = null;
  convertTitle: ((id: string) => void) | null = null;
  /** Pixel edits require deliberate conversion; mask and layer transforms remain editable. */
  private titlePaintBlocked(allowMask = false): boolean {
    if ((allowMask && this.editingMask) || this.project.isPlaceholder) return false;
    const layer = this.project.layer;
    if (!layer.title) return false;
    this.onNotice?.('This is an editable title. Convert it to paint before changing its pixels.', { label: 'Convert to paint', run: () => this.convertTitle?.(layer.id) });
    return true;
  }


  /** Fires when the colour changes (the toolbar's colour circle follows). */
  onColorChange: () => void = () => {};

  // -------------------------------------------------------------------------------------------
  // Commands

  undo(): void {
    if (this.gradEdit) return this.cancelGradEdit();
    this.stepHistory('undo');
  }

  redo(): void {
    this.stepHistory('redo');
  }

  /**
   * Bring back the steps you undid before your last new edit (the recovery point). The newer
   * edits are undone and kept as the recovery point in turn, so this switches back and forth.
   */
  recoverUndone(): void {
    if (this.strokeActive || !this.history.recoverable) return;
    this.historyChain = this.historyChain.then(async () => {
      const ids = new Set(this.history.recoveryNeeds.flatMap((c) => c.drawings ?? []).map((x) => x.id));
      const need = [...ids].map((id) => this.project.drawings.get(id)).filter((d): d is Drawing => !!d && !this.residency.isReady(d));
      if (need.length) await Promise.all(need.map((d) => this.residency.ensure(d)));
      const label = this.history.recoverable;
      if (!this.history.restoreBranch()) return;
      this.onNotice?.(`Brought back your undone steps. Redo replays them, starting with ${label}. Bring back undone steps again returns to your newer edit.`);
      this.requestRender(); this.onDocChanged(); this.onToolChange();
    });
  }

  /** Undo/redo, first bringing back any parked drawing the step touches. Steps run in order. */
  private stepHistory(dir: 'undo' | 'redo'): void {
    if (this.strokeActive) return;
    this.historyChain = this.historyChain.then(async () => {
      if (this.strokeActive) return;
      const cmd = dir === 'undo' ? this.history.peekUndo() : this.history.peekRedo();
      if (!cmd) return;
      const need = (cmd.drawings ?? []).map((x) => this.project.drawings.get(x.id)).filter((d): d is Drawing => !!d && !this.residency.isReady(d));
      if (need.length) await Promise.all(need.map((d) => this.residency.ensure(d)));
      if (dir === 'undo') this.history.undo();
      else this.history.redo();
      // A restored storyboard guide may have lost focus while it was absent on Undo.
      // Story's panel commands must edit that guide, never the fallback drawing layer.
      if (this.workspace === 'board' && this.board && this.project.activeLayer !== this.board.id) {
        this.enterBoard(); this.onFrameChange();
      }
      this.requestRender();
    });
  }

  /** Clear the current drawing (undoable). */
  clearFrame(): void {
    if (this.titlePaintBlocked()) return;
    if (this.live) return;
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    this.onRisky('Before clear drawing');
    const g = d.line.getContext('2d');
    if (!g) return;
    const full = { x: 0, y: 0, w: this.docW, h: this.docH };
    const before = g.getImageData(0, 0, this.docW, this.docH);
    const fillCanvas = d.fill;
    const fg = fillCanvas?.getContext('2d') ?? null;
    const fillBefore = fg ? fg.getImageData(0, 0, this.docW, this.docH) : null;
    const vectors = d.vectors;
    this.history.push(
      {
        label: 'Clear drawing',
        drawings: [d],
        do: () => {
          g.clearRect(0, 0, this.docW, this.docH);
          fg?.clearRect(0, 0, this.docW, this.docH);
          d.vectors = [];
          this.touch(d);
        },
        undo: () => {
          putPixels(d.line, full, before);
          if (fillCanvas && fillBefore) putPixels(fillCanvas, full, fillBefore);
          d.vectors = vectors;
          this.touch(d);
        },
      },
      false,
    );
  }

  // -------------------------------------------------------------------------------------------
  // Layer masks: paint hides the layer (on all its frames) without erasing it; the eraser on the
  // mask reveals again. Delete the mask to show everything.

  private maskEditingOn = false;
  private maskScratch: HTMLCanvasElement | null = null;

  /** The mask of the layer you draw on, if it has one. */
  get maskDrawing(): Drawing | null {
    const l = this.project.isPlaceholder ? null : this.project.layer;
    return l && l.kind === 'drawings' && l.mask ? (this.project.drawings.get(l.mask) ?? null) : null;
  }

  /** Brushes paint on the mask instead of the art. */
  get editingMask(): boolean {
    return this.maskEditingOn && this.maskDrawing !== null;
  }

  setMaskEditing(on: boolean): void {
    if (this.strokeActive) return;
    this.maskEditingOn = on && this.maskDrawing !== null;
    if (this.maskEditingOn && this.tool !== 'brush' && this.tool !== 'eraser' && this.tool !== 'pen') this.setTool('brush');
    this.requestRender();
    this.onToolChange();
    this.onFrameChange();
  }

  addMask(): void {
    if (this.strokeActive) return;
    const l = this.project.isPlaceholder ? null : this.project.layer;
    if (!l || l.kind !== 'drawings' || l.mask) return;
    const d = this.project.newDrawing();
    const id = l.id;
    this.editor.edit('Add mask', (c) => { const x = c.layers.find((y) => y.id === id); if (x && x.kind === 'drawings') x.mask = d.id; });
    this.setMaskEditing(true);
    this.onNotice?.('Mask on: paint to hide parts of this layer, erase to bring them back.');
  }

  deleteMask(): void {
    if (this.strokeActive) return;
    const l = this.project.layer;
    if (l.kind !== 'drawings' || !l.mask) return;
    const id = l.id;
    this.maskEditingOn = false;
    this.editor.edit('Delete mask', (c) => { const x = c.layers.find((y) => y.id === id); if (x && x.kind === 'drawings') delete x.mask; });
    this.requestRender();
    this.onToolChange();
    this.onFrameChange();
  }

  /** Fill layer: the current drawing's FILL becomes the colour, everywhere. One undo step. */
  fillDrawing(): void {
    if (this.titlePaintBlocked()) return;
    if (this.live || this.blankPage) return;
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    const c = planeCanvas(d, 'fill');
    const g = c.getContext('2d')!;
    const full = { x: 0, y: 0, w: this.docW, h: this.docH };
    const before = g.getImageData(0, 0, this.docW, this.docH);
    const color = this.color;
    this.history.push(
      {
        label: 'Fill layer',
        drawings: [d],
        do: () => { g.fillStyle = color; g.fillRect(0, 0, this.docW, this.docH); this.touch(d); },
        undo: () => { putPixels(c, full, before); this.touch(d); },
      },
      false,
    );
  }

  /**
   * Convert paint between Ink and Colour on the current drawing (for a stroke drawn on the wrong one):
   * 'toColour' moves Ink's paint under, 'toInk' moves Colour's paint on top, 'swap' trades them.
   * Raster paint only (vector lines stay). One undo step.
   */
  convertPlane(mode: 'toColour' | 'toInk' | 'swap'): void {
    if (this.titlePaintBlocked()) return;
    if (this.live || this.blankPage) return;
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    const w = this.docW, h = this.docH, full = { x: 0, y: 0, w, h };
    const line = planeCanvas(d, 'line'), fill = planeCanvas(d, 'fill');
    const lg = line.getContext('2d')!, fg = fill.getContext('2d')!;
    const beforeLine = lg.getImageData(0, 0, w, h), beforeFill = fg.getImageData(0, 0, w, h);
    const label = mode === 'toColour' ? 'Ink to Colour' : mode === 'toInk' ? 'Colour to Ink' : 'Swap Ink and Colour';
    const run = () => {
      const a = makeCanvas(w, h), b = makeCanvas(w, h);
      a.getContext('2d')!.putImageData(beforeLine, 0, 0);
      b.getContext('2d')!.putImageData(beforeFill, 0, 0);
      lg.clearRect(0, 0, w, h); fg.clearRect(0, 0, w, h);
      if (mode === 'toColour') { fg.drawImage(b, 0, 0); fg.drawImage(a, 0, 0); }
      else if (mode === 'toInk') { lg.drawImage(a, 0, 0); lg.drawImage(b, 0, 0); }
      else { lg.drawImage(b, 0, 0); fg.drawImage(a, 0, 0); }
      this.touch(d);
    };
    this.history.push({ label, drawings: [d], do: run, undo: () => { putPixels(line, full, beforeLine); putPixels(fill, full, beforeFill); this.touch(d); } }, false);
  }

  /** Mirror the current drawing (Line, Fill and vector lines). Mirroring twice puts it back. */
  flipDrawing(axis: 'h' | 'v'): void {
    if (this.titlePaintBlocked()) return;
    if (this.live || this.blankPage) return;
    const d = this.drawing;
    if (!this.residency.isReady(d)) return;
    const w = this.docW, h = this.docH;
    const mirror = () => {
      for (const c of [d.line, d.fill]) {
        if (!c) continue;
        const tmp = makeCanvas(w, h);
        tmp.getContext('2d')!.drawImage(c, 0, 0);
        const g = c.getContext('2d')!;
        g.save();
        g.clearRect(0, 0, w, h);
        g.setTransform(axis === 'h' ? -1 : 1, 0, 0, axis === 'v' ? -1 : 1, axis === 'h' ? w : 0, axis === 'v' ? h : 0);
        g.drawImage(tmp, 0, 0);
        g.restore();
      }
      d.vectors = d.vectors.map(v=>transformVector(v,[axis==='h'?-1:1,0,0,axis==='v'?-1:1,axis==='h'?w:0,axis==='v'?h:0]));
      this.pointModes.clear();this.pointHandles.clear();this.anchorCache.clear();
      this.touch(d);
    };
    this.history.push({ label: axis === 'h' ? 'Flip drawing left to right' : 'Flip drawing top to bottom', drawings: [d], do: mirror, undo: mirror }, false);
  }

  /** Replace the whole project (open, restore, new). Clears undo and per-project view state. */
  loadProject(p: Project): void {
    this.characterGuidePreview = undefined;
    for (const comp of p.comps.values()) migrateStoryComp(comp);
    this.viewRecords = {};
    clearVectorRenderCache();
    // the previous project's movie decoders and cached frames (they reopen on demand)
    if (p !== this.project) releaseVideos();
    this.editor.gestureEnd(true); this.motionPointer = null; this.arrangeProject = null;
    this.cancelTransform();
    this.ve = null;
    this.wBase = null;
    this.pointModes.clear();this.pointHandles.clear();this.anchorCache.clear();
    if (this.fillG) this.endFill(true);
    this.lassoDraft = [];
    this.spatial = null;
    if (this.live) this.endStroke(true);
    this.playing = false;
    this.scrubbing = false;
    this.lockFrame = null;
    const resized = p.width !== this.project.width || p.height !== this.project.height;
    // repair: an older ripple could push layers to start before frame 0 (deleting the first
    // board panel), which made their first frames unreachable. Slide such a shot back, all
    // layers together so they stay in step.
    for (const c of p.comps.values()) {
      const first = Math.min(0, ...c.layers.map((l) => l.in));
      if (first >= 0) continue;
      for (const l of c.layers) {
        l.start -= first;
        l.in -= first;
        if (l.out !== null) l.out -= first;
      }
    }
    this.project = p;
    const ui = p.projectInterface;
    this.studentUI = ui ? readStudentUI(ui.ui) : readStudentUI(loadJSON<unknown>(STUDENT_UI_KEY));
    this.workspaceLayouts = ui ? readWorkspaceLayouts(ui.workspaces) : readWorkspaceLayouts(loadJSON<unknown>(WORKSPACE_LAYOUT_KEY));
    let level: InterfaceLevel = 'simple';
    try { const v = localStorage.getItem('2dope.ui.level'); if (v === 'studio' || v === 'clean' || v === 'full') level = v; } catch { /* defaults */ }
    this.interfaceLevel = ui?.level ?? level;
    this.onInterfaceLevelChange(); this.onToolChange();
    this.selection = [];
    this.frame = 0;
    if (resized) {
      this.raster.resize(p.width, p.height);
      this.fillScratch = null;
      this.fillMapCache = null;
      this.fit();
    }
    this.onionCache.resize(p.width, p.height);
    this.editor.reset();
    if (this.workspace === 'motion') this.fit();
    this.residency.setProject(p);
    if (this.workspace === 'board' && this.board) this.enterBoard();
    this.history.clear();
    this.requestRender();
    this.onFrameChange();
    this.onProjectLoaded();
    this.onDocChanged();
  }

  // -------------------------------------------------------------------------------------------
  // Frames and playback

  /**
   * `frame` is the playhead in the comp's time. The strip and X-sheet edit one drawings layer in
   * that layer's own time: layerFrame = frame − layer.start (negative before the layer starts).
   */
  get layerFrame(): number {
    return this.frame - this.project.layer.start;
  }

  /** The layer frame, held inside the layer (what edits and drawing act on). */
  get lf(): number {
    return Math.max(0, Math.min(this.layerFrame, this.project.length - 1));
  }

  /** The comp's length in frames: what playback loops over. */
  get compEnd(): number {
    return Math.max(1, compLength(this.project.comp, this.project.comps));
  }

  /** Saved edges are clamped for preview only, so Undo of a shortening restores the full range. */
  get playbackRange(): PlaybackRange { return playbackBounds(this.project.comp.playbackRange, this.compEnd); }

  /** Optional hold-and-drag ruler gesture, remembered on this device rather than in artwork. */
  rangeGestureEnabled = readRangeGesture(loadJSON<unknown>(RANGE_GESTURE_KEY));
  setRangeGestureEnabled(enabled: boolean): void {
    if (this.strokeActive) return;
    this.rangeGestureEnabled = enabled; saveJSON(RANGE_GESTURE_KEY, enabled); this.onFrameChange();
  }

  setPlaybackRange(range: PlaybackRange | null): boolean {
    if (this.strokeActive) return false;
    if (range && (!Number.isInteger(range.start) || !Number.isInteger(range.end) || range.start < 0 || range.end <= range.start || range.end > Math.min(1_000_000, this.compEnd))) return false;
    const project = this.project, c = project.comp, before = c.playbackRange ? { ...c.playbackRange } : undefined;
    const after = range ? { ...range } : undefined;
    if (before?.start === after?.start && before?.end === after?.end) return true;
    if (this.playing) this.togglePlay();
    const apply = (value: PlaybackRange | undefined) => {
      // CompEditor snapshots can replace comp objects while keeping their ids.
      const target = project.comps.get(c.id); if (!target) return;
      if (value) target.playbackRange = { ...value }; else delete target.playbackRange;
      if (this.playing) this.togglePlay();
      this.playClock = { t0: performance.now(), f0: this.frame };
      this.onFrameChange(); this.onDocChanged();
    };
    this.history.push({ label: range ? 'Playback range' : 'Whole animation', do: () => apply(after), undo: () => apply(before) }, false);
    return true;
  }

  saveAnimationRange(compId: string, range: AnimationRange): boolean {
    const comp = this.project.comps.get(compId); if (!comp || this.strokeActive || this.playing) return false;
    try { return this.writeAnimationRanges(compId, updatedAnimationRange(comp.animationRanges ?? [], range, compLength(comp,this.project.comps)), 'Save animation range'); }
    catch(e) { this.onNotice?.((e as Error).message); return false; }
  }
  deleteAnimationRange(compId: string, id: string): boolean {
    const comp = this.project.comps.get(compId); if (!comp || this.strokeActive || this.playing) return false;
    return this.writeAnimationRanges(compId,(comp.animationRanges ?? []).filter(r=>r.id!==id),'Delete animation range');
  }
  private writeAnimationRanges(compId: string, ranges: AnimationRange[], label: string): boolean {
    const p = this.project, c = p.comps.get(compId)!;
    const before = structuredClone(c.animationRanges ?? []), after = structuredClone(ranges);
    if (JSON.stringify(before) === JSON.stringify(after)) return true;
    const apply = (value: AnimationRange[]) => {
      const target = p.comps.get(compId); if (!target) return;
      if (value.length) target.animationRanges = structuredClone(value); else delete target.animationRanges;
      this.onDocChanged(); this.onFrameChange();
    };
    this.history.push({ label, do:()=>apply(after), undo:()=>apply(before) },false); return true;
  }

  /** Name, rename or (name null) remove the marker on a comp frame: one Undo step. */
  setMarker(frame: number, name: string | null): boolean {
    if (this.strokeActive || !Number.isInteger(frame) || frame < 0) return false;
    const c = this.project.comp, before = c.markers ?? [], old = markerAt(before, frame);
    if (name === null && !old) return true;
    if (name !== null && !old && before.length >= MAX_MARKERS) { this.onNotice?.(`A shot holds up to ${MAX_MARKERS} markers.`); return false; }
    const after = withMarker(before, frame, name);
    if (old && name !== null && markerAt(after, frame)!.name === old.name) return true;
    const apply = this.markerWriter(c.id);
    this.history.push({
      label: name === null ? 'Delete marker' : old ? 'Rename marker' : 'Add marker',
      do: () => { apply(after); this.onFrameChange(); this.onDocChanged(); },
      undo: () => { apply(before); this.onFrameChange(); this.onDocChanged(); },
    }, false);
    return true;
  }

  private markerWriter(compId: string): (list: readonly Marker[]) => void {
    const project = this.project;
    return (list) => {
      // comp-level undo can replace the object, so find it by id each time
      const target = project.comps.get(compId);
      if (!target) return;
      if (list.length) target.markers = list.map((m) => ({ ...m }));
      else delete target.markers;
    };
  }

  /** Markers move with a ripple edit of a layer's timing (not for an edit at its very end). */
  private rippleMarkersFor(layerId: string, before: Exposure[], after: Exposure[]): ((which: 'before' | 'after') => void) | null {
    const comp = this.project.comp, list = comp.markers;
    const layer = comp.layers.find((l) => l.id === layerId);
    if (!this.rippling || !list?.length || !layer) return null;
    const ep = editPoint(before, after);
    if (!ep) return null;
    const total = totalFrames(before);
    if (ep.delta > 0 ? ep.at >= total : ep.at - ep.delta >= total) return null;
    const moved = rippleMarkers(list, layer.start + ep.at, ep.delta);
    if (moved === list) return null;
    const apply = this.markerWriter(comp.id);
    return (which) => apply(which === 'after' ? moved : list);
  }

  get drawing(): Drawing {
    return this.project.drawingAtFrame(this.lf);
  }

  /**
   * The frame a boiling grain paints with: the first frame of the current drawing's exposure (layer
   * time). Raster paint is baked when you paint, so the grain belongs to the drawing: painting
   * anywhere in a hold gives the same grain, and moving the layer in time or Motion keeps it.
   */
  get grainFrame(): number {
    return locate(this.project.exposures, this.lf)?.start ?? this.lf;
  }

  /** Mark a drawing changed (thumbnails, render). */
  private touch(d: Drawing): void {
    d.rev += 1;
    this.residency.touch(d);
    if (!this.live) this.residency.updateThumb(d);
    this.requestRender();
    this.onFrameChange();
    this.onDocChanged();
  }

  // -------------------------------------------------------------------------------------------
  // Flipbook: a blank page after the last drawing.
  // Step past the last frame and the page is blank with the last drawing as onion skin; the first
  // stroke makes it a real frame, and the next blank page waits after it. Flipping on or back
  // leaves nothing behind.

  /** Is the flipbook blank page on? (per device) */
  flipbook = loadJSON<boolean>(FLIPBOOK_KEY) ?? true;
  /** Showing the blank page after the last drawing. */
  blankPage = false;

  /**
   * Paint over: a new frame starts as a copy of the drawing before it, so a painted frame can be
   * repainted rather than started blank (painterly animation). Per device; never in History.
   */
  paintOver = loadJSON<boolean>(PAINT_OVER_KEY) ?? false;

  setPaintOver(on: boolean): void {
    this.paintOver = on;
    saveJSON(PAINT_OVER_KEY, on);
    this.requestRender();
    this.onFrameChange();
  }

  /**
   * Motion while drawing (Draw and Animate), per device and never in History. Hold still: a layer
   * Motion moves stays where it starts while you draw it, and nothing around it slides, so a walk
   * cycle can be drawn on the spot. Show the move: the layer moves as it will play, over a still
   * page and shot, and strokes still land on its drawing. Neither changes a drawing or a key.
   */
  motionWhileDrawing: 'hold' | 'show' = loadJSON<string>(DRAW_MOTION_KEY) === 'show' ? 'show' : 'hold';

  setMotionWhileDrawing(mode: 'hold' | 'show'): void {
    this.motionWhileDrawing = mode;
    saveJSON(DRAW_MOTION_KEY, mode);
    this.requestRender();
    this.onToolChange();
  }

  /** The comp frame whose placement of the layer being drawn is held (its first frame). */
  private get drawRestFrame(): number {
    const l = this.project.isPlaceholder ? null : this.project.layer;
    return l ? Math.max(0, l.in) : this.frame;
  }

  /** Show the move: how far Motion has moved the layer being drawn since its first frame. */
  private drawMotionExtra(): DOMMatrix | null {
    if (this.motionWhileDrawing !== 'show' || !isPaintingWorkspace(this.workspace) || this.arrangingAssets || this.project.isPlaceholder) return null;
    const comp = this.project.comp, l = this.project.layer;
    const now = worldMatrix(comp, l, this.frame), rest = worldMatrix(comp, l, this.drawRestFrame);
    const e = new DOMMatrix(invert(rest)).multiply(new DOMMatrix(now));
    return e.isIdentity ? null : e;
  }

  /** The drawing a new frame gets: with Paint over, a copy of `from` when its pixels are at hand; otherwise a blank one. */
  private newFrameDrawing(from: Drawing | null): Drawing {
    if (this.paintOver && from) {
      if (!from.parked && this.residency.isReady(from)) return this.project.cloneDrawing(from);
      this.onNotice?.('The frame before is still loading, so this frame starts blank.');
    }
    return this.project.newDrawing();
  }

  setFlipbook(on: boolean): void {
    this.flipbook = on;
    saveJSON(FLIPBOOK_KEY, on);
    if (!on) this.leaveBlankPage();
    this.onFrameChange();
  }

  // -------------------------------------------------------------------------------------------
  // Layers in the Draw view: every layer of the comp shows around the one being drawn on

  /** Show the comp's other layers while drawing. */
  showLayers = loadJSON<boolean>(LAYERS_KEY) ?? true;
  /** How strongly the other layers show (1 = as they are, lower = a light-table fade). */
  otherAlpha = loadJSON<number>(LAYERS_ALPHA_KEY) ?? 1;

  /** Draw/Animate canvas view options (Overscan, safe areas, centre, overview): device-only, never exported. */
  canvasView: CanvasView = readCanvasView(loadJSON<unknown>(CANVAS_VIEW_KEY));
  private overscanNoticed = false;

  setCanvasView(patch: Partial<CanvasView>): void {
    this.canvasView = readCanvasView({ ...this.canvasView, ...patch });
    saveJSON(CANVAS_VIEW_KEY, this.canvasView);
    this.requestRender();
    this.onToolChange();
  }

  setShowLayers(on: boolean, alpha = this.otherAlpha): void {
    this.showLayers = on;
    this.otherAlpha = Math.max(0.1, Math.min(1, alpha));
    saveJSON(LAYERS_KEY, on);
    saveJSON(LAYERS_ALPHA_KEY, this.otherAlpha);
    this.requestRender();
    this.onFrameChange();
  }

  /** The active comp's drawings layers, top first (what the Draw view's layer list shows). */
  drawLayers(): DrawingsLayer[] {
    return this.project.comp.layers.filter((l): l is DrawingsLayer => l.kind === 'drawings');
  }

  /** Draw on another layer: the strip, X-sheet and onion skin switch to it. */
  pickLayer(id: string): void {
    if (this.strokeActive || id === this.project.activeLayer) return;
    if (this.editor.masks.onPage) this.stopPageMasks();
    this.spatial = null;
    this.leaveBlankPage();
    this.focusLayer(id);
    this.editor.select(id);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  /**
   * The drawing a linked layer gets for a new cel: a copy of its partner when the new cel is a
   * duplicate (and that partner's pixels are at hand), otherwise a blank one.
   */
  partnerDrawing(src: string, partnerOf: (id: string) => string | undefined, memberId?: string): string {
    // pasting painted frames: each frame layer takes its own copied layer (by stack position)
    const stack = memberId ? this.pasteStack?.get(src) : undefined;
    if (stack && memberId) {
      const pos = this.stackPosition(memberId);
      const mine = pos >= 0 ? stack[pos] : undefined;
      if (mine && this.project.drawings.has(mine)) return mine;
    }
    const from = this.project.copiedFrom.get(src);
    const partner = from ? partnerOf(from) : undefined;
    const d = partner ? this.project.drawings.get(partner) : undefined;
    if (d && !d.parked) return this.project.cloneDrawing(d).id;
    if (d && this.paintOver) this.onNotice?.('A layer of the frame before is still loading, so it starts blank in the new frame.');
    return this.project.newDrawing().id;
  }

  /**
   * Layers that show at full strength while you draw, whatever Others says: in the flipbook every
   * track, otherwise the stack you paint in (linked art / paint layers).
   */
  /** Draw's bottom view is the flipbook (set by the UI). */
  get flipbookView(): boolean {
    return isPaintingWorkspace(this.workspace) && document.body.classList.contains('flipmode');
  }

  get alwaysShown(): DrawingsLayer[] {
    if (this.flipbookView || this.project.comp.asset) return this.drawLayers().filter((l) => !l.guide && l.visible);
    return this.celLayers;
  }

  /** The layers linked to the one you draw on (itself included), front first. */
  get celLayers(): DrawingsLayer[] {
    if (this.project.isPlaceholder) return [];
    const me = this.project.layer;
    if (me.kind !== 'drawings' || me.guide) return [];
    return [me, ...celMembers(this.project.comp, me.id)].sort((a, b) => this.project.comp.layers.indexOf(a) - this.project.comp.layers.indexOf(b));
  }

  /** A new art layer linked to the one you draw on: the same cels and timing, blank drawings, the same placement. Draw on it. */
  addPaintLayer(): void {
    if(this.strokeActive)return;
    if(!this.project.isPlaceholder){this.addCelLayer();return;}
    const p=this.project,id=p.newId('L'),d=p.newDrawing();
    this.editor.edit('Add paint layer',c=>{
      const layer=drawingsLayer(id,'Paint layer',[{drawing:d.id,length:1}],p.width,p.height,c.width,c.height);layer.play='loop';c.layers.unshift(layer);
    });
    this.focusLayer(id);this.onCompChanged();this.requestRender();this.onFrameChange();
  }

  /** Layers a painted frame may hold on this device. */
  get paintedMax(): number { return this.device.lite ? PAINTED_MAX.lite : PAINTED_MAX.full; }

  /**
   * Painted track (painterly animation): every frame of this track is a small paint stack. Its
   * layers are the track's linked paint layers; the rail shows them as one track. One undo step.
   */
  setTrackPainted(id: string, on: boolean): void {
    if (this.live || this.strokeActive) return;
    const out = setPainted(this.project.comp.layers, id, on);
    if (!out) return;
    const members = groupOf(out, id);
    if (on && members.length > this.paintedMax) { this.onNotice?.(`This track has ${members.length} linked layers; a painted frame holds up to ${this.paintedMax}${this.device.lite ? ' in Lite' : ''}.`); return; }
    const ids = new Set(members.map((m) => m.id));
    const group = members[0]?.cel ?? id;
    this.editor.edit(on ? 'Make track painted' : 'Make track plain', (cc) => {
      for (const l of cc.layers) if (l.kind === 'drawings' && ids.has(l.id)) { l.cel = group; if (on) l.painted = true; else delete l.painted; }
    });
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  /** Show or hide a whole painted track (every frame layer), one undo step; a plain track flips its own eye. */
  setTrackVisible(id: string, visible: boolean): void {
    const me = this.project.comp.layers.find((l) => l.id === id);
    if (!isPainted(me)) { this.editor.setFlag(id, 'visible', visible); return; }
    const ids = new Set(groupOf(this.project.comp.layers, id).map((m) => m.id));
    this.editor.edit(visible ? 'Show painted track' : 'Hide painted track', (cc) => { for (const l of cc.layers) if (ids.has(l.id)) l.visible = visible; });
    this.requestRender();
    this.onFrameChange();
  }

  /** The layers a rail track stands for: a painted track's every frame layer, else itself. */
  trackLayerIds(id: string): string[] {
    const me = this.project.comp.layers.find((l) => l.id === id);
    return isPainted(me) ? groupOf(this.project.comp.layers, id).map((m) => m.id) : [id];
  }

  /** Where Done goes back to after painting a frame (a double-tap on a painted cel), or null. */
  paintingFrame: { workspace: Workspace; flipbook: boolean; onion: boolean } | null = null;
  /** Set by the UI: Draw's bottom view (true = flipbook). */
  drawFlipbook: { get: () => boolean; set: (on: boolean) => void } | null = null;

  /**
   * Paint one frame of a painted track in Draw: go to it, show Draw's canvas with the onion skin
   * of the frames around. Done (doneFrame) goes back to where it was opened, on the same frame.
   */
  paintFrame(layerId: string, frame: number): void {
    if (this.live || this.strokeActive) return;
    const back = this.paintingFrame ?? { workspace: this.workspace, flipbook: this.drawFlipbook?.get() ?? false, onion: this.onion.enabled };
    if (this.playing) this.togglePlay();
    if (this.workspace !== 'draw') this.setWorkspace('draw');
    if (!groupOf(this.project.comp.layers, layerId).some((m) => m.id === this.project.activeLayer)) this.pickLayer(layerId);
    this.setFrame(frame);
    this.drawFlipbook?.set(false);
    if (!this.onion.enabled) this.toggleOnion(false);
    this.paintingFrame = back;
    this.onToolChange();
    this.focusCanvas();
  }

  /** Done painting a frame: back to the workspace and view it was opened from, on the same frame. */
  doneFrame(): void {
    const back = this.paintingFrame;
    if (!back || this.strokeActive) return;
    this.paintingFrame = null;
    const frame = this.frame;
    if (back.onion !== this.onion.enabled) this.toggleOnion(false);
    if (back.workspace !== this.workspace) this.setWorkspace(back.workspace);
    if (back.workspace === 'draw' && back.flipbook) this.drawFlipbook?.set(true);
    this.setFrame(frame);
    this.onToolChange();
  }

  /** A painted cel's drawings for the active layer's drawing `id` (bottom first), for the onion skin. */
  private onionStack(id: string): string[] {
    const p = this.project;
    if (p.isPlaceholder || !isPainted(p.layer)) return [id];
    const i = p.layer.exposures.findIndex((e) => e.drawing === id);
    return i < 0 ? [id] : stackAt(p.comp.layers, p.layer, i);
  }

  addCelLayer(): void {
    if (this.strokeActive || this.project.isPlaceholder) return;
    const p = this.project;
    const src = p.layer;
    if (src.kind !== 'drawings' || src.guide) return;
    if (src.title) { this.editor.addLayer('drawings', src.id); return; }
    const group = src.cel ?? src.id;
    const count = this.celLayers.length;
    const painted = isPainted(src);
    if (painted) {
      const max = this.paintedMax;
      if (count >= max) { this.onNotice?.(`A painted frame holds up to ${max} layers${this.device.lite ? ' in Lite' : ''}. Merge or delete one to add another.`); return; }
      if (count + 1 === max) this.onNotice?.(`That is the last layer this painted frame can hold (${max}${this.device.lite ? ' in Lite, to keep memory low' : ''}).`);
    }
    const id = p.newId('L');
    this.editor.edit('Add art layer', (cc) => {
      const s = cc.layers.find((l) => l.id === src.id);
      if (!s || s.kind !== 'drawings') return;
      s.cel = group;
      // in a background or object stack the new one is a paint layer; for animation, an art layer
      const name = painted || this.workspace==='draw' || s.still || cc.asset ? `Paint ${count + 1}` : `${s.name} \u00b7 ${count + 1}`;
      const made = drawingsLayer(id, name, s.exposures.map((e) => ({ drawing: p.newDrawing().id, length: e.length })), p.width, p.height, cc.width, cc.height);
      if (s.still) { made.still = true; made.play = s.play; }
      if(cc.asset) {made.play=s.play;made.speed=s.speed;made.single=s.single;made.timeRemap=structuredClone(s.timeRemap);}
      made.start = s.start;
      made.in = s.in;
      made.out = s.out;
      made.transform = structuredClone(s.transform);
      made.parent = s.parent;
      made.label = s.label;
      made.cel = group;
      if (painted) made.painted = true;
      cc.layers.splice(cc.layers.indexOf(s), 0, made);
    });
    this.focusLayer(id);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  /**
   * A still layer for backgrounds and objects: one drawing that shows for the whole shot (it loops a
   * single frame, so it keeps covering the shot as it grows). A background goes to the bottom of the
   * stack; an object goes above the layer you draw on. Draw on it.
   */
  addStillLayer(kind: 'background' | 'object'): void {
    if (this.strokeActive) return;
    const p = this.project;
    const id = p.newId('L');
    const above = p.isPlaceholder ? null : p.activeLayer;
    const count = p.comp.layers.filter((l) => l.kind === 'drawings' && l.still).length;
    this.editor.edit(kind === 'background' ? 'Add background layer' : 'Add object layer', (cc) => {
      const made = drawingsLayer(id, kind === 'background' ? 'Background' : `Object ${count + 1}`, [{ drawing: p.newDrawing().id, length: 1 }], p.width, p.height, cc.width, cc.height);
      made.still = true;
      made.play = 'loop';
      made.start = 0;
      made.in = 0;
      made.out = null;
      // a stack of paint layers from the start: + Paint layer adds to it
      made.cel = id;
      const at = kind === 'background' ? cc.layers.length : Math.max(0, cc.layers.findIndex((l) => l.id === above));
      cc.layers.splice(at, 0, made);
    });
    this.focusLayer(id);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  // -------------------------------------------------------------------------------------------
  // Imported media: every picture or movie is its own layer on the
  // timeline from frame 1. The pixels go on the FILL part, so the LINE stays free to draw over.

  /** Longest movie brought in as frames (seconds); longer movies are cut here. */

  /** Paint a picture onto a drawing's FILL, fitted inside the page and centred. */
  private paintMedia(d: Drawing, src: CanvasImageSource, sw: number, sh: number): void {
    const g = planeCanvas(d, 'fill').getContext('2d')!;
    const k = Math.min(this.docW / sw, this.docH / sh);
    g.drawImage(src, (this.docW - sw * k) / 2, (this.docH - sh * k) / 2, sw * k, sh * k);
    d.rev += 1;
    this.residency.touch(d);
    this.residency.updateThumb(d);
  }

  /** A new layer above the one you draw on, holding these drawings from frame 1 (one undo step). */
  private addMediaLayer(name: string, frames: Drawing[], still: boolean, holds?: number[], label?: string, assetFrame?: number): void {
    const p = this.project;
    const id = p.newId('L');
    const above = p.isPlaceholder ? null : p.activeLayer;
    const makeLayer = (cc: Comp) => {
      const layer = drawingsLayer(id, name.slice(0, 60), frames.map((d, i) => ({ drawing: d.id, length: Math.max(1, holds?.[i] ?? 1) })), p.width, p.height, cc.width, cc.height);
      if (still) { layer.still = true; layer.play = 'loop'; }
      return layer;
    };
    if (assetFrame !== undefined) {
      this.addMediaAsset(name, frames, [makeLayer(p.comp)], assetFrame, still);
      return;
    }
    this.editor.edit(label ?? (still ? 'Import picture' : 'Import movie'), (cc) => {
      cc.layers.splice(Math.max(0, cc.layers.findIndex((l) => l.id === above)), 0, makeLayer(cc));
    });
    this.focusLayer(id);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
    this.onDocChanged();
  }

  private checkMediaAsset(drawings: number, layers = 1): void {
    const p = this.project;
    if (p.comps.size >= MAX_COMPS || p.comp.layers.length >= MAX_LAYERS || layers > MAX_LAYERS || p.drawings.size + drawings > MAX_DRAWINGS)
      throw new Error('This asset would exceed the project size limit.');
    const bytes = p.width * p.height * 8 * drawings;
    if (bytes > (this.device.lite ? 128 : 384) * 1024 * 1024) throw new Error('This asset is too large to paste. Try a smaller image or shorter clip.');
  }

  private addMediaAsset(name: string, drawings: Drawing[], layers: DrawingsLayer[], frame: number, still: boolean, audio?: { id: string; sound: SoundAsset }): void {
    const p = this.project, shot = p.comp;
    const source = newComp(p.newId('c'), name.trim().slice(0, 80) || 'Pasted artwork', shot.width, shot.height, shot.fps);
    source.asset = true;
    source.layers = layers;
    if (audio) {
      if (!p.sounds.has(audio.id) && p.sounds.size >= 64) throw new Error('This project has reached its sound limit.');
      const trimOut = layers.length ? Math.min(audio.sound.duration, compLength(source, p.comps) / source.fps) : audio.sound.duration;
      source.audio = [{ id: p.newId('a'), asset: audio.id, name: audio.sound.name, start: 0, trimIn: 0, trimOut, gain: 1, muted: false, link: null }];
      p.sounds.set(audio.id, audio.sound);
    }
    source.duration = compLength(source, p.comps);
    this.placeImportedAsset(source, [source], drawings, frame, still);
  }

  importSoundAsset(name: string, audio: { id: string; sound: SoundAsset }, frame: number): void {
    this.checkMediaAsset(0);
    this.addMediaAsset(name.replace(/\.[a-z0-9]+$/i, ''), [], [], frame, false, audio);
  }

  /** Add a complete asset graph and its first placement in one Undo step. */
  placeImportedAsset(source: Comp, graph: Comp[], drawings: Drawing[], frame: number, still: boolean): void {
    const p = this.project, shot = p.comp;
    const placement = compLayer(p.newId('L'), source.name, source, shot);
    placement.start = placement.in = frame;
    placement.play = still ? 'loop' : 'once';
    placement.locked = this.workspace !== 'motion' && !shot.asset;
    this.editor.editProject('Import media as asset', () => {
      for (const comp of graph) p.comps.set(comp.id, comp);
      shot.layers.unshift(placement);
    }, drawings);
    if (this.workspace === 'motion' || shot.asset) this.editor.select(placement.id);
    else { this.setWorkspace('animate'); this.setArrangeAssets(true, placement.id); }
    this.setFrame(frame);
    this.focusCanvas();
    this.onNotice?.(`Added ${source.name} to Assets and placed it at frame ${frame + 1}.`);
  }

  /**
   * An animation from another program (an animated GIF): one drawing per frame, each held as long
   * as it was (`holds`, in frames at the shot's fps), from frame 1.
   */
  importAnimation(name: string, frames: CanvasImageSource[], w: number, h: number, holds: number[], assetFrame?: number): void {
    if (this.strokeActive || !frames.length || w <= 0 || h <= 0) return;
    if (assetFrame !== undefined) {
      this.checkMediaAsset(frames.length);
      if (holds.reduce((duration, hold) => duration + hold, 0) > MAX_FRAMES) throw new Error('This animation is too long to paste.');
    }
    if (this.playing) this.togglePlay();
    const made = frames.map((src) => {
      const d = this.project.newDrawing();
      this.paintMedia(d, src, w, h);
      return d;
    });
    this.addMediaLayer(name.replace(/\.[a-z0-9]+$/i, ''), made, false, holds, 'Import animation', assetFrame);
  }

  /**
   * A layered picture from another program (PSD, OpenRaster) as a paint stack: one still paint
   * layer per layer, bottom first, linked like a background's paint layers, keeping each layer's
   * name, opacity, blend, visibility and clipping. Every layer is a page-size picture (`w` × `h`)
   * so they stay lined up. One undo step.
   */
  importLayered(name: string, w: number, h: number, layers: { name: string; src: CanvasImageSource; opacity: number; visible: boolean; blend: BlendMode; clip: boolean }[], background: boolean, assetFrame?: number): void {
    if (this.strokeActive || !layers.length || w <= 0 || h <= 0) return;
    if (assetFrame !== undefined) this.checkMediaAsset(layers.length, layers.length);
    const p = this.project;
    const above = p.isPlaceholder ? null : p.activeLayer;
    const ids = layers.map(() => p.newId('L'));
    const group = ids[0]!;
    const drawings = layers.map((l) => {
      const d = p.newDrawing();
      this.paintMedia(d, l.src, w, h);
      return d;
    });
    const base = name.replace(/\.[a-z0-9]+$/i, '').slice(0, 40);
    const makeStack = (cc: Comp) => {
      const made = layers.map((l, i) => {
        const x = drawingsLayer(ids[i]!, i === 0 ? base : l.name.slice(0, 60), [{ drawing: drawings[i]!.id, length: 1 }], p.width, p.height, cc.width, cc.height);
        x.still = true;
        x.play = 'loop';
        x.start = 0;
        x.in = 0;
        x.out = null;
        x.cel = group;
        x.visible = l.visible;
        x.blend = l.blend;
        if (l.clip && i > 0) x.clip = true;
        x.transform.opacity = staticProp(Math.round(Math.max(0, Math.min(1, l.opacity)) * 100));
        return x;
      });
      // the stack goes in top first; a background goes to the very bottom of the shot
      return made.reverse();
    };
    if (assetFrame !== undefined) { this.addMediaAsset(base, drawings, makeStack(p.comp), assetFrame, true); return; }
    this.editor.edit(`Import ${base}`, (cc) => {
      const stack = makeStack(cc);
      const at = background ? cc.layers.length : Math.max(0, cc.layers.findIndex((l) => l.id === above));
      cc.layers.splice(at, 0, ...stack);
    });
    this.focusLayer(ids[ids.length - 1]!);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
    this.onDocChanged();
  }

  /**
   * The flipbook's + Track: a new drawing track right above the one you draw
   * on, starting with one blank frame at frame 1. + Frame adds the next drawing after it, and
   * drawing past its end makes a frame there. You draw on it straight away. One undo step.
   */
  addFlipTrack(painted = false): void {
    if (this.live || this.strokeActive) return;
    const p = this.project;
    const id = p.newId('L');
    const above = p.isPlaceholder ? null : p.activeLayer;
    const n = this.drawLayers().filter((l) => !l.guide).length + 1;
    this.editor.edit(painted ? 'Add painted track' : 'Add track', (cc) => {
      const made = drawingsLayer(id, painted ? `Painted ${n}` : `Track ${n}`, [{ drawing: p.newDrawing().id, length: 1 }], p.width, p.height, cc.width, cc.height);
      // a painted track: every frame holds its own stack of paint layers (Layers → + adds one)
      if (painted) { made.cel = id; made.painted = true; }
      made.start = 0;
      made.in = 0;
      made.out = null;
      const at = above ? cc.layers.findIndex((l) => l.id === above) : -1;
      cc.layers.splice(at >= 0 ? at : 0, 0, made);
    });
    this.focusLayer(id);
    this.editor.select(id);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  /** Move a flipbook track up (-1) or down (+1) past the next track (other layers are stepped over). */
  moveTrack(id: string, steps: number): void {
    const layers = this.project.comp.layers;
    const rail = railTracks(layers, this.drawLayers().filter((l) => !l.guide));
    const me = layers.find((l) => l.id === id);
    if (me && me.kind === 'drawings' && rail.some((t) => isPainted(t))) {
      const out = moveGroup(layers, rail, paintedLead(layers, me).id, steps);
      if (!out) return;
      const ids = out.map((l) => l.id);
      this.editor.edit(isPainted(me) ? 'Move painted track' : 'Move track', (cc) => { cc.layers = ids.map((x) => cc.layers.find((l) => l.id === x)).filter((l): l is Layer => !!l); });
      this.onCompChanged();
      this.requestRender();
      this.onFrameChange();
      return;
    }
    const tracks = this.drawLayers().filter((l) => !l.guide);
    const i = tracks.findIndex((l) => l.id === id);
    const j = Math.max(0, Math.min(tracks.length - 1, i + steps));
    if (i < 0 || i === j) return;
    const target = this.project.comp.layers.indexOf(tracks[j]!);
    this.editor.moveTo(id, target);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  /**
   * A notes layer on top (for a teacher's or a classmate's corrections): drawn in red, shown fully
   * while you work, never exported. One drawing held for the whole shot; + Frame in the flipbook
   * gives a frame its own note.
   */
  addNotesLayer(): void {
    if (this.strokeActive) return;
    const p = this.project;
    const id = p.newId('L');
    const length = Math.max(1, this.compEnd);
    this.editor.edit('Add notes layer', (cc) => {
      const made = drawingsLayer(id, '\ud83d\udcdd Notes', [{ drawing: p.newDrawing().id, length }], p.width, p.height, cc.width, cc.height);
      made.guide = true;
      made.notes = true;
      made.start = 0;
      made.in = 0;
      made.out = null;
      cc.layers.unshift(made);
    });
    this.focusLayer(id);
    if (this.tool !== 'brush' && this.tool !== 'pen') this.setTool('brush');
    this.setColor('#e5303a');
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
    this.onNotice?.('Notes: draw your corrections in red. They show while you work and never go into an export.');
  }

  /** A picture as an object layer: it shows for the whole shot. Move or scale it with Select. */
  importPicture(name: string, src: CanvasImageSource, w: number, h: number, assetFrame?: number): void {
    if (this.strokeActive || w <= 0 || h <= 0) return;
    if (assetFrame !== undefined) this.checkMediaAsset(1);
    const d = this.project.newDrawing();
    this.paintMedia(d, src, w, h);
    this.addMediaLayer(name.replace(/\.[a-z0-9]+$/i, ''), [d], true, undefined, undefined, assetFrame);
  }

  /** Imported curves remain portable paths when placed or transformed. */
  importVectors(name: string, doc: import('./io/vectorimport').ImportedVectors, assetFrame?: number): void {
    if (this.strokeActive || !(doc.width > 0 && doc.height > 0)) return;
    if (assetFrame !== undefined) this.checkMediaAsset(1);
    const k = Math.min(this.docW / doc.width, this.docH / doc.height);
    const vectors = doc.strokes.map((v) => transformVector(v, [k, 0, 0, k, (this.docW - doc.width * k) / 2, (this.docH - doc.height * k) / 2], k));
    assertVectorBudget([...this.project.drawings.values()].flatMap((d) => d.vectors).concat(vectors));
    const d = this.project.newDrawing();
    d.vectors = vectors; d.rev++;
    this.residency.touch(d); this.residency.updateThumb(d);
    this.addMediaLayer(name.replace(/\.[a-z0-9]+$/i, ''), [d], true, undefined, 'Import vectors', assetFrame);
  }

  /** One undoable conversion for brushes and pixel erasing, preserving the Ink stack order. */
  rasterizeImportedVectors(): boolean {
    if (this.strokeActive || this.playing || this.project.layer.locked || !this.residency.isReady(this.drawing)) return false;
    const d = this.drawing;
    if (!d.vectors.some((v) => v.shape)) { this.onNotice?.('This drawing has no imported vector objects.'); return false; }
    const g = d.line.getContext('2d')!, before = g.getImageData(0, 0, d.line.width, d.line.height), vectors = d.vectors;
    for (const v of vectors) drawVectorStroke(g, v);
    const after = g.getImageData(0, 0, d.line.width, d.line.height);
    const apply = (pixels: ImageData, lines: StrokeRecord[]) => { d.line.getContext('2d')!.putImageData(pixels, 0, 0); d.vectors = lines; this.touch(d); };
    d.vectors = []; this.touch(d);
    this.history.push({ label: 'Rasterize imported vectors', drawings: [d], do: () => apply(after, []), undo: () => apply(before, vectors) });
    this.onDocChanged(); this.requestRender(); this.onToolChange();
    return true;
  }

  /**
   * Trace this drawing's Line pixels into vector lines (centre lines with the ink's width and
   * colour), replacing the pixels. Fill stays as it is. One Undo step brings the pixels back.
   */
  traceToVectors(): boolean {
    if (this.strokeActive || this.playing || this.project.layer.locked || !this.residency.isReady(this.drawing)) return false;
    const d = this.drawing, g = d.line.getContext('2d')!;
    const before = g.getImageData(0, 0, d.line.width, d.line.height);
    const lines = traceLines(before);
    if (!lines.length) { this.onNotice?.('There is no line art on this drawing to trace.'); return false; }
    const widths = lines.flatMap((l) => l.points.map((p) => p.w)).sort((a, b) => a - b);
    const size = Math.max(1, Math.min(400, widths[Math.floor(widths.length / 2)]!));
    const { tipImage: _t, grainImage: _g, vectorStyle: _v, dual: _d, tiltDyn: _tl, ...rest } = cloneBrush(this.brush);
    const off = { control: 'off' as const, min: 0, curve: 1, jitter: 0, invert: false };
    const brush: BrushSettings = { ...rest, size, opacity: 1, sizeDyn: off, taperStart: 0, taperEnd: 0 };
    const traced: StrokeRecord[] = lines.map((l) => ({
      id: newStrokeId(), tool: 'pen', brush: cloneBrush(brush), color: l.color, seed: newSeed(),
      points: l.points.map((p, i) => ({ x: p.x, y: p.y, pressure: 1, tiltX: 0, tiltY: 0, t: i * 16, w: Math.max(0.05, Math.min(20, p.w / size)) })),
    }));
    const cleared = new ImageData(d.line.width, d.line.height);
    const put = (px: ImageData) => { d.line.getContext('2d')!.putImageData(px, 0, 0); this.touch(d); };
    const vecBefore = d.vectors;
    put(cleared);
    d.vectors = [...vecBefore, ...traced];
    if (!this.pushVectors('Trace to vector lines', d, vecBefore)) { put(before); return false; }
    const cmd = this.history.peekUndo()!, vdo = cmd.do.bind(cmd), vundo = cmd.undo.bind(cmd);
    cmd.do = () => { put(cleared); vdo(); };
    cmd.undo = () => { put(before); vundo(); };
    this.requestRender();
    this.onNotice?.(`Traced ${traced.length} vector line${traced.length === 1 ? '' : 's'}. Undo brings the pixels back.`);
    return true;
  }

  /**
   * A movie as a movie track: one layer that plays the movie file, with its
   * sound, from the playhead (frame 1 in an empty shot). Nothing is turned into drawings, so long
   * animatics stay light. Move, trim, split, speed up or duplicate it like any layer; picture and
   * sound stay together. Draw over it on another layer. One Undo step.
   * `sound` decodes the movie's sound (null when it has none or the browser cannot read it).
   */
  async importVideo(file: File, sound: (bytes: Uint8Array) => Promise<{ id: string; sound: SoundAsset } | null>, at?: number): Promise<boolean> {
    if (this.strokeActive) return false;
    if (this.playing) this.togglePlay();
    const p = this.project, comp = p.comp;
    try {
      const { VIDEO_MAX_BYTES, VIDEO_MAX_SECONDS } = await import('./core/video');
      if (!file.size || file.size > VIDEO_MAX_BYTES) throw new Error(`Choose a movie smaller than ${Math.round(VIDEO_MAX_BYTES / 1048576)} MB.`);
      if (p.comp.layers.length >= MAX_LAYERS || p.videos.size >= 64) throw new Error('This shot has too many layers or movies.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { probeVideo } = await import('./view/videoframes');
      const info = await probeVideo(bytes);
      const audio = info.hasAudio ? await sound(bytes).catch(() => null) : null;
      if (this.project !== p || p.comp !== comp) throw new Error('The shot changed while the movie was loading. Import it again.');
      const hash = hashBytes(bytes), ext = (/\.(mp4|m4v|mov|webm)$/i.exec(file.name)?.[1] ?? (file.type.includes('webm') ? 'webm' : file.type.includes('quicktime') ? 'mov' : 'mp4')).toLowerCase();
      const asset = `v${hash.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)}`;
      const seconds = Math.min(VIDEO_MAX_SECONDS, info.duration);
      const frames = Math.max(1, Math.ceil(seconds * comp.fps - 1e-6));
      const name = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 60) || 'Movie';
      if (!p.videos.has(asset)) p.videos.set(asset, { name: file.name.slice(0, 120), path: `assets/${hash.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64)}.${ext}`, duration: info.duration, width: info.width, height: info.height, fps: info.fps, bytes });
      if (audio && !p.sounds.has(audio.id)) p.sounds.set(audio.id, audio.sound);
      const start = at ?? (comp.layers.some(l => l.kind === 'drawings' || l.kind === 'comp') ? Math.round(this.frame) : 0);
      const d = p.newDrawing();
      const id = p.newId('L');
      // pasted or dropped into Assets: an asset holding the movie track, placed at the playhead
      if (at !== undefined) {
        const track = drawingsLayer(id, name, [{ drawing: d.id, length: frames }], p.width, p.height, comp.width, comp.height);
        track.video = { v: 1, asset, offset: 0, sound: audio?.id ?? null, volume: 1, muted: false };
        this.addMediaAsset(name, [d], [track], at, false);
        this.onNotice?.(`${file.name} is an asset with its movie track${audio ? ' and sound' : ''}, placed at frame ${at + 1}.`);
        return true;
      }
      const above = p.isPlaceholder ? null : p.activeLayer;
      this.editor.edit('Import movie', (cc) => {
        const layer = drawingsLayer(id, name, [{ drawing: d.id, length: frames }], p.width, p.height, cc.width, cc.height);
        layer.start = layer.in = Math.max(0, start);
        layer.video = { v: 1, asset, offset: 0, sound: audio?.id ?? null, volume: 1, muted: false };
        cc.layers.splice(Math.max(0, cc.layers.findIndex((l) => l.id === above)), 0, layer);
        // a shot with a set length grows to hold the whole movie
        if (cc.duration !== null && layer.start + frames > cc.duration) cc.duration = layer.start + frames;
      });
      this.focusLayer(id);
      this.onCompChanged(); this.requestRender(); this.onFrameChange(); this.onDocChanged();
      const long = info.duration > VIDEO_MAX_SECONDS ? ` Only its first ${VIDEO_MAX_SECONDS / 60} minutes play.` : '';
      this.onNotice?.(`${file.name} is a movie track${audio ? ' with its sound' : info.hasAudio ? ' (its sound could not be read here)' : ''}: ${this.fmtDur(frames)} from frame ${start + 1}. Move, trim or split it (Motion: Ctrl+Shift+D at the playhead); its sound stays with it. Draw over it on another layer.${long}`);
      return true;
    } catch (e) {
      this.onNotice?.(`${file.name}: ${e instanceof Error ? e.message : String(e)}`);
      return false;
    }
  }

  /**
   * Merge Down: flatten a drawings layer into the one below, cel by cel: Line onto Line,
   * Fill onto Fill (with the upper layer's opacity and blend), vector lines carried over. The lower
   * layer gets new copies of its drawings, so one undo brings both layers back as they were. Only
   * for layers that line up: the same cels and timing (a still layer onto a still layer, or linked
   * layers), and the same placement.
   */
  async mergeDown(id: string): Promise<boolean> {
    if (this.strokeActive) return false;
    const c = this.project.comp;
    const i = c.layers.findIndex((l) => l.id === id);
    const up = c.layers[i];
    const down = c.layers[i + 1];
    if (!up || up.kind !== 'drawings' || up.guide) return false;
    if (!down || down.kind !== 'drawings' || down.guide) {
      this.onNotice?.('There is no drawing layer below to merge into.');
      return false;
    }
    if (up.title || down.title) { this.onNotice?.('Convert titles to paint before merging layers.'); return false; }
    const sameCels = up.exposures.length === down.exposures.length && up.exposures.every((e, k) => e.length === down.exposures[k]!.length) && up.start === down.start;
    if (!sameCels) {
      this.onNotice?.('Merge Down needs the two layers to have the same frames and timing (link them as art layers, or merge two still layers).');
      return false;
    }
    if (JSON.stringify(up.transform) !== JSON.stringify(down.transform) || up.parent !== down.parent) {
      this.onNotice?.('Merge Down needs both layers in the same place (same position, scale and rotation).');
      return false;
    }
    const ups = up.exposures.map((e) => this.project.drawing(e.drawing));
    try {
      await Promise.all(ups.map((d) => this.residency.pin(d)));
      const copies = await this.copyDrawings(down.exposures.map((e) => e.drawing));
      if (!copies) throw new Error('loading');
      const op = Math.max(0, Math.min(1, Number(this.editor.valueNow(up, 'opacity')) / 100));
      const blend: GlobalCompositeOperation = up.blend === 'normal' ? 'source-over' : up.blend === 'add' ? 'lighter' : (up.blend as GlobalCompositeOperation);
      const done = new Set<string>();
      down.exposures.forEach((_, k) => {
        const target = this.project.drawing(copies[k]!);
        if (done.has(target.id)) return;
        done.add(target.id);
        const src = ups[k]!;
        const lineVis = partOf(up, 'line').visible, fillVis = partOf(up, 'fill').visible;
        if (fillVis && src.fill) {
          const g = planeCanvas(target, 'fill').getContext('2d')!;
          g.globalAlpha = op * Number(valueAt(partOf(up, 'fill').opacity, 0)) / 100;
          g.globalCompositeOperation = blend;
          g.drawImage(src.fill, 0, 0);
          g.globalAlpha = 1;
          g.globalCompositeOperation = 'source-over';
        }
        if (lineVis) {
          const g = target.line.getContext('2d')!;
          g.globalAlpha = op * Number(valueAt(partOf(up, 'line').opacity, 0)) / 100;
          g.globalCompositeOperation = blend;
          g.drawImage(src.line, 0, 0);
          g.globalAlpha = 1;
          g.globalCompositeOperation = 'source-over';
          target.vectors = [...target.vectors, ...src.vectors];
        }
        this.touch(target);
        this.residency.updateThumb(target);
      });
      this.editor.edit('Merge down', (cc) => {
        const lo = cc.layers.find((l) => l.id === down.id);
        if (lo && lo.kind === 'drawings') lo.exposures = lo.exposures.map((e, k) => ({ ...e, drawing: copies[k]! }));
        cc.layers = cc.layers.filter((l) => l.id !== up.id);
      });
      this.focusLayer(down.id);
      this.onCompChanged();
      this.requestRender();
      this.onFrameChange();
      return true;
    } catch {
      this.onNotice?.('Could not merge yet: the drawings are still loading. Try again in a moment.');
      return false;
    } finally {
      for (const d of ups) this.residency.unpin(d);
    }
  }

  /** A copy of a drawings layer above it, with its own copies of every drawing (editing it never changes the original). */
  async duplicateLayer(id: string): Promise<void> {
    if (this.strokeActive) return;
    const src = this.project.comp.layers.find((l) => l.id === id);
    if (!src) return;
    if (isPainted(src)) return this.duplicatePaintedTrack(id);
    if (src.kind !== 'drawings') return this.editor.duplicate(id);
    const ids = src.exposures.map((e) => e.drawing);
    const copies = await this.copyDrawings(ids);
    if (!copies) {
      this.onNotice?.('Could not copy this layer: its drawings are still loading. Try again in a moment.');
      return;
    }
    const map = new Map(ids.map((d, i) => [d, copies[i]!]));
    const newId = this.project.newId('L');
    this.editor.edit('Duplicate layer', (cc) => {
      const at = cc.layers.findIndex((l) => l.id === id);
      const l = cc.layers[at];
      if (!l || l.kind !== 'drawings') return;
      const copy = structuredClone(l);
      copy.id = newId;
      copy.name = `${l.name} copy`;
      delete copy.cel; // a copy is its own layer, not linked
      copy.exposures = l.exposures.map((e) => ({ ...e, drawing: map.get(e.drawing) ?? e.drawing }));
      cc.layers.splice(at, 0, copy);
    });
    this.focusLayer(newId);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  /**
   * Duplicate a painted track whole: every frame layer with its own copied drawings, in a new
   * group, right above the original. One undo step.
   */
  private async duplicatePaintedTrack(id: string): Promise<void> {
    const layers = this.project.comp.layers;
    const members = groupOf(layers, id);
    const ids = [...new Set(members.flatMap((m) => m.exposures.map((e) => e.drawing)))];
    const copies = await this.copyDrawings(ids);
    if (!copies) { this.onNotice?.('Could not copy this track: its drawings are still loading. Try again in a moment.'); return; }
    const map = new Map(ids.map((d, i) => [d, copies[i]!]));
    const lead = paintedLead(layers, members.find((m) => m.id === id) ?? members[0]!);
    const newIds = new Map(members.map((m) => [m.id, this.project.newId('L')]));
    const group = newIds.get(lead.id)!;
    this.editor.edit('Duplicate painted track', (cc) => {
      const at = cc.layers.findIndex((l) => newIds.has(l.id));
      if (at < 0) return;
      const made = cc.layers.filter((l): l is DrawingsLayer => l.kind === 'drawings' && newIds.has(l.id)).map((l) => {
        const copy = structuredClone(l);
        copy.id = newIds.get(l.id)!;
        if (l.id === lead.id) copy.name = `${l.name} copy`;
        copy.cel = group;
        copy.painted = true;
        copy.exposures = l.exposures.map((e) => ({ ...e, drawing: map.get(e.drawing) ?? e.drawing }));
        return copy;
      });
      cc.layers.splice(at, 0, ...made);
    });
    this.focusLayer(newIds.get(this.project.activeLayer) ?? group);
    this.onCompChanged();
    this.requestRender();
    this.onFrameChange();
  }

  /** A new drawings layer above the one being drawn on, starting at the playhead; draw on it. */
  addDrawLayer(): void {
    if (this.live) return;
    const cur = this.project.isPlaceholder ? null : this.project.layer;
    this.editor.select(cur ? cur.id : null);
    this.editor.addLayer('drawings');
    const made = this.editor.primary;
    if (made && made.kind === 'drawings') {
      this.focusLayer(made.id);
      this.onCompChanged();
      this.requestRender();
      this.onFrameChange();
    }
  }

  // -------------------------------------------------------------------------------------------
  // Storyboard / animatic: a guide layer of panels on the shot's own clock

  /** How strongly the storyboard shows under Draw (0 = hidden). */
  boardAlpha = loadJSON<number>(BOARD_ALPHA_KEY) ?? 0.35;
  /** The layer that was being drawn on before the Board workspace took over. */
  private beforeBoard: string | null = null;

  setBoardAlpha(a: number): void {
    this.boardAlpha = Math.max(0, Math.min(1, a));
    saveJSON(BOARD_ALPHA_KEY, this.boardAlpha);
    this.requestRender();
    this.onFrameChange();
  }

  /** The active comp's storyboard: its first guide drawings layer, or null. */
  get board(): DrawingsLayer | null {
    return this.project.comp.layers.find((l): l is DrawingsLayer => l.kind === 'drawings' && l.guide === true) ?? null;
  }

  private enterBoard(): void {
    migrateStoryComp(this.project.comp);
    const b = this.board;
    if (!b) return;
    if (this.project.activeLayer !== b.id) this.beforeBoard = this.project.activeLayer;
    this.focusLayer(b.id);
    this.onCompChanged();
  }

  private leaveBoard(): void {
    const b = this.board;
    if (!b || this.project.activeLayer !== b.id) return;
    const back = this.beforeBoard && this.project.comp.layers.some((l) => l.id === this.beforeBoard && l.kind === 'drawings') ? this.beforeBoard : '';
    // '' falls back to the first real drawing layer (or a fresh one when drawing starts)
    this.project.activeLayer = back;
    this.selection = [];
    this.onionCache.clear();
    this.onCompChanged();
  }

  /** Start a storyboard: a guide layer under everything with one blank two-second panel. */
  createBoard(): void {
    if (this.live || this.board) return;
    const p = this.project;
    const len = Math.max(1, Math.round(p.comp.fps * 2));
    this.editor.edit('Start storyboard', (c) => {
      const d = p.newDrawing();
      const l = drawingsLayer(p.newId('L'), 'Board', [{ drawing: d.id, length: len, panelId: storyId() }], p.width, p.height, c.width, c.height);
      l.guide = true;
      c.layers.push(l);
    });
    if (this.workspace === 'board') { this.enterBoard(); this.onFrameChange(); }
  }

  /** Put the storyboard in final renders and Blender packages (it stays out by default). */
  setBoardExport(on: boolean): void {
    const b = this.board;
    if (!b || !!b.guideExport === on) return;
    this.editor.edit(on ? 'Include board in export' : 'Leave board out of export', (c) => {
      const l = c.layers.find((x) => x.id === b.id);
      if (!l) return;
      if (on) l.guideExport = true;
      else delete l.guideExport;
    });
  }

  /** A new blank panel (two seconds) after the selected or current one. */
  addPanel(): void {
    if (this.live || this.playing || !this.board || this.project.activeLayer !== this.board.id) return;
    const t = this.targets;
    const d = this.project.newDrawing();
    const at = t.length ? t[t.length - 1]! + 1 : this.project.exposures.length;
    const current = this.project.exposures[at - 1];
    this.editTimeline('New panel', (ex) => insertAt(ex, at, [{ drawing: d.id, length: Math.max(1, Math.round(this.project.fps * 2)), ...(current?.shotId ? { shotId: current.shotId, ...(current.shotName ? { shotName: current.shotName } : {}) } : {}) }]));
  }

  /** Optional organization: only consecutive selected panels form a shot. Captions stay untouched. */
  groupStoryPanels(): void {
    if (this.live || this.playing || !this.board || this.project.activeLayer !== this.board.id) return;
    const indices = this.targets;
    if (indices.length < 2 || indices.some((n, i) => i > 0 && n !== indices[i - 1]! + 1)) {
      this.onNotice?.('Select two or more neighbouring panels to group into a shot.'); return;
    }
    const existing = storyShots(this.board.exposures).find(s => s.start === indices[0] && s.end === indices.at(-1));
    if (existing) { this.onNotice?.(`These panels already belong to ${existing.name}.`); return; }
    const shotId = storyId();
    this.editTimeline('Group into shot', ex => ({ ex: ex.map((e, i) => {
      if (!indices.includes(i)) return e;
      const copy = { ...e, shotId }; delete copy.shotName; return copy;
    }), frame: this.lf }), { keepSelection: true, ripple: false });
  }

  selectStoryShot(index: number): void {
    const shot = storyShots(this.board?.exposures ?? []).find(s => index >= s.start && index <= s.end);
    if (!shot) return;
    this.goPanel(shot.start); this.setSelection(Array.from({ length: shot.end - shot.start + 1 }, (_, i) => shot.start + i));
  }

  ungroupStoryShot(id: string): void {
    if (this.live || this.playing || this.project.activeLayer !== this.board?.id) return;
    this.editTimeline('Ungroup shot', ex => ({ ex: ex.map(e => {
      if (e.shotId !== id) return e;
      const copy = { ...e }; delete copy.shotId; delete copy.shotName; return copy;
    }), frame: this.lf }), { keepSelection: true, ripple: false });
  }

  renameStoryShot(id: string, name: string): void {
    if (this.live || this.playing || this.project.activeLayer !== this.board?.id) return;
    const value = name.trim().slice(0, 60);
    this.editTimeline('Rename shot', ex => ({ ex: ex.map(e => {
      if (e.shotId !== id || (e.shotName ?? '') === value) return e;
      const copy = { ...e }; if (value) copy.shotName = value; else delete copy.shotName; return copy;
    }), frame: this.lf }), { keepSelection: true, ripple: false });
  }

  /** Same sketch and timing, new pose: leave written dialogue/action on the previous panel. */
  async nextStoryPose(): Promise<void> {
    if (this.live || this.playing || this.project.activeLayer !== this.board?.id) return;
    const ex = this.project.exposures, index = this.targets.at(-1), p = this.project;
    const e = index === undefined ? null : ex[index]; if (!e || index === undefined) return;
    const copies = await this.copyDrawings([e.drawing]);
    if (!copies || this.live || this.playing || p !== this.project || ex !== p.exposures || p.activeLayer !== this.board?.id) return;
    this.editTimeline('Next pose', old => insertAt(old, index + 1, [{ drawing: copies[0]!, length: e.length, ...(e.shotId ? { shotId: e.shotId, ...(e.shotName ? { shotName: e.shotName } : {}) } : {}) }]));
  }

  /** Go to a panel (its first frame) and select it. */
  goPanel(index: number): void {
    const ex = this.project.exposures;
    if (index < 0 || index >= ex.length) return;
    this.setLayerFrame(startOf(ex, index));
    this.setSelection([index]);
  }

  selectStoryPanel(index: number, mode: 'replace' | 'toggle' | 'range' = 'replace'): void {
    if (mode === 'replace') { this.goPanel(index); return; }
    const before = [...this.selection];
    if (mode === 'range') {
      const anchor = before[0] ?? locate(this.project.exposures, this.lf)?.index ?? index;
      this.setLayerFrame(startOf(this.project.exposures, index));
      this.setSelection(Array.from({ length: Math.abs(index - anchor) + 1 }, (_, i) => Math.min(index, anchor) + i));
    } else {
      this.setSelection(before.includes(index) ? before.filter(i => i !== index) : [...before, index]);
    }
  }

  setPanelDuration(index: number, frames: number): void {
    if (!Number.isFinite(frames) || frames < 1) return;
    this.editTimeline('Panel duration', (ex) => ({ ex: setHolds(ex, [index], Math.round(frames)), frame: this.lf }), { keepSelection: true });
  }

  setCaption(index: number, field: CaptionField, text: string, label = 'Edit caption'): void {
    this.editTimeline(label, (ex) => ({ ex: setCaption(ex, index, field, text), frame: this.lf }), { keepSelection: true });
  }

  /** Start a new scene at this panel: every panel's Shot / scene is renumbered ("Sc 2 · Sh 1"), one Undo step. */
  newSceneAt(index: number): void {
    this.editTimeline('New scene', (ex) => {
      const shots = renumberScenes(ex.map((e) => e.shot), index);
      return { ex: shots.reduce((out, s, i) => setCaption(out, i, 'shot', s), ex), frame: this.lf };
    }, { keepSelection: true });
  }

  /** Images (board sketches, photos) as new two-second panels after the current one: one undo step. */
  async importPanels(files: File[]): Promise<number> {
    if (this.live || !files.length) return 0;
    const p = this.project;
    const made: string[] = [];
    // numbered pictures go in number order ("panel 2" before "panel 10"); a PDF's pages each become a panel
    const { byNumberInName, isPdf, MAX_PDF_PAGES, pdfPages } = await import('./io/pdfpages');
    const pictures: (File | HTMLCanvasElement)[] = [];
    for (const f of [...files].sort(byNumberInName)) {
      if (await isPdf(f)) {
        try {
          this.onNotice?.(`Reading ${f.name}…`);
          const { pages, total } = await pdfPages(f, Math.max(p.width, p.height) * 1.5);
          pictures.push(...pages);
          if (total > MAX_PDF_PAGES) this.onNotice?.(`${f.name} has ${total} pages; the first ${MAX_PDF_PAGES} became panels.`);
        } catch { this.onNotice?.(`${f.name} could not be read as a PDF.`); }
      } else pictures.push(f);
    }
    for (const f of pictures) {
      try {
        const img = f instanceof HTMLCanvasElement ? f : await createImageBitmap(f);
        const d = p.newDrawing();
        const g = d.line.getContext('2d')!;
        const k = Math.min(p.width / img.width, p.height / img.height);
        const w = img.width * k;
        const h = img.height * k;
        g.drawImage(img, (p.width - w) / 2, (p.height - h) / 2, w, h);
        if (img instanceof HTMLCanvasElement) img.width = 0; else img.close();
        d.rev++;
        this.residency.updateThumb(d);
        made.push(d.id);
      } catch {
        // not an image the browser can read: skipped
      }
    }
    if (!made.length) return 0;
    const t = this.targets;
    const at = t.length ? t[t.length - 1]! + 1 : p.exposures.length;
    const len = Math.max(1, Math.round(p.fps * 2));
    this.editTimeline(made.length > 1 ? `Import ${made.length} panels` : 'Import panel', (ex) =>
      insertAt(
        ex,
        at,
        made.map((id) => ({ drawing: id, length: len })),
      ),
    );
    return made.length;
  }

  /**
   * Script → panels: new panels with their captions after the selected one (or replacing the blank
   * first panel of a board started for them). Starting the board is its own Undo step; the panels
   * are one more. Returns how many were added.
   */
  addScriptPanels(panels: readonly ScriptPanel[]): number {
    if (this.live || !panels.length || this.workspace !== 'board') return 0;
    const fresh = !this.board;
    if (fresh) this.createBoard();
    if (!this.board) return 0;
    const p = this.project;
    const items: Exposure[] = panels.map((s) => ({
      drawing: p.newDrawing().id,
      length: s.length,
      shot: s.shot,
      ...(s.action ? { action: s.action } : {}),
      ...(s.dialogue ? { dialogue: s.dialogue } : {}),
    }));
    const t = this.targets;
    this.editTimeline(items.length > 1 ? `Script: ${items.length} panels` : 'Script: 1 panel', (ex) =>
      fresh ? { ex: items, frame: 0, selection: items.map((_, i) => i) } : insertAt(ex, t.length ? t[t.length - 1]! + 1 : ex.length, items),
    );
    return items.length;
  }

  /** From the board to animation: Draw on the shot's first real layer, with the board faintly underneath. */
  animateShot(wholeBoard = false): void {
    if (this.live) return;
    const p = this.project;
    const b = this.board;
    const current = b ? locate(b.exposures, this.frame - b.start)?.index ?? 0 : 0;
    const shot = !wholeBoard && b ? storyShots(b.exposures).find(s => current >= s.start && current <= s.end) : undefined;
    const panels = b ? shot ? b.exposures.slice(shot.start, shot.end + 1) : b.exposures : [];
    const panelStart = b ? b.start + (shot ? startOf(b.exposures, shot.start) : 0) : 0;
    // the panel you were on is where you start drawing
    const at = this.frame;
    this.setWorkspace('draw');
    let layer = p.comp.layers.find((l) => l.kind === 'drawings' && !l.guide);
    // a new project's untouched starter layer (one empty drawing) is retimed to the panels too
    const untouched =
      layer?.kind === 'drawings' &&
      layer.exposures.length === 1 &&
      p.comp.layers.filter((l) => l.kind === 'drawings' && !l.guide).length === 1 &&
      ((d) => !d || (!d.vectors.length && !d.parked && drawingBox(d) === null))(p.drawings.get(layer.exposures[0]!.drawing));
    if (b && layer?.kind === 'drawings' && untouched) {
      const id = layer.id;
      const first = layer.exposures[0]!.drawing;
      this.editor.edit('Animate this shot', (c) => {
        const l = c.layers.find((x) => x.id === id);
        if (!l || l.kind !== 'drawings') return;
        l.exposures = panels.map((e, i) => ({ drawing: i === 0 ? first : p.newDrawing().id, length: e.length }));
        l.start = l.in = panelStart;
      });
    } else if (!layer && b) {
      // A first animation layer starts in step with the board: one blank drawing per panel, each
      // as long as its panel. Ripple keeps them together from then on (retime a panel and the
      // animation under it follows; add in-betweens and the board makes room).
      const id = p.newId('L');
      this.editor.edit('Animate this shot', (c) => {
        const ex = panels.map((e) => ({ drawing: p.newDrawing().id, length: e.length }));
        const l = drawingsLayer(id, 'Animation', ex, p.width, p.height, c.width, c.height);
        l.start = l.in = panelStart;
        c.layers.push(l);
      });
      layer = p.comp.layers.find((l) => l.id === id);
    }
    if (layer) this.pickLayer(layer.id);
    else {
      p.activeLayer = '';
      this.onCompChanged();
    }
    if (this.boardAlpha === 0) this.setBoardAlpha(0.35);
    if (b) this.setFrame(at);
  }

  /** The board's panels on the comp clock (for panel marks on the Draw and Time timelines). */
  get panelMarks(): { n: number; start: number; length: number }[] {
    const b = this.board;
    if (!b) return [];
    let at = b.start;
    return b.exposures.map((e, i) => {
      const m = { n: i + 1, start: at, length: e.length };
      at += e.length;
      return m;
    });
  }

  /** A new blank drawing after the last frame of the active layer, and go to it (the strip's + cell). */
  appendFrame(): void {
    if (this.live) return;
    this.setLayerFrame(this.project.length - 1);
    this.addFrame();
  }

  /** Go to the blank page after the active layer's last frame. */
  goBlankPage(): void {
    if (this.live || !this.flipbook || this.workspace === 'motion' || this.workspace === 'board') return;
    this.setLayerFrame(this.project.length - 1);
    if (this.playing) this.togglePlay();
    this.blankPage = true;
    this.requestRender();
    this.onFrameChange();
  }

  /** The Flipbook button: a fresh blank page right now (after the last drawing). Draw on it to add the frame; tap again for the next. */
  flipToBlank(): void {
    if (!isPaintingWorkspace(this.workspace) && this.workspace !== 'time') this.setWorkspace('animate');
    if (!this.flipbook) this.setFlipbook(true);
    this.goBlankPage();
  }

  private leaveBlankPage(): void {
    if (!this.blankPage) return;
    this.blankPage = false;
    this.requestRender();
    this.onFrameChange();
  }

  setFrame(f: number): void {
    if (this.adjusting) this.applyAdjust();
    if (this.gradEdit) this.applyGradEdit();
    if (this.strokeActive) return;
    this.leaveBlankPage();
    const len = this.compEnd;
    let next = ((Math.round(f) % len) + len) % len;
    const range = this.playbackRange;
    if (this.playing && (next < range.start || next >= range.end)) next = range.start;
    if (next === this.frame) return;
    this.lassoDraft = [];
    this.spatial = null;
    this.frame = next;
    if (this.playing) this.playClock = { t0: performance.now(), f0: next };
    this.requestRender();
    this.onFrameChange();
  }

  nextFrame(): void {
    if (this.arrangingAssets) { this.setFrame(this.frame + 1); return; }
    if (this.blankPage) return;
    if (this.flipbook && (isPaintingWorkspace(this.workspace) || this.workspace === 'time') && !this.playing && this.layerFrame >= this.project.length - 1) return this.goBlankPage();
    this.setFrame(this.frame + 1);
  }

  prevFrame(): void {
    if (this.blankPage) return this.leaveBlankPage();
    this.setFrame(this.frame - 1);
  }

  /** Go to a frame of the active drawings layer's own time (clamped to the layer). */
  setLayerFrame(f: number): void {
    const last = Math.max(0, this.project.length - 1);
    this.setFrame(this.project.layer.start + Math.max(0, Math.min(Math.round(f), last)));
  }

  nextDrawing(): void {
    this.setLayerFrame(nextDrawing(this.project.exposures, this.lf));
  }

  prevDrawing(): void {
    this.setLayerFrame(prevDrawing(this.project.exposures, this.lf));
  }

  togglePlay(): void {
    if (this.playing) { this.pausePlayback(); return; }
    if (this.strokeActive) return;
    this.leaveBlankPage();
    this.playing = true;
    // playback always shows the saved shot
    this.editor.parallaxCompare = false;
    const range = this.playbackRange;
    // play-once pressed on the last frame starts over
    const over = this.previewMode === 'once' && this.frame >= range.end - 1;
    if (this.frame < range.start || this.frame >= range.end || over) this.frame = range.start;
    this.playClock = { t0: performance.now(), f0: this.frame };
    this.requestRender();
    this.onFrameChange();
  }

  /** Stop at the current frame even if a drawing or placement gesture is still active. */
  pausePlayback(): void {
    if (!this.playing) return;
    this.playing = false;
    this.requestRender();
    this.onFrameChange();
  }

  // -------------------------------------------------------------------------------------------
  // Onion skin and scrub lock

  /** Lite keeps fewer onion skins (each one is a whole drawing in memory). */
  private clampOnion(): void {
    const max = this.device.limits.onionMax;
    this.onion.before = Math.min(this.onion.before, max);
    this.onion.after = Math.min(this.onion.after, max);
  }

  onionChanged(): void {
    this.clampOnion();
    saveJSON(ONION_KEY, this.onion);
    this.requestRender();
    this.onFrameChange();
  }

  /** `say` is false when the app turns it on or back itself, so only a person's choice is announced. */
  toggleOnion(say = true): void {
    this.onion.enabled = !this.onion.enabled;
    this.onionChanged();
    if (say) this.onNotice?.(this.onion.enabled ? 'Onion skin on' : 'Onion skin off');
  }

  /** Set the home frame to the current frame, or clear it if it is already home. */
  toggleLock(): void {
    this.lockFrame = this.lockFrame === this.lf ? null : this.lf;
    this.onFrameChange();
  }

  beginScrub(): void {
    if (this.playing) this.togglePlay();
    this.scrubbing = true;
    this.requestRender();
  }

  /** Stop scrubbing; with a scrub lock set, snap back to the home frame. */
  endScrub(): void {
    if (!this.scrubbing) return;
    this.scrubbing = false;
    if (this.lockFrame !== null) this.setLayerFrame(this.lockFrame);
    this.requestRender();
    this.onFrameChange();
  }

  setFps(fps: number): void {
    if(!Number.isFinite(fps) || this.strokeActive)return;
    const p=this.project,id=p.activeComp,before=p.comp.fps,next=Math.max(1,Math.min(120,Math.round(fps)));
    if(next===before)return;
    const set=(value:number)=>{
      if(this.project!==p)return;
      const comp=p.comps.get(id);if(!comp)return;
      comp.fps=value;
      this.frame=Math.max(0,Math.min(this.frame,this.compEnd-1));
      this.playClock={t0:performance.now(),f0:this.frame};
      this.onionCache.clear();this.requestRender();this.onFrameChange();this.onDocChanged();
    };
    this.history.push({label:'Change frame rate',do:()=>set(next),undo:()=>set(before)},false);
  }

  private tickPlayback(now: number): void {
    if (!this.playing) return;
    const { frame: f, done } = playFrame(this.playClock.f0, Math.floor(((now - this.playClock.t0) * this.project.fps) / 1000), this.playbackRange, this.previewMode);
    if (done) {
      this.frame = f;
      this.pausePlayback();
    } else if (f !== this.frame) {
      this.frame = f;
      this.requestRender();
      this.onFrameChange();
    }
  }

  /**
   * Make a layer the one the strip and X-sheet edit (undo of a timeline edit switches back to the
   * layer it changed, so it never lands on another one).
   */
  focusLayer(id: string): void {
    if (this.project.activeLayer === id) return;
    this.lassoDraft = [];
    this.project.activeLayer = id;
    this.selection = [];
    this.onionCache.clear();
  }

  /** Run a timeline edit as an undoable command. */
  // -------------------------------------------------------------------------------------------
  // Measuring time: one format for every timeline (frames, seconds + frames, timecode)

  timeFormat: FrameFormat = (() => {
    const v =
      loadJSON<string>(TIME_FORMAT_KEY) ??
      (() => {
        try {
          return localStorage.getItem(TIME_FORMAT_KEY);
        } catch {
          return null;
        }
      })();
    return v === 'secFrames' || v === 'timecode' ? v : 'frames';
  })();

  setTimeFormat(f: FrameFormat): void {
    this.timeFormat = f;
    try {
      localStorage.setItem(TIME_FORMAT_KEY, f);
    } catch {
      // not remembered
    }
    this.onFrameChange();
  }

  /** Frames → sec + frames → timecode → frames (tap any frame readout). */
  cycleTimeFormat(): void {
    const order: FrameFormat[] = ['frames', 'secFrames', 'timecode'];
    this.setTimeFormat(order[(order.indexOf(this.timeFormat) + 1) % order.length]!);
  }

  /** A frame (0-based) as text in the chosen format. */
  fmt(frame: number): string {
    return frameLabel(frame, this.project.comp.fps, this.timeFormat);
  }

  /** A length of time as text in the chosen format. */
  fmtDur(frames: number): string {
    return durationLabel(frames, this.project.comp.fps, this.timeFormat);
  }

  /**
   * The edge being changed right now (while dragging), in comp frames, shown as a line across every
   * timeline: `edge` says which edge, `delta` how far it moved, `shift` whether later things will move.
   */
  editLine: { frame: number; edge: 'in' | 'out' | 'move'; delta: number; shift: boolean } | null = null;

  setEditLine(v: { frame: number; edge: 'in' | 'out' | 'move'; delta: number } | null): void {
    this.editLine = v ? { ...v, shift: this.rippling && v.edge !== 'move' && v.delta !== 0 } : null;
    this.onFrameChange();
  }

  /** The edit line's label: "out 2s 06f · +6f (ripple)". */
  editLineLabel(): string {
    const e = this.editLine;
    if (!e) return '';
    const what = e.edge === 'move' ? 'start' : e.edge;
    const by = e.delta ? ` · ${e.delta > 0 ? '+' : ''}${this.fmtDur(e.delta)}` : '';
    return `${what} ${this.fmt(e.frame)}${by}${e.shift ? ' · ripple' : ''}`;
  }

  // -------------------------------------------------------------------------------------------
  // Ripple: a timing change inside a layer moves everything after it on
  // every layer of the comp. On by default; Shift+R switches it; holding Alt flips it for one edit.

  ripple = loadJSON<boolean>(RIPPLE_KEY) ?? true;
  /** Alt is held: the next edit does the opposite of the Ripple switch. */
  private altDown = false;

  setRipple(on: boolean): void {
    this.ripple = on;
    saveJSON(RIPPLE_KEY, on);
    this.onToolChange();
    this.onNotice?.(on ? 'Ripple on: changes move everything after them' : 'Ripple off: changes stay where they are');
  }

  /** Is ripple on for the edit happening now? */
  get rippling(): boolean {
    return this.ripple !== this.altDown;
  }

  /**
   * The whole comp after a timing change of one layer, when it ripples: null when ripple is off,
   * the length did not change, or the change is at the very end of the layer (adding to the end
   * pushes nothing, because nothing of that layer comes after it).
   */
  private rippleFor(layerId: string, before: Exposure[], after: Exposure[]): { before: Layer[]; after: Layer[]; durBefore: number | null; durAfter: number | null } | null {
    if (!this.rippling) return null;
    const ep = editPoint(before, after);
    if (!ep) return null;
    const total = totalFrames(before);
    const comp = this.project.comp;
    const layer = comp.layers.find((l) => l.id === layerId);
    if (!layer) return null;
    // what undo brings back: after a live drag preview the layer already holds `after`
    const undoTo = (): Layer[] => structuredClone(comp.layers.map((l) => (l.id === layerId ? ({ ...l, exposures: before } as Layer) : l)));
    // An edit at a layer's very end pushes nothing (nothing of it comes after). The board is
    // different: adding a panel after the last one, or retiming the last panel, must reach the
    // animation drawn in step with it (layers that ended where the board ended).
    const board = layer.kind === 'drawings' && layer.guide === true;
    const atEnd = ep.delta > 0 ? ep.at >= total : ep.at - ep.delta >= total;
    if (atEnd && !board) {
      // the animation grew or shrank at its end (flipbook, + Frame, a longer last hold): a board
      // that ended with it follows, so the last panel stays in step
      const b = this.board;
      const oldEnd = layer.start + total;
      if (!b || b.id === layerId || b.out !== null || b.start + totalFrames(b.exposures) !== oldEnd || !b.exposures.length) return null;
      const layers = comp.layers.map((l) => {
        if (l.id === layerId) return { ...l, exposures: after } as Layer;
        if (l.id !== b.id) return l;
        return { ...l, exposures: rippleExposures(b.exposures, oldEnd - b.start + Math.min(0, ep.delta), ep.delta) } as Layer;
      });
      return { before: undoTo(), after: structuredClone(layers), durBefore: comp.duration, durAfter: comp.duration };
    }
    const temp: Comp = { ...comp, layers: comp.layers.map((l) => (l.id === layerId ? ({ ...l, exposures: after } as Layer) : l)) };
    const r = rippleComp(temp, this.project.comps, layerId, layer.start + ep.at, ep.delta);
    if (atEnd && board && ep.delta > 0) {
      const oldEnd = layer.start + total;
      const newPanel = after.length > before.length;
      r.layers = r.layers.map((l) => {
        if (l.id === layerId || l.kind !== 'drawings' || l.guide || l.out !== null || l.start + totalFrames(l.exposures) !== oldEnd) return l;
        const c = structuredClone(l);
        // a new panel gets a new blank drawing; a longer last panel holds the last drawing longer
        if (newPanel) c.exposures = [...c.exposures, { drawing: this.project.newDrawing().id, length: ep.delta }];
        else c.exposures[c.exposures.length - 1]!.length += ep.delta;
        return c;
      });
    }
    const others = r.layers.some((l, i) => l !== temp.layers[i] && l.id !== layerId);
    if (!others && r.duration === comp.duration) return null;
    return { before: undoTo(), after: r.layers, durBefore: comp.duration, durAfter: r.duration };
  }

  private editTimeline(label: string, fn: (ex: Exposure[]) => Edit, { keepSelection = false, ripple = true } = {}): void {
    if (this.titlePaintBlocked(false)) return;
    if (this.live) return;
    migrateStoryComp(this.project.comp);
    const layer = this.project.editLayer();
    const compId = this.project.comp.id;
    const layerId = layer.id;
    const beforeEx = layer.exposures;
    const beforeFrame = this.lf;
    const beforeSel = [...this.selection];
    const r = fn(beforeEx);
    if (r.ex === beforeEx) return;
    if (layer.guide) r.ex = identifyPanels(r.ex);
    const rip = ripple ? this.rippleFor(layerId, beforeEx, r.ex) : null;
    const marks = ripple ? this.rippleMarkersFor(layerId, beforeEx, r.ex) : null;
    // linked art layers: every layer in this cel group takes the same cels (each keeps its own art)
    const linked = celMembers(this.project.comp, layerId).map((m) => ({
      id: m.id,
      before: m.exposures,
      after: syncExposures(beforeEx, r.ex, m.exposures, (src, partnerOf) => this.partnerDrawing(src, partnerOf, m.id)),
    }));
    if (rip && linked.length)
      rip.after = rip.after.map((l) => {
        const k = linked.find((x) => x.id === l.id);
        return k && l.kind === 'drawings' ? ({ ...l, exposures: k.after } as Layer) : l;
      });
    const setLinked = (which: 'before' | 'after') => {
      for (const k of linked) {
        const m = this.project.comps.get(compId)?.layers.find((x) => x.id === k.id);
        if (m && m.kind === 'drawings') m.exposures = k[which];
      }
    };
    const setLayers = (layers: Layer[] | null, dur: number | null) => {
      const c = this.project.comps.get(compId);
      if (!c || !layers) return false;
      c.layers = structuredClone(layers);
      c.duration = dur;
      return true;
    };
    const after = (): number[] => r.selection ?? (keepSelection ? beforeSel : []);
    // the layer object can be replaced by a comp-level undo, so find it again each time
    const find = () => {
      this.project.activeComp = compId;
      const l = this.project.comps.get(compId)?.layers.find((x) => x.id === layerId);
      return l && l.kind === 'drawings' ? l : null;
    };
    // edits speak in layer frames; the playhead is in comp frames
    const place = (lf: number, ex: Exposure[]) => (find()?.start ?? 0) + Math.max(0, Math.min(lf, totalFrames(ex) - 1));
    this.history.push(
      {
        label: rip ? `${label} (ripple)` : label,
        do: () => {
          this.blankPage = false;
          this.focusLayer(layerId);
          this.selection = after();
          marks?.('after');
          if (!setLayers(rip ? rip.after : null, rip?.durAfter ?? null)) {
            const l = find();
            if (l) l.exposures = r.ex;
            setLinked('after');
          }
          this.frame = place(r.frame, r.ex);
          this.requestRender();
          this.onFrameChange();
          this.onDocChanged();
        },
        undo: () => {
          this.blankPage = false;
          this.focusLayer(layerId);
          this.selection = keepSelection || r.selection ? beforeSel : [];
          marks?.('before');
          if (!setLayers(rip ? rip.before : null, rip?.durBefore ?? null)) {
            const l = find();
            if (l) l.exposures = beforeEx;
            setLinked('before');
          }
          this.frame = place(beforeFrame, beforeEx);
          this.requestRender();
          this.onFrameChange();
          this.onDocChanged();
        },
      },
      false,
    );
    // a typed or keyed retime (not a drag, which shows its own line): flash the edit line there
    if (!this.editLine && beforeEx.length === r.ex.length) {
      const ep = editPoint(beforeEx, r.ex);
      if (ep && ep.delta) this.flashEditLine((find()?.start ?? 0) + ep.at, ep.delta);
    }
  }

  private flashTimer = 0;
  /** Show the edit line for a moment (a typed duration, + / −, a panel length box). */
  flashEditLine(frame: number, delta: number): void {
    clearTimeout(this.flashTimer);
    this.setEditLine({ frame, edge: 'out', delta });
    const shown = this.editLine;
    this.flashTimer = window.setTimeout(() => {
      if (this.editLine === shown) this.setEditLine(null);
    }, 1400);
  }

  /**
   * Split the hold under the playhead in two: the frames from here on get a copy of the drawing,
   * so the second part can be redrawn (a new key) while the first stays.
   */
  async splitHold(): Promise<void> {
    if (this.live) return;
    const ex = this.project.exposures;
    const at = this.lf;
    const i = ex.findIndex((_, k) => startOf(ex, k) <= at && at < startOf(ex, k) + ex[k]!.length);
    const e = ex[i];
    const k = e ? at - startOf(ex, i) : 0;
    if (!e || k <= 0) {
      this.onNotice?.('Move the playhead inside a held drawing (not its first frame) to split it there.');
      return;
    }
    // the copy is made safely even if the drawing's pixels are parked (same as Duplicate)
    const copies = await this.copyDrawings([e.drawing]);
    const copy = copies?.[0];
    if (!copy || this.project.exposures !== ex) return;
    this.editTimeline('Split hold', (old) => ({
      ex: [...old.slice(0, i), { ...old[i]!, length: k }, { drawing: copy, length: old[i]!.length - k, ...(e.shotId ? { shotId: e.shotId, ...(e.shotName ? { shotName: e.shotName } : {}) } : {}) }, ...old.slice(i + 1)],
      frame: at,
      selection: [i + 1],
    }));
  }

  /** Touch multi-select: while on, tapping frames adds or removes them from the selection. */
  multiSelect = false;
  setMultiSelect(on: boolean): void {
    this.multiSelect = on;
    if (!on && this.selection.length > 1) this.setSelection([this.selection[this.selection.length - 1]!]);
    this.onFrameChange();
  }

  addFrame(): void {
    if (this.titlePaintBlocked(false)) return;
    const d = this.newFrameDrawing(this.project.isPlaceholder ? null : this.drawing);
    this.editTimeline('Add frame', (ex) => addAfter(ex, this.lf, d.id), { ripple: false });
  }

  /** Flip's Add frame: ends a hold here, or with `toEnd` adds after the whole hold. */
  flipAddFrame(toEnd = false): void {
    if (this.titlePaintBlocked(false)) return;
    if (this.live || this.strokeActive) return;
    this.leaveBlankPage();
    const d = this.newFrameDrawing(this.project.isPlaceholder ? null : this.drawing);
    this.editTimeline('Add frame', (ex) => addFrameHere(ex, this.lf, d.id, toEnd), { ripple: false });
  }

  /** Fill duration: the current drawing holds until the end of the shot. */
  fillDuration(): void {
    const l = locate(this.project.exposures, this.lf);
    if (!l) return;
    const total = this.compEnd - this.project.layer.start;
    let none = false;
    this.editTimeline('Fill duration', (ex) => {
      const r = fillHold(ex, l.index, total);
      if (!r) { none = true; return { ex, frame: this.lf }; }
      return r;
    });
    if (none) this.onNotice?.('This drawing already reaches the end of the shot.');
  }

  /** The flipbook's own hotkeys (set by the UI): true when it used the key. */
  onFlipKey: ((e: KeyboardEvent) => boolean) | null = null;

  /** Open a drawings layer in Draw's flipbook (set by the UI). */
  openFlipbook: ((layerId?: string) => void) | null = null;

  duplicateFrame(): void {
    if (this.titlePaintBlocked(false)) return;
    if (!this.residency.isReady(this.drawing)) return;
    const d = this.project.cloneDrawing(this.drawing);
    this.editTimeline('Duplicate frame', (ex) => duplicateAt(ex, this.lf, d.id));
  }

  /**
   * The canvas shows vector in-betweens while playing and while scrubbing or stepping. Drawing,
   * Edit points, Transform and mask painting show the pose itself, which is what they change.
   */
  private get showsTween(): boolean {
    if (this.editingMask) return false;
    return this.playing || (!this.live && !this.ve && !this.xf && !this.strokeActive);
  }

  /** Why Next pose cannot run on the current drawing, or null when it can. */
  get nextPoseBlocked(): string | null {
    const layer = this.project.isPlaceholder ? null : this.project.layer;
    if (!layer || layer.kind !== 'drawings' || layer.adjust || layer.guide || layer.notes || layer.title) return 'Next pose works on a drawing layer.';
    if (layer.locked) return `“${layer.name}” is locked. Unlock it in Layers first.`;
    if (!this.drawing.vectors.some((v) => v.tool === 'pen' || !!v.shape)) return 'Draw with Vector first. Next pose moves vector lines.';
    return null;
  }

  /**
   * Vector tweening in one step: this drawing is copied as the next pose (same line ids, so every
   * point has a partner), this pose gets room to move (at least POSE_HOLD frames), the layer tweens,
   * and Edit points opens on the copy. One undo step.
   */
  nextVectorPose(): void {
    if (this.titlePaintBlocked(false) || this.live || this.playing) return;
    const why = this.nextPoseBlocked;
    if (why) { this.onNotice?.(why); return; }
    if (!this.residency.isReady(this.drawing)) { this.onNotice?.('This drawing is still loading. Try again in a moment.'); return; }
    if (this.xf) this.applyTransform();
    if (this.ve) this.exitPointEdit();
    const layer = this.project.layer as DrawingsLayer;
    const first = this.history.peekUndo();
    let steps = 0;
    if (!layer.tweenVectors) {
      this.editor.setVectorTween(layer.id, true, true);
      if (this.history.peekUndo() !== first) steps++;
    }
    const before = this.history.peekUndo();
    const d = this.project.cloneDrawing(this.drawing);
    this.editTimeline('Next pose', (ex) => {
      const at = locate(ex, this.lf);
      if (!at) return { ex, frame: this.lf };
      const held = ex[at.index]!.length < 2 ? setHolds(ex, [at.index], App.POSE_HOLD) : ex;
      return duplicateAt(held, this.lf, d.id);
    });
    if (this.history.peekUndo() !== before) steps++;
    if (steps > 1) this.history.combine(steps, 'Next pose');
    if (this.tool !== 'pen') this.setTool('pen');
    if (this.enterPointEdit()) this.onNotice?.('Move the points on this pose. Play to see the in-betweens.');
  }

  /** Frames a pose tweens across when it was only one frame long. */
  static readonly POSE_HOLD = 6;

  // -------------------------------------------------------------------------------------------
  // Block editing (X-sheet and strip action bar): each is one undo step and selects its result

  /** Exposures copied with Copy / Cut (drawing references and holds). Lives for the session. */
  clipboard: Exposure[] = [];
  private storyCutLayer: string | null = null;
  /**
   * Copied from a painted track: each copied drawing's whole frame, its layers' drawings bottom
   * first, so Paste gives every frame layer its own paint back (here or in another project).
   */
  private clipStack: Map<string, string[]> | null = null;
  /** While a paste is applied: a pasted drawing's frame layers in this project, bottom first. */
  private pasteStack: Map<string, string[]> | null = null;

  /** Where a painted track's layer sits in its stack, counted from the bottom (-1: not painted). */
  private stackPosition(layerId: string): number {
    const layers = this.project.comp.layers;
    const me = layers.find((l) => l.id === layerId);
    if (!isPainted(me)) return -1;
    return groupOf(layers, layerId).filter((m) => m.painted).reverse().findIndex((m) => m.id === layerId);
  }

  /** Run a paste with its painted frames' layers at hand for the frame layers to take. */
  private withPasteStack(stack: Map<string, string[]> | null, run: () => void): void {
    this.pasteStack = stack;
    try { run(); } finally { this.pasteStack = null; }
  }
  /**
   * Where those frames came from, and their pictures as a snapshot made at Copy: pasted into another
   * project they become new drawings there (the ids only mean something in their own project).
   */
  private clipFrom: { project: WeakRef<Project>; snaps: Promise<Map<string, DrawingSnap> | null> } | null = null;

  /** Snapshots of drawings in the open project, for pasting into another one. */
  snapDrawings(ids: string[]): Promise<Map<string, DrawingSnap> | null> {
    return snapDrawings(this.project, ids, (k) => this.assets(k));
  }

  /** A blank drawing (one frame) before the first or after the last selected exposure. */
  insertBlank(where: 'before' | 'after'): void {
    if (this.titlePaintBlocked(false)) return;
    const t = this.targets;
    if (!t.length) return this.addFrame();
    const d = this.project.newDrawing();
    const at = where === 'before' ? t[0]! : t[t.length - 1]! + 1;
    this.editTimeline('Insert frame', (ex) => insertAt(ex, at, [{ drawing: d.id, length: 1 }]), { ripple: false });
  }

  /** New drawings copied from the selected ones, placed right after them with the same holds. */
  async duplicateSelection(): Promise<void> {
    if (this.titlePaintBlocked(false)) return;
    const t = this.targets;
    if (this.live || !t.length) return;
    const ex = this.project.exposures;
    const p = this.project, board = this.workspace === 'board' && p.activeLayer === this.board?.id;
    const copies = await this.copyDrawings(t.map((i) => ex[i]!.drawing));
    if (copies && !this.live && p === this.project && this.project.exposures === ex && (!board || this.workspace === 'board' && !this.playing)) {
      this.editTimeline(board ? 'Duplicate panels' : t.length > 1 ? 'Duplicate drawings' : 'Duplicate frame', e => board
        ? insertAt(e, t.at(-1)! + 1, copyStoryPanels(t.map(i => e[i]!), copies)) : duplicateBlock(e, t, copies));
    }
  }

  /**
   * Repeat the selected drawings as a cycle: `times` more repeats, or to the end of the shot. The
   * repeats show the same drawings, so fixing one drawing fixes every loop. One undo step.
   */
  repeatSelection(times: number | 'end'): void {
    if (this.titlePaintBlocked(false) || this.live) return;
    const t = this.targets;
    if (!t.length) return;
    const total = this.compEnd - this.project.layer.start;
    let none = false;
    this.editTimeline(times === 'end' ? 'Repeat to the end' : `Repeat ×${times + 1}`, (ex) => {
      const r = repeatCycle(ex, t, times === 'end' ? 0 : times, times === 'end' ? total : undefined);
      if (r.ex === ex) none = true;
      return r;
    });
    if (none) this.onNotice?.(times === 'end' ? 'These drawings already reach the end of the shot.' : 'Select the drawings of the cycle first.');
  }

  /** How the selected poses' vector tweens move: even, slow start, slow end or both. One undo step. */
  setTweenEase(ease: TweenEase | null): void {
    if (this.titlePaintBlocked(false) || this.live) return;
    const t = this.targets;
    if (!t.length) return;
    const label = ease === 'easeIn' ? 'Tween: slow start' : ease === 'easeOut' ? 'Tween: slow end' : ease === 'easeInOut' ? 'Tween: slow both' : 'Tween: even';
    this.editTimeline(label, (ex) => {
      if (t.every((i) => (ex[i]?.ease ?? null) === ease)) return { ex, frame: this.lf };
      const out = ex.map((e, i) => {
        if (!t.includes(i)) return e;
        const next = { ...e };
        if (ease) next.ease = ease; else delete next.ease;
        return next;
      });
      return { ex: out, frame: this.lf };
    }, { keepSelection: true });
  }

  /**
   * Copy the selected exposures. The copy is also offered to other 2Dope tabs (`io/crosstab.ts`);
   * `token` is the text the system clipboard holds for it, when it went through a clipboard event.
   */
  copySelection(token: string | null = null): number {
    this.storyCutLayer = null;
    const ex = this.project.exposures;
    this.clipboard = this.targets.map((i) => this.workspace === 'board' ? { ...ex[i]! } : ({ drawing: ex[i]!.drawing, length: ex[i]!.length }));
    const layer = this.project.isPlaceholder ? null : this.project.layer;
    this.clipStack = null;
    if (layer && isPainted(layer)) {
      const members = groupOf(this.project.comp.layers, layer.id).filter((m) => m.painted).reverse();
      this.clipStack = new Map(this.targets.map((i) => [ex[i]!.drawing, members.map((m) => m.exposures[i]?.drawing ?? '')]));
    }
    const snapIds = [...this.clipboard.map((e) => e.drawing), ...[...(this.clipStack?.values() ?? [])].flat().filter(Boolean)];
    this.clipFrom = this.clipboard.length ? { project: new WeakRef(this.project), snaps: this.snapDrawings(snapIds) } : null;
    if (this.clipFrom) {
      const items = this.clipboard.slice(), stack = this.clipStack;
      share('frames', token, this.clipFrom.snaps.then((snaps): FramesBody => ({ items, snaps, stack })));
    }
    return this.clipboard.length;
  }

  /** Were the copied frames copied in another project (or one closed since)? */
  get clipboardForeign(): boolean {
    return !!this.clipFrom && this.clipFrom.project.deref() !== this.project;
  }

  cutSelection(token: string | null = null): void {
    if (!this.copySelection(token)) return;
    const layer = this.workspace === 'board' ? this.board?.id ?? null : null;
    this.selection = [...this.targets];
    this.deleteFrame();
    this.storyCutLayer = layer;
  }

  /**
   * Paste after the selection (or the current drawing). `copies` makes new drawings; otherwise
   * the same drawings are shown again, the way an exposure sheet reuses a number (cycles, holds).
   */
  async paste(copies = false): Promise<void> {
    if (this.titlePaintBlocked(false)) return;
    // frames copied in another 2Dope tab after this tab's own last copy
    const other = this.live ? null : await newerElsewhere('frames');
    if (other) return this.pasteFromTab(other);
    if (this.clipboardForeign) return this.pasteForeign();
    const items = this.clipboard.filter((e) => this.project.drawings.has(e.drawing));
    if (this.live || !items.length) return;
    const t = this.targets;
    const at = t.length ? t[t.length - 1]! + 1 : this.project.exposures.length;
    const ex = this.project.exposures;
    let ids = items.map((e) => e.drawing);
    const restoreCut = !copies && this.workspace === 'board' && this.storyCutLayer === this.board?.id && this.clipFrom?.project.deref() === this.project && items.every(it => it.panelId && !ex.some(e => e.panelId === it.panelId));
    const clip = this.clipStack;
    let stack: Map<string, string[]> | null = clip && this.stackPosition(this.project.activeLayer) >= 0 ? new Map(items.map((it) => [it.drawing, clip.get(it.drawing) ?? []])) : null;
    if (copies || this.workspace === 'board' && !restoreCut) {
      const made = await this.copyDrawings(ids);
      if (!made || this.project.exposures !== ex) return;
      // every layer of a painted frame gets its own copy too
      if (stack) {
        const partners = [...new Set([...stack.values()].flat().filter((d) => d && this.project.drawings.has(d)))];
        const pmade = partners.length ? await this.copyDrawings(partners) : [];
        if (!pmade || this.project.exposures !== ex) return;
        const pmap = new Map(partners.map((d, k) => [d, pmade[k]!]));
        stack = new Map(items.map((it, k) => [made[k]!, (stack!.get(it.drawing) ?? []).map((d) => pmap.get(d) ?? '')]));
      }
      ids = made;
    }
    this.withPasteStack(stack, () => this.editTimeline(copies ? 'Paste copies' : 'Paste', (e) =>
      insertAt(
        e,
        at,
        this.workspace === 'board' ? restoreCut ? items.map((it, k) => ({ ...it, drawing: ids[k]! })) : copyStoryPanels(items, ids) : items.map((it, k) => ({ drawing: ids[k]!, length: it.length })),
      ),
    ));
  }

  /** Frames copied in another project: new drawings here from the snapshot, same holds and cycles. One undo step. */
  private async pasteForeign(items = this.clipboard.slice(), pending = this.clipFrom?.snaps, clip = this.clipStack): Promise<void> {
    if (!pending || this.live || !items.length) return;
    const p = this.project, ex = p.exposures;
    const snaps = await pending;
    if (!snaps) { this.onNotice?.('Those frames could not be copied. Copy them again.'); return; }
    if (this.project !== p || p.exposures !== ex || this.live) return;
    const ids = await adoptSnaps(p, snaps);
    if (this.project !== p || p.exposures !== ex) return;
    const t = this.targets;
    const at = t.length ? t[t.length - 1]! + 1 : ex.length;
    // a painted frame copied there: its layers land on this painted track's layers, bottom first
    const stack = clip && this.stackPosition(p.activeLayer) >= 0 ? new Map(items.map((it) => [ids.get(it.drawing)!, (clip.get(it.drawing) ?? []).map((d) => ids.get(d) ?? '')])) : null;
    this.withPasteStack(stack, () => this.editTimeline('Paste from another project', (e) => insertAt(e, at, this.workspace === 'board' ? copyStoryPanels(items, items.map(it => ids.get(it.drawing)!)) : items.map((it) => ({ drawing: ids.get(it.drawing)!, length: it.length })))));
    const w = snaps.values().next().value;
    if (w && (w.w !== p.width || w.h !== p.height)) this.onNotice?.(`Pasted ${items.length} frame${items.length === 1 ? '' : 's'} from a ${w.w}×${w.h} project, centred at the same pixel size.`);
  }

  /** Frames copied in another 2Dope tab: read its stored copy, then paste as from another project. */
  async pasteFromTab(head: ShareHead): Promise<void> {
    if (this.titlePaintBlocked(false) || this.live) return;
    const got = await receive<FramesBody>(head, (m) => this.onNotice?.(m));
    if ('message' in got) { this.onNotice?.(got.message); return; }
    return this.pasteForeign(got.body.items, Promise.resolve(got.body.snaps), got.body.stack ?? null);
  }


  /** Move the selected (or current) exposures earlier or later by `delta` places, as one block. */
  moveSelection(delta: number): void {
    const t = this.targets;
    const n = this.project.exposures.length;
    const what = this.workspace === 'board' ? 'panel' : 'drawing';
    if (!t.length) { this.onNotice?.(`Pick a ${what} to move first.`); return; }
    if (delta < 0 ? Math.min(...t) === 0 : Math.max(...t) === n - 1) {
      this.onNotice?.(delta < 0 ? `That is already the first ${what}.` : `That is already the last ${what}.`);
      return;
    }
    const shots = this.workspace === 'board' ? storyShots(this.project.exposures) : [];
    const shot = shots.find(s => t.length === s.end - s.start + 1 && t[0] === s.start && t.at(-1) === s.end);
    if (shot) {
      const neighbour = delta < 0 ? shot.start - 1 : shot.end + 1;
      const other = shots.find(s => neighbour >= s.start && neighbour <= s.end);
      const to = delta < 0 ? other?.start ?? neighbour : (other?.end ?? neighbour) + 1 - t.length;
      this.editTimeline(delta < 0 ? 'Move shot earlier' : 'Move shot later', ex => moveBlock(ex, t, to));
    } else this.editTimeline(delta < 0 ? 'Move earlier' : 'Move later', (ex) => shiftBlock(ex, t, delta));
  }

  /** Drop the selected block so it starts at `to` (an index among the exposures left without it). */
  moveSelectionTo(to: number): void {
    const t = this.targets;
    this.editTimeline('Move drawings', (ex) => moveBlock(ex, t, to));
  }

  /** New drawings copied from these (one copy per distinct drawing), or null if one could not load. */
  private async copyDrawings(ids: string[]): Promise<string[] | null> {
    const src = [...new Set(ids)].map((id) => this.project.drawing(id));
    try {
      await Promise.all(src.map((d) => this.residency.pin(d)));
      const made = new Map(src.map((d) => [d.id, this.project.cloneDrawing(d).id]));
      return ids.map((id) => made.get(id)!);
    } catch {
      return null;
    } finally {
      for (const d of src) this.residency.unpin(d);
    }
  }

  /** Selected exposures, or the current drawing's when nothing is selected. */
  get targets(): number[] {
    const n = this.project.exposures.length;
    const sel = this.selection.filter((i) => i >= 0 && i < n);
    if (sel.length) return sel;
    const l = locate(this.project.exposures, this.lf);
    return l ? [l.index] : [];
  }

  setSelection(indices: number[]): void {
    const n = this.project.exposures.length;
    this.selection = [...new Set(indices)].filter((i) => i >= 0 && i < n).sort((a, b) => a - b);
    this.onFrameChange();
  }

  selectAll(): void {
    this.setSelection(this.project.exposures.map((_, i) => i));
  }

  deleteFrame(): void {
    if (this.titlePaintBlocked(false)) return;
    if (!this.live) this.onRisky('Before delete drawing');
    const picked = this.selection.length ? [...this.selection] : null;
    this.editTimeline(picked ? 'Delete drawings' : 'Delete frame', (ex) => {
      const r = picked ? { ex: removeIndices(ex, picked), frame: this.lf } : removeAt(ex, this.lf);
      if (r.ex.length > 0) return { ex: r.ex, frame: Math.min(r.frame, totalFrames(r.ex) - 1) };
      // Never leave the layer empty: replace the last drawing with a blank one.
      return { ex: [{ drawing: this.project.newDrawing().id, length: 1 }], frame: 0 };
    });
  }

  /**
   * X-sheet style: show drawing number `num` from `frame` to the end of that hold. A number with
   * no drawing yet creates a blank one with that number.
   */
  exposeDrawingAt(frame: number, num: number): void {
    if (this.titlePaintBlocked(false)) return;
    if (this.live || !Number.isInteger(num) || num < 1 || num > 9999) return;
    const d = this.project.drawingByNum(num) ?? this.project.adopt(`d${num}x${Date.now().toString(36)}`, num, []);
    this.editTimeline(`Show drawing ${num}`, (ex) => ({ ex: exposeAt(ex, frame, d.id), frame }));
  }

  /** Set the exposure-sheet note on one exposure. */
  setExposureNote(index: number, text: string): void {
    this.editTimeline('Edit note', (ex) => ({ ex: setNote(ex, index, text), frame: this.lf }), { keepSelection: true });
  }

  /** Make each selected drawing last N frames (1s, 2s, 3s...). Never deletes a drawing. */
  /** The hold (frames) of the selected drawings, or the current one; null when they differ. */
  get currentHold(): number | null {
    return commonHold(this.project.exposures, this.targets);
  }

  /** The role mark of the current drawing (key, breakdown, inbetween), if any. */
  get currentRole(): Role | null {
    const at = locate(this.project.exposures, this.lf);
    return at ? this.project.drawing(this.project.exposures[at.index]!.drawing).role : null;
  }

  // -------------------------------------------------------------------------------------------
  // Timing mode is for timing and review: the canvas never draws. A drag scrubs through the shot
  // (one finger, the pen or the mouse), a tap plays or pauses; two fingers still pan and zoom.

  get timingOnly(): boolean {
    return this.workspace === 'time';
  }

  private tscrub: { id: number; x: number; f0: number; moved: boolean } | null = null;

  private beginTimeScrub(e: PointerEvent): void {
    this.tscrub = { id: e.pointerId, x: e.clientX, f0: this.frame, moved: false };
  }

  private moveTimeScrub(e: PointerEvent): void {
    const d = this.tscrub;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 8) return;
    if (!d.moved) {
      d.moved = true;
      this.beginScrub();
    }
    const f = Math.max(0, Math.min(this.compEnd - 1, d.f0 + Math.round(dx / 14)));
    if (f !== this.frame) this.setFrame(f);
  }

  private endTimeScrub(cancel: boolean): void {
    const d = this.tscrub;
    this.tscrub = null;
    if (!d) return;
    if (d.moved) this.endScrub();
    else if (!cancel) this.togglePlay();
  }

  setExposure(n: number): void {
    this.editTimeline(n === 1 ? 'Exposure on ones' : `Exposure on ${n}s`, (ex) => ({ ex: setHolds(ex, this.targets, n), frame: this.lf }), { keepSelection: true });
  }

  changeHold(delta: number): void {
    this.editTimeline(delta > 0 ? 'Longer hold' : 'Shorter hold', (ex) => ({ ex: adjustHolds(ex, this.targets, delta), frame: this.lf }), { keepSelection: true });
  }

  /** Mark the selected (or current) drawings as key / breakdown / inbetween; marking again clears it. */
  setRole(role: Role): void {
    if (this.live) return;
    const ids = [...new Set(this.targets.map((i) => this.project.exposures[i]!.drawing))];
    const ds = ids.map((id) => this.project.drawing(id));
    if (!ds.length) return;
    const next: Role | null = ds.every((d) => d.role === role) ? null : role;
    const before = ds.map((d) => d.role);
    const apply = (roles: (Role | null)[]) => {
      ds.forEach((d, i) => (d.role = roles[i] ?? null));
      this.requestRender();
      this.onFrameChange();
      this.onDocChanged();
    };
    this.history.push({ label: next ? `Mark as ${next}` : 'Clear mark', do: () => apply(ds.map(() => next)), undo: () => apply(before) }, false);
  }

  /** While dragging on the timeline: show the new order/holds without recording history yet. */
  previewExposures(ex: Exposure[]): void {
    if (this.titlePaintBlocked(false)) return;
    this.blankPage = false;
    this.project.exposures = ex;
    this.frame = Math.min(this.frame, this.compEnd - 1);
    this.requestRender();
    this.onFrameChange();
  }

  /** At the end of a drag: record it as one undoable step (before = the exposures when the drag began). */
  commitExposures(label: string, before: Exposure[], after: Exposure[]): void {
    if (this.titlePaintBlocked(false)) return;
    if (after === before) return;
    const compId = this.project.comp.id;
    const layerId = this.project.editLayer().id;
    const rip = this.rippleFor(layerId, before, after);
    const marks = this.rippleMarkersFor(layerId, before, after);
    // linked art and painted layers follow a drag or trim too (their exposures were not previewed)
    const linked = celMembers(this.project.comp, layerId).map((m) => ({
      id: m.id,
      before: m.exposures,
      after: syncExposures(before, after, m.exposures, (src, partnerOf) => this.partnerDrawing(src, partnerOf)),
    }));
    const setLinked = (which: 'before' | 'after') => {
      for (const k of linked) {
        const m = this.project.comps.get(compId)?.layers.find((x) => x.id === k.id);
        if (m && m.kind === 'drawings') m.exposures = k[which];
      }
    };
    if (rip && linked.length) {
      const fix = (ls: Layer[], which: 'before' | 'after') => ls.map((l) => {
        const k = linked.find((x) => x.id === l.id);
        return k && l.kind === 'drawings' ? ({ ...l, exposures: k[which] } as Layer) : l;
      });
      rip.after = fix(rip.after, 'after');
      rip.before = fix(rip.before, 'before');
    }
    if (rip) {
      const set = (layers: Layer[], dur: number | null) => {
        this.blankPage = false;
        this.selection = [];
        this.project.activeComp = compId;
        const c = this.project.comps.get(compId);
        if (c) {
          c.layers = structuredClone(layers);
          c.duration = dur;
        }
        this.focusLayer(layerId);
        this.frame = Math.min(this.frame, this.compEnd - 1);
        this.requestRender();
        this.onFrameChange();
        this.onDocChanged();
      };
      this.history.push({ label: `${label} (ripple)`, do: () => { marks?.('after'); set(rip.after, rip.durAfter); }, undo: () => { marks?.('before'); set(rip.before, rip.durBefore); } }, false);
      return;
    }
    const set = (ex: Exposure[]) => {
      this.blankPage = false;
      this.selection = [];
      this.project.activeComp = compId;
      this.focusLayer(layerId);
      this.project.exposures = ex;
      setLinked(ex === after ? 'after' : 'before');
      this.frame = Math.min(this.frame, this.compEnd - 1);
      this.requestRender();
      this.onFrameChange();
      this.onDocChanged();
    };
    this.history.push({ label, do: () => set(after), undo: () => set(before) }, true);
    // the drag already showed the edited layer; its linked layers take the change now
    if (linked.length) { setLinked('after'); this.requestRender(); this.onFrameChange(); }
    this.onDocChanged();
  }

  fit(): void {
    // while a glide runs, fit its end point and let it keep easing there
    const glide = this.glide, now = glide ? this.viewState() : null;
    if (glide) Object.assign(this.view, glide.to);
    // the simple screen's bubble rows float over the top of the stage: fit the page below them
    // (at Full they stand in while the top bar is hidden or its tools folded)
    const b = document.body.classList;
    const bubbles = !b.contains('ui-full') || b.contains('bar-collapsed') || b.contains('tools-folded');
    // Flip's drawing row floats over the bottom
    const flip = document.body.classList.contains('flipmode');
    const set = parseFloat(this.stage.style.getPropertyValue('--fit-top'));
    let clear = Number.isFinite(set) ? set : 64;
    const header=this.stage.querySelector<HTMLElement>('.painting-header');
    if(header?.offsetParent)clear=Math.max(clear,header.getBoundingClientRect().bottom-this.stage.getBoundingClientRect().top+8);
    // the extra top inset beyond the margin: the bubble rows, or Full's floating options row
    const top = bubbles ? clear - 16 : Math.max(0, clear - 40);
    const fh = parseFloat(this.stage.style.getPropertyValue('--flip-h'));
    let flipH = flip ? (Number.isFinite(fh) ? fh : 200) : 0;
    // Fit above the essential asset row. Expanded options are temporary overlays;
    // fitting them must not shrink the page to the small space beside an open tray.
    const placement = this.arrangingAssets ? this.stage.querySelector<HTMLElement>('.asset-placement-tools') : null;
    const choice = placement?.querySelector<HTMLElement>('.asset-placement-choice');
    if (placement?.offsetParent && choice) {
      const css=getComputedStyle(placement),s=this.stage.getBoundingClientRect(),r=placement.getBoundingClientRect();
      flipH=Math.max(flipH,s.bottom-r.bottom+choice.getBoundingClientRect().height+
        parseFloat(css.paddingTop)+parseFloat(css.paddingBottom)+placement.offsetHeight-placement.clientHeight);
    }
    const painting = isPaintingWorkspace(this.workspace) || this.workspace === 'board';
    const left = painting ? Math.max(0, (parseFloat(this.stage.style.getPropertyValue('--context-left')) || 8) - 8) : 0;
    const right = painting ? Math.max(0, (parseFloat(this.stage.style.getPropertyValue('--context-right')) || 8) - 8) : 0;
    const fitPage = (extraTop = 0) => {
      this.view.fit(this.docW, this.docH, Math.max(80, this.viewW - left - right), this.viewH, bubbles ? 24 : 40, top + extraTop, flipH);
      this.view.x += left;
    };
    fitPage();
    // the layer label floats under the bubble rows: when the page would reach under it (an upright
    // tablet, a phone), fit again a little lower
    const label = this.stage.querySelector<HTMLElement>('.paint-target');
    if (label?.offsetParent && label.offsetWidth) {
      const s = this.stage.getBoundingClientRect(), r = label.getBoundingClientRect();
      const bottom = r.bottom - s.top + 6, right = r.right - s.left;
      if (this.view.x < right && this.view.y < bottom) fitPage(bottom - this.view.y);
    }
    if (glide && now && this.glide === glide) {
      glide.to = this.viewState();
      Object.assign(this.view, now);
    }
    this.fitSig = this.viewSig();
    this.requestRender();
  }

  /** The view as last fitted ('' before the first fit). */
  private fitSig = '';
  private viewSig(): string {
    // during a glide the view is where it is going
    const v = this.glide?.to ?? this.view;
    return `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.zoom.toFixed(4)},${v.rot},${v.flipped}`;
  }

  /**
   * After a layout change (panels, timeline, level, workspace): fit again only while the view is
   * still fitted. A canvas you zoomed, panned or turned stays exactly as you left it.
   */
  refit(): void {
    if (!this.fitSig || this.viewSig() === this.fitSig) this.fit();
  }

  /** Keep the current canvas placement while the user opens or tucks away overlay controls. */
  preserveCanvasView(): void {
    this.fitSig = 'user-layout';
  }

  actualSize(): void {
    this.view.actualSize(this.docW, this.docH, this.viewW, this.viewH);
    this.requestRender();
  }

  flipView(): void {
    this.view.toggleFlip(this.viewW, this.viewH);
    this.requestRender();
  }

  resetRotation(): void {
    this.view.resetRotation(this.viewW, this.viewH);
    this.requestRender();
  }

  resizeBrush(factor: number): void {
    this.brush.size = Math.min(500, Math.max(1, Math.round(this.brush.size * factor * 10) / 10));
    this.brushChanged();
  }

  async exportPNG(): Promise<void> {
    await this.residency.ensure(this.drawing);
    const c = document.createElement('canvas');
    c.width = this.docW;
    c.height = this.docH;
    const g = c.getContext('2d');
    if (!g) return;
    const d = this.drawing;
    paintDrawing(g, d);
    const a = document.createElement('a');
    a.download = `2dope-frame${String(this.frame + 1).padStart(3, '0')}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  }

  // -------------------------------------------------------------------------------------------
  // Strokes

  private toPoint(e: PointerEvent, t0: number): StrokePoint {
    const r = this.canvas.getBoundingClientRect();
    const d = this.view.screenToDoc(e.clientX - r.left, e.clientY - r.top);
    let pressure = e.pointerType === 'mouse' ? 1 : e.pressure;
    if (e.pointerType === 'touch' && (pressure === 0 || pressure === 0.5)) pressure = 0.6;
    if (e.pointerType === 'pen') pressure = mapPressure(pressure, this.penPrefs);
    let tiltX = e.tiltX || 0;
    let tiltY = e.tiltY || 0;
    const alt = (e as PointerEvent & { altitudeAngle?: number }).altitudeAngle;
    const az = (e as PointerEvent & { azimuthAngle?: number }).azimuthAngle;
    if (!tiltX && !tiltY && e.pointerType === 'pen' && alt !== undefined && az !== undefined) {
      const mag = 90 - (alt * 180) / Math.PI;
      tiltX = mag * Math.cos(az);
      tiltY = mag * Math.sin(az);
    }
    if (e.pointerType === 'pen' && !this.penPrefs.tilt) tiltX = tiltY = 0;
    // Mouse users can test side-of-pencil shading: hold Alt to simulate a pen lying at ~65°.
    if (e.pointerType === 'mouse' && e.altKey) {
      tiltX = 55;
      tiltY = 35;
    }
    return { x: d.x, y: d.y, pressure, tiltX, tiltY, t: e.timeStamp - t0 };
  }

  /**
   * A stroke on a hidden layer, or on its hidden Line/Fill part, would land where nobody can see
   * it. Say so where the pencil touched, with a Show button, instead of silently painting.
   */
  private hiddenTarget(): boolean {
    if (this.project.isPlaceholder || this.editingMask || (this.guideEdit && this.guide.mode !== 'off')) return false;
    const l = this.project.layer;
    if (!l.visible) {
      this.onNotice?.(`“${l.name}” is hidden, so nothing would show.`, { label: 'Show it', run: () => this.editor.setFlag(l.id, 'visible', true) });
      return true;
    }
    const part: PartName = this.tool === 'pen' ? 'line' : this.plane;
    if (!partOf(l, part).visible) {
      const name = PART_LABEL[part];
      this.onNotice?.(`The ${name} of “${l.name}” is hidden, so nothing would show.`, { label: `Show ${name}`, run: () => this.editor.setPart(l.id, part, { visible: true }) });
      return true;
    }
    return false;
  }

  /** Paint never goes on a caption's layer: switch to the art layer, or make one under the caption. */
  private leaveCaptionLayer(): void {
    if (this.project.isPlaceholder || this.editingMask || (this.guideEdit && this.guide.mode !== 'off')) return;
    const caption = this.project.layer;
    if (caption.kind !== 'drawings' || !caption.caption) return;
    const comp = this.project.comp;
    let target = paintLayerForCaption(comp, caption.id, this.frame, this.project.comps);
    if (!target) {
      const drawing = this.project.newDrawing(), id = this.project.newId('L');
      const made = drawingsLayer(id, `Drawing ${id.slice(1)}`, [{ drawing: drawing.id, length: Math.max(1, comp.fps) }], this.project.width, this.project.height, comp.width, comp.height);
      made.start = made.in = this.frame;
      if (!this.editor.edit('Add drawing layer', (c) => { c.layers.splice(c.layers.findIndex((l) => l.id === caption.id) + 1, 0, made); })) {
        this.project.drawings.delete(drawing.id);
        return;
      }
      target = made;
    }
    this.focusLayer(target.id);
    this.editor.select(target.id);
    this.blankPage = false;
    this.onCompChanged();
    this.onFrameChange();
    this.requestRender();
    this.onNotice?.(`Drawing on “${target.name}”. A caption keeps its own layer.`);
  }

  private beginStroke(e: PointerEvent): void {
    if (this.titlePaintBlocked(true)) return;
    if (this.gradEdit) this.applyGradEdit();
    this.pausePlayback();
    this.leaveCaptionLayer();
    if (!this.project.isPlaceholder && this.project.layer.locked) {
      this.onNotice?.(`“${this.project.layer.name}” is locked. Unlock it in Layers to draw on it.`);
      return;
    }
    if (this.hiddenTarget()) return;
    if (this.tool === 'fill') {
      if (this.editingMask) {
        this.onNotice?.('Paint the mask with the Brush (hide) or the Eraser (reveal).');
        return;
      }
      if (!this.blankPage) this.beginFill(e);
      return;
    }
    if (this.guideEdit && this.guide.mode !== 'off') {
      this.beginGuideDrag(e);
      return;
    }
    if (this.tool === 'brush' && this.smudging) {
      this.beginSmudge(e);
      return;
    }
    const tool = this.tool;
    if (this.blankPage) {
      if (tool === 'eraser' && !this.paintOver) return; // nothing to erase on a blank page (Paint over shows the copy to come)
      this.blankPage = false;
      this.addFrame();
    }
    // the flipbook: drawing past the end of a track makes a new frame right here (the drawing
    // before it holds up to it), so a new drawing comes after the last frame of the previous one
    if (tool !== 'eraser' && !this.editingMask && this.flipbookView && !this.project.isPlaceholder) {
      const l = this.project.layer;
      const total = this.project.length;
      const at = this.layerFrame;
      if (l.kind === 'drawings' && !l.still && !l.guide && at >= total) {
        const lastEx = this.project.exposures[this.project.exposures.length - 1];
        const d = this.newFrameDrawing(lastEx ? this.project.drawing(lastEx.drawing) : null);
        this.editTimeline('New frame', (old) => {
          const last = old[old.length - 1]!;
          return { ex: [...old.slice(0, -1), { ...last, length: last.length + (at - total) }, { drawing: d.id, length: 1 }], frame: at, selection: [] };
        }, { ripple: false });
      }
    }
    // drawing on a comp's placeholder makes it a real layer of that comp
    if (this.project.isPlaceholder) {
      this.project.editLayer();
      this.onDocChanged();
    }
    // editing a mask: brushes hide, the eraser reveals (the mask drawing's paint is what hides)
    const drawing = this.editingMask ? this.maskDrawing! : this.drawing;
    // Its pixels are still coming back (just after changing frame, most often on iPad): keep the
    // pencil's points and start the stroke the moment they are live, so no stroke is lost
    if (!this.residency.isReady(drawing)) {
      this.waitForPixels(e, drawing);
      return;
    }
    const plane: Plane = tool === 'pen' || this.editingMask ? 'line' : this.plane;
    const combined = this.inkPaint.enabled && isPaintingWorkspace(this.workspace) && !this.editingMask && plane === 'line' && (tool === 'brush' || tool === 'pen');
    const mask = combined && this.project.layer.mask ? this.project.drawings.get(this.project.layer.mask) ?? null : null;
    if (mask && !this.residency.isReady(mask)) { this.waitForPixels(e, drawing, mask); return; }
    const canvas = planeCanvas(drawing, plane);
    this.raster.bind(canvas);
    // a selection is a stencil for the artwork; a layer mask is painted whole
    // a feathered selection clips by its weights (2-255 at the edge, see brush/clip.ts)
    const sel = this.editingMask ? null : this.spatialSelection;
    const clip = sel ? (sel.soft ?? sel.mask).slice() : null;
    const record: StrokeRecord = {
      id: newStrokeId(),
      tool,
      brush: tool === 'pen' ? (({ tipImage: _t, grainImage: _g, ...rest }) => rest)(cloneBrush(this.brush)) : cloneBrush(this.brush),
      color: combined ? this.inkPaint.ink : this.color,
      seed: newSeed(),
      points: [],
      ...(tool !== 'pen' && this.brush.grainBoil ? { grainFrame: this.grainFrame } : {}),
      ...(this.symmetry !== 'off' ? { sym: { mode: this.symmetry, cx: this.docW / 2, cy: this.docH / 2 } } : {}),
    };
    const t0 = e.timeStamp;
    const first = this.toPoint(e, t0);
    this.live = {
      ...(combined && !this.project.layer.alphaLock ? { autoPaint: { color: this.color, selection: clip, mask } } : {}),
      record,
      clip,
      drawing,
      canvas,
      plane,
      pointerId: e.pointerId,
      t0,
      smoother: new Smoother(record.brush.smoothing, record.brush.pulledString, this.view.zoom, {
        stabilize: record.brush.stabilize,
        motion: record.brush.motionFilter,
        expression: record.brush.expression,
      }),
      walker: new DabWalker(record.brush, record.seed),
      lastRaw: first,
      predicted: [],
      still: { x: e.clientX, y: e.clientY },
    };
    if (tool !== 'pen') this.raster.begin(record, clip);
    if (this.assist && this.guide.mode !== 'off') this.live.assist = { x: first.x, y: first.y, dir: null };
    this.feed(first);
    this.armShape(e);
    this.onStrokeState(true);
  }

  /** Strokes that began on a drawing whose pixels were still loading, oldest first. */
  private waits: { id: number; drawing: Drawing; down: PointerEvent; moves: PointerEvent[]; up: boolean; cancelled: boolean }[] = [];

  /** The waiting stroke this pointer is still drawing, if any. */
  private get waiting(): (typeof this.waits)[number] | undefined {
    return this.waits.find((w) => !w.up);
  }

  private waitForPixels(e: PointerEvent, drawing: Drawing, mask?: Drawing): void {
    // a pen-up that never came: that stroke is finished
    for (const o of this.waits) o.up = true;
    const w = { id: e.pointerId, drawing, down: penSnapshot(e), moves: [] as PointerEvent[], up: false, cancelled: false };
    this.waits.push(w);
    // (strokes on the same drawing replay in the order they were drawn: the same load resolves them)
    void Promise.all([this.residency.ensure(drawing), ...(mask ? [this.residency.ensure(mask)] : [])]).then(() => {
      const i = this.waits.indexOf(w);
      if (i < 0) return;
      this.waits.splice(i, 1);
      // the frame changed meanwhile: that stroke was not meant for this page any more
      if ((this.editingMask ? this.maskDrawing : this.drawing) !== drawing || !this.residency.isReady(drawing)) return;
      this.beginStroke(w.down);
      const live = this.live;
      if (!live || live.pointerId !== w.id) return;
      for (const m of w.moves) {
        this.armShape(m);
        this.feed(this.toPoint(m, live.t0));
      }
      if (w.up) this.endStroke(false, !w.cancelled);
      this.requestRender();
    });
  }

  private feed(p: StrokePoint): void {
    const live = this.live;
    if (!live) return;
    const as = live.assist;
    if (as) {
      // settle on a guide direction once the stroke shows where it is going, then stay on that line
      if (as.dir === null && Math.hypot(p.x - as.x, p.y - as.y) > 40 / this.view.zoom) as.dir = pickDirection(guideDirections(this.guide, this.docW, this.docH, as.x, as.y), p.x - as.x, p.y - as.y);
      const q = as.dir === null ? { x: as.x, y: as.y } : assistPoint(as, as.dir, p);
      p = { ...p, x: q.x, y: q.y };
    }
    live.lastRaw = p;
    for (const q of live.smoother.push(p)) this.accept(q);
  }

  private accept(q: StrokePoint): void {
    const live = this.live;
    if (!live) return;
    live.record.points.push(q);
    if (live.record.tool !== 'pen') this.raster.addDabs(live.walker.push(q));
  }

  private endStroke(cancel = false, automatic = true): void {
    const live = this.live;
    if (!live) return;
    this.live = null;
    clearTimeout(this.shapeTimer);
    this.shapeTimer = 0;
    this.onStrokeState(false);
    const rec = live.record;
    if (!automatic) live.autoPaint = undefined;
    if (cancel) {
      if (rec.tool !== 'pen') this.raster.cancel();
      this.requestRender();
      return;
    }
    // a snapped shape is already final
    if (!live.shape)
      for (const q of live.smoother.finish(live.lastRaw)) {
        rec.points.push(q);
        if (rec.tool !== 'pen') this.raster.addDabs(live.walker.push(q));
      }
    // post-correction: tidy the finished line (the eraser and shapes are left as they are)
    const post = rec.tool === 'eraser' || live.shape ? 0 : (rec.brush.postSmooth ?? 0);
    if (post > 0) rec.points = smoothStroke(rec.points, post);
    const d = live.drawing;
    const oldVectors = d.vectors;
    let pointsOf = rec.id;
    if (rec.tool === 'pen') {
      // a selection keeps the line (and its symmetry copies) inside it
      const strokes = this.clipToSelection([rec, ...this.symmetryVectors(rec)], live.clip).filter(v=>!v.style && !v.clips || (this.canvasView.overscan && !v.clips) || hasVisibleVectorStroke(v,this.docW,this.docH));
      try {assertVectorBudget([...this.project.drawings.values()].flatMap(drawing=>drawing.vectors).concat(strokes));}
      catch(e) {this.onNotice?.((e as Error).message);this.requestRender();return;}
      if (!strokes.length) {
        this.onNotice?.(this.vectorClipProblem ?? 'The stroke is outside the selection.');
        this.lastShape = null;
        this.onShapeChange();
        this.requestRender();
        return;
      }
      pointsOf = strokes.find((v) => v.id === rec.id || v.id.startsWith(`${rec.id}~`))?.id ?? strokes[0]!.id;
      const ids = new Set(strokes.map((v) => v.id));
      d.vectors = [...d.vectors, ...strokes];
      this.recordInk(
        {
          label: live.shape ? `Vector ${SHAPE_NAMES[live.shape.base.kind].toLowerCase()}` : 'Vector stroke',
          drawings: [d],
          do: () => {
            d.vectors = [...d.vectors, ...strokes];
            this.touch(d);
          },
          undo: () => {
            d.vectors = d.vectors.filter((v) => !ids.has(v.id));
            this.touch(d);
          },
        },
        d, live.autoPaint, oldVectors,
      );
    } else {
      const c = this.raster.commit(post > 0);
      if (this.canvasView.overscan && !this.overscanNoticed && rec.tool !== 'eraser' && rec.points.some((q) => q.x < 0 || q.y < 0 || q.x > this.docW || q.y > this.docH)) {
        // Overscan keeps vector lines past the edge; raster planes stay page-sized
        this.overscanNoticed = true;
        this.onNotice?.('Brush paint stops at the page edge. Use Vector to draw past it with Overscan.');
      }
      if (c && rec.tool !== 'eraser' && this.project.layer.kind === 'drawings' && this.project.layer.alphaLock && live.drawing !== this.maskDrawing) {
        // Alpha Lock: the stroke changes colour only where there was paint; coverage stays as it was
        const b = c.before.data, a = c.after.data;
        for (let i = 0; i < a.length; i += 4) {
          if (b[i + 3] === 0) { a[i] = b[i]!; a[i + 1] = b[i + 1]!; a[i + 2] = b[i + 2]!; a[i + 3] = 0; }
          else a[i + 3] = b[i + 3]!;
        }
        putPixels(live.canvas, c.rect, c.after);
      }
      // the eraser on the Line plane also cuts vector lines (up to their crossings, or whole)
      const vBefore = d.vectors;
      // (with a selection, only inside it: an eraser outside it leaves every line alone)
      const vAfter = rec.tool !== 'eraser' || live.plane !== 'line' ? null
        : live.clip ? eraseVectorsInMask(d.vectors, rec.points, rec.brush.size / 2, this.vectorErase, live.clip, this.docW, this.docH)
        : eraseVectors(d.vectors, rec.points, rec.brush.size / 2, this.vectorErase);
      if (vAfter) d.vectors = vAfter;
      if (c || vAfter) {
        this.recordInk({
          label: rec.tool === 'eraser' ? (vAfter ? `Erase (vector: ${VECTOR_ERASE_NAMES[this.vectorErase]})` : 'Erase') : live.shape ? SHAPE_NAMES[live.shape.base.kind] : 'Brush stroke',
          drawings: [d],
          do: () => {
            if (c) putPixels(live.canvas, c.rect, c.after);
            if (vAfter) d.vectors = vAfter;
            this.touch(d);
          },
          undo: () => {
            if (c) putPixels(live.canvas, c.rect, c.before);
            if (vAfter) d.vectors = vBefore;
            this.touch(d);
          },
        }, d, live.autoPaint, oldVectors, c ?? undefined);
      }
    }
    // a snapped shape can be changed from the Edit shape button until something else happens
    this.lastShape = live.shape ? { raw: live.shape.raw, choice: live.shape.base.kind, rec, drawing: d, plane: live.plane, canvas: live.canvas, cmd: this.history.peekUndo(), autoPaint: live.autoPaint, clip: live.clip, shape: live.shape.final ?? live.shape.base, profile: live.shape.profile } : null;
    this.onShapeChange();
    // a vector line snapped by holding: show its points straight away (can be turned off)
    if (live.shape && rec.tool === 'pen' && this.pointsAfterHold) this.enterPointEdit(pointsOf);
    this.residency.updateThumb(d);
    this.requestRender();
  }

  private lengthOf(rec: StrokeRecord): number {
    let len = this.lengthCache.get(rec);
    if (len === undefined) {
      len = strokeLength(rec.points);
      this.lengthCache.set(rec, len);
    }
    return len;
  }

  // -------------------------------------------------------------------------------------------
  // Input

  private bindEvents(): void {
    const c = this.canvas;
    guardTouchContextMenus(document, c);
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    c.addEventListener('pointermove', (e) => this.onMove(e));
    c.addEventListener('pointerup', (e) => this.onUp(e, false));
    c.addEventListener('pointercancel', (e) => this.onUp(e, true));
    c.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    // touch screens: a small menu button at the stage's bottom right opens the canvas menu
    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'canvas-menu-btn';
    menuBtn.title = 'Canvas menu (right-click with a mouse)';
    menuBtn.setAttribute('aria-label', 'Canvas menu');
    menuBtn.setAttribute('aria-haspopup', 'menu');
    decorate(menuBtn, 'menu');
    menuBtn.hidden = !touchScreen();
    menuBtn.addEventListener('click', () => {
      if (this.strokeActive) return;
      const r = menuBtn.getBoundingClientRect();
      this.openCanvasMenu(r.left, r.top);
    });
    this.stage.append(menuBtn);
    c.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (Date.now() - this.lastHold < 1000) return; // the hold already opened it
      if (this.barrelUsed) { this.barrelUsed = false; return; } // the side button did something else
      this.openCanvasMenu(e.clientX, e.clientY);
    });
    // Safari's own pinch-zoom must not move the page where 2Dope handles the pinch (the canvas,
    // timelines: anything whose touch-action leaves out pinch-zoom). Elsewhere page zoom is allowed
    // for low vision (WCAG 1.4.4).
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(t, (e) => { if (ownsPinch(e.target)) e.preventDefault(); });
    }
    window.addEventListener('resize', () => this.resize());
    new ResizeObserver(() => this.resize()).observe(this.stage);
    // input wins: a touch, wheel or key during a glide finishes it first (capture: before any tool)
    window.addEventListener('pointerdown', () => this.finishGlide(), true);
    window.addEventListener('wheel', () => this.finishGlide(), { capture: true, passive: true });
    window.addEventListener('keydown', () => this.finishGlide(), true);
    window.addEventListener('pointerdown', () => { this.pointerUsed = true; this.lastInputKey = false; }, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => {
      if (this.motionPointer !== null) { this.editor.gestureEnd(true); this.motionPointer = null; }
      if (this.fillG) this.endFill(true);
      this.held.clear();
      this.endScrub();
      this.endStroke(false, false);
    });
    // The pen can lift off the canvas without the canvas hearing it (capture refused, pen-up
    // outside the page, iPadOS dropping it): catch it anywhere, so a stroke never stays open.
    // (An open stroke blocks frame changes and timeline edits.)
    const lifted = (e: PointerEvent, cancelled: boolean) => {
      if (this.motionPointer === e.pointerId || this.letters.pointer === e.pointerId) { this.onUp(e, cancelled); return; }
      if ((this.live && e.pointerId === this.live.pointerId) || (this.waiting && e.pointerId === this.waiting.id) || (this.fillG && e.pointerId === this.fillG.pointerId) || (this.wandG && e.pointerId === this.wandG.pointerId) || (this.xf?.drag && e.pointerId === this.xf.drag.id) || (this.ve?.drag && e.pointerId === this.ve.drag.id) || (this.ve?.hdrag && e.pointerId === this.ve.hdrag.id) || (this.shapeDrag && e.pointerId === this.shapeDrag.id) || (this.smudge && e.pointerId === this.smudge.id)) this.onUp(e, cancelled);
    };
    window.addEventListener('pointerup', (e) => lifted(e, false));
    window.addEventListener('pointercancel', (e) => lifted(e, true));
    c.addEventListener('lostpointercapture', (e) => {
      if (e.buttons === 0 && this.motionPointer === e.pointerId) { this.onUp(e, false); return; }
      // a pen that is no longer pressed has lifted
      if (e.buttons === 0 && ((this.live && e.pointerId === this.live.pointerId) || (this.fillG && e.pointerId === this.fillG.pointerId) || (this.wandG && e.pointerId === this.wandG.pointerId) || (this.xf?.drag && e.pointerId === this.xf.drag.id) || (this.ve?.drag && e.pointerId === this.ve.drag.id) || (this.ve?.hdrag && e.pointerId === this.ve.hdrag.id) || (this.shapeDrag && e.pointerId === this.shapeDrag.id) || (this.smudge && e.pointerId === this.smudge.id))) this.onUp(e, false);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.motionPointer !== null) { this.editor.gestureEnd(true); this.motionPointer = null; }
        if (this.fillG) this.endFill(true);
        this.endStroke(false, false);
      }
    });
  }

  private local(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown(e: PointerEvent): void {
    e.preventDefault();
    if (e.pointerType === 'pen') this.notePen(e);
    this.focusCanvas();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Capture can fail for pointers the browser no longer tracks; drawing still works.
    }
    if (this.gradEdit) {
      const p = this.toPoint(e, e.timeStamp);
      const hit = this.gradHit(p.x, p.y);
      if (hit) {
        this.gradEdit.drag = { id: e.pointerId, what: hit, x: p.x, y: p.y, g0: { ...this.gradEdit.grad } };
        return;
      }
      // a touch may be the start of a pinch: only the pen or mouse keeps the gradient here
      if (e.pointerType !== 'touch') this.applyGradEdit();
    }
    if (this.eyedropArmed) {
      // the eyedropper: this tap picks a colour and draws nothing
      const c = this.sampleScreen(e.clientX, e.clientY);
      if (c) this.setColor(c);
      this.armEyedropper(false);
      return;
    }
    if (this.lettering && (this.workspace === 'draw' || this.workspace === 'animate') && !this.playing) {
      if (e.pointerType === 'touch') {
        // a second finger navigates the canvas: drop the caption gesture in progress
        const p = this.local(e);
        this.touches.set(e.pointerId, { ...p, sx: p.x, sy: p.y });
        if (this.touches.size > 1) {
          if (this.letters.pointer !== null) this.letters.up(this.letters.pointer, true);
          this.startPinchIfNeeded();
          return;
        }
      }
      const p = this.toPoint(e, e.timeStamp);
      this.letters.down(e.pointerId, { x: p.x, y: p.y }, e.pointerType);
      return;
    }
    if (this.shapeHandleDown(e)) return;
    this.veValid();
    if (this.ve && !this.ve.drag) {
      // point editing: grab an anchor; a tap on another vector line switches to it
      const ve = this.ve;
      const p = this.toPoint(e, e.timeStamp);
      const rec = this.pointStroke;
      if (rec) {
        const anchors = this.anchorsFor(rec);
        // fingers are bigger than pens: a wider reach for touch
        const reach = e.pointerType === 'touch' ? 40 : 30;
        const r = reach / this.view.zoom;
        // a curved point's handles come first (they sit close to it)
        const sk = ve.sel === null ? -1 : anchors.indexOf(ve.sel);
        if (sk >= 0 && this.modeOf(rec.id, ve.sel!) === 'curve') {
          const a = rec.points[ve.sel!]!;
          const h = this.handlesOf(rec, anchors, sk);
          const grab = (['in', 'out'] as const).find((w) => {
            if ((w === 'in' && sk === 0) || (w === 'out' && sk === anchors.length - 1)) return false;
            const hx = a.x + (w === 'in' ? h.inx : h.outx), hy = a.y + (w === 'in' ? h.iny : h.outy);
            return Math.hypot(hx - p.x, hy - p.y) <= (reach - 4) / this.view.zoom;
          });
          if (grab) {
            ve.hdrag = { id: e.pointerId, k: sk, which: grab, anchors, base: rec, before: ve.d.vectors, h: { ...h } };
            return;
          }
        }
        let k = -1, best = r;
        anchors.forEach((i, j) => {
          const q = rec.points[i]!;
          const dd = Math.hypot(q.x - p.x, q.y - p.y);
          if (dd <= best) { best = dd; k = j; }
        });
        if (k >= 0) {
          const pointer = e.pointerId;
          ve.sel = anchors[k]!;
          // holding still on a point switches it between straight and curved
          const timer = window.setTimeout(() => {
            const dr = this.ve?.drag;
            if (!dr || dr.id !== pointer || dr.moved) return;
            this.ve!.drag = null;
            this.togglePoint(anchors[k]!);
          }, 450);
          // what this point may snap onto: every vector line's points here, except itself and its neighbours
          const cands: SnapPoint[] = [];
          for (const v of ve.d.vectors) {
            if (v.tool !== 'pen' || !v.points.length) continue;
            const an = v.id === rec.id ? anchors : this.anchorsFor(v);
            an.forEach((pi, j) => {
              if (v.id === rec.id && Math.abs(j - k) <= 1) return;
              const q = v.points[pi]!;
              cands.push({ x: q.x, y: q.y, id: v.id, end: pi === 0 ? 'start' : pi === v.points.length - 1 ? 'end' : null });
            });
          }
          ve.drag = { id: pointer, k, x: p.x, y: p.y, anchors, base: rec, before: ve.d.vectors, moved: false, timer, cands, snapped: null };
          this.requestRender();
          this.onToolChange();
          return;
        }
      }
      const pens = ve.d.vectors.filter((v) => v.tool === 'pen');
      const hit = nearestStroke(pens, p.x, p.y, (e.pointerType === 'touch' ? 32 : 24) / this.view.zoom);
      if (hit >= 0 && rec && pens[hit]!.id === rec.id) {
        // a tap on this line picks (or drops) the section under it, for section thickness
        const k = sectionAt(rec.points, this.anchorsFor(rec), p.x, p.y);
        if (k >= 0) {
          if (ve.sections.has(k)) ve.sections.delete(k);
          else ve.sections.add(k);
          if (ve.sections.size && this.pointWidthScope !== 'section') this.setPointWidthScope('section');
        }
      } else if (hit >= 0) {
        ve.id = pens[hit]!.id;
        ve.sel = null;
        ve.sections.clear();
      } else {
        // empty canvas: leave point editing. This tap only leaves; it never starts a stroke, so a
        // near miss cannot scribble on the drawing
        this.exitPointEdit();
        return;
      }
      this.requestRender();
      this.onToolChange();
      return;
    }
    if (this.xf) {
      const x = this.xf;
      if (e.pointerType === 'touch') {
        // A second finger navigates the canvas. Drop any tentative single-finger edit.
        if (x.drag && !this.touches.has(x.drag.id)) return;
        const p = this.local(e);
        this.tapSession = null;
        this.touches.set(e.pointerId, { ...p, sx: p.x, sy: p.y });
        if (this.touches.size > 1) {
          if (this.transformPinch) return;
          const drag = x.drag;
          if (drag) {
            x.drag = null;
            x.nodes = drag.nodes;
            this.setTransform(drag.base, false);
          }
          if (!this.pinch && this.touches.size === 2 && (this.transformMode === 'uniform' || this.transformMode === 'freeform')) {
            const pair = [...this.touches];
            const [a, ta] = pair[0]!, [b, tb] = pair[1]!;
            const pa = this.view.screenToDoc(ta.x, ta.y), pb = this.view.screenToDoc(tb.x, tb.y);
            const frame = this.transformFrame()!;
            if (insideTransformFrame(frame, [pa.x, pa.y]) && insideTransformFrame(frame, [pb.x, pb.y])) {
              this.transformPinch = { owner: x, a, b, dist: Math.max(1, Math.hypot(tb.x - ta.x, tb.y - ta.y)), base: { ...x.params } };
              return;
            }
          }
          this.startPinchIfNeeded();
          return;
        }
      } else if (this.touches.size) return;
      if (!x.drag) {
        const p = this.toPoint(e, e.timeStamp);
        const f = this.transformFrame()!;
        const grab = transformGrab(f, this.transformMode, this.view.zoom, p.x, p.y);
        x.drag = beginTransformDrag(x, f, grab, this.transformMode, e.pointerId, p.x, p.y);
      }
      return;
    }
    const isTouch = e.pointerType === 'touch';
    // Rectangle or Ellipse: a second finger down while dragging makes it a square or circle
    const fg = this.fillG;
    if (isTouch && fg && fg.pointerId !== e.pointerId && fg.mode === 'lasso' && (this.selectShape === 'rect' || this.selectShape === 'ellipse') && fg.points.length > 1 && !fg.square) {
      fg.square = true;
      fg.points[1] = this.squareEnd(fg.points[0]!, fg.raw ?? fg.points[1]!);
      this.requestRender();
      return;
    }
    if (this.fillG && this.fillG.pointerId !== e.pointerId) {
      if (isTouch && !this.touches.has(this.fillG.pointerId)) return; // palm during pen fill
      this.endFill(true);
    }
    if (this.wandG && this.wandG.pointerId !== e.pointerId) {
      if (isTouch && !this.touches.has(this.wandG.pointerId)) return; // palm during a pen colour selection
      this.endWand(true);
    }

    // Shape handles: a finger touching down while a handle is dragged keeps it perfect (like Shift)
    if (isTouch && this.shapeDrag && this.shapeDrag.id !== e.pointerId) {
      const d = this.shapeDrag;
      d.perfect = true;
      if (d.moved) {
        d.pending = moveHandle(d.base, d.handle, { x: d.at.x + d.off.x, y: d.at.y + d.off.y }, true);
        if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; this.applyShapeDrag(); });
      }
      return;
    }
    // QuickShape: a finger touching down while a snapped shape is held makes it perfect
    if (isTouch && this.live?.shape && this.live.pointerId !== e.pointerId) {
      this.live.shape.constrain = true;
      this.redrawShape();
      return;
    }
    // A new pen or mouse press while an old stroke is still open (its pen-up never arrived):
    // finish the old stroke first, so nothing stays stuck and frames keep responding.
    if (!isTouch && this.live && this.live.pointerId !== e.pointerId) this.endStroke(false, false);
    if (isTouch) {
      // Palm rejection: while the pen draws, fingers are ignored.
      if (this.waiting && this.waiting.id !== e.pointerId && this.waiting.down.pointerType === 'pen') return;
      if (this.live && this.live.record && this.live.pointerId !== e.pointerId) {
        if (this.liveIsTouch()) {
          // A second finger while finger-painting means "navigate": drop the stroke.
          this.endStroke(true);
        } else {
          return;
        }
      }
      const p = this.local(e);
      this.touches.set(e.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y });
      if (!this.tapSession) this.tapSession = { start: performance.now(), maxTouches: 0, moved: false, view: { x: this.view.x, y: this.view.y, zoom: this.view.zoom, rot: this.view.rot }, x: e.clientX, y: e.clientY };
      this.tapSession.maxTouches = Math.max(this.tapSession.maxTouches, this.touches.size);
      if (this.touches.size >= 3 && !this.scrub3 && this.workspace !== 'motion' && !this.arrangingAssets) this.beginScrub3();
      // a second finger means "navigate": let go of a layer drag
      if (this.motionPointer !== null && this.motionPointer !== e.pointerId) {
        this.editor.gestureEnd(true);
        this.motionPointer = null;
      }
      if (this.tscrub && this.tscrub.id !== e.pointerId) this.endTimeScrub(true);
      this.armHold(e);
      if (this.touches.size === 1 && this.timingOnly) {
        this.beginTimeScrub(e);
        return;
      }
      if (this.touches.size === 1 && this.arrangingAssets) {
        if (this.assetDown(e)) return;
      } else if (this.touches.size === 1 && this.pageMasksActive) {
        if (this.pageMaskDown(e)) return;
      } else if (this.touches.size === 1 && this.workspace === 'motion') {
        if (this.motionDown(e)) return;
      } else if (this.touches.size === 1 && (this.fingerPaint || (this.tool === 'fill' && this.fillMode === 'lasso'))) {
        if (this.tool === 'fill' && this.fillMode === 'lasso') {
          if (this.tapSession) this.tapSession.moved = true;
          this.disarmHold();
        }
        this.beginStroke(e);
        this.requestRender();
        return;
      }
      this.startPinchIfNeeded();
      return;
    }

    // Pen or mouse: the pen always wins over an ongoing touch gesture.
    this.pinch = null;
    const pen = e.pointerType === 'pen';
    const barrel = pen && e.button === 2 ? this.penPrefs.barrel : 'menu';
    this.barrelUsed = barrel !== 'menu';
    if (pen) this.penEnd(e, barrel === 'eraser');
    const p = this.local(e);
    const mode: NavMode | null = barrel === 'zoom' ? 'zoom'
      : e.button === 1 || barrel === 'pan' || this.held.has('Space') ? 'pan' : this.held.has('KeyR') ? 'rotate' : this.held.has('KeyZ') ? 'zoom' : null;
    if (mode) {
      if (mode === 'pan' && this.held.has('Space')) this.spacePanned = true;
      const c = { x: this.viewW / 2, y: this.viewH / 2 };
      this.nav = {
        mode,
        pointerId: e.pointerId,
        lastX: p.x,
        lastY: p.y,
        startX: p.x,
        startY: p.y,
        startRot: this.view.rot,
        startAng: Math.atan2(p.y - c.y, p.x - c.x),
      };
      return;
    }
    // (the pen's eraser end presses button 5; the side button can be set to erase)
    if (e.button !== 0 && !(pen && (e.button === 5 || barrel === 'eraser'))) return;
    if (this.arrangingAssets) { this.assetDown(e); return; }
    if (this.pageMasksActive) { this.pageMaskDown(e); return; }
    if (this.workspace === 'motion') {
      this.motionDown(e);
      return;
    }
    if (this.timingOnly) {
      this.beginTimeScrub(e);
      return;
    }
    this.beginStroke(e);
    this.requestRender();
  }

  /** Stage point (what the canvas shows) under a pointer. */
  /** The stage point under a client (window) point, for drag-and-drop onto the canvas. */
  stageAt(clientX: number, clientY: number): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    const d = this.view.screenToDoc(clientX - r.left, clientY - r.top);
    return [d.x, d.y];
  }

  /** The canvas element (for hit tests from the panels). */
  get canvasElement(): HTMLCanvasElement {
    return this.canvas;
  }

  private stagePoint(e: PointerEvent): [number, number] {
    const p = this.local(e);
    const d = this.view.screenToDoc(p.x, p.y);
    return [d.x, d.y];
  }

  private lastTap = { at: 0, layer: '' };

  // -------------------------------------------------------------------------------------------
  // Context menu on the canvas: right-click, the pen's barrel button, or one finger held still

  private holdArm: { timer: number; id: number; x: number; y: number } | null = null;
  /** The finger that opened a menu (its moves are ignored until it lifts). */
  private held_: number | null = null;
  private lastHold = 0;
  /** Opens the QuickMenu (set by main.ts); the canvas menu lists it in Draw and Animate. */
  onQuickMenu: (() => void) | null = null;

  /** Motion's layer menus (set by the Motion panel). */
  motionMenu: ((l: Layer | null) => CtxItem[]) | null = null;

  /**
   * One finger held still on the canvas (HOLD_MS). With the eyedropper setting (the default), in
   * Draw and Animate it picks the colour under it (a loupe follows the finger; lift to keep it);
   * the canvas menu is a one-finger double-tap (or ☰, right-click). The 'menu' setting makes the
   * hold open the menu instead. A two-finger tap is always undo.
   */
  private armHold(e: PointerEvent): void {
    this.disarmHold();
    if (this.arrangingAssets) return;
    const eyedropper = (this.penPrefs.touchHold ?? 'eyedropper') === 'eyedropper';
    // finger painting keeps a still finger for drawing dots; the menu is a right-click there
    if (this.touches.size !== 1 || (this.fingerPaint && this.workspace !== 'motion')) return;
    const pick = eyedropper && isPaintingWorkspace(this.workspace);
    if (eyedropper && !pick) return;
    const x = e.clientX;
    const y = e.clientY;
    this.holdArm = {
      id: e.pointerId,
      x,
      y,
      timer: window.setTimeout(() => {
        const arm = this.holdArm;
        this.holdArm = null;
        if (!arm || this.touches.size !== 1) return;
        if (pick) this.beginHoldPick(arm.id, arm.x, arm.y);
        else this.holdMenu(arm);
      }, HOLD_MS),
    };
  }

  /** The canvas menu from a held finger: what it was doing is let go, and it is no tap. */
  private holdMenu(arm: { id: number; x: number; y: number }): void {
    // a finger stroke that has not moved is dropped; a layer grab is let go
    if (this.live && this.live.pointerId === arm.id) this.endStroke(true);
    if (this.motionPointer === arm.id) {
      this.editor.gestureEnd(true);
      this.motionPointer = null;
    }
    if (this.tapSession) this.tapSession.moved = true; // not a tap (no undo)
    this.held_ = arm.id;
    this.lastHold = Date.now();
    swallowNextClick();
    this.openCanvasMenu(arm.x, arm.y);
  }

  private disarmHold(): void {
    if (!this.holdArm) return;
    clearTimeout(this.holdArm.timer);
    this.holdArm = null;
  }

  /** One finger held still where you draw: an eyedropper that follows the finger until it lifts. */
  private holdPick: { id: number; loupe: HTMLElement; was: string } | null = null;

  private beginHoldPick(id: number, x: number, y: number): void {
    // a finger stroke that has not moved is dropped
    if (this.live && this.live.pointerId === id) this.endStroke(true);
    if (this.tapSession) this.tapSession.moved = true;
    this.lastHold = Date.now();
    swallowNextClick();
    const loupe = document.createElement('div');
    loupe.className = 'hold-loupe';
    loupe.setAttribute('role', 'status');
    loupe.setAttribute('aria-label', 'Eyedropper');
    document.body.append(loupe);
    this.holdPick = { id, loupe, was: this.color };
    this.holdPickAt(x, y);
  }

  private holdPickAt(x: number, y: number): void {
    const h = this.holdPick;
    if (!h) return;
    const c = this.sampleScreen(x, y);
    if (c) this.setColor(c);
    // above the finger, so the finger does not hide it: the new colour round the old one
    h.loupe.style.left = `${x}px`;
    h.loupe.style.top = `${y - 72}px`;
    h.loupe.style.setProperty('--now', c ?? this.color);
    h.loupe.style.setProperty('--was', h.was);
  }

  private endHoldPick(cancelled: boolean): void {
    const h = this.holdPick;
    if (!h) return;
    this.holdPick = null;
    h.loupe.remove();
    if (cancelled) this.setColor(h.was);
  }

  /** Pixel colour of the current drawing at a document point (line over fill), or null if empty there. */
  colorAt(x: number, y: number): string | null {
    const d = this.drawing;
    if (d.parked || x < 0 || y < 0 || x >= this.project.width || y >= this.project.height) return null;
    for (const c of [d.line, d.fill]) {
      const px = c?.getContext('2d')?.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      if (px && px[3]! > 0) return `#${[px[0]!, px[1]!, px[2]!].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    }
    return null;
  }

  /** The canvas menu for the current mode at a screen point. */
  openCanvasMenu(clientX: number, clientY: number): void {
    if (this.live) return;
    const r = this.canvas.getBoundingClientRect();
    const doc = this.view.screenToDoc(clientX - r.left, clientY - r.top);
    let items: CtxItem[];
    if (this.workspace === 'motion') {
      const l = this.editor.hitLayer([doc.x, doc.y]);
      if (l && !this.editor.selected.includes(l.id)) this.editor.select(l.id);
      items = [...(this.motionMenu?.(l) ?? []), { sep: true }, { label: 'Fit view', run: () => this.fit(), hint: 'F' }];
    } else {
      const picked = this.colorAt(doc.x, doc.y);
      const tool = (t: Tool, label: string) => ({ label, on: this.tool === t, run: () => this.setTool(t) });
      items = [
        // the ☰ button's way to the QuickMenu (its edge button and Q still work)
        ...(this.onQuickMenu && isPaintingWorkspace(this.workspace) ? [{ id: 'canvas.quickmenu', label: 'QuickMenu', hint: 'Q', run: () => this.onQuickMenu?.() }] : []),
        ...(picked ? [{ id: 'canvas.pickcolour', label: 'Pick this colour', hint: picked, run: () => this.setColor(picked) }] : []),
        { title: 'Tool' },
        { chips: [tool('brush', 'Brush'), tool('eraser', 'Eraser'), tool('pen', 'Vector'), tool('fill', 'Bucket fill')] },
        ...(this.tool === 'eraser'
          ? [
              { title: 'Eraser on vector lines' },
              {
                chips: [
                  { label: 'Up to crossings', on: this.vectorErase === 'crossing', run: () => this.setVectorErase('crossing') },
                  { label: 'Whole line', on: this.vectorErase === 'whole', run: () => this.setVectorErase('whole') },
                  { label: 'Only where it crosses', on: this.vectorErase === 'intersection', run: () => this.setVectorErase('intersection') },
                  { label: 'Off', on: this.vectorErase === 'off', run: () => this.setVectorErase('off') },
                ],
              },
            ]
          : []),
        ...(this.tool === 'fill'
          ? [
              { title: 'Fill' },
              {
                chips: [
                  { label: 'Tap / drag', on: this.fillMode === 'tap', run: () => this.setFillMode('tap') },
                  { label: 'Select area', on: this.fillMode === 'lasso', run: () => this.setFillMode('lasso') },
                  { label: 'Leftovers', on: this.fillMode === 'leftover', run: () => this.setFillMode('leftover') },
                ],
              },
              { chips: [{ label: 'Fill selected area', run: () => this.fillSelectedArea() }, { label: 'Clear selection', run: () => this.clearSpatialSelection() }] },
              { title: 'Also fill the next drawings' },
              { chips: [0, 1, 2, 4, 8].map((n) => ({ label: n ? `+${n}` : 'Off', on: this.fillAcross === n, run: () => this.setFillAcross(n) })) },
            ]
          : []),
        { title: 'Draw on' },
        {
          chips: [
            { label: 'Ink', on: this.plane === 'line', run: () => this.setPlane('line') },
            { label: 'Colour', on: this.plane === 'fill', run: () => this.setPlane('fill') },
          ],
        },
        ...(this.drawing.vectors.length
          ? [
              { title: 'Vector lines on this drawing' },
              {
                chips: [0.5, 0.75, 1.25, 1.5, 2].map((k) => ({ label: `${k < 1 ? '−' : '+'}${Math.round(Math.abs(k - 1) * 100)}%`, run: () => this.scaleVectorWidth(k) })),
              },
            ]
          : []),
        { sep: true },
        { id: 'canvas.undo', label: 'Undo', run: () => this.undo(), disabled: !this.history.canUndo, hint: '2 fingers' },
        { id: 'canvas.redo', label: 'Redo', run: () => this.redo(), disabled: !this.history.canRedo, hint: '3 fingers' },
        ...(this.history.recoverable ? [{ id: 'canvas.recover', label: 'Bring back undone steps', run: () => this.recoverUndone() }] : []),
        { title: 'Frame' },
        {
          chips: [
            { label: '+ Frame', run: () => this.addFrame() },
            { label: 'Duplicate', run: () => this.duplicateSelection() },
            { label: 'Delete', run: () => this.deleteFrame() },
          ],
        },
        { id: 'canvas.showlines', label: 'Show ink', checked: this.partVisible('line'), run: () => this.togglePart('line') },
        { id: 'canvas.showfills', label: 'Show colour (fills)', checked: this.partVisible('fill'), run: () => this.togglePart('fill') },
        { id: 'canvas.onion', label: 'Onion skin', checked: this.onion.enabled, run: () => this.toggleOnion(), hint: 'O' },
        { id: 'canvas.newpage', label: 'New page after the last drawing', checked: this.flipbook, run: () => this.setFlipbook(!this.flipbook) },
        { id: 'canvas.scrublock', label: 'Scrub lock here', checked: this.lockFrame !== null, run: () => this.toggleLock(), hint: 'L' },
        { id: 'canvas.overscan', label: 'Overscan: show and draw past the page', checked: this.canvasView.overscan, run: () => this.setCanvasView({ overscan: !this.canvasView.overscan }) },
        { id: 'canvas.safeareas', label: 'Title and action safe', checked: this.canvasView.safeAreas, run: () => this.setCanvasView({ safeAreas: !this.canvasView.safeAreas }) },
        { sep: true },
        { id: 'canvas.fit', label: 'Fit view', run: () => this.fit(), hint: 'F' },
        { id: 'canvas.flipview', label: 'Flip view', run: () => this.flipView(), hint: 'H' },
        { label: this.uiHidden ? 'Show interface' : 'Hide interface', run: () => this.toggleUI(), hint: '4 fingers' },
        { sep: true },
        { label: 'Customize this menu…', run: () => showCustomize('canvas', clientX, clientY, 'Show in this menu') },
      ];
    }
    showContextMenu(clientX, clientY, items);
  }

  /** Motion workspace: grab a layer (or its handles) under the pointer. Double-tap a precomp to go inside. */
  /** Draw: shape masks of the layer you draw on are being drawn or edited on the page. */
  get pageMasksActive(): boolean { return this.editor.masks.onPage && this.editor.masks.active; }

  /** Draw: a tap or drag on the page goes to the mask being drawn or edited (never paints). */
  private pageMaskDown(e: PointerEvent): boolean {
    if (this.playing) this.togglePlay();
    const grabbed = this.editor.masks.down(this.stagePoint(e), this.view.zoom, e.altKey);
    this.motionPointer = grabbed ? e.pointerId : null;
    this.requestRender(); this.onToolChange();
    return grabbed;
  }

  /**
   * Draw: edit the shape masks of the layer you draw on, on the page (the first mask, or the next
   * one if already editing). Drag points, handles or inside; tap the edge to add a point.
   */
  editPageMasks(): boolean {
    const mk = this.editor.masks;
    if (this.pageMasksActive && mk.editing) return mk.nextOnPage();
    const l = this.project.isPlaceholder ? null : this.project.layer;
    if (!l) return false;
    if (this.xf) this.applyTransform();
    const ok = mk.openOnPage(l.id, null);
    if (ok) this.onNotice?.('Editing the mask: drag points, handles or inside · tap the edge to add a point · Done to finish.');
    this.requestRender(); this.onToolChange();
    return ok;
  }

  /** Draw: draw a new shape mask with the pen on the layer you draw on. */
  drawPageMask(): boolean {
    const l = this.project.isPlaceholder ? null : this.project.layer;
    if (!l || l.locked) { this.onNotice?.('Choose an unlocked drawing layer first.'); return false; }
    if (this.xf) this.applyTransform();
    const ok = this.editor.masks.openOnPage(l.id, null, true);
    if (ok) this.onNotice?.('Draw the mask: tap for a corner, press and drag for a curve, tap the first point to close.');
    this.requestRender(); this.onToolChange();
    return ok;
  }

  /** Draw: stop drawing or editing masks on the page. */
  stopPageMasks(): void {
    if (!this.editor.masks.onPage) return;
    this.editor.gestureEnd(true); this.motionPointer = null;
    this.editor.masks.stop();
    this.requestRender(); this.onToolChange();
  }

  /**
   * Shape masks from an SVG file on a layer (the layer you draw on, or `layerId`): each filled
   * shape's outlines become Add masks, and an outline inside an earlier one of the same shape (a
   * hole) a Subtract mask. The drawing is fitted to the page like an imported SVG. One Undo step.
   */
  async masksFromSvg(text: string, layerId?: string): Promise<boolean> {
    const l = layerId ? this.editor.layer(layerId) : this.project.isPlaceholder ? null : this.project.layer;
    if (!l || !MaskEditor.eligible(l) || l.locked) { this.onNotice?.('Choose an unlocked drawing layer first.'); return false; }
    const room = MAX_MASKS - (l.shapeMasks?.length ?? 0);
    if (room <= 0) { this.onNotice?.(`A layer can have up to ${MAX_MASKS} shape masks. Remove one first.`); return false; }
    const [{ importVectorDocument }, { parsePath }] = await Promise.all([import('./io/vectorimport'), import('./core/pathgeometry')]);
    let doc;
    try { doc = importVectorDocument(text); } catch (err) { this.onNotice?.(`This SVG could not be used as a mask: ${err instanceof Error ? err.message : String(err)}`); return false; }
    const k = Math.min(this.docW / doc.width, this.docH / doc.height);
    const fit = [k, 0, 0, k, (this.docW - doc.width * k) / 2, (this.docH - doc.height * k) / 2] as const;
    const shapes = doc.strokes.map((v) => v.shape).filter((v): v is NonNullable<typeof v> => !!v);
    const filled = shapes.some((v) => v.fill) ? shapes.filter((v) => v.fill) : shapes;
    const found: { path: MaskPath; mode: 'add' | 'subtract' }[] = [];
    let skipped = 0;
    for (const v of filled) {
      let outlines: MaskPath[];
      try { outlines = pathOutlines(parsePath(v.path, 2000), mulAffine(fit, v.matrix)); } catch { skipped++; continue; }
      outlines.forEach((o, i) => found.push({ path: o, mode: outlines.slice(0, i).some((p) => insidePath(p, o.points[0]!)) ? 'subtract' : 'add' }));
    }
    if (!found.length) { this.onNotice?.('This SVG has no closed shapes to use as a mask.'); return false; }
    const use = found.slice(0, room);
    let names = l.shapeMasks ?? [];
    const masks = use.map((o) => { const m = newShapeMask(o.path, nextMaskName(names), o.mode); names = [...names, m]; return m; });
    const ok = this.editor.edit(masks.length > 1 ? 'Shape masks from SVG' : 'Shape mask from SVG', (c) => {
      const x = c.layers.find((y) => y.id === l.id);
      if (x && !x.locked) x.shapeMasks = [...(x.shapeMasks ?? []), ...masks];
    });
    if (!ok) return false;
    const left = found.length - use.length;
    this.onNotice?.(`${masks.length === 1 ? 'A shape mask' : `${masks.length} shape masks`} from the SVG${left ? ` (${left} more left out: a layer holds ${MAX_MASKS} masks)` : ''}${skipped ? ` (${skipped} shape${skipped === 1 ? '' : 's'} too complex)` : ''}.`);
    if (this.editor.masks.onPage) this.editor.masks.openOnPage(l.id, masks[0]!.id);
    this.requestRender(); this.onToolChange();
    return true;
  }

  /** Pick an SVG file and turn its shapes into shape masks (see masksFromSvg). */
  pickMaskSvg(layerId?: string): void {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.svg,image/svg+xml'; input.hidden = true;
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.remove();
      if (file) void file.text().then((t) => this.masksFromSvg(t, layerId));
    });
    document.body.append(input);
    input.click();
  }

  /** Does the layer you draw on have any shape masks (shown now or not)? */
  get layerHasMasks(): boolean {
    const l = this.project.isPlaceholder ? null : this.project.layer;
    return !!l?.shapeMasks?.length;
  }

  private motionDown(e: PointerEvent): boolean {
    const ed = this.editor;
    const grabbed = ed.gestureStart(this.stagePoint(e), this.view.zoom, e.shiftKey || ed.multiSelect, { alt: e.altKey });
    const hit = grabbed ? (ed.primary?.id ?? '') : '';
    const now = performance.now();
    if (grabbed && !ed.anchorEditing && !ed.pathEditing && !ed.masks.active && hit === this.lastTap.layer && now - this.lastTap.at < 350 && ed.primary?.kind === 'comp') {
      ed.gestureEnd(true);
      this.lastTap = { at: 0, layer: '' };
      ed.enter(hit);
      return true;
    }
    this.lastTap = { at: now, layer: hit };
    this.motionPointer = grabbed ? e.pointerId : null;
    this.requestRender();
    return grabbed;
  }

  private assetDown(e: PointerEvent): boolean {
    if (this.playing) this.togglePlay();
    const grabbed = this.editor.gestureStart(this.stagePoint(e), this.view.zoom, false, {
      accept: l => this.isAssetPlacement(l), allowLocked: true, simple: true, autoKey: false,
    });
    this.motionPointer = grabbed ? e.pointerId : null;
    this.requestRender(); return grabbed;
  }

  private liveIsTouch(): boolean {
    return this.live !== null && this.touches.has(this.live.pointerId);
  }

  /** Where the pointer hovers while a polygon is open: the rubber-band line runs to it. */
  polyTip: [number, number] | null = null;

  private onMove(e: PointerEvent): void {
    if (e.pointerType === 'pen') this.notePen(e);
    if (this.selectShape === 'poly' && this.lassoDraft.length && !this.fillG && !this.xf) {
      const q = this.toPoint(e, e.timeStamp);
      this.polyTip = [q.x, q.y];
      this.requestRender();
    }
    if (this.letters.pointer === e.pointerId) { const p = this.toPoint(e, e.timeStamp); this.letters.move(e.pointerId, { x: p.x, y: p.y }); return; }
    if (this.gradEdit?.drag && e.pointerId === this.gradEdit.drag.id) return this.moveGradDrag(e);
    if (this.tscrub && e.pointerId === this.tscrub.id) return this.moveTimeScrub(e);
    if (this.guideDrag && e.pointerId === this.guideDrag.id) return this.moveGuideDrag(e);
    if (this.smudge && e.pointerId === this.smudge.id) return this.moveSmudge(e);
    if (this.shapeDrag && e.pointerId === this.shapeDrag.id) { this.shapeDragMove(e); return; }
    const hd = this.ve?.hdrag;
    if (hd && e.pointerId === hd.id) {
      const p = this.toPoint(e, e.timeStamp);
      const b = hd.base, A = hd.anchors, k = hd.k;
      const a = b.points[A[k]!]!;
      const vx = p.x - a.x, vy = p.y - a.y;
      const len = Math.hypot(vx, vy) || 1;
      const h = hd.h;
      // a curved point stays smooth: the other handle turns to stay opposite, keeping its length
      if (hd.which === 'out') {
        const l = Math.hypot(h.inx, h.iny);
        Object.assign(h, { outx: vx, outy: vy, inx: (-vx / len) * l, iny: (-vy / len) * l });
      } else {
        const l = Math.hypot(h.outx, h.outy);
        Object.assign(h, { inx: vx, iny: vy, outx: (-vx / len) * l, outy: (-vy / len) * l });
      }
      let pts = b.points;
      const next = A[k + 1], prev = A[k - 1];
      if (next !== undefined) {
        const hn = this.handlesOf(b, A, k + 1);
        const q = b.points[next]!;
        pts = cubicSpan(pts, A[k]!, next, { x: a.x + h.outx, y: a.y + h.outy }, { x: q.x + hn.inx, y: q.y + hn.iny });
      }
      if (prev !== undefined) {
        const hp = this.handlesOf(b, A, k - 1);
        const q = b.points[prev]!;
        pts = cubicSpan(pts, prev, A[k]!, { x: q.x + hp.outx, y: q.y + hp.outy }, { x: a.x + h.inx, y: a.y + h.iny });
      }
      this.replaceStroke({ ...b, points: pts });
      return;
    }
    const vd = this.ve?.drag;
    if (vd && e.pointerId === vd.id) {
      const p = this.toPoint(e, e.timeStamp);
      if (!vd.moved && Math.hypot(p.x - vd.x, p.y - vd.y) < 6 / this.view.zoom) return;
      vd.moved = true;
      clearTimeout(vd.timer);
      const mode = this.modeOf(vd.base.id, vd.anchors[vd.k]!);
      const at = vd.base.points[vd.anchors[vd.k]!]!;
      let dx = p.x - vd.x, dy = p.y - vd.y;
      vd.snapped = this.snapPoints ? snapTarget(vd.cands, at.x + dx, at.y + dy, 14 / this.view.zoom) : null;
      if (vd.snapped) { dx = vd.snapped.x - at.x; dy = vd.snapped.y - at.y; }
      this.replaceStroke({ ...vd.base, points: movePoint(vd.base.points, vd.anchors, vd.k, dx, dy, mode) });
      return;
    }
    const xd = this.xf?.drag;
    if (xd && e.pointerId === xd.id) {
      const p = this.toPoint(e, e.timeStamp);
      const touch = this.touches.get(e.pointerId);
      if (touch) Object.assign(touch, this.local(e));
      if (!xd.moved && Math.hypot(p.x - xd.x, p.y - xd.y) < 3 / this.view.zoom) return;
      xd.moved = true;
      const x = this.xf!;
      const next = dragTransform(x, xd, this.transformOptions, p.x, p.y, e.shiftKey, this.view.zoom, this.docW, this.docH);
      if (next.nodes !== undefined) { x.nodes = next.nodes; this.queueTransformPreview(); }
      if (next.params) this.setTransform(next.params, false);
      return;
    }
    if (this.fillG && e.pointerId === this.fillG.pointerId) return this.fillMove(e);
    if (this.wandG && e.pointerId === this.wandG.pointerId) return this.wandMove(e);
    if (this.holdPick && this.holdPick.id === e.pointerId) { this.holdPickAt(e.clientX, e.clientY); return; }
    const arm = this.holdArm;
    if (arm && arm.id === e.pointerId && Math.hypot(e.clientX - arm.x, e.clientY - arm.y) > HOLD_SLOP) this.disarmHold();
    if (this.motionPointer === e.pointerId) {
      const touch = this.touches.get(e.pointerId);
      if (touch) {
        const p = this.local(e); touch.x = p.x; touch.y = p.y;
        if (this.tapSession && Math.hypot(p.x - touch.sx, p.y - touch.sy) > 10) this.tapSession.moved = true;
      }
      this.editor.gestureMove(this.stagePoint(e));
      return;
    }
    if (this.live?.shape && e.pointerId === this.live.pointerId) {
      // snapped: the pen now resizes and turns the shape (Shift = perfect)
      this.live.shape.now = this.toPoint(e, this.live.t0);
      this.redrawShape(e.shiftKey);
      return;
    }
    if (this.waiting && e.pointerId === this.waiting.id) {
      const events = e.getCoalescedEvents?.() ?? [];
      for (const ev of events.length ? events : [e]) this.waiting.moves.push(penSnapshot(ev));
      return;
    }
    if (this.live && e.pointerId === this.live.pointerId) {
      this.armShape(e);
      const events = e.getCoalescedEvents?.() ?? [];
      const list = events.length ? events : [e];
      for (const ev of list) this.feed(this.toPoint(ev, this.live.t0));
      const predicted = e.getPredictedEvents?.() ?? [];
      this.live.predicted = predicted.map((ev) => this.toPoint(ev, this.live!.t0));
      this.trackStats(e, list.length);
      this.requestRender();
      return;
    }
    if (this.nav && e.pointerId === this.nav.pointerId) {
      this.navMove(e);
      return;
    }
    const t = this.touches.get(e.pointerId);
    if (t) {
      const p = this.local(e);
      t.x = p.x;
      t.y = p.y;
      const scale = this.transformPinch;
      if (scale?.owner === this.xf) {
        const a = this.touches.get(scale.a), b = this.touches.get(scale.b);
        if (a && b) this.setTransform({ scale: scale.base.scale * Math.hypot(b.x - a.x, b.y - a.y) / scale.dist }, false);
        return;
      }
      if (this.held_ === e.pointerId) return; // the finger that opened a menu does not pan
      if (this.scrub3) {
        this.scrub3Move();
        return;
      }

      if (this.tapSession && Math.hypot(p.x - t.sx, p.y - t.sy) > 10) this.tapSession.moved = true;
      if (!this.xf || this.pinch) this.touchNavigate(e.pointerId, p);
      return;
    }
    if (e.pointerType === 'pen') this.trackStats(e, 1);
  }

  private onUp(e: PointerEvent, cancelled: boolean): void {
    if (e.pointerType === 'pen' && this.penProbe.endStroke()) this.penNoPressure();
    if (this.letters.pointer === e.pointerId) { this.touches.delete(e.pointerId); this.letters.up(e.pointerId, cancelled); return; }
    if (this.gradEdit?.drag && e.pointerId === this.gradEdit.drag.id) {
      this.gradEdit.drag = null;
      this.residency.updateThumb(this.gradEdit.d);
      return;
    }
    if (this.tscrub && e.pointerId === this.tscrub.id) this.endTimeScrub(cancelled);
    if (this.guideDrag && e.pointerId === this.guideDrag.id) { this.guideDrag = null; return; }
    if (this.smudge && e.pointerId === this.smudge.id) return this.endSmudge(cancelled);
    if (this.shapeDrag && e.pointerId === this.shapeDrag.id) { this.shapeDragEnd(cancelled); return; }
    const hd = this.ve?.hdrag;
    if (hd && e.pointerId === hd.id && this.ve) {
      const ve = this.ve;
      ve.hdrag = null;
      if (cancelled) { ve.d.vectors = hd.before; this.touch(ve.d); this.requestRender(); return; }
      let m = this.pointHandles.get(hd.base.id);
      if (!m) this.pointHandles.set(hd.base.id, (m = new Map()));
      m.set(hd.anchors[hd.k]!, hd.h);
      this.pushVectors('Curve handle', ve.d, hd.before);
      this.requestRender();
      return;
    }
    const vd = this.ve?.drag;
    if (vd && e.pointerId === vd.id && this.ve) {
      const ve = this.ve;
      ve.drag = null;
      clearTimeout(vd.timer);
      if (!vd.moved) { this.requestRender(); return; }
      if (cancelled) { ve.d.vectors = vd.before; this.touch(ve.d); this.requestRender(); return; }
      const pi = vd.anchors[vd.k]!;
      const myEnd = pi === 0 ? 'start' : pi === vd.base.points.length - 1 ? 'end' : null;
      const s = vd.snapped;
      const other = s && s.end && myEnd && s.id !== vd.base.id && this.mergeOnSnap ? ve.d.vectors.find((v) => v.id === s.id) : undefined;
      const mine = this.pointStroke;
      if (other && mine && !other.style && !mine.style && !other.clips && !mine.clips && s?.end && myEnd) {
        // the two ends touch: one line from here on
        const joined: StrokeRecord = { ...mine, controls:undefined, points: joinStrokes(mine.points, myEnd, other.points, s.end) };
        ve.d.vectors = ve.d.vectors.filter((v) => v.id !== other.id).map((v) => (v.id === mine.id ? joined : v));
        this.pointModes.delete(mine.id);
        this.pointModes.delete(other.id);
        this.pointHandles.delete(mine.id);
        this.pointHandles.delete(other.id);
        ve.sel = null;
        ve.sections.clear();
        this.touch(ve.d);
        this.pushVectors('Join lines', ve.d, vd.before);
        this.onToolChange();
      } else {
        if(other && mine && (other.style || mine.style || other.clips || mine.clips))this.onNotice?.('Styled lines snap together. Joining brush styles is a later feature.');
        this.pushVectors('Move point', ve.d, vd.before);
      }
      this.requestRender();
      return;
    }
    const scale = this.transformPinch;
    if (scale && this.touches.delete(e.pointerId)) {
      if (scale.a === e.pointerId || scale.b === e.pointerId) {
        this.transformPinch = null;
        if (scale.owner === this.xf) {
          if (cancelled) this.setTransform(scale.base);
          else {
            if (this.transformPreview) this.renderTransform();
            this.onToolChange();
          }
        }
      }
      return;
    }
    if (this.xf?.drag && e.pointerId === this.xf.drag.id) {
      const drag = this.xf.drag;
      this.xf.drag = null;
      this.touches.delete(e.pointerId);
      this.requestRender();
      const quick = this.quickMove;
      this.quickMove = null;
      if (quick) {
        // a quick move: lifting applies it (a tap that moved nothing leaves things as they were)
        const tapped = isIdentity(this.xf.params) && !this.xf.nodes;
        if (cancelled) this.cancelTransform();
        else this.applyTransform();
        if (tapped && !cancelled && this.selectShape === 'auto') this.autoSelect(quick.x, quick.y);
        return;
      }
      if (cancelled) {
        this.xf.nodes = drag.nodes;
        this.setTransform(drag.base);
      } else {
        if (this.transformPreview) this.renderTransform();
        this.onToolChange();
      }
      return;
    }
    if (this.fillG && e.pointerId === this.fillG.pointerId) {
      if (!cancelled && this.fillG.mode === 'lasso') this.fillMove(e);
      this.endFill(cancelled);
    }
    if (this.wandG && e.pointerId === this.wandG.pointerId) this.endWand(cancelled);
    if (this.holdPick && this.holdPick.id === e.pointerId) this.endHoldPick(cancelled);
    this.disarmHold();
    if (this.held_ === e.pointerId) this.held_ = null;
    if (this.motionPointer === e.pointerId) {
      this.motionPointer = null;
      this.editor.gestureEnd(cancelled && (this.arrangingAssets || this.editor.anchorEditing || e.pointerType !== 'pen'));
    }
    if (this.waiting && e.pointerId === this.waiting.id) {
      // (a pen's cancel still keeps its stroke, as below)
      const w = this.waiting;
      if (cancelled && e.pointerType !== 'pen') this.waits.splice(this.waits.indexOf(w), 1);
      else { w.up = true; w.cancelled = cancelled; }
    }
    if (this.live && e.pointerId === this.live.pointerId) {
      this.endStroke(cancelled && e.pointerType !== 'pen', !cancelled);
    }
    if (this.nav && e.pointerId === this.nav.pointerId) this.nav = null;
    if (this.touches.has(e.pointerId)) {
      this.touches.delete(e.pointerId);
      // Pinching moves both fingers without updating their one-finger pan baselines.
      // Resume from the surviving finger's current position, not its pre-pinch position.
      for (const touch of this.touches.values()) { touch.px = touch.x; touch.py = touch.y; }
      this.pinch = null;
      this.startPinchIfNeeded();
      if (this.touches.size === 0) {
        this.scrub3 = null;
        this.finishTapSession(cancelled);
      }
    }
  }

  private finishTapSession(cancelled: boolean): void {
    const s = this.tapSession;
    this.tapSession = null;
    if (!s || cancelled || s.moved || performance.now() - s.start > 300) { this.lastFingerTap = null; return; }
    if (s.maxTouches === 1) { this.fingerTap(s.x ?? 0, s.y ?? 0); return; }
    this.lastFingerTap = null;
    // each of these taps can be turned off on this device (Settings → Gesture controls)
    if (s.maxTouches === 2) { if (gestureOn('tap2')) this.undo(); }
    else if (s.maxTouches === 3) { if (gestureOn('tap3')) this.redo(); }
    else if (s.maxTouches === 4) { if (gestureOn('tap4')) this.toggleUI(); }
  }
  /**
   * A one-finger tap; the second of two close together opens the canvas menu there. Not while
   * finger painting (a tap draws a dot), in Timing (a tap plays), or on a group in Motion (a
   * double-tap goes inside it).
   */
  private fingerTap(x: number, y: number): void {
    const now = performance.now(), last = this.lastFingerTap;
    const double = !!last && now - last.at < DOUBLE_TAP_MS && Math.hypot(x - last.x, y - last.y) < DOUBLE_TAP_PX;
    this.lastFingerTap = double ? null : { at: now, x, y };
    if (!double || this.timingOnly || this.live || (this.fingerPaint && this.workspace !== 'motion')) return;
    if (this.workspace === 'motion') {
      const r = this.canvas.getBoundingClientRect(), doc = this.view.screenToDoc(x - r.left, y - r.top);
      if (this.editor.hitLayer([doc.x, doc.y])?.kind === 'comp') return;
    }
    swallowNextClick();
    this.openCanvasMenu(x, y);
  }


  characterGuideVisible = true;
  characterGuidePreview: CharacterGuides | undefined;
  onCharacterGuideChange: () => void = () => {};
  setCharacterGuides(value: CharacterGuides): boolean {
    if(this.strokeActive||this.playing)return false;
    const p=this.project,before=p.characterGuides?structuredClone(p.characterGuides):undefined,after=readCharacterGuides(value);
    if(after&&!after.canvas)after.canvas={width:p.width,height:p.height,scale:1,x:0,y:0};
    if(JSON.stringify(before)===JSON.stringify(after))return false;
    const apply=(v:CharacterGuides|undefined)=>{p.characterGuides=v?structuredClone(v):undefined;this.characterGuidePreview=undefined;this.requestRender();this.onDocChanged();this.onCharacterGuideChange();};
    this.history.push({label:'Character proportions',do:()=>apply(after),undo:()=>apply(before)},false);return true;
  }

  toggleUI(): void {
    this.uiHidden = !this.uiHidden;
    document.body.classList.toggle('ui-hidden', this.uiHidden);
    this.onNotice?.(this.uiHidden ? 'Interface hidden: four-finger tap or Shift+Tab shows it' : 'Interface shown');
  }

  /**
   * Three fingers down: a scrub gesture, never navigation. The page goes back to where it was
   * when the first finger landed (the first two may have started a pinch) and stays put until
   * every finger lifts. Scrubbing back and forth clears the drawing (one undo step).
   */
  private beginScrub3(): void {
    this.pinch = null;
    const v = this.tapSession?.view;
    if (v) {
      this.view.x = v.x;
      this.view.y = v.y;
      this.view.zoom = v.zoom;
      this.view.rot = v.rot;
      this.requestRender();
    }
    const x = this.touchMeanX();
    this.scrub3 = { startX: x, lastX: x, extreme: x, dir: 0, turns: 0, done: false };
  }

  private touchMeanX(): number {
    let x = 0;
    for (const t of this.touches.values()) x += t.x;
    return x / Math.max(1, this.touches.size);
  }

  private scrub3Move(): void {
    const sc = this.scrub3;
    if (!sc || sc.done) return;
    const x = this.touchMeanX();
    const TURN = 24; // px back the other way that counts as a turn
    const dir = x > sc.lastX ? 1 : x < sc.lastX ? -1 : 0;
    if (dir && dir !== sc.dir) {
      if (sc.dir === 0 || Math.abs(sc.extreme - x) >= TURN) {
        if (sc.dir !== 0) sc.turns++;
        sc.dir = dir;
        sc.extreme = x;
      }
    } else if (dir) sc.extreme = x;
    sc.lastX = x;
    // a scrub is not a three-finger tap (redo); a little jitter still is
    if (this.tapSession && (sc.turns > 0 || Math.abs(x - sc.startX) > 10)) this.tapSession.moved = true;
    // back, forth, back: clear
    if (sc.turns >= 2) {
      sc.done = true;
      if (this.workspace === 'motion' || this.blankPage) return;
      if (!this.project.isPlaceholder && this.project.layer.locked) {
        this.onNotice?.(`“${this.project.layer.name}” is locked.`);
        return;
      }
      this.clearFrame();
      this.onNotice?.('Drawing cleared. Undo brings it back.');
    }
  }

  private startPinchIfNeeded(): void {
    if (this.touches.size < 2 || this.pinch || this.scrub3) return;
    const ids = [...this.touches.keys()];
    const a = ids[0]!;
    const b = ids[1]!;
    const ta = this.touches.get(a)!;
    const tb = this.touches.get(b)!;
    const mid = { x: (ta.x + tb.x) / 2, y: (ta.y + tb.y) / 2 };
    this.pinch = {
      a,
      b,
      startDist: Math.max(1, Math.hypot(tb.x - ta.x, tb.y - ta.y)),
      startAng: Math.atan2(tb.y - ta.y, tb.x - ta.x),
      startZoom: this.view.zoom,
      startRot: this.view.rot,
      anchor: this.view.screenToDoc(mid.x, mid.y),
    };
  }

  private touchNavigate(id: number, p: { x: number; y: number }): void {
    const pinch = this.pinch;
    if (pinch) {
      const ta = this.touches.get(pinch.a);
      const tb = this.touches.get(pinch.b);
      if (!ta || !tb) return;
      const dist = Math.max(1, Math.hypot(tb.x - ta.x, tb.y - ta.y));
      const ang = Math.atan2(tb.y - ta.y, tb.x - ta.x);
      const mid = { x: (ta.x + tb.x) / 2, y: (ta.y + tb.y) / 2 };
      const v = this.view;
      v.zoom = Math.min(Viewport.MAX_ZOOM, Math.max(Viewport.MIN_ZOOM, (pinch.startZoom * dist) / pinch.startDist));
      v.rot = snapRotation(pinch.startRot + (((ang - pinch.startAng) * 180) / Math.PI) * (v.flipped ? -1 : 1));
      v.anchor(pinch.anchor, mid.x, mid.y);
      this.requestRender();
      return;
    }
    if (this.touches.size === 1 && (!this.fingerPaint || this.workspace === 'motion' || this.arrangingAssets) && !this.editor.dragging) {
      const t = this.touches.get(id)!;
      // One finger pans (the pen always draws, fingers navigate).
      const px = t.px ?? t.sx;
      const py = t.py ?? t.sy;
      this.view.pan(p.x - px, p.y - py);
      t.px = p.x;
      t.py = p.y;
      this.requestRender();
    }
  }

  private navMove(e: PointerEvent): void {
    const nav = this.nav!;
    const p = this.local(e);
    if (nav.mode === 'pan') {
      this.view.pan(p.x - nav.lastX, p.y - nav.lastY);
    } else if (nav.mode === 'zoom') {
      this.view.zoomAt(nav.startX, nav.startY, Math.exp((p.x - nav.lastX) * 0.01));
    } else {
      const c = { x: this.viewW / 2, y: this.viewH / 2 };
      const ang = Math.atan2(p.y - c.y, p.x - c.x);
      this.view.setRotationAt(c.x, c.y, nav.startRot + ((ang - nav.startAng) * 180) / Math.PI);
    }
    nav.lastX = p.x;
    nav.lastY = p.y;
    this.requestRender();
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const p = { x: e.offsetX, y: e.offsetY };
    if (e.shiftKey && !e.ctrlKey) {
      this.view.pan(-e.deltaY, 0);
    } else {
      const k = e.ctrlKey ? 0.01 : 0.0015;
      this.view.zoomAt(p.x, p.y, Math.exp(-e.deltaY * k));
    }
    this.requestRender();
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const target = e.target instanceof Element ? e.target : null;
    const control = target?.closest('input,select,textarea,[contenteditable]:not([contenteditable="false"])');
    const activation = (e.code === 'Enter' || e.code === 'Space') && target?.closest('button,summary,[role="button"],a[href]');
    // Keyboard users move between controls with Tab (WCAG 2.1.1); Tab stays Quick Animate after drawing or clicking.
    const keyNav = e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey && this.tabNavigates(target);
    if (down) this.lastInputKey = true;
    if (document.querySelector('dialog[open]') || e.defaultPrevented || control || activation || keyNav || target?.closest('[data-own-keys]')) {
      // A release can land in a control after a canvas keydown. Clear navigation state
      // without turning that control's Space activation into canvas playback.
      if (!down) {
        if (e.key === 'Alt') this.altDown = false;
        if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.scrubbing) this.endScrub();
        this.held.delete(e.code); this.updateCursor();
      }
      return;
    }
    // Panels that handle their own keys (the X-sheet grid) are left alone.
    if (e.key === 'Alt') this.altDown = down;
    if (!down) {
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.scrubbing) this.endScrub();
      // A tap of Space (no drag) plays / pauses; Space + drag pans.
      if (e.code === 'Space' && this.held.has('Space') && !this.spacePanned) this.togglePlay();
      this.held.delete(e.code);
      this.updateCursor();
      return;
    }
    if (e.key === 'Alt') e.preventDefault();
    if (e.code === 'KeyR' && e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      this.setRipple(!this.ripple);
      return;
    }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.code === 'KeyZ') {
      e.preventDefault();
      if (e.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (mod && e.code === 'KeyY') {
      e.preventDefault();
      this.redo();
      return;
    }
    // Ctrl/Cmd + and - zoom the canvas, Ctrl/Cmd 0 fits it (not the browser page, and not the
    // frame hold that + and - change): tablet drivers send these for their zoom buttons
    if (mod && !e.altKey && ['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract', 'Digit0', 'Numpad0'].includes(e.code)) {
      e.preventDefault();
      if (e.code === 'Digit0' || e.code === 'Numpad0') this.fit();
      else this.view.zoomAt(this.viewW / 2, this.viewH / 2, e.code === 'Equal' || e.code === 'NumpadAdd' ? 1.25 : 0.8);
      this.requestRender();
      return;
    }
    if (this.arrangingAssets) {
      if (e.code === 'Escape' || e.code === 'Enter') {
        e.preventDefault();
        if (this.editor.dragging) { this.editor.gestureEnd(true); this.motionPointer = null; }
        else this.setArrangeAssets(false);
        return;
      }
      if (!mod && e.code === 'KeyD') { this.duplicatePlacedAsset(); return; }
      if (['Delete', 'Backspace'].includes(e.code) && !mod && this.placedAsset) {
        e.preventDefault();
        this.editor.deleteLayers([this.placedAsset.id]);
        return;
      }
      if (['Delete', 'Backspace', 'KeyN'].includes(e.code) || (mod && e.code === 'KeyA')) { e.preventDefault(); return; }
    }
    if (mod && e.code === 'KeyA') {
      e.preventDefault();
      // on the canvas: the whole page with marching ants; Motion and Timing pick every frame
      if (this.workspace === 'motion' || this.timingOnly) this.selectAll();
      else this.selectCanvas();
      return;
    }
    // Motion: Ctrl+] / Ctrl+[ move the selected layers up / down the stack; with Shift, to the top / bottom
    if (mod && !e.altKey && (e.code === 'BracketRight' || e.code === 'BracketLeft') && this.workspace === 'motion' && this.editor.selected.length) {
      e.preventDefault();
      const up = e.code === 'BracketRight';
      if (!this.editor.restack(this.editor.selected, e.shiftKey ? (up ? 'top' : 'bottom') : up ? 'up' : 'down')) this.onNotice?.(up ? 'Already at the top of the stack.' : 'Already at the bottom of the stack.');
      return;
    }
    // Motion: Ctrl+Shift+D splits the selected layers at the playhead
    if (mod && e.shiftKey && e.code === 'KeyD' && this.workspace === 'motion') {
      e.preventDefault();
      if (!this.editor.split()) this.onNotice?.('Move the playhead inside a layer to split it there.');
      return;
    }
    // Retain the explicit timeline shortcut for independent drawing copies.
    // Ordinary Copy/Cut/Paste use the browser clipboard events.
    if (mod && e.shiftKey && this.workspace !== 'motion' && !this.arrangingAssets && e.code === 'KeyV') {
      e.preventDefault();
      void this.paste(true);
      return;
    }
    // Ctrl+↑ / ↓ in the flipbook: top / bottom track
    if (mod && this.flipbookView && (e.code === 'ArrowUp' || e.code === 'ArrowDown') && this.onFlipKey?.(e)) {
      e.preventDefault();
      return;
    }
    if (mod) return;
    if (this.ve && (e.code === 'Escape' || e.code === 'Enter')) {
      this.exitPointEdit();
      return;
    }
    if (this.xf && (e.code === 'Escape' || e.code === 'Enter')) {
      if (e.code === 'Enter') this.applyTransform();
      else this.cancelTransform();
      return;
    }
    if (!this.fillG && this.lassoDraft.length && (e.code === 'Backspace' || e.code === 'Delete') && this.selectShape === 'poly') {
      e.preventDefault();
      this.undoSelectPoint();
      return;
    }
    if (!this.fillG && this.lassoDraft.length && (e.code === 'Escape' || e.code === 'Enter')) {
      e.preventDefault();
      if (e.code === 'Enter') this.finishLasso();
      else { this.lassoDraft = []; this.requestRender(); }
      return;
    }
    if (this.xf && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const { dx, dy } = this.xf.params;
      this.setTransform({
        dx: dx + (e.code === 'ArrowRight' ? step : e.code === 'ArrowLeft' ? -step : 0),
        dy: dy + (e.code === 'ArrowDown' ? step : e.code === 'ArrowUp' ? -step : 0),
      }, false);
      return;
    }
    if (e.code === 'Escape' && this.workspace !== 'motion') {
      if (this.wandG) this.endWand(true);
      else if (this.fillG) this.endFill(true);
      else this.clearSpatialSelection();
      return;
    }
    if (e.altKey && this.workspace !== 'motion' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      e.preventDefault();
      this.moveSelection(e.code === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (this.flipbookView && this.onFlipKey?.(e)) {
      e.preventDefault();
      return;
    }
    if (['Space', 'KeyR', 'KeyZ'].includes(e.code)) {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!this.held.has('Space')) this.spacePanned = false;
      }
      this.held.add(e.code);
      this.updateCursor();
      return;
    }
    // the caption Transform box: Esc or Enter finishes
    if ((e.key === 'Escape' || e.key === 'Enter') && this.letters.transforming && !(e.target as HTMLElement | null)?.closest?.('input, textarea, select')) { e.preventDefault(); this.letters.setTransforming(null); return; }
    // Draw shape (captions): Esc stops waiting for the loop
    if (e.key === 'Escape' && this.letters.pathTarget) { e.preventDefault(); this.letters.armPath(null); this.onNotice?.('Stopped drawing a text path.'); return; }
    if (e.key === 'Escape' && this.letters.shapeTarget) { e.preventDefault(); this.letters.armShape(null); this.onNotice?.('Stopped drawing a balloon shape.'); return; }
    if (this.pageMasksActive) {
      if (e.key === 'Escape') { e.preventDefault(); this.stopPageMasks(); return; }
      if (e.key === 'Enter' && this.editor.masks.draft) { e.preventDefault(); this.editor.masks.finishDrawing(); this.onToolChange(); return; }
      if ((e.code === 'Delete' || e.code === 'Backspace') && this.editor.masks.draft) { e.preventDefault(); this.editor.masks.removeLastPoint(); return; }
      if ((e.code === 'Delete' || e.code === 'Backspace') && this.editor.masks.editing && this.editor.masks.point !== null) { e.preventDefault(); this.editor.masks.deleteSelectedPoint(); return; }
    }
    if (this.workspace === 'motion') {
      if (e.code === 'KeyY' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); if (!e.repeat) this.editor.setAnchorEditing(!this.editor.anchorEditing); return; }
      if (e.key === 'Escape' && this.editor.anchorEditing) { e.preventDefault(); this.editor.setAnchorEditing(false); return; }
      if (e.key === 'Escape' && this.editor.drawingPath) { e.preventDefault(); this.editor.gestureEnd(true); this.editor.setDrawingPath(false); return; }
      if (e.key === 'Escape' && this.editor.pathEditing) { e.preventDefault(); this.editor.setPathEditing(false); return; }
      if (e.key === 'Escape' && this.editor.masks.active) { e.preventDefault(); this.editor.gestureEnd(true); this.editor.masks.stop(); return; }
      if (e.key === 'Enter' && this.editor.masks.draft) { e.preventDefault(); this.editor.masks.finishDrawing(); return; }
      if ((e.code === 'Delete' || e.code === 'Backspace') && this.editor.masks.draft) { e.preventDefault(); this.editor.masks.removeLastPoint(); return; }
      if ((e.code === 'Delete' || e.code === 'Backspace') && this.editor.masks.editing && this.editor.masks.point !== null) { e.preventDefault(); this.editor.masks.deleteSelectedPoint(); return; }
      if (e.code === 'Delete' || e.code === 'Backspace') {
        e.preventDefault();
        if (this.editor.keys.size) this.editor.deleteKeys();
        else this.editor.deleteLayers();
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'KeyN' || e.code === 'KeyD' || e.code === 'Equal' || e.code === 'Minus') return;
    }
    switch (e.code) {
      case 'ArrowRight':
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'ArrowDown': {
        e.preventDefault();
        // With a scrub lock set, Shift + arrows flip through frames and snap home when Shift is released.
        if (e.shiftKey && this.lockFrame !== null && !this.scrubbing) this.beginScrub();
        if (e.code === 'ArrowRight') this.nextFrame();
        else if (e.code === 'ArrowLeft') this.prevFrame();
        else if (e.code === 'ArrowUp') this.nextDrawing();
        else this.prevDrawing();
        break;
      }
      case 'KeyO':
        this.toggleOnion();
        break;
      case 'KeyI':
        this.armEyedropper();
        break;
      case 'KeyL':
        this.toggleLock();
        break;
      case 'Enter':
        e.preventDefault();
        if (!e.repeat) this.togglePlay();
        break;
      case 'KeyN':
        if (this.workspace === 'board') this.addPanel();
        else this.addFrame();
        break;
      case 'KeyD':
        void this.duplicateSelection();
        break;
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        // with the Letter tool on a selected caption, Delete removes the caption
        if (this.lettering && this.selectedCaption && !this.spatialSelection) { this.deleteCaption(); break; }
        // with part of the canvas selected, Delete removes what is inside it, not the frame
        if (this.spatialSelection) this.deleteSelectedArt();
        else this.deleteFrame();
        break;
      case 'Equal':
      case 'NumpadAdd':
        this.changeHold(1);
        break;
      case 'Minus':
      case 'NumpadSubtract':
        this.changeHold(-1);
        break;
      case 'KeyB':
        this.setTool('brush');
        break;
      case 'KeyE':
        this.setTool('eraser');
        break;
      case 'KeyP':
        this.setTool('pen');
        break;
      case 'KeyG':
        if (e.shiftKey && this.tool === 'fill') this.setFillMode(this.fillMode === 'tap' ? 'lasso' : this.fillMode === 'lasso' ? 'leftover' : 'tap');
        this.setTool('fill');
        break;
      case 'KeyX':
        // X switches the plane brushes write to; Shift+X shows or hides the X-sheet.
        if (e.shiftKey) this.onToggleXSheet();
        else this.togglePlane();
        break;
      case 'BracketLeft':
        this.resizeBrush(1 / 1.15);
        break;
      case 'BracketRight':
        this.resizeBrush(1.15);
        break;
      case 'KeyF':
        this.fit();
        break;
      case 'Digit1':
        // 1 / 2 / 3 / 4 set the exposure of the selected drawings; Shift+1 is 100% zoom.
        // Alt+digit is left alone (keyboard layouts type characters with it).
        if (e.altKey) break;
        if (e.shiftKey) this.actualSize();
        else this.setExposure(1);
        break;
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
        if (!e.altKey) this.setExposure(Number(e.code.slice(5)));
        break;
      case 'Digit0':
        this.resetRotation();
        break;
      case 'KeyH':
        this.flipView();
        break;
      case 'Slash':
        if (e.shiftKey) this.onOpenManual();
        break;
      case 'Tab':
        // Tab = Quick Animate; Shift+Tab hides all interface (four-finger tap does too).
        e.preventDefault();
        // Focus left on a control by keyboard before the pointer took over: let it go, so the next Tab is the shortcut too.
        if (target instanceof HTMLElement && target !== document.body) target.blur();
        if (e.shiftKey) this.toggleUI();
        else this.onToggleQuick();
        break;
    }
  }

  private updateCursor(): void {
    const held = this.held.has('Space') ? 'grab' : this.held.has('KeyR') ? 'alias' : this.held.has('KeyZ') ? 'zoom-in' : null;
    // Brush size: the brush's footprint at this zoom (the fill tool has none)
    const sized = this.tool === 'brush' || this.tool === 'eraser' || this.tool === 'pen';
    const cursor = held ?? canvasCursorCss(this.penPrefs.cursor, sized ? this.brush.size * this.view.zoom : 0);
    if (cursor !== this.cursorCss) this.canvas.style.cursor = this.cursorCss = cursor;
  }
  private cursorCss = '';

  private notePen(e: PointerEvent): void {
    if (this.penProbe.observe(penSample(e))) this.penNoPressure();
  }

  private penNoPressure(): void {
    this.onNotice?.('Your pen is not reporting pressure, so lines keep one width. Menu → App settings → Pen and tablet has tips for your tablet driver.');
  }

  /**
   * The pen's eraser end (or its side button, when set to erase) picks the Eraser; the tip alone
   * brings back the tool it replaced. A Wacom side button set to Erase reports the eraser end.
   */
  private penEnd(e: PointerEvent, barrelErase: boolean): void {
    if (this.workspace === 'motion' || this.arrangingAssets || this.timingOnly) return;
    const eraser = barrelErase || (this.penPrefs.eraserEnd && (e.buttons & ERASER_BUTTONS) !== 0);
    if (eraser && this.tool !== 'eraser') {
      this.penTool = { tool: this.tool, smudging: this.smudging };
      this.setTool('eraser');
    } else if (!eraser && this.penTool) {
      const back = this.penTool;
      this.penTool = null;
      if (this.tool !== 'eraser') return; // a tool was chosen meanwhile
      this.setTool(back.tool);
      if (back.smudging) this.setSmudging(true);
    }
  }

  private trackStats(e: PointerEvent, coalesced: number): void {
    this.moveCount += 1;
    this.coalescedCount += coalesced;
    const now = performance.now();
    const s = this.stats;
    s.pointerType = e.pointerType;
    s.pressure = e.pointerType === 'mouse' ? 1 : e.pressure;
    s.tilt = Math.round(Math.hypot(e.tiltX || 0, e.tiltY || 0));
    if (now - this.statsWindow >= 500) {
      const secs = (now - this.statsWindow) / 1000;
      s.hz = Math.round(this.coalescedCount / secs);
      s.coalesced = this.moveCount ? this.coalescedCount / this.moveCount : 1;
      this.moveCount = 0;
      this.coalescedCount = 0;
      this.statsWindow = now;
    }
    this.onStats();
  }

  // -------------------------------------------------------------------------------------------
  // Rendering

  private resize(): void {
    // Lite draws the screen canvas at fewer pixels (less memory and GPU work on weak devices)
    this.dpr = Math.min(window.devicePixelRatio || 1, this.device.limits.maxDpr);
    const w = Math.max(1, Math.round(this.viewW * this.dpr));
    const h = Math.max(1, Math.round(this.viewH * this.dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    // Fit once the stage has a real size (it can be 0 before first layout).
    if (!this.fitted && this.viewW > 100 && this.viewH > 100) {
      this.fitted = true;
      this.fit();
    }
    this.requestRender();
  }

  private transparencyTile: HTMLCanvasElement | null = null;

  private render(): void {
    this.needsRender = false;
    // the Brush size cursor follows zoom, brush size and tool (a no-op when nothing changed)
    if (this.penPrefs.cursor === 'brush') this.updateCursor();
    // while playing, effects work at half size so playback keeps up (Full again once it stops)
    setFxPlaying(this.playing);
    // Display → Calm flashing effects: random patterns hold half a second on screen (exports are unchanged)
    setCalmEffects(this.display.flashing === 'calm' ? Math.ceil(this.project.fps / 2) : 0);
    try { this.renderView(); } finally { setCalmEffects(0); }
  }

  private renderView(): void {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha=1;g.globalCompositeOperation='source-over';g.setLineDash([]);
    g.clearRect(0,0,this.canvas.width,this.canvas.height);
    g.fillStyle = getComputedStyle(document.body).getPropertyValue('--workspace') || '#2b2b31';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.view.extra = this.drawMotionExtra();
    const m = new DOMMatrix().scale(this.dpr, this.dpr).multiply(this.view.matrix());
    // the page, its clip and guides stay put; only Show the move shifts the layer being drawn
    const page = this.view.extra ? new DOMMatrix().scale(this.dpr, this.dpr).multiply(this.view.base()) : m;
    g.setTransform(page);
    // Overscan: the paper runs under the pasteboard too, so art past the edge reads before it is dimmed
    const overscan = this.canvasView.overscan && isPaintingWorkspace(this.workspace) && !this.arrangingAssets;
    g.shadowColor = overscan ? 'transparent' : 'rgba(0,0,0,0.35)';
    g.shadowBlur = overscan ? 0 : 24 * this.dpr;
    g.fillStyle = '#ffffff';
    if (overscan) g.fillRect(-PASTEBOARD, -PASTEBOARD, this.docW + 2 * PASTEBOARD, this.docH + 2 * PASTEBOARD);
    else g.fillRect(0, 0, this.docW, this.docH);
    g.shadowBlur = 0;
    g.shadowColor = 'transparent';
    if (this.canvasView.transparency) {
      if (!this.transparencyTile) {
        const tile = this.transparencyTile = makeCanvas(24, 24), tg = tile.getContext('2d')!;
        tg.fillStyle = '#eeeeee'; tg.fillRect(0, 0, 24, 24);
        tg.fillStyle = '#c8c8ce'; tg.fillRect(0, 0, 12, 12); tg.fillRect(12, 12, 12, 12);
      }
      g.fillStyle = g.createPattern(this.transparencyTile, 'repeat')!;
      g.fillRect(0, 0, this.docW, this.docH);
    }
    g.setTransform(m);

    g.imageSmoothingEnabled = this.view.zoom < 2;
    this.residency.use(this.workingSet());
    if (this.arrangingAssets) {
      drawComp(g, this.project, this.project.comp, this.frame, { camera: this.editor.throughCamera });
      this.drawCanvasView(g, false);
      if (this.placedAsset) drawMotionOverlay(g, this.editor, this.view, this.dpr, true);
      return;
    }
    if (this.workspace === 'motion') {
      // inside a precomp: the comp above, faint, placed so this comp sits where its layer puts it
      const ctx = this.editor.showContext ? this.editor.context() : null;
      if (ctx) {
        g.save();
        const m = invert(worldMatrix(ctx.parent, ctx.layer, ctx.frame, !this.editor.parallaxCompare));
        g.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
        drawComp(g, this.project, ctx.parent, ctx.frame, { camera: false, skip: ctx.layer.id, alpha: 0.28, parallax: !this.editor.parallaxCompare });
        g.restore();
      }
      drawComp(g, this.project, this.project.comp.id, this.frame, { camera: this.editor.throughCamera, parallax: !this.editor.parallaxCompare });
      // title / action safe, the centre cross and Overscan's pasteboard, as in Draw
      this.drawCanvasView(g, true);
      drawMotionOverlay(g, this.editor, this.view, this.dpr);
      return;
    }
    // Draw/Animate without Overscan show the page as it exports: art past the edge stays hidden
    g.save();
    if (isPaintingWorkspace(this.workspace) && !overscan) { g.setTransform(page); g.beginPath(); g.rect(0, 0, this.docW, this.docH); g.clip(); g.setTransform(m); }
    const full = this.renderPainting(g);
    g.restore();
    g.setTransform(page);
    this.drawCanvasView(g, true);
    g.setTransform(m);
    drawPageMasks(g, this.editor, this.view, this.dpr);
    if (!full) return;
    this.drawFillPath(g);
    this.drawGradHandles(g);
    this.drawSymmetryGuide(g);
    this.drawGuide(g);
    const characterGuide = this.characterGuidePreview ?? this.project.characterGuides;
    if(characterGuide && this.characterGuideVisible && isPaintingWorkspace(this.workspace) && this.project.activeComp===this.project.main)
      paintCharacterGuides(g,characterGuide,this.docW,this.docH);
    this.drawPointEdit(g);
    this.drawShapeHandles(g);
    if (this.view.zoom >= 8) this.drawPixelGrid(g);
  }

  /**
   * Canvas view guides (screen only, never exported): Overscan's dimmed pasteboard and page edge,
   * action-safe and title-safe frames, and the centre cross.
   */
  private drawCanvasView(g: CanvasRenderingContext2D, dim: boolean): void {
    if (!isPaintingWorkspace(this.workspace) && this.workspace !== 'motion') return;
    const v = this.canvasView, W = this.docW, H = this.docH, z = this.view.zoom;
    g.save();
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    if (dim && v.overscan) {
      g.fillStyle = getComputedStyle(document.body).getPropertyValue('--workspace') || '#2b2b31';
      g.globalAlpha = 0.6;
      g.beginPath();
      g.rect(-PASTEBOARD, -PASTEBOARD, W + 2 * PASTEBOARD, H + 2 * PASTEBOARD);
      g.rect(0, 0, W, H);
      g.fill('evenodd');
      g.globalAlpha = 1;
      g.lineWidth = 1.5 / z;
      g.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      g.strokeRect(0, 0, W, H);
    }
    g.font = `${11 / z}px system-ui, sans-serif`;
    g.textBaseline = 'top';
    // looking through a camera box, safe areas and the centre belong to its window (letterboxed in the page)
    const box = this.workspace === 'motion' ? this.editor.lookingThrough()?.win : undefined;
    const fitK = box ? Math.min(W / box.w, H / box.h) : 1;
    const fr = box ? { x: (W - box.w * fitK) / 2, y: (H - box.h * fitK) / 2, w: box.w * fitK, h: box.h * fitK } : { x: 0, y: 0, w: W, h: H };
    if (v.safeAreas) {
      g.lineWidth = 1 / z;
      g.setLineDash([6 / z, 4 / z]);
      for (const [f, name, colour] of [[ACTION_SAFE, 'Action safe', 'rgba(0, 150, 255, 0.85)'], [TITLE_SAFE, 'Title safe', 'rgba(235, 120, 0, 0.9)']] as const) {
        const s0 = safeRect(fr.w, fr.h, f), r = { ...s0, x: s0.x + fr.x, y: s0.y + fr.y };
        g.strokeStyle = g.fillStyle = colour;
        g.strokeRect(r.x, r.y, r.w, r.h);
        g.fillText(name, r.x + 4 / z, r.y + 3 / z);
      }
      g.setLineDash([]);
    }
    if (v.centre) {
      const cx = fr.x + fr.w / 2, cy = fr.y + fr.h / 2, s = Math.min(fr.w, fr.h) * 0.03;
      g.lineWidth = 1.5 / z;
      g.strokeStyle = 'rgba(255, 40, 120, 0.85)';
      g.beginPath();
      g.moveTo(cx - s, cy); g.lineTo(cx + s, cy);
      g.moveTo(cx, cy - s); g.lineTo(cx, cy + s);
      g.stroke();
      g.beginPath(); g.arc(cx, cy, s / 3, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }

  private get hasVisibleLessonGuide(): boolean {
    const p = this.project;
    if (p.purpose !== 'learn' || p.comp.asset) return false;
    return [p.comp, p.comps.get(p.main)].some(c => c?.layers.some(l => l.visible && isLessonGuide(p.purpose, l)));
  }

  /** The Draw/Animate artwork: layers around, onion skins and the active cel. False on a blank page. */
  private renderPainting(g: CanvasRenderingContext2D): boolean {
    const comp = this.project.comp;
    const activeId = this.project.layer.id;
    const others = this.showLayers ? this.otherAlpha : 0;
    // the other layers of this stack (a background's paint layers, a drawing's art layers) always show
    const keep = new Set(this.alwaysShown.map((l) => l.id).filter((id) => id !== activeId));
    for (const l of comp.layers) if (l.kind === 'comp' && this.project.comps.get(l.comp)?.asset) keep.add(l.id);
    // notes (draw-over corrections) always show, whatever Others and the storyboard slider say
    const hasNotes = comp.layers.some((l) => l.notes && l.visible);
    const around = others > 0 || this.boardAlpha > 0 || keep.size > 0 || hasNotes || this.hasVisibleLessonGuide;
    // Hold still: the rest of the shot is placed against the layer's first frame, so nothing slides.
    // Show the move: view.extra moves the layer, so the rest is placed against the current frame
    // (which cancels that move for it, keeping the shot still).
    const rel = this.view.extra ? this.frame : this.drawRestFrame;
    // a clipping group the layer you draw on belongs to is drawn as one unit, live
    const idx = comp.layers.findIndex((l) => l.id === activeId);
    let group: { base: number; members: number[] } | null = null;
    for (const [b, ms] of clipGroups(comp.layers)) if (b === idx || ms.includes(idx)) group = { base: b, members: ms };
    const exclude = group ? new Set([group.base, ...group.members].map((i) => comp.layers[i]!.id)) : undefined;
    // drawing inside a group: the rest of the shot shows around it
    const outer = (side: 'below' | 'above') => {
      // Reusable sources are edited on their own; sibling instances must not appear as source art.
      const ctx = around && !comp.asset ? this.editor.context() : null;
      if (!ctx) return;
      g.save();
      // the shot around an artwork you edit stays still: placed against its placement's first
      // frame (drawLayersAround applies that placement once; Show the move's shift is undone)
      if (this.view.extra) { const x = this.view.extra.inverse(); g.transform(x.a, x.b, x.c, x.d, x.e, x.f); }
      drawLayersAround(g, this.project, ctx.parent, ctx.frame, ctx.layer.id, side, others, this.boardAlpha, undefined, undefined, Math.max(0, ctx.layer.in));
      g.restore();
    };
    outer('below');
    if (around) drawLayersAround(g, this.project, comp, this.frame, activeId, 'below', others, this.boardAlpha, exclude, keep, rel);
    this.drawOnion(g);
    // Paint over: the blank page shows the drawing the new frame will start from
    if (this.blankPage && !this.paintOver && !this.live && !group) {
      if (around) drawLayersAround(g, this.project, comp, this.frame, activeId, 'above', others, this.boardAlpha, undefined, keep, rel);
      outer('above');
      return false;
    }
    const maskD = this.maskDrawing;
    const shown = this.playing && !this.live ? this.playDrawing?.() ?? null : null;
    const d = this.live && this.live.drawing !== maskD ? this.live.drawing : shown ?? this.drawing;
    const base = g.getTransform();
    const active = this.project.layer;
    const tween = !shown && active.kind === 'drawings' && this.showsTween ? vectorTweenAt(active, this.frame) : null;
    const nextPose = tween && this.project.drawings.get(tween.next);
    const source = (drawing: Drawing): DrawingSource => {
      const ink = this.live?.drawing === drawing ? this.live : null;
      const raster = ink && ink.record.tool !== 'pen' ? ink : null;
      const locked = !!raster && raster.record.tool !== 'eraser' && drawing !== maskD && active.alphaLock === true;
      const liveSrc = (under: HTMLCanvasElement | null) => {
        const src = this.raster.displaySource();
        if (!locked || !under) return src;
        const t = this.lockScratch ??= document.createElement('canvas');
        if (t.width !== src.width || t.height !== src.height) { t.width = src.width; t.height = src.height; }
        const tg = t.getContext('2d')!;
        tg.setTransform(1, 0, 0, 1, 0, 0);
        tg.globalCompositeOperation = 'source-over';
        tg.clearRect(0, 0, t.width, t.height);
        tg.drawImage(src, 0, 0);
        tg.globalCompositeOperation = 'destination-in';
        tg.drawImage(under, 0, 0);
        tg.globalCompositeOperation = 'source-over';
        return t;
      };
      let vectors = drawing.vectors;
      if (drawing === d && tween && nextPose && !nextPose.parked) vectors = tweenStrokes(vectors, nextPose.vectors, tween.t);
      if (ink?.record.tool === 'pen') {
        const extra = ink.record.brush.smoothing < 0.15 ? ink.predicted : [];
        const points = [...ink.record.points, ...extra];
        const preview={...ink.record,points};
        const live: StrokeRecord[] = [preview,...this.symmetryVectors(preview)];
        // the preview keeps to the selection as the committed line will
        vectors = [...vectors, ...this.clipToSelection(live, ink.clip,false)];
      }
      return {
        line: raster?.plane === 'line' ? liveSrc(drawing.line) : drawing.line,
        fill: raster?.plane === 'fill' ? liveSrc(drawing.fill) : drawing.fill,
        vectors,
        vectorLength: (v) => this.lengthOf(v),
        // Predicted points are preview-only and inherit the plane/layer opacity and mask.
        overlay: raster && raster.predicted.length && raster.record.brush.smoothing < 0.15 && !locked
          ? (x, part) => {
            if (part !== raster.plane) return;
            const w = raster.walker.clone();
            this.raster.drawGhost(x, raster.predicted.flatMap((p) => w.push(p)));
          } : undefined,
      };
    };
    const paintActive = (x: CanvasRenderingContext2D, alpha = opacityAt(active, this.frame), blend = active.blend) => {
      if (this.blankPage && !this.paintOver && !this.live) return;
      drawEditingLayer(x, this.project, comp, active, this.frame, d, base, { source, editingMask: this.editingMask, alpha, blend });
    };
    if (group) {
      const layerAt = (i: number) => comp.layers[i]!;
      const strength = (i: number) => i === idx || keep.has(layerAt(i).id) ? 1 : others;
      const draw = (i: number, alpha: number) => (x: CanvasRenderingContext2D) => {
        if (i === idx) paintActive(x, alpha, 'normal');
        else drawLayerAround(x, this.project, comp, this.frame, activeId, { ...layerAt(i), blend: 'normal' }, alpha, base, rel);
      };
      if (layerAt(group.base).visible) drawClipGroup(
        g,
        draw(group.base, 1),
        opacityAt(layerAt(group.base), this.frame) * strength(group.base),
        layerAt(group.base).blend,
        group.members.filter((i) => layerAt(i).visible && strength(i) > 0).map((i) => ({
          draw: draw(i, opacityAt(layerAt(i), this.frame) * strength(i)), blend: layerAt(i).blend,
        })),
        'draw',
      );
      g.setTransform(base);
    } else paintActive(g);

    // The red mask-editing tint is an editing guide, outside the layer's actual artwork.
    if (this.editingMask && maskD && !maskD.parked && active.visible) {
      const s = this.maskScratch ??= document.createElement('canvas');
      if (s.width !== g.canvas.width || s.height !== g.canvas.height) { s.width = g.canvas.width; s.height = g.canvas.height; }
      const sg = s.getContext('2d')!;
      sg.setTransform(1, 0, 0, 1, 0, 0);
      sg.globalAlpha = 1;
      sg.globalCompositeOperation = 'source-over';
      sg.clearRect(0, 0, s.width, s.height);
      sg.setTransform(base);
      const maskSrc = source(maskD);
      sg.drawImage(maskSrc.line, 0, 0);
      for (const v of maskSrc.vectors ?? maskD.vectors) drawVectorStroke(sg, v, this.lengthOf(v));
      sg.setTransform(1, 0, 0, 1, 0, 0);
      sg.globalCompositeOperation = 'source-in';
      sg.fillStyle = 'rgba(255, 40, 70, 0.45)';
      sg.fillRect(0, 0, s.width, s.height);
      sg.globalCompositeOperation = 'source-over';
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(s, 0, 0);
      g.restore();
    }

    if (around) drawLayersAround(g, this.project, comp, this.frame, activeId, 'above', others, this.boardAlpha, exclude, keep, rel);
    outer('above');
    return true;
  }

  /** Is this part (Line or Fill) of the active layer shown? */
  partVisible(name: PartName): boolean {
    return partOf(this.project.layer, name).visible;
  }

  /** Show or hide the lines or the colour of the active layer (one undo step). */
  togglePart(name: PartName): void {
    if (this.live || this.workspace === 'motion') return;
    const l = this.project.editLayer();
    this.editor.setPart(l.id, name, { visible: !partOf(l, name).visible });
  }

  /**
   * The drawings that must be live right now, most important first: the current one, its onion
   * neighbours, and during playback the drawings coming up in the next second and a half.
   */
  private workingSet(): Drawing[] {
    const p = this.project;
    if (this.workspace === 'motion' || this.arrangingAssets) {
      // everything the comp shows at this frame (through precomps), and what is coming up in playback
      const out = new Set<Drawing>();
      const add = (f: number) => {
        for (const id of frameContent(p.comps, p.comp.id, f).drawings) {
          const d = p.drawings.get(id);
          if (d) out.add(d);
        }
      };
      add(this.frame);
      const ctx = this.editor.showContext ? this.editor.context() : null;
      if (ctx)
        for (const id of frameContent(p.comps, ctx.parent, ctx.frame).drawings) {
          const d = p.drawings.get(id);
          if (d) out.add(d);
        }
      if (this.playing) {
        const range = this.playbackRange;
        for (let i = 1; i <= Math.ceil(p.fps * 1.5) && i < range.end - range.start; i++) add(this.playAhead(i));
      }
      return [...out];
    }
    const out = new Set<Drawing>([this.live?.drawing ?? this.drawing]);
    const tween = p.layer.kind === 'drawings' && this.showsTween ? vectorTweenAt(p.layer, this.frame) : null;
    const nextPose = tween && p.drawings.get(tween.next);
    if (nextPose) out.add(nextPose);
    if (this.maskDrawing) out.add(this.maskDrawing);
    out.add(this.drawing);
    // notes show even with Others hidden
    for (const l of p.comp.layers) {
      if (l.kind !== 'drawings' || !l.notes || !l.visible) continue;
      const id = drawingAt(l.exposures, this.frame - l.start);
      const d = id ? p.drawings.get(id) : undefined;
      if (d) out.add(d);
    }
    // the rest of this stack shows even with Others hidden
    for (const m of this.alwaysShown) {
      const id = drawingAt(m.exposures, ((this.frame - m.start) % Math.max(1, totalFrames(m.exposures)) + Math.max(1, totalFrames(m.exposures))) % Math.max(1, totalFrames(m.exposures)));
      const d = id ? p.drawings.get(id) : undefined;
      if (d) out.add(d);
    }
    if (this.showLayers || this.boardAlpha > 0 || this.hasVisibleLessonGuide || p.comp.layers.some(l => l.kind === 'comp' && p.comps.get(l.comp)?.asset)) {
      for (const id of frameContent(p.comps, p.comp.id, this.frame).drawings) {
        const d = p.drawings.get(id);
        if (d) out.add(d);
      }
      // inside a group: the shot around it
      const ctx = p.comp.asset ? null : this.editor.context();
      if (ctx)
        for (const id of frameContent(p.comps, ctx.parent, ctx.frame).drawings) {
          const d = p.drawings.get(id);
          if (d) out.add(d);
        }
    }
    const o = this.onion;
    if (o.enabled) {
      const n = this.onionNeighbors();
      for (const nb of [...n.before, ...n.after]) for (const id of this.onionStack(nb.drawing)) out.add(p.drawing(id));
    }
    if (this.playing) {
      const ahead = Math.ceil(p.fps * 1.5);
      const range = this.playbackRange;
      for (let i = 1; i <= ahead && i < range.end - range.start; i++) {
        const lf = this.playAhead(i) - p.layer.start;
        const id = drawingAt(p.exposures, lf);
        if (id) out.add(p.drawing(id));
      }
    }
    return [...out];
  }

  /** Ghosts of the neighboring drawings: previous in blue, next in red, fading with distance. */
  /**
   * The drawings the onion skin shows. Keys only shows the key drawings; when none nearby is marked
   * as a key it shows the neighbours anyway, so the onion skin never goes blank without a reason.
   */
  private onionNeighbors(): ReturnType<typeof neighborDrawings> {
    const o = this.onion;
    const p = this.project;
    if (o.keysOnly) {
      const n = neighborDrawings(p.exposures, this.lf, o.before, o.after, (id) => p.drawing(id).role === 'key');
      if (n.before.length || n.after.length) return n;
    }
    return neighborDrawings(p.exposures, this.lf, o.before, o.after);
  }

  private drawOnion(g: CanvasRenderingContext2D): void {
    const o = this.onion;
    if ((!o.enabled && !this.blankPage) || this.playing || (this.scrubbing && !o.whileScrubbing)) return;
    const n = this.onionNeighbors();
    if (this.blankPage && !this.live) {
      // the blank page comes after the last drawing: it and the ones before it are all "before"
      const cur = this.drawing.id;
      n.before = [{ drawing: cur, distance: 1 }, ...n.before.map((b) => ({ ...b, distance: b.distance + 1 }))].slice(0, Math.max(1, o.before));
      n.after = [];
    }
    const ghosts: { d: Drawing; color: string | null; alpha: number }[] = [];
    const add = (list: typeof n.before, color: string) => {
      for (const nb of list) {
        // a painted frame ghosts every visible layer of the frame
        for (const id of this.onionStack(nb.drawing)) ghosts.push({ d: this.project.drawing(id), color: o.tint ? color : null, alpha: o.opacity * Math.pow(o.falloff, nb.distance - 1) });
      }
    };
    // Farther ghosts first so the nearest sits on top.
    add([...n.before].reverse(), o.beforeColor);
    add([...n.after].reverse(), o.afterColor);
    const sheet = this.onionCache.composite(ghosts);
    if (sheet) {
      g.globalAlpha = 1;
      g.drawImage(sheet, 0, 0);
    }
    if (o.enabled) this.drawTweenGhosts(g);
    g.globalAlpha = 1;
  }

  /**
   * Onion skin for vector tweens: the in-between of every frame of this pose's hold, faint, so the
   * spacing (and its ease) shows before playing. Only while editing nothing on the canvas.
   */
  private drawTweenGhosts(g: CanvasRenderingContext2D): void {
    const layer = this.project.isPlaceholder ? null : this.project.layer;
    if (!layer || layer.kind !== 'drawings' || !layer.tweenVectors || this.live || this.ve || this.xf) return;
    const at = locate(layer.exposures, this.lf);
    const cur = at && layer.exposures[at.index], next = at && layer.exposures[at.index + 1];
    if (!at || !cur || !next || cur.length < 2 || next.drawing === cur.drawing) return;
    const a = this.project.drawings.get(cur.drawing), b = this.project.drawings.get(next.drawing);
    if (!a || !b || b.parked || !a.vectors.length) return;
    const start = this.frame - at.offset, steps = Math.min(cur.length - 1, 24);
    g.globalAlpha = Math.min(0.35, this.onion.opacity * 0.6);
    for (let k = 1; k <= steps; k++) {
      const tw = vectorTweenAt(layer, start + Math.round((k * (cur.length - 1)) / steps));
      if (!tw || tw.t <= 0 || tw.t >= 1) continue;
      for (const v of tweenStrokes(a.vectors, b.vectors, tw.t)) drawVectorStroke(g, v, this.lengthOf(v));
    }
  }

  private drawPixelGrid(g: CanvasRenderingContext2D): void {
    const inv = this.view.matrix().inverse();
    const corners = [
      inv.transformPoint(new DOMPoint(0, 0)),
      inv.transformPoint(new DOMPoint(this.viewW, 0)),
      inv.transformPoint(new DOMPoint(0, this.viewH)),
      inv.transformPoint(new DOMPoint(this.viewW, this.viewH)),
    ];
    const x0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x))));
    const x1 = Math.min(this.docW, Math.ceil(Math.max(...corners.map((c) => c.x))));
    const y0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y))));
    const y1 = Math.min(this.docH, Math.ceil(Math.max(...corners.map((c) => c.y))));
    g.beginPath();
    for (let x = x0; x <= x1; x++) {
      g.moveTo(x, y0);
      g.lineTo(x, y1);
    }
    for (let y = y0; y <= y1; y++) {
      g.moveTo(x0, y);
      g.lineTo(x1, y);
    }
    g.lineWidth = 1 / this.view.zoom;
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.stroke();
  }
}

function loadJSON<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode); settings just won't persist.
  }
}

/** The pixels a mask covers, with their box (inclusive), or null when it covers none. */
function boxOf(mask: Uint8Array, w: number, h: number): Area | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  return x1 < 0 ? null : { mask, x0, y0, x1, y1 };
}

/** The corners of an area's box (its outline on screen when the mask itself is the selection). */
function boxPoints(a: { x0: number; y0: number; x1: number; y1: number }): [number, number][] {
  return [[a.x0, a.y0], [a.x1 + 1, a.y0], [a.x1 + 1, a.y1 + 1], [a.x0, a.y1 + 1]];
}

function penSample(e: PointerEvent): PenSample {
  return { type: e.pointerType, pressure: e.pressure, tiltX: e.tiltX || 0, tiltY: e.tiltY || 0, twist: e.twist || 0, buttons: e.buttons };
}

/**
 * What a stroke needs from a pointer event, kept after the event is gone (a stroke waiting for its
 * drawing's pixels replays these).
 */
function penSnapshot(e: PointerEvent): PointerEvent {
  const x = e as PointerEvent & { altitudeAngle?: number; azimuthAngle?: number };
  return {
    pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, button: e.button, buttons: e.buttons,
    clientX: e.clientX, clientY: e.clientY, pressure: e.pressure, tiltX: e.tiltX, tiltY: e.tiltY,
    altitudeAngle: x.altitudeAngle, azimuthAngle: x.azimuthAngle, altKey: e.altKey, shiftKey: e.shiftKey, timeStamp: e.timeStamp,
    getCoalescedEvents: () => [], getPredictedEvents: () => [],
  } as unknown as PointerEvent;
}
