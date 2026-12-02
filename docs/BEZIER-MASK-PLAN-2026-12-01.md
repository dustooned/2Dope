# Shape masks (Bezier masks) — plan, 2026-12-01

Status: approved 2026-12-01 with the proposed answers ("Shape mask"; Motion only for slice 1;
nothing shows outside the masks, effects included). **Slice 1 (§8) built 2026-12-01**, see
`HANDOFF.md`. **Slice 2 built 2026-12-01** (draw with the pen; add a point on the edge and delete a point, in every key). Slices 3–4 not started. Behaviour study of a desktop compositor's masks is kept outside this repo in
`../reference/2dope-research/research/effectcraft-masks-2026-12-01.md`.

## What it is for

A student cuts a layer with a clean, editable outline instead of painting a mask: a character
seen through a window, a wipe that grows across the shot, a vignette, a soft spotlight, a title
revealed by a moving shape. The outline is a few points with curve handles, it can be keyed over
time, and it stays sharp at any zoom or export size.

Working name on screen: **Shape mask** (the existing painted one stays **Layer mask**; the two can
be used together).

## 1. What 2Dope already has (and what a shape mask can reuse)

| Existing | Where | Reuse |
| --- | --- | --- |
| **Layer mask** — a drawing whose paint hides the layer on every frame; `l.mask` (drawing id), painted with Edit mask (`app.editingMask`, `maskDrawing`) | `core/comp.ts` LayerBase `mask`; `view/composite.ts` `drawLayer` (`destination-out` after paint and effects); `ui/layercards.ts` Edit mask switch | Same stage in `drawLayer` (the flattened page copy `sg`); same "flatten when masked" rule; same layer-card / Inspector entry points. Drawings layers only today. |
| **Clipping mask** — `l.clip`, the layer shows only where the layer below has paint | `view/composite.ts` clip groups (`clipGroups`, `clipm` canvas) | Independent; a shape mask cuts the member before it joins the group. |
| **Selections** — pixel masks (`spatialSelection.mask`, `selectionClip`, `vectorclip.ts`) | `app.ts`, `core/vectorstyle.ts`, `fill/fill.ts` `polygonMask` | Later: "Mask from selection" and "Selection from mask" (rasterise the path to a selection). Not the data model — selections are bitmaps. |
| **Vector point editing** — anchors, curve/straight points, `cubicSpan`, handles | `core/vecedit.ts`; point edit in `app.ts` (`pointEditing`, `ve`) | Hit-testing (`snapTarget`, `nearestStroke`), corner/smooth vocabulary and gestures students already know. Stroke records are sampled points, not Beziers, so the geometry itself is not shared. |
| **QuickShape** — recognised shapes and their handles | `core/quickshape.ts` (`Shape`, `shapeHandles`, `moveHandle`, `fitAs`) | "Hold to snap" can make a mask too: draw roughly, hold, get an ellipse / rectangle / polygon, converted to Bezier points (ellipse → 4 points, kappa 0.5523). Do not touch its current code while the hold-time setting work is in progress. |
| **Path nodes** — SVG path parse/write without flattening | `core/pathgeometry.ts` (`parsePath`, `writePath`, `pathPoints`) | Import an SVG path / imported `VectorShape` as a mask; export a mask to SVG `d`. |
| **Motion path editing** — on-canvas spatial handles for position keys | `compedit.ts` `pathEditing`, `view/overlay.ts` | Pattern for an on-canvas edit sub-mode in Motion with handles drawn in layer space through `worldMatrix`, Escape to leave, one commit per drag. |
| **Keys** — `Prop<T>` with `T = number | Vec2`, sides (linear / bezier / hold), spatial handles | `core/anim.ts` | Feather / expansion / opacity are plain `Prop<number>`. The path needs a new key value type (below). Easing UI (Linear, Ease in…) applies unchanged to path keys. |
| **Vector tween** — matches and resamples strokes between drawings | `core/vectortween.ts` | Not needed for masks: mask keys always share one point count (see §3), so interpolation is point by point. |
| **Blur** — `blurCanvas` / `blurPainted` (no `ctx.filter`, works in Safari) | `view/effects.ts` | Feather. |
| **Frame cache key** | `core/comp.ts` `describe` | Must include the mask's value at the frame, or cached frames go stale. |

Precomp layers (`kind: 'comp'`) have no mask today; a shape mask should work on both drawings and
comp layers (that is where students will want it in Motion: mask a group).

## 2. What the student does

**Motion (first).** Select a layer → **Add shape mask** (layer card menu, Inspector, QuickMenu) →
choose Rectangle, Ellipse or **Draw**. Rectangle/Ellipse appear fitted to the layer's art bounds.
Draw:

- tap = corner point; press-and-drag = smooth point (drag sets mirrored handles); tap the first
  point (or Done) to close. An open path is not allowed for a mask: Done closes it.
- Undo while drawing removes the last point (no history step until the mask is committed);
  Escape cancels the whole draft.

Edit (an on-canvas sub-mode like Edit motion path; points and handles drawn on top, sized for
touch: 44 px hit targets on coarse pointers, 24 px on fine):

- drag a point, drag a handle (mirrored on a smooth point; Alt / a second finger breaks it into a
  corner), drag inside the shape to move the whole mask, double-tap a point to switch corner ↔
  smooth, tap on an edge to add a point, a point's menu (or Delete) removes it (min 3 points).
- Box-select / several points: later slice.

Settings (Inspector "Shape masks" section, per mask, in order): Mode (Add · Subtract ·
Intersect), Invert, Feather (px), Grow/shrink (expansion, px), Opacity (%), Show outline, Remove.
Several masks per layer, applied top to bottom.

Animate: with Auto-key on (or the key button beside **Shape**), editing the outline at a frame
writes a path key; feather / expansion / opacity key like any number. Path keys show in the
Motion timeline under the layer like other properties and use the same easing menu.

**Draw / Animate.** Shape masks show (the composite already runs there through
`drawEditingLayer`), with the outline as a faint guide when the layer is active. Editing them
stays in Motion for the first slices; later, the same edit sub-mode can open from the layer card
in Draw. Painting on a masked layer paints normally; the mask only hides.

**Apple Pencil / touch.** Pencil taps and drags place points; a finger pans/zooms the view as
now, so the draft survives navigation. Handle dragging must not fight two-finger gestures: a
second finger during a handle drag means "corner" (break handles) only when the first touch is a
handle drag; otherwise it is a view gesture. Predicted pointer points stay preview-only.

## 3. Data model

Additive optional field on `LayerBase` (both drawings and comp layers):

```ts
/** Shape masks, applied top to bottom (core/shapemask.ts). Format 19. */
shapeMasks?: ShapeMask[];

interface ShapeMask {
  id: string;
  name: string;               // "Mask 1"
  mode: 'add' | 'subtract' | 'intersect';
  inverted: boolean;
  visible: boolean;           // off = ignored (like an eye), not deleted
  path: PathProp;             // keyed outline
  feather: Prop<number>;      // px, ≥ 0, centred on the edge
  expansion: Prop<number>;    // px, may be negative
  opacity: Prop<number>;      // 0..100
}

/** A closed Bezier outline in layer (page) pixels; handles relative to their point. */
interface MaskPath { points: Vec2[]; inH: Vec2[]; outH: Vec2[] }   // equal lengths, ≥ 3

/** Keys of outlines. Every key has the same point count (enforced on write). */
interface PathProp { keys: { f: number; v: MaskPath; in: Side; out: Side }[]; value: MaskPath }
```

- Layer space = the layer's own page coordinates (the same space as its drawings and the
  existing `l.mask`), so the mask follows position / scale / rotation / parent. Comp layers: the
  nested comp's page.
- `PathProp` reuses `Side` and the easing presets from `core/anim.ts`; interpolation is
  `progress(out, in, x)` then point-by-point lerp of points and handles. A pure module
  `core/shapemask.ts` holds: `pathAt(prop, f)`, `setPathKey`, `insertPoint(prop, seg, t)` (splits the
  segment at the same `t` in **every** key, de Casteljau, so shapes keep their form and counts stay
  equal), `deletePoint` (from every key), `toggleSmooth`, `ellipsePath`, `rectPath`,
  `fromQuickShape`, `offsetPath` (expansion), `toPath2D`/`toSvgD`, `readShapeMask` (defensive).
- Limits: at most 8 masks per layer, 256 points per mask, coordinates within ±1e6, finite numbers;
  validation rejects anything else (like `readVectorShape`).

**`.2dope` compatibility (`io/schema.ts`).** Bump `SCHEMA` to 19, but follow the existing
"additive: only files using it need N" rule: a project with no shape masks is still written as
18, so nothing changes for students who do not use the feature. A file that uses them is written
as 19; an older build refuses it with its existing "made by a newer version — update 2Dope"
message instead of silently dropping masks (silently dropping would change the picture). Reader:
validate per layer, drop a malformed mask with a load note rather than failing the project.
Update `docs/project-format.md`. Zip export / standalone archives need nothing extra (no assets).

## 4. Rendering

In `view/composite.ts` `drawLayer`, a layer with active shape masks is always flattened (like a
masked layer today), then:

1. Build the mask alpha once per layer and frame on a page-size scratch canvas (`fresh('smask'+depth)`,
   same `res`/`pad` transform as `sg`): start transparent if the first visible mask is Add, opaque
   if it is Subtract or Intersect; for each mask, draw its `Path2D` (after expansion) into its own
   scratch, feather it with `blurPainted` (radius ≈ feather / 2, centred on the edge), invert if
   set, scale by opacity, then combine: Add = `source-over`, Subtract = `destination-out`,
   Intersect = `destination-in`.
2. Apply it to the flattened copy with `destination-in`, **after** the drawing's paint and the
   existing Layer mask, and **before** the layer's opacity, blend mode, clipping group, echo and
   motion blur. That is the same stage as the Layer mask today.

Effects order: today the Layer mask cuts after effects. For the first slices the shape mask does
the same (one stage, one rule: nothing shows outside the shape). "Effects reach past the mask"
(mask first, then glow/shadow) is a later per-layer choice if students ask for it.

Never scale the canvas element; everything is drawn through the existing matrices. Fast path:
a layer with no shape masks takes exactly the current code. Cache the built mask alpha by
`mask signature + frame value` so a still mask on a playing layer costs one `destination-in`.
`core/comp.ts` `describe` adds the masks' values at the frame to the layer's key.

Draw view: `drawEditingLayer` already goes through `drawLayer`, so masks show while painting;
while the mask's own edit sub-mode is open, the outline and points draw in the overlay, not in
the composite.

## 5. Undo and saving

One `History` command per committed gesture: add mask, finish a drawn path, a point or handle
drag (live preview, commit on release), insert / delete point, corner ↔ smooth, each Inspector
change (a slider drag is one step, as elsewhere), remove mask, reorder. Keys written by Auto-key
are part of the same step. `notify` after apply, undo and redo so autosave runs. Labels, e.g.
"Move mask point", "Add shape mask".

## 6. Export, Blender, other outputs

- PNG / sequence / video export and thumbnails: automatic (they composite through `drawComp`).
- **Blender** (`io/blender.ts`): today a layer with a Layer mask is baked into its pictures and
  a note says so. Shape masks join the same rule (`l.shapeMasks?.length` → baked, note
  "its shape masks are rendered into its pictures"). A later option could write them as Blender
  mask datablocks, but that is not needed for students' renders.
- PSD export: bake (as for the Layer mask), or later a vector mask; check `io/psd.ts` when built.
- Copy/paste layer, duplicate layer, precompose: copy `shapeMasks` with fresh ids
  (`core/assetcopy.ts` / `transfer.ts` paths that copy layers).

## 7. Words, manual, tests

- `ui/manualtext.ts` section "Shape masks"; an `UPDATES` entry when the first slice ships.
- Unit tests for `core/shapemask.ts`: interpolation, insert on every key keeps each key's
  shape (sample points before/after), delete keeps counts equal, expansion offset, ellipse
  preset, validation limits, schema round trip (18 file unchanged; 19 written only when used;
  older-schema refusal path).
- Browser fixture `tests/shapemask.html`: add ellipse mask → pixels outside are clear; Subtract
  and Intersect stacks; feather leaves partial alpha at the edge; keyed path at the middle frame;
  undo/redo each gesture; cache key changes when a point moves; comp-layer mask.

## 8. First slice (recommended)

**"Motion: one or more Rectangle / Ellipse masks, editable points, keyed outline."**

1. `core/shapemask.ts` + tests (model, interpolation, insert/delete on all keys, presets, read).
2. `LayerBase.shapeMasks`, schema 19 written only when used, validation, format doc.
3. Rendering in `drawLayer` for drawings **and** comp layers, frame-key update, Blender bake note.
4. Motion: Add shape mask (Rectangle / Ellipse) from the Inspector; edit sub-mode with point and
   handle drags, move-whole-mask, double-tap corner ↔ smooth; Inspector: mode, invert, feather,
   expansion, opacity, remove; path key via Auto-key / key button. One undo step per gesture.
5. Manual, `UPDATES`, unit tests, `tests/shapemask.html`, full test + build + browser suite.

Not in the first slice: drawing a mask point by point with the pen (slice 2), add/delete points
on an edge (slice 2), editing from Draw (slice 3), QuickShape-to-mask and SVG import (slice 3),
mask ↔ selection (slice 4), multiple-point selection, variable feather, "effects past the mask".

Why this slice: it delivers the visible result students ask for (a soft animated window or wipe)
with the smallest new input surface; the renderer, format and keys built here are what the pen
slice needs, and the point count never changes in slice 1, so path keys are simple to verify.

## Open questions for the user

1. Name on screen: "Shape mask" (proposed) or "Vector mask"?
2. Should the first slice also be editable in Draw, or Motion only (proposed)?
3. Effects order: keep "nothing shows outside the shape" (proposed) or mask before effects?
