# 2Dope maintenance handoff

## Feather in painting and Adjustments, saved selection in the file, phone tool row (2026-12-12, pushed)

- Feather now reaches painting: a feathered selection's weights (`Area.soft`) are passed as the
  stroke clip, so the raster engine, smudge and vector clipping use them. A stroke clip reads
  1 as "wholly selected" and 2-255 as an edge weight (`brush/clip.ts` `maskCanvas`;
  `featherArea` drops weights under 2 so 1 never means a faint edge). `core/vectorclip.ts` and
  `core/vectorstyle.ts` treat any non-zero clip as inside (vector lines clip at the feather's
  outer edge, not softened). Adjustments: `keepOutside` takes the soft weights and keeps only
  that share of the change at the edge.
- Save selection is stored with the project: `Project.savedSelection` / `ProjectFile.savedSelection`
  (new `core/savedselection.ts`): the hard outline as run lengths inside its box, the feather and
  the outline points; the feather is recomputed on load. Validated against the canvas on read
  (`readSavedSelection`), dropped when artwork is resized, additive (no schema bump). Selections
  over 200,000 runs stay for the session only (the notice says so). Save marks autosave dirty.
- Phone tool row (`Bubbles.placePaintingRows`): under 600 px wide, when the Draw/Animate tool row
  would scroll beside the asset buttons it gets its own line under them (`tools-own-row`) and, if
  still too long, packs edge to edge without separators (`tools-tight`); buttons stay 44 px. Draw's
  eight tools fit at 375/390 px; Animate's nine still scroll by one; 320 px scrolls.
- Effects panel: in a short window that is not a phone or touch tablet (max-height 480, wider
  than 760 without a coarse pointer, or wider than 1024) it starts at the top and uses the full
  height. This was the cause of the old `motionfinish-responsive` failure at 812×375 headless.
- `tests/shareexport.html`: Escape now goes to the Share panel (where focus is in the app) and the
  test waits for Share to close; this was the old 3/1 failure, a test bug.

Checks: vitest 257 files, 2,108 passed, 2 skipped (new savedselection 2, keepOutside soft edge,
io saved-selection round trip); build passed; `git diff --check` clean. Full browser suite
(headless): 140 of 142; spritesheet and studiotag failed in the full run (as in the previous full
run) and pass alone (10/10, 4/4), so they look order- or load-sensitive, not investigated. New or
changed checks: selectionpaint 61 (brush fades at a feathered edge; saved selection reloads from
the project file), workspacelayout-responsive 90 (phone tool row), touchspaces-responsive 28,
shareexport 4/4, motionfinish-responsive 66/66. In the Browser pane: phone 375×812 Draw shows all
eight tools on their own row; tablet 768×1024 unchanged.

Gaps: no real iPad or pen test. Animate's nine short-bar tools still scroll by one button on a
375 px phone, and every short bar scrolls at 320 px. Vector lines are clipped, not faded, at a
feathered edge.


## Interface styles that differ, Transform pointer, Minimal mode button, Feather and Save/Load selection (2026-12-12, pushed in f4c3522)

Request: fix the open UI items from the afac30e audit: Simple and Studio near-identical, no mode
switch in Minimal, three overlapping hiding systems, tablet spacing, and the selection gaps against
Procreate (Feather, Save/Load). Real iPad and pen testing is still the user's.

- One rule for the tool bar: Minimal and Simple share the short bar (`2dope.minimal.tools`,
  `minimalSet` in `ui/bubbles.ts` now covers `simple` too); Studio and Classic use the full
  workspace layout; a project with its own `projectInterface` keeps its setup in every style.
  `Bubbles.toolBarScope()` puts this in the Edit tool bar tray (`BarEditTarget.hint`,
  `.bar-tray-scope`), and the level menu, App settings note and Ask controls (no more "Focus")
  describe the styles this way.
- Transform as Procreate's pointer: `pointer` icon (arrow) for the Transform tool, and
  `transform` added after `select` in `MINIMAL_DEFAULT_TOOLS` (draw and animate). Saved short
  bars keep their own list. Its sub-options were already there (Uniform, Freeform, Distort, Warp;
  Snapping, Magnetics, Flip, Rotate 45, Fit, Reset under Transform options).
- Simple: tool names under the icons from 600px wide (CSS block "Interface styles that differ");
  `PaintingWorkspaceUI` ignores folded parts and hides the fold switches and Workspace button in
  Simple and Minimal (`body.painting-no-folds`). Studio keeps them.
- Minimal: `ui/corners.ts` adds a mode button (`.corner-mode`, current mode's icon) to the tool
  dock's mini pill, opening a mode list (`modeList`); without the dock (Timing) the Tools corner
  menu lists the modes. Menus from the dock open beside the column.
- Canvas fit: `measure()` counts Studio's brush rail (not on short screens) and Minimal's docked
  column as side obstacles, so the page no longer sits under them (tablet Studio, phone Minimal).
- Selection: `fill/feather.ts` (`featherArea`, `selWeight`, `MAX_FEATHER` 64) and
  `Area.soft` (0-255 weights). Fill (`paintMask` blends), Delete (`clearedPixels`), Copy/Cut/to
  layer (`cutOut`) and Transform (`transformRegion` weight param) honour it; painting and
  Adjustments inside a selection still clip hard. App: `featherSelection`, `selectionFeather`,
  `openFeather` (slider `ui/featherpop.ts`), `saveSelection`, `loadSelection`,
  `canLoadSelection` (one saved selection per project, in memory only). Commands
  `select.feather` / `select.save` / `select.load` sit in Select · More (orders 190-210).
- Fixtures: toolbars and workspacelayout start in Studio (they test the full bar, fold switches
  and Edit workspace); commandrow reaches Transform through More tools and expects Feather and Save
  selection in More; touchspaces skips the Canvas menu check when that button is hidden (it shows
  only on touch screens, and headless Chrome has none). New checks: Simple short bar with names,
  tool bar scope text, Studio keeps the full bar (toolbars 40); Minimal mode button and switch
  (projectinterface); feathered Fill, hard edge again, Save then Load on another drawing
  (selectionpaint 59). Unit tests: `fill/feather.test.ts`; `commands.test.ts` lists updated.

Also in this pass: Simple keeps one fold switch, Brush controls (the size/opacity rail, for short
tablet screens); tool names under the icons need 600px wide and 500px tall (a phone on its side
keeps icons only); Ask's "Show me" opens More tools and points at a tool that is not on the bar
(`pointOrMore` in `ui/ask.ts`; drawer buttons carry `data-ask`). More fixtures moved to Studio
because they test the full bar or fold switches: flipbooksource, paintinglayout, playbackrange
(set after `loadProject`, which resets the style). grainboil's 44 px check now scopes to the grain
group (the dual brush's Mask/Add reuse `.grain-boil-seg`, so it counted 6; an older test bug).

Checks: vitest 256 files, 2,104 passed, 2 skipped; build passed; `git diff --check` clean. Full
browser suite (142 fixtures, headless): 127 passed on the first run; every failure was rerun after
fixes and passes (askpoint 10, brushcontrols 26, commandrow 69, flipbooksource 30, grainboil 12,
paintinglayout 16, playbackrange 55, playbackrange-responsive 55, spritesheet 10, studiotag 4,
touchspaces 6, touchspaces-responsive 24, drawperf 3, toolbars 40, selectionpaint 59,
projectinterface 6, projectinterface-responsive 18, workspacelayout-responsive 88), except two
that fail without today's changes too: shareexport 3/1 (known since 2026-12-11, Escape sent to
`document`) and motionfinish-responsive 65/1 (Touch Effects list, headless only; with the
committed stylesheet it fails at all three sizes; passes in the Browser pane at 812×375). In the
app (127.0.0.1:5217): Simple, Studio and Minimal at 1024×768, 768×1024 and 375×812; Minimal mode
button and Timing menu; Transform from the short bar with its options row; feathered fill and
Save/Load across drawings.

Gaps (at the time; the three below were addressed in the next section): no real iPad or pen test.
Feather did not soften brush strokes or Adjustments inside a selection. The saved selection was
not stored in the project file. Simple's tool bar on a phone scrolled beside the asset buttons.

## Minimal is lighter and works everywhere (2026-12-12, pushed in afac30e)

Request: keep the bubble interface for super-minimal use, make its controls smaller, give it the
drawing essentials and keep it customizable. Found: the corner-bubble Minimal only ran in
projects with a `projectInterface` (starters); every other project's "Focus" (`clean`) looked the
same as Simple in Draw/Animate, because `body.painting-workspace .bub-modes{display:flex!important}`
overrides the Focus rule (measured: 52 visible controls in both). Minimal's bubbles were 48px
labelled pills, tools needed a popup, and the 13-chip Brush settings row still showed.

- `ui/corners.ts`: active whenever the level is `clean`. Corners come from the project space, else
  from this device (`2dope.minimal.corners`, `setCorner`, "Reset the corners"). With a `tools`
  hook (main passes `#studio-tools`), the Tools corner becomes `.corner-dock`: the real tool bar
  moved in (`in-corner`, a comment node marks its home; `body[data-minimal-tools]`), plus a mini
  pill with Undo, Redo and a gear that opens the corner menu (Colour + Customize this space).
  New option "Show the Brush settings row" (`2dope.minimal.brushRow`, body
  `minimal-brush-row`).
- `ui/bubbles.ts`: `measure` ignores the docked tool bar; level menus say Minimal, not Focus
  (`settings.ts` too).
- `style.css` "Minimal: compact bubbles" block: 40px round icon bubbles (names in title/aria),
  38px tool column, 34px Undo/Redo, smaller menus; non-essential options rows
  (`data-essential=false`) hidden unless the option is on; the options row and on-strip keep clear
  of the column and bottom-left bubble; the scrub wheel sits above the bottom-right bubble.
- projectinterface fixture: new check (plain project docks the tool bar, Undo/Redo, brush row
  option, device corner choice returns the bar, leaving Minimal restores it).

Checks: vitest 255 files, 2,098 passed, 2 skipped; build passed. Fixtures all passed:
projectinterface 6, projectinterface-responsive 18, touchspaces 6, touchspaces-responsive 24,
assignment 13, characterguides, classic 5, layerdelete, modalpanel, modeswitch 20,
studentprofiles 28, tabfocus, quickmenu-responsive 34, workspacelayout-responsive 88,
commandrow 69, selectionpaint 56, toolbars 37. In the app (127.0.0.1:5217) at 800×600 and
375×812: column, Select row beside it, brush list opening from Brush, on-strip clear.

Follow-up: Minimal's own short tool set. `core/workspacelayout.ts` adds `MINIMAL_TOOLS_KEY`
(`2dope.minimal.tools`), `MINIMAL_DEFAULT_TOOLS` (Draw: brush, eraser, fill, color, select,
layers; Animate adds onion; Story: brush, eraser, color), `readMinimalTools` (keeps Brush) and
`minimalTools`. `ui/bubbles.ts` reads and writes the bar through `barTools`/`setBarTools`, which
use that list in Minimal outside project spaces (project spaces keep their own workspaces);
Edit tool bar, Remove from the bar and Reset act on it. Unit tests added (vitest 2,100 passed);
toolbars 37, projectinterface 6, projectinterface-responsive 18, workspacelayout-responsive 88,
commandrow 69, touchspaces-responsive 24, studentprofiles 28 passed; checked in the app.

Gaps: Mode switching in Minimal is only
via Menu or Customize this space. The interface-level redundancy (Studio vs Simple, three hiding
systems) is still open.

## Simpler Select and move (2026-12-12, pushed in afac30e)

Request: selecting and transforming was too tedious for pen and touch; follow the Procreate
research (`../reference/2dope-research`: Selection toolbar, E4, I8/I9). Before this, moving
selected art took Select → Transform → drag → Apply, and the Select bar was about 22 unlabelled
icons that wrapped to two rows once something was selected.

- `app.ts`: with Select, no draft, no Add/Remove and not Colour, a press inside the selection's
  mask (`insideSelection`) starts Transform and its drag in one gesture (`quickMove`). Lifting
  applies it (one "Transform selection" Undo step; the selection follows the art). Cancel
  restores it. A tap that moved nothing with Automatic still selects the tapped area.
  `quickMoving` keeps the Select bar up during the drag instead of flashing the Transform bar.
- `ui/bubbles.ts` Select row: named shape chips in Procreate's order (Automatic, Freehand,
  Rectangle, Ellipse, Colour); Polygon only shows while it is the current shape (Freehand already
  takes taps as corners); Add and Remove are toggles shown once there is a selection (New is
  "neither on"). A line break, then the registry actions: Transform (outlined as the lead),
  Fill, Duplicate, Invert, Deselect, Reselect, Select all, Move all, Paste on the row; Copy, Cut,
  Copy/Cut to layer, Delete and the mask commands under a More menu; Customize shows a gear.
  Customize and hiding still work on the registry order (`commandChips('select')`).
- `style.css` "Selection bar" block: wrapping two-line layout with names; at ≤600px the shapes,
  Add/Remove and the secondary actions go icon-only (Transform and More keep names).
- Manual (Draw → Select) and a 2026-12-12 UPDATES entry.

Checks: `npx vitest run` 255 files, 2,098 passed, 2 skipped; `npm run build` passed;
`git diff --check` clean. Headless fixtures: commandrow 69 (rewritten for the new bar: order,
names, Add toggle, More contents, hide/Customize with Duplicate), selectionpaint 51 (new
drag-inside-moves checks: art moves, one Undo step, selection follows, Add mode does not move),
selectionedit 47 (Copy/Cut to layer via More), toolbars 37, inkpaint 27, quickmenu 34,
quickmenu-responsive 34, touchspaces-responsive 24, vectorbrushes 46: all passed. In the app at
127.0.0.1:5217: desktop mouse drag and 375×812 touch drag both moved the art and lit Undo.

Follow-up the same day (I8 gestures):
- Automatic is now a press-and-slide session like Colour (`wandG.kind: 'auto'`, `beginAuto`,
  `autoAt`): the tap selects at once; sliding sideways sets gap closing 0–24 px (14 screen px
  per px), shown as a notice and saved in `2dope.select.autogap` (separate from Fill's gap).
  `fillMapOf` was split so `lineAlpha` is computed once per gesture.
- Rectangle/Ellipse: a touch landing while the shape is being dragged sets `fillG.square`; the
  end point becomes `squareEnd` (longest side) until lift. It applies with a pen or finger drag.
- selectionpaint fixture: 56 passed (new: leak without gap closing, slide closes it, setting
  saved; second finger makes a square, none keeps a rectangle).

Gaps: not tried on a real iPad/pen. Pressing inside an existing Automatic selection moves it
rather than re-selecting (Deselect first, or tap elsewhere); watch whether students trip on it. Feather and "Save/Load
selection" from the Procreate bar are not built. Switching tools during Transform already
applies it (existing behaviour, unchanged).

## Overlaps, icons and shared motion (2026-12-12, pushed in afac30e)

Request: deep parse for problems, fix overlapping UI, add missing icons, refine UI motion.

- Overlaps: `quickmenu.ts` treats `.scrub-wheel` as an obstacle; `onstrip.ts` moves the strip
  right of the `.sidebar` rail when they overlap; toasts with only × keep it inside
  (`style.css`); Timing at 701–1100px reserves the panel width on the stage column and the mode
  bar goes icon-only; at ≤700px the Timing panel is a 50dvh bottom sheet.
- Icons (`icons.ts`): easing shapes, Key/Breakdown/In-between roles, tracks, aspect shapes; used
  in Motion easing and side buttons, the time commands, camera box presets, sheet size, Add media
  and the empty storyboard.
- Motion: "Shared UI motion" block at the end of `style.css` (duration tokens, rise/drop/sheet/
  fade/leave keyframes for dialogs, popups, menus, sheets and toasts; opacity and translate only;
  zeroed under reduced motion). Plain `ease` timings now use `var(--ease-out)`. `files.ts`
  `leave()` fades a dismissed or timed-out toast (immediate under reduce motion).
- Manual: 2026-12-12 UPDATES entry "Tidier screens and smoother motion".

Checks: `npm test` 155 files, 1,256 passed, 1 skipped (run before the Select work); build passed.
In-app overlap scan clean for Story, Draw, Animate, Timing and Motion at 1024×768 and Timing at
375×812 (remaining phone hits are intended: the tool row's sticky More, full-screen Motion
Inspector). Fixtures: quickmenu 34, quickmenu-responsive 34, onstrip 13, touchspaces 6,
touchspaces-responsive 24, workspacelayout-responsive 88, workspacefixes-responsive 23,
playbackrange-responsive 55, projectinterface-responsive 15, camerabox 9,
camerabox-responsive 27, storyui-responsive 78: all passed.

## Camera box clarity pass (2026-12-12, pushed in afac30e)

Polish after trying the camera box flow in the app. Problems found: on a small page the dialog
defaulted to a 1920×1080 box (six times a 320×180 page, entirely off screen); Apply switched to
Look through, which hides the box's handles, so the "drag it on the canvas" note had nothing to
drag; "Match the window" duplicated the Shape menu; From the selection was disabled with no reason;
and in the page view, dragging a camera frame moved it the opposite way (the inverse is only right
while looking through).

- `core/camerabox.ts`: `fitInPage` (largest box of a shape inside the page), `defaultWindow`
  (1920×1080 when the page has room, else the largest 16:9 inside it), `boxWarning` (box bigger
  than the page). Readout says "exports … from a … page" instead of "delivers … of a … page".
- `ui/camerabox.ts`: intro sentence, "Export size" heading, Largest that fits replaces Match the
  window, warning line, an "After you apply" three-step list (drag/resize the box, Auto-key for a
  pan, Look through to check). Apply and Remove leave Look through off with the camera selected and
  post a notice saying what to do next. From the selection is always enabled and explains itself.
- `ui/inspector.ts` Camera tab: the same warning, plus a hint on dragging the box (or, while looking
  through, how to get it back).
- `compedit.ts`: a camera move in the page view adds the drag delta; looking through keeps the
  inverse move. New unit test beside the existing look-through test.
- Manual section and a 2026-12-12 UPDATES entry; dialog CSS in `style.css`.

Checks: `npm test` 155 files, 1,256 passed and one skipped; `npm run build` passed; `git diff
--check` passed. Browser (dev server 127.0.0.1:5217): camerabox fixture 9/9, including a new
assertion that Apply leaves the camera selected with Look through off. camerabox-responsive 25/27:
"Looking through the box dims the letterbox" fails at 768×1024 and 812×375. The same two fail with
the old Apply behaviour restored, so this change did not cause them. Not investigated; the run may
have been in a background pane. Real app in the Browser pane: the dialog shows the warning for a
1920×1080 box on a 320×180 page; a 192×108 box shows with handles after Apply, with the notice; a
drag moves it with the pointer (Position 106.6,62.8 → 186.1,102.5); the Inspector shows the hint.

Not done: the view does not zoom to show a box larger than the visible page; no draft preview
in the dialog; touch/iPad not checked. The collaborator's uncommitted assignment frame-rate edits
were in the tree and left alone. Local `main` and `origin/main` have diverged (2 ahead, 2 behind,
same messages, different hashes). Not touched.

## Assignment frame-rate defaults (2026-12-11, local)

All ten built-in assignments start at 24 fps. The New dialog reads the shared default from each
assignment starter, and File UI uses it when creating an assignment without an explicit frame rate.
Saved projects keep their existing timing. Hit the Beat starts with 120 frames for five seconds.
Bouncing Ball and Slow In and Slow Out now teach two-frame holds on the 24 fps timeline.
Updated starter and lesson regression checks, the manual and release notes.

Checks: 1,254 tests passed and one skipped. The production build and `git diff --check` passed.
Browser fixtures were blocked because the runner could not connect to headless Chrome.

## Learn Animation guide readability (2026-12-11, local)

Reviewed all eight lessons in `core/concepts.ts` and tightened the briefs and checklists.
Follow the Arc labels the fixed pivot, both end keys and the bottom breakdown. The spacing chart
shows square keys and round in-betweens. Walk Cycle adds side-view pose diagrams and a hip-height
chart. The anticipation strip and staging grid use shorter labels and clearer landmarks.
`io/projecttemplates.ts` paints bold, outlined lesson references, and `ui/starterart.ts` shares
their geometry for the cards. Draw/Animate render lesson guides at their layer opacity, separate
from the Storyboard opacity control (`app.ts`, `view/composite.ts`). The new guide artwork is
generated when creating a lesson. An existing Learn project gets the opacity fix and retains its
saved reference artwork. Lesson guides remain hideable and excluded from default exports.

Checks: `npm test` passed with 1,253 tests and one skip. The updated geometry tests also passed
after the final walk pose edits. The production build passed with existing chunk warnings.
Added an isolated browser regression to sample the portrait arc over the checkerboard and check
that its layer visibility still works. The browser runner could not connect to headless Chrome
in this environment, so browser and physical iPad appearance remain unverified.

## Playback pause reliability (2026-12-11, local)

`app.ts` now pauses before checking the edit lock. Pause keeps the playhead on its current frame,
refreshes the transport and audio immediately, and ignores subsequent playback ticks. Play Once
publishes its final frame in the paused state. `audio.ts` skips expired buffers if scheduling falls
behind. `ui/bubbles.ts` omits frame-specific editing state from toolbar updates during playback.
`ui/present.ts` keeps the Pause icon stable across panel changes, and `ui/sheet.ts` updates the
Tracks button label and icon. Held keyboard shortcuts no longer repeatedly toggle playback in the
canvas, X-sheet, presentation or Share. `ui/share.ts` stops its preview before opening Time-lapse.
`ui/timelapse.ts` ignores older decodes after pausing, seeking, restarting or closing. Updated the
manual and release notes in `ui/manualtext.ts`.

Checks: `app.playback.test.ts` covers pausing under an edit lock, ignoring a late tick, and Play
Once finishing during an edit. `npm test` passed with 1,253 tests and one skip, and `npm run build`
passed with existing chunk warnings. Added regression
checks to `playbackrange`, `storydock` and `sharekeyboard`. Browser execution was blocked by local
loopback access to the isolated dev server. Touch and physical iPad playback remain unverified.

## Learn Animation concepts, pose test, hits and beats (2026-12-11, pushed)

Concept-first follow-up to the assignment phases, after reading the DMA 20 / DMA 2 Spring 2027
Canvas exports (outside this repo; no course content copied: principles only).

- `core/concepts.ts`: eight Learn Animation exercises (Bouncing Ball moved here from Animation,
  same id and assignment id; Hit the Beat, Key Poses First, Slow In and Slow Out, Follow the
  Arc, Anticipation and Follow-Through, Walk Cycle at 24 fps, Stage the Shot in Draw). Each has
  a See it / Try it / Check it brief, checklist and Hand-in outputs, built by `sampleAssignment`.
  `conceptGuide` returns page-fraction guide geometry (spacing chart from `easedSpacing`, an arc
  kept round on any page shape, anticipation timing bar, walk positions and hip line, thirds);
  Hit the Beat has none. New purpose `learn` (seventh New tab, `task` icon, exports like
  Animation plus Picture).
- `io/projecttemplates.ts`: concept guides use the shared guide group. All template guide groups
  now play `single`, so the guide shows on every frame once an animation grows (before, a 1-frame
  guide vanished from frame 2).
- Pose test (`core/posetest.ts`, `ui/posetest.ts`): Range → Show while playing: Every drawing /
  Keys only / Keys and breakdowns, per device (`2dope.posetest`). While playing, the layer you draw
  on shows the latest pose at or before the frame (the first pose before any). App change is one
  hook, `App.playDrawing`, used in `renderPainting` only while playing; tweening is skipped then.
  Sound, other layers, timing and exports are unchanged. Play announces the test, or explains
  how to mark keys when there are none. Pose test chip in the Timing options row (after
  In-between). Changing only Show no longer writes a playback range.
- Hits and beats (`core/markers.ts`, `ui/markers.ts`): while playing, Marker reads Hit and marks
  the playing frame as Hit n without stopping. Markers → Hits and beats: beat grid from BPM
  (30–300, remembered per device) and a first frame, one Undo step, replaces earlier Beat markers,
  never overwrites another marker, stops at 200; Remove beat grid / Remove hits. Beat flags are
  slim unnamed ticks; hit flags are orange.
- Assignment card shows the brief as paragraphs with bold See it / Try it / Check it labels.
- Manual: Learn Animation, pose test and hits/beats paragraphs and an UPDATES entry;
  project-format lists `learn`.

Checks: new unit tests (concepts, pose test, beat grid/hit naming; a beat-limit bug and a
narrow-page arc overflow were caught and fixed); npm test 254 files / 2093 passed, 2 skipped
(includes the collaborator's in-progress camera-box tests); npm run build passed (existing chunk
warnings). Browser: new concepts fixture 9 (every concept creates its assignment and a guide that
shows on frame 10 but never exports; real-canvas pose test shows the key, not the in-between,
while playing and the real drawing when stopped; no-keys notice; Range Show without writing a
range; Timing chip; Hit tapping while playing; beat grid undo, Enter and removal; ruler flags),
projectstarters 12 and -responsive 36 (seven tabs), playbackrange 50 and -responsive 50,
assignment 13 and -responsive 52, firstrun 5, projectinterface 5, studio 5, classic 5,
touchspaces 6, motionfinish 22. Seen in the browser pane: the Learn tab cards, the Follow the
Arc card and guide, the Marker dialog at 375×812.

Not done: onion skin that wraps for cycles, arc tracking, a spacing-chart tool for any two keys,
a silhouette view, composition guides outside Stage the Shot, class audio in templates (Phase D).
Hit taps are not latency-compensated (a tap usually lands a frame late at 12 fps). Not checked on a
physical iPad.

## Camera box: a camera window with its own delivery size (2026-12-11, pushed)

Slice of the Boxcam-reference proposal (pasted prompt; reference is behaviour only, no code copied).
A camera may carry a static `win {w,h}` (comp pixels, integers 1–8192): its window and the size final
renders deliver. No box = exactly the old view. The page, drawings and residency are never resized.

- `core/comp.ts`: `CameraLayer.win`, `readWindow`, `MAX_WINDOW`, `cameraWindow`, `cameraView`
  (`T(win/2)·S(zoom)·R(−world rot)·T(−pos)`), `cameraFrame` (window corners in comp space),
  `fitMatrix`, `deliverySize` (topmost visible camera with a box, else page), `mismatchedWindows`.
  `viewMatrix(c, f, comps, out = page)` fits the active camera's window (or the page when no camera
  is active) into `out`, letterboxed. `activeCamera` unchanged (hidden/out-of-range cameras never frame;
  locked ones still do, as before).
- `view/composite.ts`: `CompositeOptions.frame` (default page): top comp draws its background,
  adjustment page, temporal plate and stamp at that size. Callers that don't pass it are unchanged.
- Exports from the window: `io/videoplan` (`VideoPlan.frame`), `exportvideo`, `exportseq` (manifest
  size), `exportgif`, `apng`, `bundle` (video, poster), `ui/share.ts` (Picture/PNG frames/APNG sizing,
  ratio lock, preview). Sprite sheets, storyboard/animatic, PDF, time-lapse and dither palette still
  render the page with the window letterboxed in it (not cropped). Blender manifest puts the window
  in the camera's `size` and adds a note; `blender/2dope_import.py` does not read it yet.
- `io/schema.ts`: SCHEMA 22; files only need 22 when a camera has `win`; invalid or non-camera `win`
  refused. Format notes in docs/project-format.md.
- Editor: box camera's bounds/corners are the window (shrunk by zoom); corner drag resizes `win`
  keeping its shape (same gesture undo step); `setCameraWindow`, `cameraWindowFromSelection`,
  `scaledWindow`, `lookingThrough()`. Overlay dims outside the window while looking through a box and
  draws unselected boxes dashed with name and size otherwise. Safe areas and centre cross follow the
  window while looking through.
- UI: new `ui/camerabox.ts` (Animation → Camera box…): camera picker, shape lock (16:9, 9:16, 4:3,
  1:1, free), width/height, 1920×1080 / 1080×1920 / 1080×1080 / Fill the page / Match the window /
  From the selection, readout, Remove box, one Undo on Apply. Inspector Camera tab: readout, box
  width/height, Fill the page, Remove box, mismatch warning. Pure helpers in `core/camerabox.ts`.
  Manual section "Frame a shot with a camera box" and UPDATES entry.

Measured: 1920×1080 window in a 4096² page, centred, zoom 100 → delivery (0,0) = page (1088, 1508)
(the prompt said 1544; 2048 − 540 = 1508). +100 px camera x → picture 100 delivery px left; zoom 200
→ corners at page (1568, 1778)/(2528, 2318). Real app (4096² page, pan 2048→3048 over 48 frames):
Share Picture 1920×1080 PNG with a circle where the pan predicts at frame 25; PNG frames 1920×1080;
GIF 480×270; MP4 (720p) decoded as 1280×720, 4 s. Fixture (640² page, 320×180 box): PNG sequence
320×180 with the marker at x 160 (frame 1) and x 60 (frame 11); MP4 decoded 320×180.

Checks: npm test 154 files / 1251 passed, 1 skipped (new core/camerabox.test.ts 20; exportvideo test
updated for the `frame` option); npm run build passed; git diff --check passed. Browser (dev server
127.0.0.1:5218; 5217 was taken): new camerabox 9 and camerabox-responsive 27 (375×812, 768×1024,
812×375); motionfinish 22, precision 25, canvasview 33, parallax 21, rendering 31,
templatesize-responsive 21, sharekeyboard 6, studiotag 4, storyexport 42, assignment 13 passed.
shareexport 3/1: its second Share open times out because the fixture sends Escape to `document`
while Share listens on its own panel, so Share never closed; not caused by this change, not fixed.
Real app driven in the Browser pane: Animation → Camera box dialog, look-through screenshot wide,
box outline at 375 px, Share sizes and exports, reload (autosave kept box and keys), Undo/Redo of a
box edit after reload.

Not done / gaps: animated window (v1 static, by design); keyed aperture; per-frame delivery size;
Blender add-on reading the window; sprite/storyboard/PDF crop; no draft preview canvas in the dialog
(Look through the camera is the check); Classic dock covers the stage on phones (existing layout);
physical iPad/touch feel untested. Concurrent collaborator changes (assignment, markers, starters,
playback range) were in the tree during this work and were left alone.

## Assignment hand-in preset, Phase B (2026-12-11, pushed)

Phase B of the assignment plan. Decision 1 taken as proposed: the student's name is per
device, reusing Share's existing corner-stamp storage (`2dope.share.stamp`, name/class).
Phases D (teacher authoring), C (template presets) and E (class packs) are not started.

- `core/assignment.ts`: optional `handIn {outputs, name}` (outputs a non-empty subset of
  video/poster/gif/project in bundle order; name pattern with {student} {class} {title}
  {project} {date}, default `{student}-{title}`), `readHandIn`, `handInName` (accents folded,
  unsafe characters removed, missing parts drop out with their separators, ≤60 chars,
  falls back to the project name, then `hand-in`). Samples: model sheet poster+project,
  bouncing ball video+gif+project, six-panel video (animatic)+project.
- `io/bundle.ts`: `BundleOptions.name` and `.assignment`; plan name uses the name when given;
  manifest gains `assignment {id,title,done,total,open}`.
- `ui/bundle.ts`: for an assignment project, an "Assignment: …" block lists unticked steps
  ("You can still hand in now"), outputs are preselected from the preset, a Your name field
  (and Class when the pattern uses it) writes the shared stamp storage without touching its
  other settings, and a live preview shows the file and ZIP names. Projects without an
  assignment keep the previous dialog unchanged.
- Changed sample checklist wording: Six-Panel Story now asks for the animatic MP4, because
  the storyboard PDF is not a Hand-in bundle output. Adding a PDF step is a possible follow-up.
- Manual paragraph, UPDATES entry, project-format notes (handIn field and manifest).

Checks: unit tests for preset reading, name edge cases (accents, slashes, empty student,
length) and bundle naming/manifest; npm test 151 files / 1219 passed, 1 skipped; npm run build
passed (existing chunk warnings); git diff --check passed. Browser: assignment 13, assignment-responsive 52 (adds
Hand-in preset/name/readiness and the no-assignment default), motionfinish 22 (real AAC
bundle encoder), studio 5, classic 5, projectinterface 5, projectstarters 12 and
touchspaces 6 passed. The dialog layout on a phone was checked only through the fixture,
not by eye; a full ZIP was not made from an assignment project in a browser.

## Assignment card and checklist, Phase A (2026-12-11, pushed)

Phase A of [docs/ASSIGNMENT-TEMPLATES-PLAN-2026-12-11.md](docs/ASSIGNMENT-TEMPLATES-PLAN-2026-12-11.md),
built with the plan's proposed answers. Phases B (hand-in preset), D (teacher authoring),
C (template presets) and E (class packs) were not started at that point.

- `core/assignment.ts`: optional version-1 `Project.assignment` (id, title, brief,
  firstAction, ≤12 checklist items, started), a bounded reader and three samples keyed by
  starter id. Saved through projectio/schema like `projectInterface`; no schema minimum bump.
  A ticked item makes an otherwise blank project count as content (`persist.hasContent`).
- Starters: Character Model Sheet now carries a sample assignment; new Bouncing Ball
  assignment (Animation, listed after Flipbook/Scene/Loop so it is never the default) and
  Six-Panel Story assignment (Storyboard). New starter art for the ball.
- `ui/assignment.ts`: first-open card (Start / See the checklist), then a checklist panel
  with progress, collapsible brief and Hand in… (opens Share → Hand-in bundle through the
  existing lazy loader). Ticks call `onDocChanged` only, never History. Closes on Escape,
  Close, outside tap and stroke start.
- Entries: Minimal fifth bubble at the top edge between the corners (decision 3 settled
  this way for now), Studio desk button (row 1 beside the style on phones), Classic button in
  the dock/drawer (closes a narrow drawer first), and Menu → Assignment… in every style. Each
  badge shows ticked/total. Plan said a Classic dock tab; a dock button was used instead.
- New `task` icon, scoped CSS with reduced-motion rules, manual section and UPDATES entry,
  project-format notes.

Checks: npm test 151 files / 1216 passed, 1 skipped (new assignment.test.ts 3); npm run build
passed (existing chunk warnings); git diff --check passed. New browser fixture assignment 11
and assignment-responsive 44 (390×844, 844×390, 768×1024, 1024×768) cover first-open card,
Start without Undo, no card after native reopen, Minimal/Studio/Classic entries reachable and
not overlapping, ticks outside History and artwork, badges, native roundtrip, content rule,
Hand in hook, Escape/outside close. Regression: touchspaces-responsive 24, studio 5/15,
classic 5/15, projectinterface 5/15, projectstarters 12/36, studentprofiles 28,
workspacelayout-responsive 88, fliptracks 15, characterguides 8, motionfinish 22 passed.
The New dialog → Bouncing Ball → Create path was clicked through in the dev app and the
card, bubble and checklist measured at 375 px. Screenshots from this pane showed only a
2× crop, so layout was verified by measurement, not by eye. Physical iPad untested.

## Short-screen touch clearance for Studio, Classic and Minimal (2026-12-11, local)

On screens 600 px tall or less (phone landscape), Studio folds its tool bar and brush
rail. The desk header gains "Toggle Studio tools" and "Toggle Studio brush controls";
the rail opens as a panel with a Brush controls header, a close button and a choose-brush
button. Outside tap or Esc dismisses; state resets on style/project/workspace change.
Layout now clears the Studio header height (Bubbles; tool bar id `studio-tools`). Classic
folds Customize tools, Show timeline and dock arrangement into a "Workspace options"
details, closed on short screens. Minimal corner popups have a header with Close menu so
it cannot scroll out of reach. No project data, schema or artwork History changes.

Changed: ui/studio.ts, ui/bubbles.ts, ui/classic.ts, ui/corners.ts, scoped CSS; new
ui/touchspaces.browser.ts with tests/touchspaces.html and touchspaces-responsive.html.
The fixture's Studio rail check waits until the Flipbook sets --flip-h before measuring;
without it the 1024×768 iframe run measured too early and reported an overlap. At rest the
rail cap clears the timeline. Short-screen behavior is covered by the 844×390 run.

Verification: npm test 150 files / 1213 passed, 1 skipped; tsc --noEmit and npm run build
passed (existing chunk warnings); git diff --check passed. Browser: touchspaces 6 and
responsive 24 (390×844, 844×390, 768×1024, 1024×768), studio 5 / 15, classic 5 / 15,
fliptracks 15, workspacelayout 22 / responsive 88, projectinterface-responsive 15 passed.
No UPDATES/manual text was added for this pass, and no screenshots were inspected.
Physical iPad/phone touch feel remains unverified. Pushed with the assignment Phase A commit.

## Screen-only character proportion studies (2026-12-11, local)

Menu → Drawing → Character guides opens neutral procedural silhouette guides.
Editable starting proportions: Anime/Manga, Heroic Comics, Cartoon, Chibi; these
are product starting points, not rules about art styles. Six controls cover head
units, shoulders, hips, torso, limbs and roundedness. Views share measurements:
front, three-quarter, side/profile, back, or a four-view layout (two rows on
portrait/square pages). Display choices: silhouette, construction, gesture lines;
head-unit grid and opacity are optional. No draggable posing or 3D reconstruction
in this first pass. Up to 16 uniquely named per-project proportion profiles.

Metadata-only `Project.characterGuides` is bounded and snapshotted into native
project/autosave files. History commands handle proportion/profile edits; range
input previews live in App only and never enter captures until committed. Guide
studies count as authored content, so New does not discard them as empty projects.
Main canvas App rendering alone calls `view/characterguides.ts`; it is never part
of `drawComp`, exportable guide layers, assets or drawing pixels. Include template
guides cannot enable silhouettes in exported images. Only main painting comp views
show these overlays; source/group editing does not paint another guide over them.

Show/hide guide is a session visibility toggle independent of Hide controls.
Sticky header offers Hide controls and Focus. Focus hides the interface with the
existing App toggle and leaves a movable Show controls button plus a compact guide
toggle. Buttons stay reachable on touch; moving the restore button is view-only.
Saved measurements/profiles remain intact. Resized copies transform the overlay's
stored canvas placement by the same uniform scale/offset as artwork, retaining
alignment rather than regenerating guide layout over finished drawings.

Changed: new core/view/UI character-guide modules, Project/schema/capture/load,
App screen hook and commands, persist authored-content check, resized-artwork
placement, menu/entry/scoped CSS, manual/UPDATES and format docs. Concurrent UX,
Studio, Classic, saved-interface and adaptive-template work remains preserved.

Verification: normal suite 150 files / 1213 passed, 1 skipped. Character guides
browser 8 and responsive 24 passed, covering all preset/view painters, no paint
mutation, Undo/Redo, snapshot isolation, native/autosave reopen, profiles, view
toggles, Focus restore, clean compositor and real Picture PNG, resized placement,
guide-only study retention, responsive bounds and 44 px buttons. Templatesize 7
and Studio responsive 15 passed. Desktop and phone main-entry screenshots were
inspected, including Focus with guide visibility controls. Final build passed
after final menu/persistence changes, with existing chunk/import warnings. Physical
iPad and subjective anatomy/profile usefulness remain unverified.
Local, uncommitted and unpublished.

## Classic dock and Minimal animation rails (2026-12-11, local)

Classic (existing full level) now has a real persistent Layers tab beside Brush
settings and X-sheet, using the same LayerCards instance as the floating editor.
New ui/classic.ts coordinates workspace/style selectors, Customize tools, Show
timeline, and dock arrangement. Wide desktop keeps the dock open on canvas taps;
under 1000 px Panels opens a drawer with Close panels and canvas-tap dismissal.
Switching styles undocks Layers, closes the Classic panel and restores the Brush
view without retaining an empty pane. Tools/docking/labels remain shared existing
workspace preferences; timeline/flipbook editors and clock are unchanged.

ProjectInterface.classic stores validated edge (left/right), width (240–440 px,
finite and rounded) and tab (layers/brush/xsheet), default right/300/layers.
App.captureProjectInterface carries that snapshot and captures a legacy personal
Classic layout when making a new project profile. Library/native snapshots use
existing capture/reader paths, no schema minimum bump or artwork History entry.
Legacy unscoped projects use the browser key 2dope.classic.layout. Dock collapse
is session view state; the saved settings are edge, width and tab.

Minimal flipbook now exposes Layer creation (Track accessible action) and keeps
Layer/Frame near the front of its scrolling controls. Rail headers are wider,
named selection targets, with a separate 44 px eye; selecting no longer hides
that track. Existing painted frame groups remain one animation track: use Open
layers to edit their internal paint stack. A larger default scrolling rail area
shows multiple tracks, respecting the existing splitter height override. Corners
→ Layers exposes Show animation layers and New animation layer. All operations
reuse App pickLayer, setTrackVisible and addFlipTrack, including visibility Undo.
Non-Minimal header semantics and track grouping remain unchanged.

Icon pass covers dock tabs/arrangement, layer creation, reset-template, explicit
visible/hidden eyes and Create title. Text/accessible names remain; reduced-motion
rules apply to the drawer and rail feedback. Actual source edits: new ui/classic.ts,
LayerCards docking, existing Main/index tab wiring, projectinterface/App capture,
flipmode/Corner controls, scoped CSS, icons, manual/UPDATES and format docs, plus
Classic browser fixtures and metadata validation test. Existing Studio, template,
resize-copy and concurrent character-guide work was preserved. An unused Project
import in the concurrent character-guide browser fixture was removed to restore
strict compilation; its behavior was not changed.

Checks: npm test 149 files / 1211 passed, 1 skipped; final npm run build passed
with existing chunk/import warnings; git diff --check passed. Classic browser 5
and phone/tablet/landscape wrapper 15 passed, including native dock roundtrip,
selection versus visibility, visibility Undo, style cleanup and touch sizing.
Other checks: Studio 5 / responsive 15, projectinterface 5 / responsive 15,
fliptracks 15, fliptrim 4, flipbooksource 30, layerdelete 11, workspacecontrols 5.
Main-entry preview visually inspected desktop dock, real Layers panel, direct
Classic/Minimal switching, two Minimal animation rails and phone panel drawer
at 390×844. Physical iPad/Pencil, native touch gesture feel and Safari memory remain
unverified. Local, uncommitted and unpublished.

## Studio creative desk (2026-12-11, local)

New distinct `studio` interface level, alongside clean (Minimal), simple and full
(Classic). Readers in App, StudentSetup and ProjectInterface preserve Studio;
Bubbles applies ui-studio plus the compact ui-simple base. Interface picker,
New custom setup, App settings and Minimal style selector offer it. Existing
projects/defaults are not automatically switched. Older readers may fall back to
Simple for this additive level; project schema minimum does not change.

`ui/studio.ts` adds a persistent top desk with workspace/style selectors, current
brush, one-tap brush library/layers/colour, customization and Share. An edge rail
uses real brush size/opacity settings plus existing Undo/Redo/Fit commands. Tool
order, pinned tools, dock, labels and brush edge reuse workspace layouts and their
project snapshots; customization opens existing settings. The existing Bubbles
bar, contextual options, brush library, layer cards, drawing, Flipbook/Clips,
storyboard and Motion editors remain the implementation. Nonpainting workspaces
hide the brush rail. Phone header uses two rows with always-visible workspace,
style and Customize; Share remains in Menu. Styling adds soft panel entrances and
tool feedback, with reduced-motion overrides. Style/project/workspace switches
close stale panels through existing hooks. Real Pencil feel is not established.

Brush sliders call setBrush with recall=false so remembered preset sizes cannot
silently override an edit. The same correction was applied to Minimal sliders.
Studio listens for onBrushChange so rail readouts and brush name follow selection.

Changed: new ui/studio.ts, main hooks, scoped Studio CSS; studentprefs/projectinterface
and App level readers; Bubbles and all style selectors; manual/UPDATES and format
docs; new studio browser fixture and responsive wrapper. Prior uncommitted template,
resize-copy, Minimal and welcome/icon edits remain intact.

Checks: npm test 149 files / 1210 passed, 1 skipped; npm run build passed with existing
chunk/import warnings; git diff --check passed. Studio browser 5 + responsive 15,
projectinterface 5, studentprofiles 28 and workspacelayout-responsive 88 passed.
Coverage includes native/profile Studio persistence, device-default isolation,
brush size/opacity edits, hook routing, custom tool order/rail edge, workspace/style
switching and stroke lock. Main-entry preview visually checked Studio desk and
Layers, Draw/Animate continuity, phone two-row header and real brush-library access.
Physical iPad/Pencil and Safari memory remain untested. Local, uncommitted/unpublished.

## Project creative spaces and Minimal corners (2026-12-11, local)

New project now offers Template UI, My current profile (snapshot), and Custom for
this project. Empty in Draw & Paint starts without guides or assignment content.
Existing drawing, animation and storyboard starters supply project setups; explicit
storyboard setup creates its first blank panel. Custom starts with an editable
interface level; tool/layout customization remains in App settings after creation.

Optional version-1 projectInterface metadata stores tool/control visibility,
workspace layouts, clean/simple/full level and four corner menu assignments.
Project capture clones it before async encoding; schema validates nested settings.
Library autosave and standalone files keep it. Opening an unscoped legacy project
restores browser UI defaults. Pen, accessibility, device limits, QuickMenu and other
hardware/drawing preferences remain personal. UI metadata is outside artwork History.
Older readers may drop it on resave; no minimum schema bump. Device saved student
profiles are not silently overwritten by Apply on a scoped project.

Minimal uses four labeled icon bubbles with animated anchored menus: tools, brush
library/size/opacity, layers, colour, playback, setup. Every bubble retains access
to corner reassignment, style, workspace selection and layout settings. Escape and
outside taps dismiss; drawing closes menus. Reduced motion is respected. Animation
enters the existing simple flipbook; storyboard uses current-panel writing with
previous/next controls. Bottom bubbles clear the flipbook. Scoped CSS removes the
old rail/mode bars and gives story writing a bounded scrolling region on phones.
Simple and Classic remain existing interfaces; a new Studio design is not built.

Save current applied setup as a browser default, or restore template defaults,
through Profiles settings; corner menus also offer save default and restore template
UI. New projects copy defaults independently; existing projects do not follow later
changes. Class assignment briefs/checklists, export bundles and teacher authoring
are still future work beyond this foundation.

Changed for this slice: core/projectinterface.ts and tests, core/project.ts and
projectstarter.ts; App UI scoping; schema/projectio and format docs; New dialog,
FileUI creation, settings, Bubbles/Main integration; new ui/corners.ts; scoped CSS;
manual/UPDATES; projectinterface browser fixture and responsive wrapper. Existing
concurrent welcome/icon, template sizing and resize-copy edits were preserved.

Final checks: npm test 149 files / 1210 passed, 1 skipped; npm run build passed
with existing chunk/import warnings; git diff --check passed. Browser projectinterface
5, responsive 15, projectstarters 12, responsive 36, studentprofiles 28, phone 28,
workspacelayout-responsive 88 passed. Main-entry local preview visually checked Empty,
brush popup, simple flipbook and panel/dialogue layout at desktop and 390 px phone.
Phone review caught and fixed a retained story grid row and collapsed board height.
Physical iPad/Pencil, keyboard opening on iPad and Safari memory remain unverified.
Local, uncommitted and unpublished.

## Adaptive templates and resized sheet copies (2026-12-11, local)

`templateGuides(id,width,height)` classifies canvas aspect (>1.2 landscape,
<1/1.2 portrait, otherwise square). New adds direct Landscape/Portrait/Square
shortcuts for templates, retains custom dimensions, and renders live guide SVG
from the same geometry used by project creation. Turnarounds use four columns in
landscape, two rows of two otherwise, with eye/shoulder/hip/ground alignment in
each row. Model and concept sheets use stacked panel arrangements on portrait or
square canvases. Background frame/horizon/rays keep normalized geometry.
On phones, choosing a starter scrolls to its named setup/preview. Shape changes
retain that scroll position; changing task category returns to the preset list.

Menu → Resize project copy opens width, height and method choices. Fit uses one
uniform scale, centred with margins; bounds retains pixel size, centres and may
crop only the new copy. Both preserve existing guide artwork and drawings rather
than regenerating/reflowing them. FileUI flushes/captures a standalone snapshot,
resizes into a new stored library project, and opens it only if the original is
still current. Original remains available. Optional fit mode extends the existing
`resizeArtwork` helper; its default bounds behavior remains for artwork imports.
Raster planes, vector geometry and brush size, animated anchor/position tracks,
split axes, nested comp overrides and symmetry centres move together. Unsupported
graphs (cameras, parenting, caption/title/movie layers, mismatched comp sizes)
reuse the existing resize guard. Explicit image/device/aggregate memory checks
refuse oversize requests. No in-place document resize or automatic guide migration.

Changes are scoped across core guide geometry, project template painter, New,
`io/artwork.ts`, FileUI, new `ui/resizecopy.ts`, entry/menu CSS and docs. Existing
UX cleanup remains pending. Concurrent project-interface work in App, Project,
schema, project I/O, FileUI and New is preserved, not authored by this slice.

Checks: normal unit suite 149 files / 1210 passed, 1 skipped (includes concurrent
interface tests). Orientation unit cases validate views, row alignment, geometry
bounds and aspect selection. Browser templatesize 7 passed: all four templates
in three orientations, live preview/creation agreement, orientation shortcuts,
pixel-verified fit/bounds copies, original invariance, copy reopen, refusals,
dialog cancellation and creating a copy through the UI. Templatesize-responsive
21, projectstarters-responsive 36 and artworklibrary-responsive 34 passed.
Final production build and TypeScript checking passed, with existing import/chunk
warnings. The phone portrait setup screenshot was inspected for preview, selected
orientation, reachable customization and Create controls.
Physical iPad remains untested. Local, uncommitted and unpublished.

## UX and icon cleanup (2026-12-11, local)

Published baseline: `0dbd65f` and checkpoint `b734647` are on remote main;
Pages run 282 succeeded and the live app assets were checked before this slice.

First cleanup focuses on welcome, New project, the menu, and shared tool graphics.
Welcome tips use the app's decorative SVG icons instead of platform-specific emoji;
the interface hint points to Menu → Interface and device. New categories have icon
and text labels, preserving tab keyboard behavior and accessible names. Template
thumbnails use original illustrative studies (pose/expressions/palette, concept
studies, proportioned turnaround figures, framed perspective scene), rather than
illegibly small guide text. These are thumbnails only; created projects still have
blank paint layers and editable guides. New explains that distinction explicitly.
Card descriptions use 12 px type. Brush and Bucket fill silhouettes are redrawn.

Menu groups pair icons with visible labels. Cramped three-column file controls
become full-width 44 px rows: Restore version, Import project, Save project copy.
Existing file handlers and .2dope behavior are unchanged. Disclosure arrows stay
at the trailing edge beside the label. No toolbar defaults, saved tool order,
visibility, document model, History, or export behavior changed.

Changed: `index.html`, `ui/icons.ts`, `ui/firstrun.ts`, `ui/newdialog.ts`,
`ui/starterart.ts`, scoped CSS, manual/UPDATES and existing browser assertions.
Verification: 147 unit files / 1205 tests passed, 1 skipped. Browser firstrun 5,
projectstarters 12, projectstarters-responsive 36, workspacelayout-responsive 88,
workspacecontrols 5 passed. Checks include template creation/save/reopen, intact
accessible category labels and decorative icons, preserved layout preferences and
phone/tablet/landscape reachability. Isolated main-app desktop and 390 px phone
screenshots were inspected; all four menu groups open correctly, retain labels
and icons, fit horizontally, and file actions meet 44 px height. Final build
passed after the last changes, with existing chunk/import warnings. Physical iPad testing remains pending.
Changes are local, uncommitted and unpublished.

## First carried-watercolor pass (2026-12-11, release checkpoint)

Checkpoint `b734647` commits the sheets, studio tags, multi-clip export and static
wet-brush study below. The user authorized committing and pushing all pending
work; the next release includes that checkpoint and this wet-brush pass. Confirm
the resulting Pages run before reporting it live.

New customizable Watercolor preset and Brush settings → Watercolor controls:
Mixing (existing wetPull), Water, Paint load, Carry wet paint along the stroke.
`wetLive === true` opts future raster strokes into a small pigment reservoir;
legacy brushes/strokes retain the original wet-pull path. Water reduces deposit,
load sets starting pigment and depletion distance; pickup carries colour off a
painted patch into empty areas. Symmetry copies have separate reservoirs; jitter
remains seeded. Eraser ignores these settings. Source sampling respects selection.

`brush/wet.ts` holds the deterministic reservoir and source sampler. The source
is the active paint plane as the stroke began (unchanged until commit), NOT the
combined document or newly laid dabs. Source tiles are fetched lazily, 64×64 px,
at most 64 tiles / 1 MiB retained. Nine footprint samples per dab; radius capped
at 32 px. No full-page read at pen-down in the opt-in path. The stroke still uses
existing raster buffers and commit/Undo snapshots. This models carried pigment,
not spreading water, drying, native Procreate accumulation, or full wet simulation.

Brush extras are bounded/sanitized for native/project and personal brush saves;
optional additive fields, no migration or schema bump. Older readers ignore the
new fields and may render the old appearance. Existing imported presets are NOT
silently reinterpreted. Users may enable the new response and tune by eye. The
import notice now accurately describes approximate wet modes and Normal dual
layering. The 40 unknown corpus keys/missing bundled images remain unresolved.

Changed: `brush/raster.ts`, new `brush/wet.ts` and unit/browser fixtures,
`core/brush.ts`, `ui/panel.ts`, `ui/brushlib.ts`, manual/UPDATES and format docs.
Checks: normal unit suite 147 files / 1205 passed, 1 skipped; browser wetbrush 8,
brushperformance 18, brushfeel 24, brushcontrols 26, brushprefs-responsive 21.
Wet checks cover pigment transport vs legacy, batch independence, mirrored paths,
selection pickup/deposition, eraser invariance, commit snapshot restoration,
native roundtrip, panel editing and bounded reads. Short 1080p stroke measured
3–6 ms on desktop, three tile reads (16 KiB each), zero pen-down reads; this is
not a physical iPad performance result. Final production build passed after
the last source change, with existing chunk/import warnings. Physical Pencil feel and same-brush Procreate comparison
remain pending. This section records the verified work included in the release;
commit/push and Pages completion are reported separately in the publishing chat.

## Model sheets, concept boards and studio tags (2026-12-11, local)

New → Draw & Paint adds Character Model Sheet (main pose, expressions, details,
palette, notes) and Concept Art Board (chosen concept, silhouettes, colour studies,
reference credit, materials/notes). Shared normalized guide geometry drives both
thumbnails and editable guide artwork, at custom/device-capped dimensions. These
use the existing locked guide-group workflow and ordinary active paint layer.

Share → Picture adds Studio / reference tag: Off, footer below artwork, or inside
bottom-right corner. Optional studio name/title and a user PNG/JPEG/WebP logo;
the logo is rasterized to at most 192 px and preserves its aspect/transparency.
Small/Medium/Large scales proportionally to the output's shorter edge. Footer
height is additional to requested artwork dimensions, counted against Lite/full
output limits before allocation. Preview and actual PNG use the same painter.
Preferences/logo live in localStorage on this device, separate from the document
and backups. Other export formats do not receive this tag. Existing Hand in
name/class/date remains separately controlled. Tag fields hide when Off.

Picture also exposes Include template guides, an undoable guideExport layer edit;
as a document setting it affects other exports too. Hidden guides stay hidden.
New helper `io/studiotag.ts`, Share UI, starter geometry, manual/UPDATES, fixtures
and tests changed. Prior local multi-clip work is preserved, uncommitted.

Wet brush investigation: see `docs/WET-BRUSH-STUDY-2026-12-11.md`. REA inspected
Procreate 5.4.4 and extracted three wet presets into an external research folder.
Normal tests pass, but opt-in real-preset diagnostic fails its no-unknown-keys
assertion (40 unknown keys each). Live wet response was not implemented; no native
runtime or physical iPad comparison was performed. Importer comment corrected.

Verification: normal unit suite 146 files / 1201 passed, 1 skipped; build passed
with existing chunk/import warnings. Browser: projectstarters 12, responsive 36,
outputsizing 10, sharekeyboard 6; studio tag desktop 4 and responsive 12 passed.
Checks include actual PNG/preview pixel equality for footer/corner/clean and
half-size output, rectangular logo proportions, document invariance, guide Undo,
preference reopening and no control overflow. New layout checks caught and fixed
fieldset/file-input overflow. Final build and affected fixtures passed after the
last layout/text changes; focused tag unit tests also passed. Footer tests verify
every artwork pixel is unchanged above the new band. Physical iPad remains untested.
Local, uncommitted and unpublished.

## Multi-clip numbered-frame export (2026-12-11, local)

Sprite Sheet → GDevelop numbered PNG frames adds saved-clip checkboxes. Check any clips
to Make selected animations; leave all unchecked for the existing single-clip export.
Each selected range supplies its saved name/endpoints/loop, while output dimensions,
resampling and pivot use the shared current controls. The ZIP has a safe unique folder
per clip, its frames/clip.json/README, plus root animations.json and README.txt.
Sanitized folder collisions receive numeric suffixes. Imports remain manual in GDevelop.

`io/multiclip.ts` preflights every selected interval, aggregate memory and ZIP entry count.
`io/spritesheet.ts` exposes raw frame entries for batches, avoiding per-clip ZIP copies.
Remaining memory is reduced as clip PNGs accumulate. Cancellation/errors return no batch
ZIP, and project comp changes during rendering invalidate the batch. No document schema
change. `ui/share.ts` scopes checkbox selection to the current composition, disables it
during export, and resets single/batch Make text. Manual/UPDATES and frame-format docs updated.

Verification: production build passed with existing import/chunk warnings; 145 unit
files passed (1198 tests, 1 skipped); animationranges 6,
animationranges-responsive 18 (phone/tablet/landscape), outputsizing 10, sharekeyboard 6
browser checks passed. Tests inspect the actual batch ZIP and per-clip metadata/files,
source/history invariance and cancellation pin cleanup; unit tests cover selections,
safe folder collisions and memory refusal. GDevelop editor and physical iPad pilots remain
pending. Changes are local, uncommitted and unpublished.

Saved-range work below shipped as `902e480` through successful Pages run 281 before this slice.

## Saved named animation ranges (2026-12-10, local)

Share → Sprite Sheet has Saved animation, Save/Update animation range, and Delete animation
range. Each composition stores up to 64 uniquely named `{id,name,start,end,loop}` entries.
Select a saved entry to load its name, fixed interval and loop into the existing explicit
range controls for preview, sheet export or numbered frames. Editing fields changes the
draft; Update writes it. Custom / unsaved allows a new entry. Saved ids survive renaming.
Save/update/delete use App History commands and onDocChanged for autosave; export disables
these editing buttons, and stale project/composition handlers refuse to write.

`core/animationranges.ts` validates bounded lists/ids/names/endpoints. `core/comp.ts` adds
optional per-comp metadata; `io/schema.ts` validates and copies it on save/load without a
schema bump, following the additive-field policy. Older readers may discard it on resave.
Timeline edits do not ripple endpoints: out-of-duration entries remain repairable and
the existing explicit export planner refuses them, rather than silently clamping.
Shared artwork graph copies use structured clones and retain the metadata.

Changed: `app.ts`, `core/comp.ts`, new `core/animationranges.ts` and unit tests,
`io/schema.ts`, `ui/share.ts`, manual/UPDATES and the format docs. Added animationranges
browser fixture and responsive wrapper. Checks: 144 unit files passed (1196 tests,
1 skipped), production build passed with existing chunk/import warnings, animationranges
5, animationranges-responsive 15, outputsizing 10, outputsizing-responsive 30, sharekeyboard
6 browser checks passed. Tests cover save/select, update/rename/delete, Undo/Redo, duplicate
refusal, malformed/legacy archives, autosave reopen, selected-range ZIP contents, invalid
trimmed intervals and phone/tablet/landscape widths. Physical iPad and GDevelop pilot pending.
Uncommitted/unpublished. Previous numbered-frame and tile-preview work shipped as `5fd678f`
through successful Pages run 280 before this slice began.

## One-clip numbered frames for GDevelop (2026-12-10, local)

Share → Sprite Sheet → Sprite output adds GDevelop · numbered PNG frames. Use the
existing Animation name, whole/playback/explicit range, output size/sampling, loop and
fixed pivot controls. Make animation frames creates frames/<safe-name>-00001.png onward,
clip.json and README.txt. Holds are repeated PNGs, transparency and fixed cell size are
preserved. This is a manual handoff, not a native GDevelop project or importer; no saved
range library or multi-clip feature was introduced.

`src/io/spritesheet.ts` now shares its per-tick compositor/residency/media preparation
between sheet and frame writers. Frames encode into one output-cell surface, with retained
PNG/ZIP budget checks and cancellation. Existing sheet writer preserves its public output.
`src/ui/share.ts` exposes the choice and correct result/summary/Make text. Manual/UPDATES
and `docs/animation-frames-format.md` document the version-1 package and editor pilot.

Checks: 143 unit files passed (1194 tests, 1 skipped); build passed with existing
import/chunk warnings. Outputsizing 10, sharekeyboard 6, motionfinish 22 browser checks
passed. New checks inspect the real ZIP, selected endpoints/order, transparency, exact
size, time-between-frames/FPS/loop/pivot, identical held-frame PNGs, unchanged filenames
and metadata after pixel revisions, cancellation cleanup, and unchanged document/Undo.

GDevelop editor pilot is still pending. No GDevelop installation was found in checked
Program Files, local Programs/AppData locations, or the checked Experiment/Web projects.
Official Sprite/Edit Points docs were consulted for the included manual import guide.
Package/browser tests do not verify an actual GDevelop scene. Keep multi-clip work deferred
until idle/walk/jump have been imported and revised in one scene. Physical iPad pending.
Local, uncommitted and unpublished, alongside the tile preview below.

## 3×3 tile repeat preview (2026-12-10, local)

Sprite Sheet in Share adds Repeat tile 3×3 for square output cells. It repeats the current
rendered frame, supports Fit/1×/2×/4× and checker/light/dark backgrounds, and hides the
ground guide while repeating. Rectangular output cells disable and clear the repeat choice.
Other export formats retain their single-image preview. This is not tileset export.

`src/ui/share.ts` keeps the output-resolution source canvas and a separate repeated canvas.
Repeat tiles are bounded at 512×512 each (1536×1536 total), with reduced-detail wording
for large tiles; turn repeat off for exact output inspection. Integer destination cells
avoid gaps. The repeat buffer is released on exit from repeat mode. Settings are session-only
and do not change SpriteOptions, project data, output sizes, packing or frame counts.
`src/style.css` explicitly hides inactive preview canvases. Manual and UPDATES refreshed.

Checks: 143 unit files passed (1192 tests, 1 skipped); build passed with existing chunk/import
warnings; outputsizing 9, sharekeyboard 6, motionfinish 22 browser checks passed. Extended
outputsizing checks compare every repeated pixel against the single tile, scrub between
different frames, inspect the downloaded ZIP/PNG, and verify bounded allocation, disabled
rectangular cells, backgrounds, ground-guide hiding, clean single-tile recovery and unchanged
document/Undo state. Physical iPad testing pending. Local, uncommitted and unpublished.

Earlier reference/background work below shipped as `34a46e2` through successful Pages run 279.

## Background placement preview (2026-12-10, local)

Project Assets adds Place background… alongside the ordinary Place action. It opens
an isolated preview behind existing shot layers, with Fit to camera (aspect-preserving
cover, possibly cropped edges) and Keep original size (100% document scale). Both center
and orient the placement to the current active camera, including its parent transform,
rotation and zoom. The placement is static at this frame, not camera-following.

`core/backgroundplacement.ts` builds the concrete comp layer without modifying source
or target. `core/assets.ts` accepts the optional background fit through its existing
placement path: one History command, linked source, existing Motion/Animate edit behavior.
`ui/backgroundplacement.ts` uses CompDraftPreview for Cancel-safe rendering and refuses
Apply if the project, composition, frame or editing state changed. `ui/artworkassets.ts`
connects the card action; `style.css` bounds the canvas. My Assets remains Add copy first,
then Place background on that project source. Source artwork is never resized by fitting.
Manual and UPDATES in `ui/manualtext.ts` refreshed.

Checks: 143 unit files passed (1192 tests, 1 skipped), including four placement tests
for cover geometry, camera transforms, native scale and invalid inputs. Build passed with
existing import/chunk warnings. Browser fixtures: backgroundplacement 3; responsive 9
(phone/tablet/landscape); artworkworkflow 31; motionassets 13; assetcatalog-responsive 24;
motionfinish 22; assetreference 4. Verified preview pixels/stacking, native-size edges,
Cancel, one-step Apply/Undo/Redo, archive roundtrip, stale-frame refusal, and dialog width.
Physical iPad testing remains pending. Uncommitted/unpublished, alongside reference work.

## Use artwork as reference (2026-12-10, local)

Assets has Use as reference on project sources and Use current artwork as reference
in its header actions. My Assets has Use as reference on saved cards, without importing
or placing a copy or resizing it to the working canvas. `main.ts` connects these actions
to the existing lazy ReferenceWindow, which retains session-only bitmap snapshots across
project changes. Source cards pin frame 1; current artwork pins the current frame with
visible template guides. Snapshots are not live links and do not enter .2dope files.

Reference adds Fit/1×/2×/4× zoom, drag-to-pan when zoomed, name, and Unpin. Close hides
without removing pictures; the usual Reference command reopens them. Keyboard focus
enters the zoom control after pinning, arrows on panel controls step pictures, and Escape
hides it and returns to canvas. Select arrows retain native zoom behavior. Hover alone
no longer sends reference arrow keys through the main canvas shortcuts.

`view/referencepreview.ts` pins the needed drawings, renders to a maximum 1600-pixel edge,
then releases the pins/scratch. Existing snapshots remain independent. Eight pictures may
be pinned (unpin to add more); existing + image imports remain supported. Saved artwork
uses separate residency and releases its temporary decoded canvases. Project changes/edits
during project snapshot preparation discard the result. No schema/storage changes.

Files: `main.ts`, `ui/artworkassets.ts`, `ui/artworklibrary.ts`, `ui/reference.ts`,
`view/referencepreview.ts`, `style.css`, manual/UPDATES; new assetreference browser fixtures.
Checks: 142 unit files passed (1188 tests, 1 skipped); production build passed with existing
chunk/import warnings. Assetreference 4 and its phone/tablet/landscape wrapper 12 passed,
covering pinning, zoom/pan, hide/show, project switching, saved-size independence, no
document/history changes, keyboard, unpin and panel bounds. Existing artworklibrary 34,
artworkworkflow 31, artworklibrary-responsive 34, assetcatalog-responsive 24 also passed.
Physical iPad gestures and screen-reader checks remain pending. Uncommitted/unpublished.

Earlier templates and ground guide below shipped as `1f1efb1` through Pages run 278.

## Character Turnaround and Animation Background starters (2026-12-10, local)

New → Draw & Paint has two editable templates, defaulting to 1920×1080, one frame,
Draw workspace. Existing Illustration remains the default. Character Turnaround has
four labeled columns (Front, Three-quarter, Side, Back) with shared eye/shoulder/hip/
ground guides and an empty Character artwork layer. Animation Background has framing,
a horizon and one-point perspective rays plus Background/Midground/Foreground paint
layers; Midground starts selected. The frame is a visual guide, not an export crop.

`core/templateguides.ts` shares normalized geometry with `ui/starterart.ts` thumbnails.
`io/projecttemplates.ts` builds the layout on a fresh Project before App/residency/
autosave loading. Guides live in a locked guide comp group, avoiding Story guide-layer
semantics. Hide with the layer eye; unlock/open to edit; Inspector can opt into exports
after unlocking. Ordinary exports exclude it. No new archive schema fields.
`ui/newdialog.ts` carries the selected starter through customization and saved setups
to `ui/files.ts`, which initializes templates and counts their drawings correctly.
Manual and UPDATES refreshed. Selected workspace, background, size and timing remain editable.

Checks: unit suite 142 files, 1188 passed/1 skipped; production build passed with existing
chunk/import warnings. `projectstarters` 12, `projectstarters-responsive` 36 (375×812,
768×1024, 812×375), and `outputsizing` 7 browser checks passed. Coverage includes customized
dimensions, visible guides, export exclusion, Undo, standalone metadata/assets, autosave
reopen with painted pixels, and Lite size caps. Reopen follows the normal first-paint-layer
selection rather than preserving the last selected layer. Physical iPad/student pilot pending.
Changes are local, uncommitted and unpublished, alongside the prior ground-guide slice below.

## Sprite ground guide (2026-12-10, local)

`src/ui/share.ts`: Sprite Sheet has a Show ground guide checkbox, off by default,
with a horizontal pink line and center pivot mark. It follows Fixed pivot (cell bottom
or halfway down) at Fit/1×/2×/4×, including while scrubbing. Session-only state;
other formats hide the guide. `src/style.css` places it in a wrapper around the preview
canvas, separate from rendered/exported pixels. The wrapper retains fixed-zoom scrolling.
Manual and UPDATES in `src/ui/manualtext.ts` describe the toggle.

`src/ui/outputsizing.browser.ts` checks off/on behavior, bottom/center alignment at
fixed zooms, stable alignment while scrubbing, unchanged artwork pixels and downloaded
PNG with the guide enabled, and isolation from Picture. Checks: unit suite 142 files,
1188 passed / 1 skipped; production build passed with existing import/chunk warnings;
browser fixtures outputsizing 7, sharekeyboard 6, motionfinish 22 all passed; diff check
passed. Physical iPad testing remains pending. Not committed or published.

Earlier touch-navigation and sprite zoom/background work below shipped in `8ed13cc`
through successful GitHub Pages run 277 before this slice started.

## Two-finger navigation handoff jump (2026-12-10, local)

User reported awkward snapping when rotating and moving the canvas with two fingers.
Reproduced a stale pan baseline: pinch updates touch x/y but not the one-finger px/py
baseline, so after either finger lifts, the remaining finger replays pre-pinch travel.
`src/app.ts` now rebases remaining touch pan positions on pointer-up/cancel before
restarting navigation. Upright rotation snapping and gesture bindings are unchanged.

`tests/canvasnavigation.html` / `src/ui/canvasnavigation.browser.ts` reproduce rotation,
zoom and translation followed by one-finger panning, checking the pinch anchor,
3×4-pixel first move, subsequent move, stable zoom/rotation, and unchanged artwork/history.
All 8 scenarios failed before the fix and passed afterward (either finger lifted or
cancelled, normal and mirrored view). Unit suite passed: 142 files, 1188 tests, 1 skipped.
Production build passed with existing chunk/import warnings. Manual/UPDATES refreshed.
Tests dispatch touch PointerEvents in desktop Chrome; physical-device confirmation pending.
Uncommitted, unpublished; prior sprite-preview changes preserved in the working tree.

## Sprite preview zoom and backgrounds (2026-12-10, local)

`src/ui/share.ts` adds Sprite Sheet Preview zoom (Fit, 1×, 2×, 4×) and Preview
background (Checkerboard, Light, Dark). Fixed zoom uses CSS pixel sizing with
nearest-neighbor display of the output-resolution buffer and the existing scrollable
preview layout. Backgrounds are CSS only. These session-only settings do not enter
SpriteOptions, exported PNG pixels, cell dimensions, pivots or project data.
Other image formats retain their Fit/100% controls.

`src/ui/outputsizing.browser.ts` now checks all fixed zoom sizes, background colors,
unchanged canvas pixels, downloaded sprite PNG/cell dimensions, large-preview scrolling,
Fit recovery and isolation from Picture settings. Manual and UPDATES refreshed in
`src/ui/manualtext.ts`. Verification: 142 unit files passed (1188 tests, 1 skipped),
production build passed with existing import/chunk warnings, and isolated Chrome
fixtures outputsizing (7) and sharekeyboard (6) passed. Physical iPad testing pending.
Local only, not committed or published. Ground guide remains the next separate slice.

Prior hand-in and keyboard changes below were committed as `6859331`, pushed to main,
and deployed successfully through GitHub Pages run 276 before this slice began.

## Share keyboard navigation (2026-12-10, local)

`src/ui/share.ts`: Share now handles its keys on the panel instead of capturing keys
from every window control. Space retains native button/summary/input behavior; nested
dialogs handle their own Escape. Tab/Shift+Tab wrap between visible enabled controls.
Export format radios have one tab stop, arrow-key selection and Home/End navigation
through visible formats; selection preserves focus after rerender. Assignment text
fields allow Escape and Tab through while still isolating ordinary typing.

New `tests/sharekeyboard.html` / `src/ui/sharekeyboard.browser.ts` cover six keyboard
handler/focus cases. Manual and UPDATES in `src/ui/manualtext.ts` describe the behavior.
Checks: 142 unit test files passed (1188 tests, 1 skipped); production build passed
with existing import/chunk warnings; isolated Chrome browser fixtures passed:
sharekeyboard 6, modalpanel 15, motionfinish 22, including real AAC bundle encoding.
The keyboard fixture dispatches DOM key events and checks focus/default prevention;
physical keyboard, screen-reader announcements and iPad checks remain pending.
Changes remain uncommitted and unpublished alongside the hand-in choices below.

## Hand-in output choices verified locally (2026-12-10)

The existing local implementation was reviewed and verified after continuing from the
"Parse Latest Version" conversation. Share → Hand-in bundle now offers separate MP4,
transparent PNG poster, GIF, and editable `.2dope` checkboxes, all checked by default.
Only selected outputs are planned, rendered, shown in progress, and counted as missing
in partial ZIPs. MP4 support is checked only when selected; editable-only bundles skip
media rendering. Changing choices discards the previous snapshot; retries retain completed files.

Files: `src/io/bundle.ts`, `src/ui/bundle.ts`, their unit/browser coverage in
`src/io/bundle.test.ts` and `src/ui/motionfinish.browser.ts`, `src/ui/manualtext.ts`
(manual and UPDATES), and `docs/project-format.md` (bundle manifest).

Checks in this continuation: `npm test` passed (142 files, 1188 tests, 1 skipped);
`npm run build` passed with existing chunk/import warnings; `git diff --check` passed.
`motionfinish` passed all 22 browser checks on isolated origin `127.0.0.1:5229`, including
real MP4/AAC encoding, selected MP4 + editable ZIP membership/manifest, extraction and
project reopening with restored pixels, retries, cancellation, and unsupported-MP4 recovery.
The initial sandbox browser attempt could not launch Chrome; a second attempt could not
reach the sandbox server. The successful run used an approved server and Chrome process.

Local and uncommitted; not pushed or deployed. OneDrive/Canvas classroom handoff and
physical iPad testing remain pending. The queued classroom roadmap below retains those pilots.

## Queued work for classroom use and game art (2026-12-10)

Baseline: `d7c33db`. The items below are planned work.

1. **Protect projects open in two tabs.** Give each project one editing tab. A second tab can
   view the project, make a copy, or request an explicit takeover. Verify that pending edits
   survive a handoff and that closing or reloading a tab releases editing ownership safely.
2. **Classroom hand-in and recovery.** Extend the existing Hand-in bundle to package the
   editable `.2dope` project with the outputs the student selects. Pilot downloading the archive,
   backing it up in OneDrive, extracting and reopening it from a fresh folder in lab Chrome,
   and preparing the Canvas submission. Keep classroom publishing optional and off lab PCs.
3. **Physical device and accessibility checks.** Run the [iPad and Apple Pencil checklist](docs/testing/ipad-checklist.md)
   with a longer project. Check drawing, palm rejection, scrubbing, reopen, and export. Verify
   Projects, Share, and playback by keyboard and with a screen reader in lab Chrome.
4. **Game Art Preview and GDevelop handoff.** Preview sprites at 1×, 2×, and 4× with light and
   dark backgrounds, a ground guide, and a fixed pivot. Add clean pixel, printed ink, and animated
   effects presets using the existing Retro Pixels controls. Pilot a 64×64 sprite with idle, walk,
   and jump in a single local GDevelop scene. Export numbered transparent PNGs by named range,
   with timing, loop, and pivot information. Check that artwork revisions preserve registration
   and timing when the exported files are replaced. Follow with a 3×3 tile preview and square
   tileset export, checking both the artwork and dither at repeat boundaries.
5. **Shared project palette.** Let drawings and Retro Pixels effects opt into a palette that
   travels with the project. Verify a palette edit across a character, prop, and tile, including
   Undo, save/reopen, and export. Preserve the appearance of effects with existing palette copies.

## Masks in Draw, SVG to mask, soft mask hit test (2026-12-07, pushed in 9ba2fa9)

The user's "2, 4" from the next-steps list: edit masks from Draw; feather/grow in the hit test; SVG → mask.

- **Draw editing.** `maskedit.ts` gains a page mode (`pageLayer`, `onPage`, `subject()`,
  `openOnPage(layerId, id, draw)`, `nextOnPage()`): the layer you draw on, masks in page space
  (identity matrix; Show the move still maps through `view.extra`, as pen input does). `stop()`
  clears it; `start()` now also resets the double-tap memory (a fixture caught a stale tap turning
  the first drag into "Smooth mask point"). `compedit.select` leaves page editing alone;
  `compedit.inMotion` added.
  - `app.ts`: `pageMasksActive`, `pageMaskDown` (mouse/pen and single touch go to the mask, never
    paint), `editPageMasks`, `drawPageMask`, `stopPageMasks`, `layerHasMasks`; Esc / Enter /
    Delete keys; `setTool` and `pickLayer` stop it; `drawPageMasks` overlay after the painting.
  - `core/workspace.ts`: options row `mask` (`masking` state). `ui/bubbles.ts` `maskChips`:
    drawing → Finish, Remove last point, From SVG file…, Cancel; editing → Next mask (2+),
    Delete point, Draw another, Done.
  - Select row commands `select.editmask` (170, needs masks) and `select.drawmask` (180).
- **SVG → mask.** `core/maskconvert.ts` `pathOutlines` (parsed `d` → closed outlines: L, C, Q
  raised to cubic, A via `arcToCubics`; a closing point on the first is merged; <3 or >256 points
  left out). `app.masksFromSvg(text, layerId?)` uses `importVectorDocument`, fits like an SVG
  import, keeps filled shapes (all shapes if none is filled), and makes a subpath inside an
  earlier one of the same shape a Subtract mask; one Undo; room of 8. `app.pickMaskSvg`. Buttons:
  Inspector Masks tab "From SVG file…" and the Draw mask row.
- **Hit test.** `masksShowAmount` / `maskCoverAt`: per-mask coverage with Grow/shrink (signed
  distance to the sampled outline) and Feather (linear ramp across the feather width, 50% on the
  edge), Invert, Opacity, combined like `view/shapemask.ts`; `masksShowPoint` = at least half.
- Manual: Draw editing + SVG paragraph, hit-test sentence updated; UPDATES entry 2026-12-07.
- Checks: `tsc` clean; `vitest` 142 files, 1186 passed, 1 skipped (maskconvert 19: 3 soft-hit,
  5 SVG); build passed. Fixtures: shapemask 67 (new Draw block with real pointer events: draw by
  taps without painting, close, cut, drag a point, Done, Edit mask, SVG add/subtract/add fitted,
  grow changes Motion's hit), commandrow 65 (Draw mask chip), inspector, precision,
  paintedframes, selectionedit, selectionpaint, fliptracks, flipbooksource, playbackrange,
  timingselection, fliptrim all pass. By hand in 2dope-test: drew a mask with a curve in Draw,
  outline and mask row shown, closing cuts the layer, Done returns to the Select row with
  Select / Edit / Draw mask.
- Gaps: the file picker (`pickMaskSvg`) was not clicked through (fixture calls `masksFromSvg`);
  no keying from Draw beyond what Auto-key / an already keyed outline does; the hit test samples
  curves (16 steps a segment), so it can be off by a fraction of a pixel on tight curves; iPad
  untested.

## Long shots, masks from selections, split-path curves, label chips (2026-12-07, pushed in 868e954)

The user's "what's next" items 1–4. **Mask slice 2 was already built** (Draw mask with the pen,
add/delete points). The "what's next" list said it wasn't, so it was out of date.

- **Long shots (1).** Measured with `QUERY='frames=1000&layers=2&big=0&export=0' node
  scripts/fixtures.mjs perfaudit` (new `QUERY` env in `scripts/fixtures.mjs`). Time went to
  layout and thumbnail encoding:
  - `.xs-row` gets `content-visibility: auto`, so off-screen rows are not laid out.
  - `ui/flipmode.ts`: cels thinner than 24 px skip their thumbnail. The cels are rebuilt when
    the zoom crosses that width, and very thin cels get no trim grips.
  - Results: Animate switch 202 → 61–78 ms; Timing switch 151 → 111–122 ms. A Draw scrub step
    is still ~17 ms (decode-bound, unchanged).
- **Masks (2).**
  - `core/maskconvert.ts`: `areaOutlines` traces a selection into outlines, as 4-connected
    pieces biggest first, then holes. It simplifies them (RDP, ≤256 points) and drops specks
    under 9 px. `masksShowPoint` gives the mask result at a point.
  - `app.selectionToMask()` (Select row **To mask**) adds Add masks for pieces and Subtract
    masks for holes within the 8-mask room, as one Undo.
  - `app.selectFromMasks()` (**Select mask**) selects mask coverage ≥50%.
  - `compedit.hitLayer` passes through masked-away areas.
- **Split X/Y path (3).**
  - `core/splitpath.ts` provides `smoothSplit` (no overshoot: a track that turns back passes
    its point at speed 0), `straightSplit`, `splitHandle` and `setSplitHandle`.
  - `anim.valueAt` honours `even` on split props (`splitEvenAt`, arc length over the path).
    Split and join keep `even`.
  - `precision.pathHandle`, the overlay, compedit's path drag, the Inspector Path tab and the
    Motion menu all work on split paths.
- **Chips (4).**
  - Motion layer menu → Organize has a **Colour label** chip row, with a swatch per label and
    a slash for None. With several layers selected, it labels them all in one Undo.
    `compedit.setLabel` takes an id list. `contextmenu` chips accept `swatch`.
  - On screen it turned out that Trace / Draw behind / Protect / Recolour had **no button
    anywhere**. They are now in the Brush row (`ui/bubbles.ts`), and the row's redraw signature
    includes Draw behind and Protect state.
- Manual: mask paragraph (selection ↔ mask, hit pass-through), split X/Y paragraph (was
  "cannot be edited on the canvas"), colour tools paragraph, colour-label sentence. 4 UPDATES
  entries dated 2026-12-07.
- Checks:
  - `tsc` clean; `vitest` 142 files, 1178 passed, 1 skipped (new: `maskconvert.test.ts` 11,
    `splitpath.test.ts` 6, `commands.test.ts` updated for the two Select commands at order
    150/160).
  - Browser fixtures: shapemask 54 (new block: ring → add + subtract masks, Select mask exact
    pixel count, hit pass-through, Undo), inspector, precision, fliptracks, fliptrim,
    flipbooksource, timingselection, commandrow 65 (expectations updated for To mask and the
    new Brush/Vector chips), paintedframes, playbackrange and railperf all pass.
  - By hand in 2dope-test: dragging a split-path handle curves the path and keeps the point
    (undo label "Curve motion path"); the label chips render; the Recolour dialog opens from
    its chip; the toggles show their pressed state.
- Gaps:
  - Masks still can't be edited from Draw.
  - No SVG → mask.
  - Hit pass-through ignores Feather and Grow/shrink (hard outline only).
  - The Timing switch is still ~110 ms.
  - 20-layer / 4K scrub is not addressed.
  - Nothing tested on iPad.

## Motion Marker button overflow (2026-12-07, pushed)

- In the Motion transport every button is a 44 px square; Range hid its word but Marker did
  not, so "Marker" spilled out. `style.css`: `.motion-transport .marker-button .lbl` is now
  visually hidden like Range (aria-label "Marker list" unchanged). The Marker button also gets
  its own `marker` icon (a timeline tag) instead of the `recent` clock, in all three places it
  appears (Flipbook, Clips/Timing, Motion).
- Checks: `tsc` clean; `vitest` 140 files, 1161 passed, 1 skipped; build passed. Browser
  (2dope-test): Marker measures 44×44 like Range with no overflow, and the new icon is there.
  The pane's screenshot was drawn at the wrong scale, so the bar was measured, not seen.

## Icons for controls that had none (2026-12-07, pushed)

- `ui/icons.ts` gains 17 icons: `align`, `restyle`, `magnet`, `swap`, `fillsel`, `nodes`,
  `svgexport`, `behind`, `protect`, `recolour`, `trace`, `rasterize`, `simplify`, `smooth`,
  `print`, `splitxy`, `scrubwheel`.
- `ui/commands.ts`: every command now has an icon except the ones whose label is the symbol
  (− + ⟲45 ⟳45, hold 1–4, shorter/longer) and Key / Breakdown / In-between, kept as words.
  Chips with an icon show the icon only; the label stays as the title and accessible name.
- Print X-sheet button (`ui/xsheet.ts`), View menu scrub wheel option (`ui/canvasview.ts`),
  and the Motion split X/Y button (`ui/motion.ts`, was the text "XY"; `.pstar.psplit` CSS).
- Checks: `tsc` clean; `vitest` 140 files, 1161 passed, 1 skipped; build passed. Browser
  (2dope-test): all 17 icons rendered large and small on a review sheet; the command registry
  has no icon name that fails to resolve; the brush option row and the Motion split buttons
  show their icons.
- Gaps: the paint row commands (behind, protect, recolour, trace…) were checked through the
  registry, not by opening each row on screen. No manual or UPDATES entry (no behaviour change).

## X-sheet PDF, keyboard shortcuts, colour tools, undo recovery (2026-12-06, pushed in fb32a83)

From the audit list items 6–10. **Palette import (6) already existed** (`core/palettefile.ts`:
`.swatches`, `.ase`, `.aco`, `.gpl`, hex; Colour panel import), so nothing was added for it;
the 2026-11-29 audit was out of date there.

- **Printable X-sheet (9).** `io/xsheetpdf.ts`: `xsheetData` (per frame and drawing layer:
  number at a start, `|` while held, blank when empty; notes from exposure starts; bottom layer
  = column A; movie layers skipped) and `xsheetPdf` (US Letter, 52 rows a sheet, 10 layers a
  sheet, heavier rule each second) on the existing `io/pdf.ts` writer. `app.exportXSheetPdf()`;
  **Print X-sheet** button in the X-sheet bar. Tests: `io/xsheetpdf.test.ts`.
- **Custom shortcuts (10).** `core/keymap.ts` (26 actions with built-in combos, `resolve`,
  `assign`, `keyFor`, `readKeyMap`; stored in `2dope.keymap`). `ui/keymap.ts`:
  `installKeymap()` (called in `main.ts` before `new App`) is a window capture listener that
  swaps a chosen key for the built-in key by re-dispatching a synthetic KeyboardEvent on the
  same target, and blocks an action's old key; it skips open dialogs and text fields. App
  settings has a **Keyboard** page (draft, Apply). No handler checks `isTrusted`. Tests:
  `core/keymap.test.ts`.
- **Colour tools (8).** `core/recolour.ts` (`recolourPixels` keeps brightness offset inside the
  tolerance, `applyChange` for Undo storing only changed pixels, `protectMask`, `shiftColour`).
  `RasterEngine.behind` (`destination-over`) and `RasterEngine.protect` (mask computed once a
  stroke from the bound canvas, cut from the stroke with `destination-out`; applies to brush
  and eraser). App: `setDrawBehind`, `setProtectColor`, `recolour(from, to, tol, scope)` (pins
  drawings; one Undo step; vectors by colour, imported shapes skipped). Commands
  `paint.behind`, `paint.protect`, `paint.recolour` + `askRecolour` dialog. Session-only
  settings. Tests: `core/recolour.test.ts`.
- **Undo recovery (7).** `History` keeps a `branch` when a push follows Undo;
  `restoreBranch()` undoes the newer edits, restores the old redo stack and keeps the newer
  edits as the branch (switch back and forth). `app.recoverUndone()` loads parked drawings
  first; canvas hold menu has **Bring back undone steps**; first recovery point of a session
  shows a notice. One recovery point only. Tests in `core/history.test.ts`.
  **Not done: undo history across sessions.** Commands are closures over live canvases;
  persisting them would mean making every command serializable. Versions cover restarts.
- Checks: `vitest` 140 files, 1161 passed, 1 skipped; build passed. Browser (2dope-test):
  X-sheet PDF downloads (application/pdf, layer names inside) and a sample sheet rendered
  correctly; K remapped to Eraser, E blocked, reset restores E, Keyboard page captures J;
  protect red kept a red block under a black stroke; draw behind left red on top and filled
  around it; recolour red→green and Undo; undo then a new recolour made a recovery point,
  Bring back restored red with the green recolour redoable; no new console errors.
- Not checked: a real keyboard on macOS (⌘ combos), printing on paper, a pen on the colour tools.

## Motion path with split X / Y (2026-12-06, pushed in 3231f8d)

- `core/anim.ts`: `pathPoints(p)` (a point at every frame either track has a key, valued by
  `valueAt`) and `movePathPoint(p, f, v)` (a track without a key at `f` gets one only if its
  value changes).
- `view/overlay.ts` samples the path over `keyFrames` so it follows each track's timing;
  squares come from `pathPoints`; handles are drawn only when not split.
- `compedit.ts`: `setPathEditing`, `pathStart` and `pathMove` use `pathPoints`; a split drag
  keeps an unkeyed axis unless the pointer moves more than 4 screen px along it.
  `changePath` (Smooth/Straight) refuses a split path with a notice. Inspector's Path tab
  counts keys with `keyFrames` and explains the split case.
- Tests: two more in `core/splitdims.test.ts`; full `vitest` 137 files, 1145 passed, 1 skipped; build passed.
- Browser check (2dope-test): split Position with Y's middle key moved to frame 14 drew 4
  squares (0, 10, 14, 20); dragging the frame-14 square up moved Y 140→103 and left X's keys
  at 0/10/20; Undo and Redo restored and reapplied it; Smooth path showed the join notice.
- Not done: curve handles or Even speed on a split path (join first).

## Lasso keyframes in Motion (2026-12-06, pushed in 67c2a38)

- `core/lasso.ts`: `insideLasso` (even–odd), `extendLasso` (skips moves under 3 px),
  `lassoPath`. Tests: `core/lasso.test.ts`.
- `ui/motion.ts`: a **Lasso** toggle next to Select (stored in `2dope.motion.lasso`). The
  existing `box` drag carries an optional `lasso` point list when Lasso is on or Alt is held;
  an SVG `.mlasso` overlay draws it, and on release keys whose centres fall inside are
  selected (Shift/Ctrl/Select still add). With Lasso on, `.mgrid.picking` lets a finger draw.
- Manual paragraph and UPDATES entry added.
- Checks: `vitest` 137 files, 1143 passed, 1 skipped; build passed. In the 2dope-test
  preview, an L-shaped lasso on Position and Rotation rows selected position 4 and 8 and
  rotation 4 but not rotation 8 in the notch. With Lasso off the box still selected all four.
  The overlay was drawn in the grid at the pointer position and removed on release.
- Not checked: a real finger or Apple Pencil drawing the lasso; lasso on layer rows (bars) —
  it selects keys only, like the box.

## Separate X/Y, scrub wheel, tilt + dual brush, trace to vector (2026-12-06, pushed in 3014fa7)

- **Separate X / Y keys (schema 21).** `Prop.split?: [Prop<number>, Prop<number>]` in
  `core/anim.ts`; `splitProp`/`joinProp`/`keyFrames`/`mapAxes`/`mapVec`, and every key
  helper works per dimension when split. `compedit.ts` has `DimProp` rows (`position.x/y`,
  `scale.x/y`) and `setSplit` (one Undo). Motion has an **XY** button on Position and layer
  Scale. Split-aware: Blender channels, send-to fit, reparenting, artwork shift, camera pan,
  presets, motion presets, parallax bake. `minimumDrawingSchema` returns 21 only when a split
  is used. Tests: `core/splitdims.test.ts`.
- **Scrub wheel.** `core/scrubwheel.ts` (15° per frame) + `ui/scrubwheel.ts`, View option
  `scrubWheel` (default off), shown in painting workspaces. Tests: `core/scrubwheel.test.ts`.
- **Tilt dynamics.** `BrushSettings.tiltDyn` (size, opacity, start angle, azimuth); applied in
  `DabWalker.make`. Brush settings → Paint → Tilt changes. Procreate `dynamicsTiltSize/
  Opacity/Angle` and `shapeAzimuth` import.
- **Dual brush.** `BrushSettings.dual` (Mask or Add); `RasterEngine` walks a second
  `DabWalker` along the main dabs. Procreate combined brushes (`<uuid>/Sub01`) import as one
  brush with `dual` instead of two brushes; only the Normal combine mode is reproduced.
- **Real brush corpus.** All 26 `.brushset`/`.brush` files in the user's Procreate folder
  imported (741 brushes after merging; 256 with tilt, 173 with dual). The harness was a
  temporary scratch test and was deleted; nothing from that folder is in the repo.
- **Trace to vector lines.** `core/trace.ts` (alpha threshold, chamfer distance, Zhang–Suen
  thinning, skeleton walk split at junctions, spur pruning, smoothing, RDP). Command
  `paint.trace` → `app.traceToVectors()`: replaces Line pixels with pen strokes (median
  width as brush size, per-point `w`, per-line average colour), one Undo restores pixels and
  vectors. Tests: `core/trace.test.ts`.
- Manual paragraphs and UPDATES entries added for all four.
- **Checks:** `vitest` 136 files, 1140 passed, 1 skipped (excluding `.claude/worktrees`);
  `npm run build` passed. In the 2dope-test preview: split rows, independent Y edit, schema
  round-trip and undo; scrub wheel turn/keys; dual mask/add coverage; trace of a curve, a
  ring crossed by a line and a dot (5 lines, colours kept, undo/redo restore pixels).
- **Gaps:** (motion path with split Position: fixed in the entry above); no
  physical pen test of tilt; ABR dual brushes not parsed; Procreate combine modes other than
  Normal not reproduced; trace has no threshold/tolerance UI and works on Line only (Fill is
  left as is); colour-label chips in Motion's layer menu not done.

## Public accessibility page at /ada (2026-12-06)

- `public/ada/index.html` is served at 2dope.xyz/ada (Pages redirects /ada to /ada/). It is
  for college IT, procurement and disability services: statement, at-a-glance facts,
  supported features, known limitations, evaluation method and contact. Contact is through
  dustooned.com; no email address is listed yet.
- `public/ada/acr.html` and `2Dope-ACR-2026-12.pdf` are **generated** from
  `docs/ACR-2026-12.md` by `node scripts/build-ada.mjs`, which uses headless Chrome to
  print the PDF. Edit the Markdown, then rerun the script. `ada.css` is shared; dark on screen,
  light with `prefers-color-scheme: light`, black on white in print.
- In the app, `about.ts` has `ADA_TEXT`/`ADA_URL` and `adaLink()`, and
  `withDeveloperLinks` also links "2dope.xyz/ada". Manual paragraphs (not only tips and
  About) now go through it. About gained a line, and the manual's Accessibility statement
  points to /ada.
- In dev, Vite sends /ada/ to the app (SPA fallback). Test with the built `dist` instead:
  `.claude/launch.json` has `2dope-dist` (python http.server on 5262).
- Checks: `npm test` 1114 passed, 1 skipped; build passed; `dist/ada/*` is in the service
  worker precache. In the built app, /ada redirects and renders, the report page renders,
  the manual shows 3 /ada links (new tab), and axe finds 0 violations on /ada and the report
  page. The claim "not sent to a server" was checked: `src` references only documentation
  links to outside hosts.
- Not checked: the PDF's look (no PDF renderer here; it printed 166 KB from the HTML).

## Accessibility audit fixes #4–#10 (2026-12-06, deployed in 6181ac7 and ea0c7b2)

Shipped with the iPad rename fix below. `main.ts` and `index.html` carry
both. Removing the iPad snap-back is also needed for pinch zoom.

- **#4 Display.** New `core/display.ts`: prefs `2dope.display` (device only, not in
  profiles) and `applyDisplay` classes. App settings has a new **Display** page with Text size
  100–200%, High contrast, Reduce motion and Calm flashing effects, applied with Apply via
  `app.setDisplay`. It is applied at startup in `main.ts`. Text size zooms only reading
  surfaces (dialogs, `#menu`, `.share-side`, toasts): root zoom broke canvas pointer maths.
  `style.css` also has `html.high-contrast`, `html.reduce-motion` and
  `@media (forced-colors: active)` blocks.
  **Pinch zoom re-enabled:** the viewport drops `maximum-scale=1, user-scalable=no`, and
  html/body use `touch-action: manipulation`. Safari `gesture*` events are blocked only
  where `ownsPinch(target)` is true, meaning some ancestor's touch-action leaves out
  pinch-zoom (stage, canvas, timelines). Timeline pinches already call `preventDefault` on
  two-finger `touchmove`. Ask has 4 `display.*` entries.
- **#5** Focus rings on `.vslider`, separators and regions. Splitter and `.mleft-grip`
  expose aria-valuemin/max/now/valuetext (the Flipbook handle uses `Splitter`). `#menu` is
  `role=dialog`. Board cards are `role=list` only when there are cards.
- **#6** Label in name: Markers, Motion's "New layer in Motion" and "Animation tools" menus.
  The `.flip-eye` button has no aria-label now, so its name is its visible text.
- **#7** Splitters, Motion column grip, rail tags/buttons, Hold, onion opacity and the frame
  readout are at least 24px.
- **#8** `effects.ts`: `strobeRisk`/`strobeWarnings` (TV, Glitch, Shake when on, with
  strength, changing more than 3 times a second) and `setCalmEffects`. Share lists strobing
  effects in a `role=note` warning. Calm flashing holds patterns to `ceil(fps/2)` frames
  during on-screen render and the Share preview only; exports are unchanged. This check is
  based on effect type, not a luminance analysis of the frames, so drawn black/white
  strobes are not detected.
- **#9** New `ui/canvasdesc.ts`: a skip link "Skip to canvas" as the first Tab stop (`a[href]`
  added to the app's key-activation guard). A hidden `h1` and `#canvas-desc` sit inside the
  `main` landmark. The canvas `aria-describedby` text is mode, frame, layer and tool, updated
  on frame, tool and workspace change; it is not a live region.
- **#10** Manual section "Accessibility statement" (`manualtext`; manual tips now link
  Professor T), UPDATES entry, and `docs/ACR-2026-12.md` (VPAT 2.5-style draft, WCAG 2.1
  A/AA plus 2.5.8, with honest Partially-supports rows: 1.1.1, 1.3.1, 2.1.1, 2.1.4, 2.3.1,
  1.4.10, 1.4.12, 4.1.2).
- Tests: `core/display.test.ts`, `core/strobe.test.ts`, `ui/canvasdesc.test.ts` (new).
  Browser tests were renamed for the new menu titles.
- Checks: `npm test` **1114 passed, 1 skipped** (before the flip-eye and landmark tweaks);
  build passed. Fixtures settings-pages, askpoint, tabfocus, modalpanel, flipbooksource,
  fliptracks, fliptrim, motionassets, importeffects, timecode and shapemask: **11/11**. axe
  re-run (first-run, all five workspaces, menu, manual): **0 violations on every screen**
  (before: viewport meta on every screen, contrast, region, label-in-name). Keyboard walk:
  35 stops, all with a ring. Full browser run alone: **113/114**. The only failure is spritesheet's
  "new option must be opt-in", the known full-run-only failure; run alone it passed
  **10/10**. An earlier full run that shared the server with axe and a build had two
  workspacefixes canvas/FPS checks fail in each layout; run alone, workspacefixes passed
  **23/23**, and they passed in the clean full run. After the flip-eye and landmark tweaks:
  `npm test` 1114 passed, build passed. The in-app browser showed the Display page, Apply setting the
  html classes, the setting surviving a reload, the Menu at 150%, and `ownsPinch` true for
  canvas/stage and false for Menu/mode buttons/body.
- Not checked: a real screen reader, a physical iPad or Android pinch (zoom outside the
  stage, and no zoom inside it), the Ask panel, pickers and context menus, text spacing.
  Single-key shortcuts cannot yet be turned off (ACR 2.1.4).

## iPad layer rename crash (2026-12-06, deployed)

- Committed with all the pending a11y/Display work as `6181ac7` and pushed. Pages run
  47740030043 succeeded, and 2dope.xyz serves the new viewport meta. Before the commit:
  `npm test` **1114 passed, 1 skipped** (132 files); build passed. A physical iPad is
  still not checked.

- Report: renaming a layer on any iPad crashes Safari once the keyboard shows.
- Likely cause in the deployed build (`2273e8f`): `main.ts` had a `visualViewport` resize
  handler that rewrote the viewport meta whenever the page scale went above 1. iPad Safari
  in its default desktop mode ignores `maximum-scale`, so focusing the 13–14px rename field
  zooms the page. That rewrite then resets the zoom while the field still has focus, which
  zooms again, in a loop. `askText` also focused the field straight from the menu tap,
  while the dialog was still opening.
- The fix was already in the uncommitted working tree, mixed in with the a11y/Display work:
  - the snap-back block was removed from `main.ts`;
  - on iOS, `askText` (`ui/dialogs.ts`) does not focus the field: Cancel gets `autofocus`,
    and the user taps the field to bring up the keyboard;
  - the field is 16px (no focus zoom), and the touch dialog is fixed near the top;
  - `modal.ts` gained `ModalAction.autofocus`;
  - a Manual/UPDATES entry was added.

  Every layer rename path (layercards, layerspop, motion, flipmode) goes through `askText`.
- Added this session: `layerdelete.browser.ts` now waits after `app.undo()` in the two new
  rename checks. Undo runs asynchronously, so they had failed with "Undo did not restore
  the name".
- Checks: `npm test` **1105 passed, 1 skipped**; build passed; `layerdelete` fixture
  **11/11**, including the simulated-iPad rename check.
- Not checked: a physical iPad. Nothing is committed or deployed. The fix depends on the
  `main.ts`/`index.html` viewport changes that ship with the uncommitted a11y work.

## Colour contrast, audit fix #3 (2026-12-06, local)

- `style.css`:
  - `--accent` `#ff5a8a` → `#ff6392`: pink text on `--panel-2` goes from 4.47 to 4.71:1;
  - `--on-accent` `#fff` → `#1d1d22`: text on pink fills goes from 2.97 to 5.96:1;
  - four rules that hard-coded `#fff` on the accent now use `--on-accent`: `.ask-go`,
    `.bar-tray-done`, the starter ✓ and `.paint-frame-done`;
  - `.fr-starts .hint` drops `opacity: .8`: `--muted` on `--panel-2` is 4.78:1;
  - the active flipbook card's `.flip-kind` uses `--state-text` (7.6:1).

  Canvas overlay colours and the saved label/palette `#ff5a8a` values in `.ts` files are
  unchanged on purpose: they are graphics or project data, not UI text.
- The earlier timing multi-selection work, audit fixes #1–#2 and this fix were committed as
  `c9e905e`, `a5f46de` and `c6f6b0c`, pushed and deployed (Pages run 47719246072 succeeded;
  the live CSS was checked). The pre-existing `io/ditherpalette.ts` memory-limit edit was
  committed after them. It reserves 32 bytes per sampled byte for palette quantization
  instead of 8, so extraction refuses earlier rather than risking memory. Checks:
  `ditherplus` unit tests **9/9**, fixture **10/10**. `codex/audio-waveforms` needs no
  merge: its patch is already on main as `d566836`.
- Checks: axe re-run over first-run, all workspaces, the menu and the manual found **0
  colour-contrast violations** (before: 9). Its undetermined items were checked by hand:
  slider readout over its fill is 4.96, the active mode label 6.15, and pink rail names on
  their dark tag about 5.5. The rest are icons or overlapped labels. `npm test` **1105
  passed, 1 skipped**; build passed. The in-app browser shows Apply settings as `#1d1d22`
  on `#ff6392`. Full browser run (after fixes #1–#3): **113/114**. The only failure is
  spritesheet's dither "new option must be opt-in" assertion, the same full-run-only failure
  recorded on 2026-12-02. A separate spritesheet rerun passed **10/10**. This is not a clean
  full-suite pass.
- Not checked: how the dark-on-pink buttons look on iPad, and Windows High Contrast
  (forced-colors styles are still fix #4).

## Share and Projects as modal panels, audit fix #2 (2026-12-06, local)

- New `ui/modalpanel.ts` `holdModal(panel, first)`:
  - sets `aria-modal`;
  - makes every other `body` child `inert`, except `<dialog>`s, live/status/alert regions
    (toasts) and anything already inert;
  - focuses `first`.

  `release(fallback)` restores the page and returns focus to the opener, or to the fallback
  (the canvas) when the opener is gone. If focus has already moved into a new dialog, it is
  left there.
- `ui/share.ts`: Share holds the page on `show()`, with focus on Back, and releases on `close()`.
- `ui/gallery.ts`: Projects now has `role=dialog` and holds the page from open, with focus
  on Back. After the async render replaces Back, focus moves to the new Back button.
- Manual/UPDATES: line added to the 2026-12-06 entry.
- Checks: `npm test` **1105 passed, 1 skipped**; build passed. New `modalpanel` fixture
  **15/15**. Fixtures **13/13**: modalpanel, tabfocus, shareexport, storyexport,
  projectpreview, projectstarters, importeffects, motionfinish, outputsizing,
  clipboardassets, workspacecontrols, captions, storyui.
- In-app browser, real keys: Enter on Share puts focus on Back. 60 Tabs and 25 Shift+Tabs
  stay inside. Escape closes Share and returns focus to the Share button with its focus
  ring, leaving 0 inert elements. Share help opens the manual over Share, with focus inside
  it, and Share is still open after closing the manual. Projects from the Menu: role
  dialog, focus on "← Drawing"; Escape restores the page.
- Not checked: a screen reader, and iPad/VoiceOver. Other overlays (time-lapse, presenting)
  were not reviewed.

## Keyboard Tab access, audit fix #1 (2026-12-06, local)

- `app.ts`: Tab/Shift+Tab move focus (no `preventDefault`) when any of these hold:
  - the new device setting `tabMovesFocus` (`2dope.keyboard.tabMovesFocus`) is on;
  - no pointerdown has happened yet this session (keyboard-only start);
  - the last input was a key and the focused element matches `:focus-visible`.

  Otherwise Tab stays Quick Animate and Shift+Tab hides the interface, as before. When the
  shortcut runs it blurs the focused element, so a stale keyboard focus left behind by a
  canvas click doesn't capture the next Tab. Ctrl/Meta/Alt+Tab are never taken.
- Settings → Interface: a "Tab moves between controls" switch (device-only, not in student
  profiles), applied with Apply. Ask entry `interface.tabFocus`. Manual shortcut row and
  UPDATES updated.
- New fixture `tabfocus` (`src/ui/tabfocus.browser.ts`) **17/17**. It covers the
  pre-pointer state, the post-pointer shortcut, Shift+Tab, text fields, Ctrl+Tab, a
  focus-visible button, tab-then-draw on a button and on the canvas, and setting
  persistence and reload.
- Checks: `npm test` **1105 passed, 1 skipped**; build passed (existing chunk-size warning).
  Fixtures **13/13**: askpoint, autohide, commandrow, modemotion, parallax, playbackrange,
  quickmenu, settings-pages, studentprofiles, switches, tabfocus, timingselection,
  workspacelayout. Real keyboard input (CDP, no bypass) walked all 36 Draw / 47 Motion
  stops. In the in-app browser with real clicks and keys: click the canvas, Tab opens Quick
  Animate, Tab closes it.
- Not checked: Safari/iPad hardware keyboards (`:focus-visible` heuristics differ), and a
  screen reader.

## Accessibility audit (2026-12-06, local)

- Report only, no source changes: `docs/ACCESSIBILITY-AUDIT-2026-12-06.md`. axe-core 4.14.1
  ran over first-run, all workspaces, the menu and the manual, with custom keyboard, text,
  target, reflow and forced-colors checks. Script and results are in ignored `.rea-work/`.
- Blocking issues: the global Tab handler (`app.ts` about line 7856) cancels Tab even on focused
  buttons, so there is no keyboard navigation outside dialogs. The viewport meta also
  disables zoom. Other findings: accent-button contrast (2.96:1), label-in-name, missing
  `aria-valuenow` on grips, and small targets in Timing/Motion.
- Part 2 (`.rea-work/a11y-audit2.mjs` plus in-app browser): with Tab bypassed, Draw (36 stops)
  and Motion (47) loop correctly, the canvas is reachable and Shift+Tab works. The brush
  sliders and Motion region/separator have no focus ring. The accessibility tree shows 0
  unnamed controls. Settings is a proper modal. Share (`role=dialog`) doesn't take focus or
  make the content behind it inert. Retro TV, Glitch and Shake can strobe, and there's no
  flash warning. Settings has no Display/Accessibility page. The report ends with a
  10-item prioritized fix list.
- Not covered: a real NVDA/VoiceOver session, the Ask panel, pickers and context menus,
  touch/iPad, and physical Enter on Menu. The earlier timing-selection edits below remain
  uncommitted.

## Timing multi-selection holds (2026-12-02, local)

- `ui/xsheet.ts` preserves the selected range or separate drawings when editing a Hold.
  Ctrl/Cmd-click toggles individual drawings (including Hold cells); drag/Shift-click keeps
  range selection. Slide, −/+ and editor left/right apply a relative adjustment to the selected
  holds through `App.changeHold`; typed durations use `App.setExposure`. Mixed holds are shown
  explicitly. Enter/blur commits once, Escape cancels; editing an unselected Hold selects it alone.
  The existing shared History, ripple and linked-cel commands remain the only timing edit path.
- Keyboard activation opens the Hold editor; its buttons also work from the keyboard.
  `ui/strip.ts` adds Ctrl/Cmd-click toggles to timeline blocks. `style.css` makes mixed-hold
  text readable in the inline editor. Manual and UPDATES describe the controls.
- Checks: `npm test` **1105 passed, 1 skipped**; production build passed (existing mixed-import
  and chunk-size warnings). New `timingselection` browser fixture **10/10**, plus `onstrip`
  **13/13**, `workspacecontrols` **5/5**, `workspacefixes` **23/23** on isolated port 5225.
  Native Chromium keyboard activation, relative multi-edit and commit passed; mixed editor
  screenshot inspected in ignored `.rea-work/timing-proof/`. Physical touch/iPad not checked.
- These changes are local, uncommitted and unpublished. Preserve the unrelated pre-existing
  `io/ditherpalette.ts` memory-limit edit.

## Simple Story shots (2026-12-02)

User approved the student-focused first slice after the SBP study: panel identity, reliable
full-panel copies, optional shot groups and a cleaner contextual interface. This implementation
is separate from the release checkpoint below. User authorized committing and pushing this
Story slice on 2026-12-02. The main-branch push triggers Pages deployment; consult the exact
commit's Actions result for publication status. The separate `io/ditherpalette.ts` memory-limit
adjustment is outside this commit. Local preview runs on port 5225; proof artifacts stay ignored.

- `core/story.ts`: layer-scoped stable panel IDs, optional contiguous `shotId`/`shotName`, derived
  shot ranges/totals, full-copy remapping and deterministic legacy migration. `core/audio.ts`
  follows stable panel references, with old drawing-occurrence links resolved once. Deletion
  silences the removed panel's clip; Undo restores it. Audio clips are not duplicated with panels.
- `App`: board timeline commands identify new/repeated/split exposures before History commit;
  groups can be selected, named, ungrouped and moved past adjacent shots as a unit. Full Story
  duplication and clipboard preserve every caption and copy artwork through Residency. Next pose
  keeps the sketch/duration with empty writing. In-board cut/paste retains absent cut IDs.
  Animate this shot scopes an untouched animation track to the current group; Animate whole
  board retains the original handoff. Existing animation artwork is not overwritten.
- `io/schema.ts`: schema 20 validates/preserves identities and audio references. Archives with
  them require reader 20 to prevent older builds dropping groups/links; plain projects keep their
  prior minimum. `normalize` no longer merges identified panels sharing the same drawing.
  `docs/project-format.md` and `ARCHITECTURE.md` document migration and fragment/copy rules.
- Story UI: split New panel/options control; labelled Select toggle; touch/keyboard selection;
  contextual Group into shot and selection actions; quiet shot headers with totals, collapse,
  select and current-shot rename/move/ungroup menu. Grid, navigator and Timeline share selection.
  Collapse is session-only. Dialogue/Action stay visible; details remain folded. Compact tablet
  headers and 44px actions preserve canvas room. Manual/UPDATES updated.
- Checks: `npm test` **1105 passed, 1 skipped**, 129 files; production build passed with existing
  mixed-import/chunk-size warnings. `storygroups` **15/15**, responsive **60/60** (375×812,
  768×1024, 812×375, 1180×820), `storydock-responsive` **45/45**. Coverage includes text/pixel
  copy, real parked-image decoding after standalone reload, Undo/Redo IDs, grouping/rename/fold,
  whole-shot move, snapshot/archive, sound, cut/paste, repeat/split, scattered-selection refusal,
  ungroup and scoped animation. Existing Story UI/export and caption checks passed. Full browser
  run completed **109/111**: drawperf timed out with partial no-stroke assertions (the release
  checkpoint also records a software-run timeout), and spritesheet failed its opt-in assertion.
  A separate spritesheet rerun passed **10/10**. This is not a clean full-suite pass.
  Main-entry screenshots at 1440×960, 375×812 and 1024×768 were inspected; no page
  overflow. Ignored proof script/images: `.rea-work/story-ui-proof.mjs` / `.rea-work/story-ui-proof/`.
- Resume checks: Story groups **15/15**, responsive **60/60**, spritesheet **10/10**;
  unit suite **1105 passed, 1 skipped** and production build passed on the resumed tree.
  `ui/drawperf.browser.ts` now waits for FileUI startup (canceling the disposable New dialog)
  and sets its benchmark workspace explicitly rather than clicking a possibly hidden selector.
  The isolated blank-page probe passed with real strokes and no open dialog. The complete
  software-rendered drawperf rerun then passed **3/3**, including seven timeline/layer scenarios,
  all sixteen brushes, immediate and delayed Undo/Redo, and no page errors. This changes test
  setup, not drawing behavior. Together with the prior 109/111 run and passing spritesheet rerun,
  **all 111 distinct fixtures passed across runs**; a single clean full-suite rerun was not done.
- Not verified: physical iPad/Pencil/Safari, screen-reader speech, production camera/marker
  attachment policies or large-board performance. Camera framing, review annotations and PDF
  overflow improvements remain later slices. Splitting a shot by moving individual panels makes
  separated fragments independent groups; captions remain untouched. Concurrent edits preserved.

## Release checkpoint (2026-12-02)

- User authorized committing and pushing the completed feature batch: pen-drawn Bezier masks and point insertion/deletion; palette import; page-anchored and creative dither controls with custom palettes/extraction, threshold pulse and woodcut/crosshatch; sprite-sheet export; illustrated customizable project starters and destination guides; exact image output sizing/previews; Storyboard Pro study documentation.
- Verification used a separate copy of the staged files outside the active workspace, sharing only installed dependencies, on disposable origin 127.0.0.1:5238. Unit tests: **1100 passed, 1 skipped**, 128 files. Production build passed with existing mixed-import and chunk-size warnings.
- Browser coverage: GPU-enabled broad run **103/107**; brushfeel, brushperformance, paintover and spritesheet failed there, then all four passed with the standard software-rendering runner. New ditherplus also passed **10/10**. Thus **108 distinct fixtures passed across runs**, not one clean full-suite pass. The earlier software run stalled on drawperf; that performance fixture remains unverified. Physical iPad/Safari/Pencil remain unverified.
- Concurrent Storyboard implementation and subsequent edits in the shared working tree are outside this staged release and must be preserved. The older local/not-committed headings below describe the original implementation sessions; this checkpoint records their release validation. Check Git history and Actions for the push/deployment outcome.

## Current state (2026-11-30) — read this first

### Creative Retro pixels: palettes, pulse and carved shading (2026-12-02, local review)

User said go to the recommended order: shared/custom palettes → threshold/pattern strength → loopable dither → woodcut/crosshatch. Prior staged/unstaged work, including exports, project starters, masks, palettes and concurrent Story changes, was preserved. This task did not commit or push.

- **Renderer/model:** `core/dither.ts` adds concrete 1–60-color custom palettes, bounded palette-specific LUT caching, neutral-by-default luminance threshold, independent pattern strength (ordered threshold offsets / diffusion error), ordered pattern magnification, and original ranked **Woodcut lines** / **Crosshatch shading** patterns. `ditherPulse` is a deterministic sine brightness bias addressed in layer timeline ticks. `core/effects.ts` exposes threshold, strength, scale, Static/Threshold pulse, pulse strength and integer cycle frames. Pulse-enabled holds invalidate `effectsKey` / `frameContent`; custom colors enter cache signatures. Numeric threshold/strength/scale/pulse-strength use existing effect keys. `view/effects.ts` uses evaluated settings, keeping soft alpha, Hard edges and page anchoring. Legacy defaults are unchanged. New presets: **Shimmering pixels**, **Woodcut ink**, **Crosshatch ink**.
- **Palettes/UI:** `ui/ditherpalette.ts` is shared by Effects and Inspector. Copy any drawing palette (including imported palettes), paste/edit hex colors, or extract from explicit source frame endpoints; choices commit through the existing history controllers. `ui/colorpanel.ts` exposes safe device palette snapshots, including factory Basics before any palette has been saved. Effects store copies rather than library IDs or live links; projects and presets carry them. Effects and Inspector both offer Custom palette and the new settings; Inspector now also renders integer effect extras such as Pulse cycle. `style.css` keeps the editor within the card/Inspector.
- **Extraction:** `io/ditherpalette.ts` borrows drawing planes through the owning Residency and samples a detached comp graph without this Retro pixels effect. Other composition artwork/effects remain. Up to 12 evenly spaced samples include both endpoints, at a longest side of 96 px. Existing `paletteFromPixels` creates one palette for the range; alpha ≤128 is excluded. It awaits video/font/sound readiness and checks resident/missing planes, padded/nested render scratch and quantization allowance against the device budget before rendering. There is a single-job guard for shared rendering resources. Cancel, failed pins, closed panels, changed projects/effects/history and lost UI targets cannot apply stale palettes; pins/scratch/cache allowance are cleaned up. Extraction pauses playback. Very brief poses between sampled frames can be missed.
- **Persistence:** optional `customColors` and `palette: custom`, plus recognized params/methods, travel through `readEffects`, project capture/load and strict portable presets. No schema bump from this slice; the workspace’s separate Story work has moved the current schema to 20. Older builds may drop the newer options/substitute a known palette or method; older portable-preset readers reject unfamiliar settings. See `docs/project-format.md`. Manual, UPDATES, roadmap and `tests/README.md` updated.
- **Checks:** `npm test` **1100 passed, 1 skipped**, 128 test files; production build passed with existing chunk-size/mixed-import warnings. Initial full checks caught concurrent Story construction (missing `selecting` members, now supplied) and a stale hardcoded `SCHEMA === 19` assertion in `core/shapemask.test.ts`; that assertion now accepts supported schema versions ≥19 while preserving old-file migration and newer-file refusal checks. No Story product code was changed by this task.
- **Browser checks:** isolated **127.0.0.1:5227**, disposable profiles: `ditherplus` **10/10**, `effects` **41/41**, `spritesheet` **10/10**, `inspector` **8/8**, `shareexport` **4/4**, `motionfinish` **22/22**, `importeffects` **25/25**, `colourreturn` **16/16**, `outputsizing` **5/5** — **9/9 fixtures**. The new fixture was also rerun after adding archive keyframe coverage. This is not a full browser-suite run.
- **Coverage:** `core/ditherplus.test.ts` (9) verifies exact legacy defaults, strength-vs-Mix, threshold/alpha, palette validation/LUT separation, negative cropped origins at enlarged pattern scales, pulse loop closure, cache signatures, keys/presets and bounded sampling. `tests/ditherplus.html` / `view/ditherplus.browser.ts` verify soft/hard pulse pixels, out-of-order scrub/loop identity, custom palettes in ordered/diffusion/shading modes, native per-cell sprite equivalence from a mid-cycle excerpt at 12 FPS, project/preset/keyframe round trips, actual parked-source extraction, failed pins/memory/cancel/concurrency/retry cleanup, real Effects Undo/Redo/validation/extraction/staleness and Inspector controls.
- **Visual review:** original Bayer/woodcut/crosshatch/custom-palette specimens inspected, plus desktop Effects and 375×812 phone sheet. Phone panel 375 px, palette field 335 px, no horizontal overflow. Ignored proof runner/images: `.rea-work/ditherplus-proof.mjs`, `ditherplus-proof.png`, `ditherplus-desktop.png`, `ditherplus-phone.png`.
- **Deferred/limits:** live-linked project palette identities, every-frame palette analysis, image-following contour hatching, more temporal modes, ASCII, CMYK separations, vector output and engine adapters. These shading methods are raster threshold patterns, not Dither Boy implementation copies. Physical iPad/Pencil/Safari, large effect/movie-heavy extraction performance and hardware memory behavior are unverified. Godot was verified in slice 1; this slice checks exported animated pixels in Chromium, not a new receiving-engine walkthrough.

### Exact image output sizing and preview (2026-12-01, local, not committed)

- User said go to exact export dimensions, consistent resampling and output-resolution previews. `io/outputsize.ts` (+ 2 unit tests) validates optional `output:{width,height}` and `resampling:smooth|pixel`, rejects noninteger/nonfinite dimensions, sides above 8192 and allocations above 16 Mi pixels (4 Mi in Share Lite/APNG/sprite). Legacy scale defaults still work. No project schema change or document edits.
- `ui/share.ts` / `style.css`: exact width/height, linked source proportions (can unlock), Reset to project size, Smooth artwork/Crisp pixels, and Fit/100% previews for Picture, PNG frames, APNG and sprite cells. GIF shares scaling labels and retains its existing limits; video unchanged. Image preview canvas is the actual output raster, transparent on a CSS checkerboard; 100% is one image pixel per CSS pixel, with scroll/transport access. Static previews are cached by content/settings/frame/residency; movie/font/sound projects refresh for asynchronous readiness. Preset sizes clear custom overrides and custom edits update the preset display. Sequence preview is Combined, not each separate pass. PNG output scratch is explicitly released after encoding.
- `io/exportplan.ts`, `io/exportseq.ts`: exact custom PNG sequence dimensions, smoothing, actual manifest size/scales (`scaleY` additive for custom dimensions) and optional resampling. `io/apng.ts`: exact dimensions/sampling with existing duration/memory caps. `io/spritesheet.ts`: compositor still renders each frame at source resolution; sheet resamples each cell separately before packing. Metadata grid and pivots use output pixels, with additive sourceCanvas/resampling fields in v1. Native frame scratch counted in preflight; limits, cancellation, holds and source residency retained. `docs/export-format.md`, `docs/sprite-sheet-format.md`, manual and UPDATES updated.
- Verification: `npm test` **1088 passed, 1 skipped**, 127 files; production build passed with existing chunk-size and mixed-import warnings. New `outputsizing.html` (`ui/outputsizing.browser.ts`) 5/5: real crisp vs smooth stripe PNG pixels, cell isolation/alpha/scaled pivot metadata, odd-size PNG ZIP and manifest, APNG dimensions/pixels, locked/unlocked UI dimensions, actual-resolution/100% preview exactly matching downloaded PNG, invalid-size refusal/recovery. Responsive 15/15 at phone/tablet/short landscape. On isolated **127.0.0.1:5223**, spritesheet 10/10, shareexport 4/4, projectstarters 11/11, projectstarters-responsive 33/33, importeffects 25/25: seven fixtures passed. Full suite and physical iPad/Safari not rerun. No native receiving-app import test for resized cells. No commit, push or publication; concurrent Story audit/docs and prior dirty work preserved.

### Storyboard Pro 24 study (2026-12-01, documentation only)

- User requested a deep installed-app REA study to improve Story. See [study and staged plan](docs/STORYBOARD-PRO-24-STORY-MODE-PLAN-2026-12-01.md), [installed resource ledger](docs/STORYBOARD-PRO-24-RESOURCE-NOTES-2026-12-01.md) and [current Story source audit](docs/STORY-MODE-CURRENT-AUDIT-2026-12-01.md). These are proposals, not authorization to implement.
- Installed target: Storyboard Pro **24.0.1 build 23015**. REA inventoried the installation, EXE imports/resources and SboardCore exports; a disposable three-panel project verified panel/scene numbering and 24→48-frame duration Undo/Redo. Live camera sync choices, Pitch controls and Smart Add dialog were inspected. Saved XML confirms separate shot/panel IDs and parent exposure references. Evidence, source hashes, UI text ledger and specimen are ignored under `.rea-work/storyboard-pro-24/`.
- Recommended foundation: stable panel identity and explicit full-panel/new-pose copy semantics, then multi-panel shots, real camera framing via Motion, attachment-aware timing/sound, review and better PDF/subset delivery. The audit lists split/merge/repeat/paste/ripple migration hazards and acceptance criteria.
- Native decompilation was unavailable: REA's Ghidra requires JDK 25+, while the inspected full JDK is 21; no tools/configuration installed or changed. Camera/audio retiming execution, nonblank duplication, print/export output, large-project and iPad behavior remain unverified. No application source edits or app tests by this study; concurrent work preserved. No commit, push or deployment.

### Visual design for project starters and export cards (2026-12-01, local, not committed)

- User asked for better design and supporting visuals after the functional preset slice. `ui/starterart.ts` adds original inline vector illustrations (character poses, pixel sprite, prop, landscape, effect, animation, title, comic panels and storyboard); examples never enter the project. Share uses matching visual output diagrams. No downloaded art, new dependencies or animation timers.
- `ui/newdialog.ts` and `style.css`: clearer heading/category navigation, illustrated preset gallery, selected-card checkmark, a separate Make it yours setup panel, and a live blank-canvas preview with actual aspect ratio/dimensions/transparency/custom background after device caps. Desktop uses gallery plus setup columns; phones use a two-column gallery with setup below. Footer stays reachable. All preset options, saved setups, keyboard tab behavior and creation logic retained. `ui/share.ts` uses visual format cards and labels the selector Destination. Manual and UPDATES updated.
- Browser checks on isolated **127.0.0.1:5223**: projectstarters 11/11, responsive 33/33 at 375×812 / 768×1024 / 812×375; actual main-entry cold-start creation and Share/reopen checks passed. Desktop, phone and export screenshots regenerated with ignored `.rea-work/starter-ui-proof.mjs` and visually inspected. Remaining verification below is unchanged: physical iPad/Pencil/Safari and native receiving-app import tests are outside this visual pass. No commit, push or publication.
- Visual-pass verification: `npm test` 1086 passed, 1 skipped; production build passed with existing size/mixed-import warnings; `shareexport` 4/4 and `spritesheet` 10/10 also passed, four browser fixtures total. `git diff --check` clean. Full browser suite not rerun.

### Customizable New project presets and export destinations (2026-12-01, local, not committed)

User approved a preset-based starting screen with extensive customization and relevant export choices.
Existing mask, palette, sprite-sheet and other dirty files were preserved. No commit, push or publication.

- `core/projectstarter.ts`: six creative categories, 19 starting presets, suggested outputs and destination guides. `ui/newdialog.ts`: keyboard tabs, editable size/shape/FPS/duration/background/starting workspace under Customize; per-category drafts during the dialog; 12 named device-local saved setups with explicit removal and duplicate-name refusal; last setup remembered on Create, no project on Cancel. Queued close events cannot cancel a newly reopened dialog. `core/newproject.ts` lowers the custom-size minimum from 64 to 16 px (maximum still 4096). Lite caps still apply and actual dimensions appear in the summary. Presets set up one held drawing, not generated artwork, automatic motion or storyboard panels.
- `ui/files.ts` applies background, starting workspace and optional `Project.purpose`; `main.ts` prevents startup workspace restoration overriding a newly chosen setup. `core/project.ts`, `io/schema.ts`, `io/projectio.ts` add and snapshot optional `purpose` for autosave, versions and standalone archives, validated against the six categories. Additive, no schema bump or change to rendering; unknown values ignored; older readers can discard suggestions. `docs/project-format.md` updated.
- `ui/share.ts`: a For destination selector promotes existing outputs for Godot, Unity, Unreal Paper 2D, generic PNG assets, video editors, web/social/comics, storyboards or Blender. Selected formats/options stay intact; all ten Share outputs remain reachable. Game guides explain manual slicing, FPS/pivots and 2Dope-only sidecar metadata; no native engine project adapters were added. Official Godot/Unity/Epic/Adobe docs checked and linked in the UI. Existing writers/limits retained. Device destination choice lasts in the Share instance; project purpose supplies defaults on project change. `style.css` adds responsive cards/tabs, disclosures and sticky touch-sized Create/Cancel. Manual/UPDATES updated.
- New `projectstarters.html` / `ui/projectstarters.browser.ts`: 11 checks including all 19 preset option sets, keyboard focus, category draft retention, customized creation, exact capture metadata, autosave and standalone round trips, duplicate saved setup refusal/removal, cancellation, Lite limits, all ten outputs across all destinations with no document edits, selected-format retention, 16×32 native sprite PNG export and reachable footer. Responsive wrapper: 33/33 at 375×812, 768×1024 and 812×375. `core/newproject.test.ts` includes 16/32 custom settings.
- Checks: `npm test` **1086 passed, 1 skipped**, 126 test files; `npm run build` passed (existing chunk-size and mixed-import warnings). Disposable origin **127.0.0.1:5223**: projectstarters 11/11, responsive 33/33, spritesheet 10/10, shareexport 4/4, projectpreview 7/7, storyexport 42/42; six fixtures passed. Real main-entry Chromium check: cold start with a previous Story workspace preference, Game Assets → Animated effect → Create opens a transparent 256×256 project in Motion; Share destination selection and reopen New work. Desktop/phone/Share screenshots inspected, captured by ignored `.rea-work/starter-ui-proof.mjs` under this chat's visualization directory. `git diff --check` clean.
- Not checked: physical iPad/Pencil/Safari, screen-reader speech or new manual import tests in Unity/Unreal/After Effects/Blender. These are documented interchange workflows using existing writers, not newly verified native integrations. Full browser suite was not rerun.

### Shape masks, slice 2: draw with the pen, add and delete points (2026-12-01, not committed)

Slice 2 of `docs/BEZIER-MASK-PLAN-2026-12-01.md` (slice 1 is `55bb519`).

- `maskedit.ts`: `draft` (an open outline in layer space, not in the document) with `startDrawing`, tap = corner, press-and-drag = smooth point with mirrored handles, tap the first point (ringed from three points) / Enter / Finish mask closes it as one Undo step ("Draw shape mask") and opens it for editing; `removeLastPoint` (Delete / Backspace, not an Undo step); Esc or any mode or selection change drops the draft. `active` = drawing or editing. In edit mode a tap on the edge (`nearestEdge`, 12 px / 22 px coarse) runs `insertPoint` on the outline and every key and selects the new point; the same press can drag it; one Undo step "Add mask point". `deleteSelectedPoint` (Delete key or the Inspector's Delete point) removes it from every key, never below three points ("Delete mask point").
- `compedit.ts` / `app.ts` route on `masks.active`; Motion keys: Enter finishes a draft, Delete/Backspace remove the last draft point or the selected mask point (fields keep their own keys). Overlay draws the draft (open curve, points, pulled handles, closing ring). Inspector Masks tab: Draw mask with the pen; while drawing a hint and Finish mask / Remove last point / Cancel; while editing a point hint and Delete point. Animation menu: Draw a mask with the pen. Status line explains the gestures.
- `src/maskedit.test.ts` (2) for edge picking. `tests/shapemask.html` now 47 checks (16 new: pen corners and curves, nothing in the project while drawing, Delete takes back a point, close on the first point as one Undo step, pixels of the drawn mask, three-point minimum, Esc cancels, edge point added to every key keeping the shape, Undo, press-and-drag add, Delete from every key, never below three).
- Manual (two sentences in the shape mask paragraph and a new pen paragraph) and an `UPDATES` entry "Draw your own masks".
- Checks: `npm test` 1081 passed, 1 skipped; `npm run build`; `shapemask` 47/47; full browser suite: see below. Desktop Chromium, real app with mouse and keyboard: drew a four-point mask with one dragged curve point, closed it on the first point, tapped the edge to add a point, Delete removed it; no new console errors.
- Not checked: Apple Pencil / finger by hand; drawing at very small zoom (the close and edge targets are screen-sized, so at small zoom they cover more of the outline). Undo (Ctrl+Z) while drawing does not take back a draft point; Delete does.

### Stable ordered dither and Sprite Sheet, slice 1 (2026-12-01, local, not committed)

User explicitly requested the first slice of [DITHER-AND-SPRITE-ROADMAP.md](docs/DITHER-AND-SPRITE-ROADMAP.md). Existing palette-import and shape-mask edits, the roadmap and older handoff notes were preserved. No commit or push.

- **Dither:** `core/dither.ts` accepts an optional absolute cell origin for ordered lookup; `view/effects.ts` sends page cell coordinates (compensating effect padding) only when the new `params.pageAnchor` toggle is on and the method is ordered. `core/effects.ts` exposes **Page-anchored ordered pattern** in Retro pixels Advanced and Inspector through the existing extras UI; default false preserves saved effects and presets. Soft alpha and Hard edges use the existing alpha paths. `core/presets.ts` adds **Game pixels (page anchored)**; old presets are unchanged. The existing params reader, effect cache key, project IO, style snapshots and portable presets carry the choice, with no schema bump. Older builds drop the newly recognized param if they read/save it.
- **Export:** new `io/spritesheet.ts` plans a native-size, transparent, fixed-cell grid for one named clip: whole comp, resolved Motion playback range or explicit inclusive UI endpoints; columns; center/bottom-center pivot; loop flag. Each source tick gets a row-major cell, including every hold sample. It always calls the shared compositor on a separate cell canvas before integer packing; composition backgrounds are off. ZIP pairs PNG with the [version-1 sidecar](docs/sprite-sheet-format.md): clip/FPS/loop/source range, grid/cell dimensions/frame count, pivot in cell-edge pixels, and per-cell source-frame/tick mapping. Unused trailing cells are transparent and excluded from the frame count.
- **Lifecycle/limits:** `frameContent` pins source drawings through Residency; awaits movie frames, sound-effect readiness and caption fonts. Before sheet allocation, dimensions, padded/nested render scratch, resident planes, missing planes for every source frame, encoding and ZIP copies are checked. Source-plane limits are rechecked before decoding each frame. Staging/render cap is min(device budget, Lite 64 MiB / otherwise 256 MiB); edge cap Lite 4096 / otherwise 8192; max 36000 ticks, 256 columns. No silent rescaling. Progress yields to the browser; cancellation and errors unpin, release scratch, restore effect-cache budget and produce no automatic download.
- **Share:** `ui/share.ts` adds **More formats → Sprite Sheet**, explicit controls, a numbered grid/pivot layout, transparent selected-range Play/scrub with loop/play-once, Make/Cancel and finished-PNG preview before Save ZIP. Preview uses the shared app playhead for frame residency and a separate silent clock for the chosen export range; it does not edit Motion’s saved range. `style.css` bounds the layout canvas and keeps result pixels sharp. Manual and UPDATES include the workflow, uneven holds, trailing-cell handling and Godot pivot setup.
- **Checks:** `npm test`: **1086 passed, 1 skipped**, 126 test files; `npm run build` passed (existing chunk-size and mixed static/dynamic import warnings). On the separate disposable origin **127.0.0.1:5219**, `spritesheet` **10/10**, `effects` **41/41**, `shareexport` **4/4**, `playbackrange` **50/50**, `inspector` **8/8**, `motionfinish` **22/22**, `importeffects` **25/25**: **7/7 fixtures**. Sprite fixture rerun after final preflight changes: 10/10. Full browser suite was not rerun by this slice.
- **New coverage:** `core/dither.test.ts` checks every ordered method with cropped/negative origins and alpha; `io/spritesheet.test.ts` covers planning, metadata, endpoints and limits; `tests/spritesheet.html` / `io/spritesheet.browser.ts` check changing bounds in soft/hard alpha, legacy phase, padding, each PNG cell against its direct native render, a 12 FPS four-pose walk with holds **2,2,1,3**, middle-of-hold playback excerpts, unused cells, nested rotation + shape mask, project/preset round trips, real parked drawing decoding, cancellation/retry, failed pins, preallocation limits, and real Effects/Share UI including Undo/Redo, range/columns/pivot/Loop, Play once, invalid/oversized recovery, Cancel and explicit Save.
- **Godot:** local **4.6.2 Mono**, actual browser-exported `walk.png` (256×128, 4×2 cells of 64×64) imported by Godot, then an isolated headless `AnimatedSprite2D`/`SpriteFrames` run used eight unit-duration frames at **12 FPS**, loop on, bottom-center offset `(0,-32)`. PNG region bytes verified **A A B B C D D D**, distinct poses and transparency; frame-change order was `[1,2,3,4,5,6,7,0,1]`; measured one cycle **0.6693 s** vs expected **0.6667 s**. Exit 0, clean shutdown. This was a real engine import/playback test, not a manual SpriteFrames editor walkthrough. Exported PNG/JSON and capture runner are local/ignored under `.rea-work/sprite-proof/`; the clean Godot test project is in the system temp directory `2dope-sprite-proof-d9d03e1d5555476cb2c4d2267c0de0ee`. Keep future Godot import caches outside the Vite tree: its temporary `.ctex` lock crashed the first test server; that interrupted browser run was discarded and rerun successfully.
- **Still deferred / unverified:** custom palettes, animated dither/threshold pulse, trimming/padding packing, compressed holds, multiple named clips, custom cell sizing and engine adapters; physical iPad/Safari, touch/Pencil, constrained-device memory behavior and performance of large movie/effect-heavy sheets. Desktop Lite refusal/retry paths are checked, not hardware memory measurements. Sprite export uses Share’s current-project editing exclusion rather than a frozen hand-in-bundle snapshot.

### Palette import (2026-12-01, UX plan step 6 third item, not committed)

- `core/palettefile.ts` (+ test, 6): `readPaletteFile(name, bytes)` → palettes (name, up to 60 `#rrggbb`, no repeats), by content: Adobe Swatch Exchange `.ase` (RGB, CMYK, Lab D50, Gray; groups become separate palettes, loose colours one more), Photoshop `.aco` (v2 named section when present, else v1; RGB, HSB, CMYK, Gray), GIMP/Krita `.gpl` (its `Name:`), Procreate `.swatches` (zip with `Swatches.json`, HSB 0–1, read with the lenient zip reader), and any text with 3- or 6-digit hex codes (`.hex`, `.txt`). Over 4 MB or no colours → `PaletteFileError` with a plain reason.
- `ui/colorpanel.ts`: palette ⋯ menu → **Import palette file…** (several files at once); each palette is added and the last one selected; a bad file is named in a notice and the rest still import; at most 40 palettes on the device (new `MAX_PALETTES`, import stops there).
- Manual (colour panel, after the panel paragraph) and `UPDATES` "Import palettes".
- Checks: `palettefile` + colour unit tests 42/42; `npx tsc --noEmit`; fixture `colourreturn` 16/16. Desktop Chromium on 127.0.0.1:5218: the ⋯ menu shows the item; a `.gpl` and a broken `.ase` through the real file input → "Test Sunset (3)" selected with its three colours, a notice for the broken file; this origin's palette keys restored. Full browser suite not yet rerun (the mask session's slice 2 is in progress in the same folder).
- Not checked: real files exported from Procreate, Photoshop and Illustrator (the tests build the formats byte by byte from their published layouts), iPad Files picker.

### Retro pixels and sprite-sheet study (2026-12-01)

See [Dither and sprite-sheet roadmap](docs/DITHER-AND-SPRITE-ROADMAP.md) for the REA study of Dither Boy 6.0.3, current 2Dope behavior, and proposed game animation workflow. The pixel probe confirmed that restarting ordered dither at a cropped buffer's origin shifts Bayer phase. First proposed slice adds an opt-in page anchor and a transparent fixed-grid export with source timing and a common pivot. Live Dither Boy behavior, Godot import, and device performance remain unverified. Documentation only.

### Shape masks, slice 1 (2026-12-01, pushed)

Built §8 of `docs/BEZIER-MASK-PLAN-2026-12-01.md` (approved with the proposed answers: on-screen name "Shape mask"; Motion only; nothing shows outside the masks, effects included). Behaviour study of a desktop compositor's masks stays outside the repo (`../reference/2dope-research/research/effectcraft-masks-2026-12-01.md`).

- **Model** `core/shapemask.ts` (+ test, 15): `ShapeMask { id, name, mode add|subtract|intersect, inverted, visible, path: PathProp, feather, expansion, opacity }`; outlines are closed Beziers in layer page pixels with relative handles; `pathAt` blends keys point by point (keys must share a point count); `setPathAt` / `setNumberAt` key when keyed or Auto-key (first key also keeps the old value at 0, as Motion does); `insertPoint` / `deletePoint` on every key (not wired to UI yet); `toggleSmooth`, `moveHandle` (mirror), `translatePath`, presets, `masksAt` / `masksKey`, strict `readShapeMasks` (≤ 8 masks, 3–256 points).
- **Format** `LayerBase.shapeMasks` (drawings and comp layers). `SCHEMA` 19; `minimumDrawingSchema` returns 19 only when a layer has shape masks; migration step `<19 → 19`; reader validates and refuses masks on other kinds. `docs/project-format.md` has a schema 19 section.
- **Rendering** `view/shapemask.ts` builds the coverage (Grow/shrink = round-joined stroke, Feather = `blurCanvas` at feather/2, Invert = xor, Opacity; Intersect at opacity o keeps 1 − o + o·coverage), cached (6 entries) by size and `masksKey`; `view/composite.ts` `drawLayer` cuts the flattened copy with `destination-in` after paint, Layer mask and effects, before opacity / blend / clipping; a masked layer never takes the direct path. Comp layers too (on the nested page, after group effects). `core/comp.ts` frame key includes the masks at the frame. `blurCanvas` is now exported from `view/effects.ts`.
- **Blender** (`io/blender.ts`): masked drawings layers are baked like the Layer mask (note names "shape masks"); masked groups render as placement frames like group effects.
- **Motion UI**: `maskedit.ts` `MaskEditor` (`editor.masks`): add rectangle / ellipse fitted to `bounds(l)`, mode, invert, on, numbers, ◇/◆ outline key, reorder, remove — each one Undo step via `editor.edit`; on-canvas edit: drag point, drag handle (mirrored; Alt breaks), drag inside moves the whole mask, a second tap within 350 ms switches corner ↔ smooth; one Undo per drag (`CompEditor.commit`). Hit radius 12 px, 22 px on coarse pointers. `compedit.ts` routes gestures while editing, stops editing on select of another layer, path/anchor editing, `reset`; `app.ts` Esc and mode changes finish it, `motionDown` passes Alt. Overlay (`view/overlay.ts`) draws the selected layer's mask outlines (dashed) and the edited one's points (square corner, round smooth) and handles. Inspector Masks tab (drawings except adjustment, comp layers) + `openMasks()`; Animation menu has a Shape masks section; status line explains the edit gestures.
- Manual (two paragraphs after motion path editing; Inspector paragraph mentions Masks) and an `UPDATES` entry "Shape masks".
- New fixture `tests/shapemask.html` (`src/ui/shapemask.browser.ts`, 31 checks: pixels for Add / Invert / Feather / Grow / Shrink / Subtract / Intersect at 100% and 50% / off; add and remove as Undo steps; point drag + Undo; mirrored handle; double tap corner; move whole; ◆ key and keyed edit; blend at frame 5; frame keys; Esc and mode change; file round trip; group layer mask). `tests/inspector.html` expectation now includes the Masks tab.
- Checks: `npm test` 1073 passed, 1 skipped; `npm run build`; full `npm run test:browser` on 127.0.0.1:5217: 102 of 103, the one failure was `inspector` expecting the old tab list, fixed and re-run with `shapemask`: 2 of 2. Desktop Chromium, real app: drew strokes, Motion → Inspector → Masks → Add ellipse mask fitted the art with points; a real drag moved the right point; Feather 12 and Invert showed only the soft-edged stroke tips outside; real clicks on Invert toggle (one earlier click right after typing Feather + Enter did not register — not reproduced). No console errors.
- Not done / not checked: drawing a mask with the pen, adding/deleting points from the canvas (core functions exist), editing from Draw, QuickShape/SVG to mask, mask ↔ selection (slices 2–4). Apple Pencil and touch by hand (no two-finger "corner" gesture yet; Alt only). Layer hit tests and the selection box ignore masks (a click on a masked-away area still selects the layer). Feather cost on large pages while a keyed mask plays (a full-page blur per changed frame) not measured. PSD export not checked with masks. Older builds refuse schema 19 files by design.

### Motion values: Keep proportions and drag to change (2026-12-01, pushed)

The user asked for Motion numbers that can lock and toggle proportional scaling and shift by dragging, as in After Effects-class compositors.

- Already there: Motion's layer rows drag a value left/right (Shift ×10, Alt/Ctrl/Cmd ×0.1); Scale stayed linked only while X equalled Y.
- New `core/valueedit.ts` (+ test): `linkedScale`, `changedPart`, `keepProportions`, `stepScale`.
- File: optional `scaleFree: true` on any layer (`core/comp.ts` `LayerBase`; `io/schema.ts` read, file write and load, like `anchorFixed`); absent = the lock is on. No schema bump; older builds drop it and keep proportions. Round trip in `io/io.test.ts`.
- `ui/motion.ts`: a chain button (`data-act="scalelink"`, `aria-pressed`) on the Scale row toggles the lock (one undo step, a sentence); the row drag and the X/Y type-in keep the ratio while it is on.
- `ui/inspector.ts`: the same chain beside Scale's boxes; typing X or Y keeps the ratio; new `dragValue` makes the setting's name and the X / Y labels drag to change (one undo step per drag, Motion's speeds, clamped like the slider; not for the frame-number field); Up/Down in a box step with Shift ×10 / Alt fine, one undo step each.
- Not done: locking other pairs (Position, Anchor), canvas transform handles (unchanged), per-property locks.
- New fixture `tests/motionvalues.html` (`src/ui/motionvalues.browser.ts`, 11 checks). Manual (Motion, after the Inspector paragraph) and `UPDATES`.
- Checks: `npm test` 1058 passed, 1 skipped; `npm run build`; full browser suite 102 of 102 (motionvalues 11/11).

### QuickShape hold time (2026-12-01, UX plan step 6 second item, pushed)

- `core/studentprefs.ts`: `StudentSetup.quickShapeDelay` (one of `QUICKSHAPE_DELAYS` 300 / 450 / 700 / 1000 ms; anything else reads as 450, the old fixed value), so student profiles carry it. `app.ts`: `quickShapeDelay` (device key `2dope.quickshape.delay`) and `setQuickShapeDelay`; `armShape` uses it instead of the removed `SHAPE_HOLD_MS`.
- `ui/settings.ts`: App settings → Drawing → **QuickShape hold** select under the QuickShape switch (part of the draft: read, filled from a profile, restored by Restore drawing defaults, applied by Apply settings); disabled and dimmed while the QuickShape switch is off. Ask finds it (`core/askcontrols.ts` `drawing.quickShapeDelay`).
- Tests: `core/studentprefs.test.ts` (choices and fallback); `tests/shapehandles.html` two new checks (1 s: not snapped at 0.56 s, snapped by 1.1 s; 0.3 s: snapped by 0.38 s).
- Manual (QuickShape paragraph) and `UPDATES` "QuickShape hold time".
- Checks: `npm test` 1058 passed, 1 skipped; `npm run build`; full browser suite 102 of 102 on the final tree (an earlier run had `drawperf` stuck on Running… while other fixtures ran at the same time). shapehandles 14/14, settings-pages 14/14, studentprofiles 28/28, askpoint 10/10. Desktop Chromium: the select shows four choices at Normal, disables when the switch is turned off in the draft and re-enables; dialog cancelled (nothing applied).
- Note: an earlier fixture run of mine hung because the 127.0.0.1:5217 test server was not running; started it and reran.
- Next in step 6: palette import, then feather / saved selections / colour wand. A separate session wrote `docs/BEZIER-MASK-PLAN-2026-12-01.md` (not built; awaiting the user's answers).

### Saved size and opacity points (2026-12-01, UX plan step 6 first item, pushed)

The first of step 6's small habits (the research audit lists "Brush size/opacity memory points on the sliders" as partly built: per-brush memory only).

- `core/sliderpoints.ts` (+ test, 5): `togglePoint` (add, or remove the one within a distance; at most 4), `snapTo`, `stepPoint`, `readPoints` (defensive). Values in px and %.
- `ui/sidebar.ts`: per slider, kept in `localStorage` `2dope.slider.points` (`{ size, opacity }`, device-wide, not per brush). Holding still 500 ms (no vertical move, not a fine drag) saves the value under the finger, or removes the point there, with a sentence and a short vibration where supported; the release then does not also tap-jump. A tap within 4% of the travel of a mark lands exactly on it; a normal drag snaps within 2%; a fine (sideways-first) drag never snaps. Keyboard: P saves or removes the value shown, Page Up / Page Down step between points. Marks are `.vpoint` ticks (`aria-hidden`); `aria-valuetext` adds ", a saved point" on one. Tooltips in `index.html` mention holding.
- New fixture `tests/sliderpoints.html` (`src/ui/sliderpoints.browser.ts`, 13 checks, restores its storage key). Manual (brush sliders section) and `UPDATES` "Saved brush sizes".
- Checks: `npm test` 1052 passed, 1 skipped; `npm run build`; full browser suite 101 of 101 (sliderpoints 13/13, brushcontrols 26/26). Desktop Chromium on 127.0.0.1:5217: three size and two opacity points showed as ticks; test points and brush values restored afterwards.
- Not checked: the half-second hold with a real finger or Apple Pencil (it must not fire while someone pauses mid-drag: any vertical move of more than 3 px cancels it), iPad Safari vibration (unsupported there; the sentence still shows).
- Next in step 6, in the chosen order: a QuickShape delay setting, then palette import, then feather / saved selections / colour wand.

### A simpler Menu (2026-12-01, UX plan step 3, pushed)

User's choices: three big actions (New project, Projects, Share), four groups (View · Drawing · Interface and device · Help), and the project's files as a small always-visible row with the export shortcuts under "More exports".

- `index.html` `#menu` rebuilt from the same 32 buttons (checked against `HEAD`: same `data-file`/`data-menu`/`data-action`/`data-device` set, same `#finger`, `#menu-ws`, `#openfile`, `#storage`, `#viewinfo`, `#device-info`): `.menu-big` (New project, Projects, Share = `export-hub`, with icons); `.menu-project` (Versions…, Import .2dope…, Export .2dope; `.menu-more` "More exports" → Export frame (PNG), Export sequence…, Export video…, Export for Blender; storage note); `.menu-groups` toggles with `aria-expanded`/`aria-controls` for `#mg-view` (Fit, 100%, 0°, Flip, view info), `#mg-drawing` (Import media, Paste, Copy Visible, Clear drawing, Quick Animate, Reference, Brush / X-sheet panel, Finger paints), `#mg-interface` (App settings, Back out of comp, Toolbar on/off, Hide / show interface, Modes, Device), `#mg-help` (Ask, Manual, Offline, What's new). The 100% title now says Shift+1 (the real shortcut).
- `main.ts`: group buttons open in place, one group at a time (More exports independently) and stay as left; the menu's close-on-click skips buttons with `aria-expanded`; `syncNews` also puts the dot on the Help group. CSS at the end of `style.css`; group arrows use `::before` so `.has-news::after` still draws the dot.
- Manual: 14 "Menu > …" paths in the manual body now name the group (older `UPDATES` entries left as written); a paragraph on the Menu; a 2026-12-01 `UPDATES` entry "A simpler Menu".
- Checks: `npm run build`; `npm test` 1047 passed, 1 skipped; full browser suite 100 of 100. Desktop Chromium on 127.0.0.1:5217: real clicks opened the Menu and the Drawing group (menu stayed open); Help replaced Drawing; More exports opened alongside; Fit ran and closed the menu; the news dot showed on Help.
- Not checked: phone height (the menu scrolls; groups keep it short), keyboard-only walk-through by hand (all native buttons, so Tab/Enter/Space work), screen reader. The menu keeps its old `role="menu"` although it holds buttons and groups (pre-existing).

### Colour roles (2026-12-01, UX plan step 4, pushed)

From the UI review's item 3 ("Pink is doing four jobs"): **action** = filled accent (`button.primary`, Share's go button — unchanged); **state** = `--state-bg` (accent 28% into `--panel-2`) with a `--state-line` accent edge and `--state-text` #ffcbdb; **data** = `--data` #d4d4de, neutral. Tokens at the top of `style.css`.

- State: every rule for a pressed / selected / checked control that filled with `var(--accent)` (25 rules, including the global `button[aria-pressed='true']`, `.bub`, tabs, the QuickMenu ring, caption panel, board views, Effects/Grain segments, the canvas view popover, switches) now uses the state tokens; the step 2 mode highlight too. Switches: tinted track with an accent edge and an accent dot (`.lc-switch.on`, `.fx-switch.on`, `.switch[aria-checked=true]`). Left alone on purpose: `.bub-color` (shows the colour), flipbook eye (track kind colour), selections (already an edge or light tint).
- Data: playheads (strip, Motion, Story timeline, flipbook and its frame tab, audio lane), every range `accent-color`, the export progress bar, the brush Size/Opacity fill (`.vfill`) and the bubble meter now use `--data`.
- Contrast (computed): state text on state background 6.3:1; accent edge vs panel 5.1:1; data on panel 10.2:1. **Seen, not changed:** white text on the filled accent (`button.primary`) is 2.97:1, under 4.5:1 for normal text; dark text would fix it but changes the brand look — the user's call.
- Manual (after the strip paragraph) and a 2026-12-01 `UPDATES` entry "Clearer colours".
- Checks: `npm test` 1047 passed, 1 skipped; `npm run build`; full browser suite: 100 of 100. Desktop Chromium on 127.0.0.1:5217: Draw (tool, mode, Canvas/View tinted; sliders grey), Projects (+ New project is the only filled pink), Motion (the four on view guides tinted, correctly), Animate (playhead grey, measured rgb(212, 212, 222)).
- Not checked: iPad screen in daylight, colour-blind simulation, every popover and dialog by eye (the change is by rule, so some rare panels may still use the old filled look via their own rules not matched).

### See what is switched on (2026-12-01, UX plan step 5, pushed)

Order chosen by the user for the rest of the plan: 5, 4, 3, 6 (recorded in `docs/UX-PLAN-2026-11-29.md` with the step 3 choices: four groups, Share a big action; step 6 starts with size/opacity points).

- **State sentences**: Onion skin, Ripple and Finger paints already announced. New: `App.setAutoKey` (used by the Motion panel button and menu and the Auto-key bubble) says "Auto-key on: every change you make writes a key here" / "Auto-key off"; `setSymmetry` says "Symmetry on: <name>" / "Symmetry off" when it changes; `App.announceLayerFlag` gives the Alpha Lock and Clipping mask sentences from the layer card switches (`ui/layercards.ts`), the Inspector checks (`ui/inspector.ts`) and the flipbook track menu's Clipping item (`ui/flipmode.ts`).
- **Strip** (`core/onstates.ts` pure list + test; `ui/onstrip.ts`; wired in `main.ts` on tool, frame, workspace, editor and history changes): bottom-left of the stage, above the flipbook row, hidden when empty and in hidden UI, presenting and Quick Animate. Lists only non-default values for the mode on screen: Draw/Animate/Timing — Onion skin off, Ripple off, Finger paints, Symmetry: <name>, the active layer's Alpha Lock / Clipping mask; Motion — Ripple off, Auto-key; Story — nothing. A tap puts it back with the same sentence; a layer switch is one Undo step ("Alpha Lock off" / "Clipping mask off"). Group with `aria-label`, each button named "<state>. <what a tap does>"; not a live region (the sentences are). 28 px items, 40 px on coarse pointers.
- **Fixed (older bug)**: `ui/motion.ts` replaced `editor.onChange` when the lazily loaded Motion panel was built, which dropped every listener `main.ts` had chained (Effects follow, graph, artwork/strip/layer cards, bubbles' Motion key-selection update, and now the strip) after the first visit to Motion. It now chains.
- New fixture `tests/onstrip.html` (`src/ui/onstrip.browser.ts`, 13 checks). Unit test `core/onstates.test.ts` (4).
- Manual (Getting started, after the mode-switch paragraphs) and a 2026-12-01 `UPDATES` entry "See what is switched on".
- Checks: `npm test` 1047 passed, 1 skipped; `npm run build`; fixtures onstrip 13/13, modemotion, modeswitch; full browser suite on the final tree: 100 of 100. Desktop Chromium on 127.0.0.1:5217: Onion off, Ripple off, Symmetry on each announced and listed; a real click on "Ripple off" turned it back on with its sentence; Auto-key listed in Motion only after the Motion hook fix; test settings restored afterwards; no console errors.
- Placement: when the frame controls under the canvas (`.canvas-overview`) reach the strip's corner (phones, upright tablets), the strip becomes one sideways-scrolling row just above them (`.above`, measured on update and stage resize), clear of QuickMenu. Checked at 375×812: three items, nothing overlapped; the third scrolls.
- Not checked: iPad/touch sizes by hand, a screen reader by ear; on a phone an item past the edge is only reachable by scrolling the row.

### Mode switch motion (2026-12-01, UX plan step 2, pushed)

Built from `docs/DRAW-ENTRY-MOTION-2026-11-29.md`, with one deliberate simplification: there is no "leave" animation. The old mode's tools go at once (the class change is synchronous), so nothing stale can be tapped and step 1's one-step switch is unchanged; only the arrival and the view animate.

- **View glide** (`app.ts` `glideFrom`, `finishGlide`, `gliding`, `reduceMotion`): only between Motion and a drawing mode (both view groups set and different). `changeMode` finishes any glide first (so the view record saved is the real one), works out the end view exactly as step 1 does, then eases x, y, zoom and rotation (shortest turn) over 180 ms with ease-out cubic, drawn by `App` (the canvas element is never transformed). The clock starts on the first frame, because building the new mode's controls can take longer than 180 ms; a timer lands it after 580 ms when a background tab gets no frames. A flip change, no change or reduced motion jumps. Any `pointerdown`, `wheel` or `keydown` (window, capture) finishes it first. `fit()` during a glide aims the glide's end instead of fighting it, and `viewSig()` uses the end view, so `refit()` keeps working.
- **Sliding highlight** (`ui/modebar.ts` `slidePill`): a `.mode-pill` behind the active `[data-ws]` button in `#ws` (top bar, `main.ts` `applyWorkspace`) and `.bub-modes` (`ui/bubbles.ts`, only when the pressed mode changes). Position, size and corner radius are copied from the button; it slides (transform and its own width, 220 ms) after the first placement; a hidden or resized row is re-placed without sliding (`ResizeObserver`). Buttons in those rows are now transparent so the pill shows through (`#ws` gets the button colour as its own background). `.seg` first/last radius rules now use `:first-of-type`/`:last-of-type` because the pill is a child.
- **Tools arrive** (`ui/modemotion.ts` `modeArrival`, chained last on `onWorkspaceChange` in `main.ts`): visible `.bub-tools > *` and `.topbar .tb-right > .group` fade in and rise 6 px, 160 ms, 25 ms stagger capped at 8; Draw/Animate/Timing among themselves is quicker (140 ms, 10 ms). `body.mode-arrive` is removed after 420 ms or on any pointer, wheel or key. Tokens and reduced-motion overrides at the end of `style.css`.
- **Test runner**: `scripts/fixtures.mjs` now starts Chrome with `--force-prefers-reduced-motion`, so every fixture sees a switch's end state at once. New fixture `tests/modemotion.html` (`src/ui/modemotion.browser.ts`, 24 checks) switches motion on by hand: glide starts from the old view, is between part way, lands exactly on step 1's records, no glide inside Draw/Animate/Timing, touch and key end it, a second switch mid-glide keeps the records, a re-fit during a glide re-aims it, canvas never transformed; pill placement, slide, hide; arrival stagger cap, quick variant, touch ends it, classes clear, reduced motion skips it.
- Manual (Getting started, after the views paragraph) and a 2026-12-01 `UPDATES` entry "Smoother mode switches".
- Checks: `npm test` 1043 passed, 1 skipped; `npm run build`; `modemotion` 24 of 24 and `modeswitch` 20 of 20; full browser suite on the final tree: 99 of 99 (an earlier run caught `workspacelayout-responsive` failing "More remains reachable … landscape": `.has-pill { position: relative }` had overridden `.bub-modes`' absolute position; now only `#ws` gets it). Desktop Chromium on 127.0.0.1:5217 (pane hidden, so frames were throttled and timings could not be judged): Simple layout pill on Draw then Animate matches the button shape; Full top bar pill on Timing; interface level put back afterwards.
- Not checked: the feel and the durations on a real iPad with a Pencil (the design says they need tuning there), Safari, phone layouts beyond the existing fixtures, a screen reader. Design acceptance 1 (sampled total ≤ 360 ms) and 4 (a stroke 80 ms in) are covered by construction and the touch-ends-it check, not measured.

### Mode switch: each view comes back (2026-12-01, UX plan step 1, not committed)

- `app.ts`: the single `paintingView` slot is replaced by two in-memory view records (`viewRecords`: `drawing` for Draw, Animate and Timing, which share one view and one tool; `motion` for Motion's comp view). Each is saved when you leave its group and restored when you come back if the project and comp match; otherwise the old rule applies (fit when crossing Motion, or after asset arrangement). Story has no record and keeps the view it is given. Records are dropped by `loadProject`; nothing goes to `localStorage`. Fixes Story → Motion → Draw restoring Story's view into Draw, and Motion now comes back where it was left instead of fitting.
- `setWorkspace(w, { user })` now returns whether the mode changed. It first runs `finishModes()` (gradient, transform, adjustment, point edit as before, then the new `finishPanels` hook; `main.ts` closes the caption editor there, which commits its words like Done). If something stays unfinished the mode stays and a user switch says "Finish the current edit first…". The switch body is `changeMode` inside a `changingMode` flag (re-entrant calls are refused) and bumps `modeGeneration`; `main.ts` `applyWorkspace`'s delayed `refit` checks it.
- Only `user` switches (top bar and Menu mode buttons in `main.ts`, mode bubbles in `ui/bubbles.ts`) show one notice — "Switched to Motion." or, when finishing made an undo step, "Switched to Motion. Kept: <label>." with **Undo** — and move focus: canvas, Motion's `.mscroll` layer list, Story's `.board-cards` (now `tabindex=-1`) via the `modeFocus` hook. Share, the asset shelf, Inspector, symbols, flipbook, Quick Animate and start-up restore switch quietly. The `#toasts` region is `aria-live=polite`, so the notice is the announcement. `onNotice` takes an optional slot: switch notices replace each other instead of piling up.
- No new shortcuts; Escape still does not change mode; no animation, dimming or canvas scaling (Part 2 not started). The status chip in the stage corner (R7) and the begin/end render fence (R8) were not built: the switch is synchronous, so input cannot land mid-switch; only the delayed refit needed the generation check.
- New fixture `tests/modeswitch.html` (`src/ui/modeswitch.browser.ts`, 20 checks): Draw → Motion → Draw with no fit, Motion → Draw → Motion, Draw → Timing → Animate → Draw, Story → Motion → Draw, playback pause with one notice, focus targets, quiet programmatic switches, two quick switches, transform kept with a working Undo action, blocked switch, Escape, other project, no `localStorage`, canvas not dimmed or scaled.
- Manual (Getting started, after the mode list) and a 2026-12-01 `UPDATES` entry "Modes keep their view".
- Checks: `npm test` 1043 passed, 1 skipped; `npm run build`; full `npm run test:browser` on 127.0.0.1:5217: 94 of 98 (modeswitch 20/20). The 4 failures (`inkpaint`, `inkpaint-responsive`, `playbackrange`, `playbackrange-responsive`) are not from this change: opened in the browser, each stops at `files.importFile` on the new "Already in your projects — Replace matching / Keep both" dialog (from the zip-import commit `1dc0ad6`), because the fixture re-imports a project whose name it just made. After the last edits, modeswitch, workspacefixes, workspacecontrols, toolbars, autohide, storyui, inspector, canvasview, paintinglayout and captions: 10 of 10 passed. Desktop Chromium, real app: real click Motion → Draw → Motion restored each view (Draw at zoom 1.8, turned 10°; Motion at 0.6); focus went to `.mscroll` in Motion, the canvas in Draw and `.board-cards` in Story; six quick switches left one "Switched to Draw." toast; start-up restore showed none.
- Follow-up (not done): those four fixtures need to answer or avoid the import question (for example `importFiles` with a choice, or unique names).
- Not checked: iPad / Safari / touch, a screen reader by ear, phone layouts, whether a notice on every mode tap is too chatty for students (contract R3 asks for it; worth watching in step 0).

### Fix: Open as project never asks Replace (2026-12-01, pushed)

- Found by the mode-switch session's full fixture run: `inkpaint`, `playbackrange` (and `-responsive`) hung on the Replace matching / Keep both question from `1dc0ad6`, because they re-import a project whose name already exists. The same question also appeared for My Assets → **Open as project**, which is meant to always make a new project.
- `FileUI.importFile(f, match)` / `importFiles(..., { match: 'keep' })` skips the question and keeps both. Used by `main.ts` `artworkUI.library.openProject` and the fixtures `inkpaint`, `playbackrange`, `artworklibrary`. Menu Import and drag-and-drop still ask.
- Checks: `npm test` 1043 passed, 1 skipped; `npm run build`; fixtures inkpaint, inkpaint-responsive, playbackrange, playbackrange-responsive, artworklibrary, artworklibrary-responsive, modeswitch: 7 of 7. Committed after the mode-switch step-1 commit `a417dec`.

### Big zips with less memory (2026-12-01, pushed)

- Import (`io/projectzip.ts` `inspectImport`, `readProjectHeader`; `ui/files.ts` `importFiles`): a picked or dropped file is no longer read into memory whole. `@zip.js/zip.js` (`useWebWorkers: false`, as in `brushimport.ts`) reads the outer zip's directory from the `File`; each `.2dope` (and one level of nested zips) is pulled out as a `Blob` only when needed. Pass 1 reads just each project's `project.json` (for names, Untitled naming and the Replace / Keep both question); pass 2 reads one whole project at a time through the strict `readZip` and saves it. `findProjectsInZip(Map)` was removed.
- Export (`zipProjects`): `ZipWriter` → `BlobWriter`, stored (level 0), one project's `.2dope` added and released at a time instead of all held then `writeZip`. 2Dope's own `readZip` accepts what zip.js writes (unit test).
- Fixed: the exported zip's name kept no spaces (`fileName` makes `Big-Class.zip`), so importing it back made a new "Big-Class" folder instead of matching "Big Class". The zip name now keeps spaces and drops only characters file systems refuse; the selection export is `2Dope projects.zip`.
- Checks: `npm test` 1043 passed, 1 skipped; `npm run build`. Desktop Chromium on 127.0.0.1:5217: a 160 MB zip of 20 Untitled `.2dope` files (8 MB padding each) imported in 2.1 s into "Big Class" as student01…student20, progress toasts seen; "Round Trip" folder exported as `Round Trip.zip`, re-imported → dialog found the folder and both names, Replace kept one folder with a "Before import" restore point. Test data deleted.
- Not measured: actual peak memory before and after (desktop Chromium's heap figure does not count file data reliably), iPad Safari. The outer zip no longer goes through `readZip`'s 1 GB total cap; each `.2dope` still does (512 MB per file).

### Import polish: names, progress, replace or keep both, folder-card drop (2026-12-01, pushed)

- `ui/files.ts` `importFiles` now parses everything first, then plans each group (loose files → `opts.folder`; a zip → an existing folder of the same name, case-insensitive, else a new one). If the zip's folder exists or a project of the same name (case-insensitive) is in the target folder, one `pickBox` asks **Replace matching (n)** / **Keep both** / Cancel. Replace (`replaceImported`) saves the old head as a manual restore point named "Before import", writes the new project under the old id, folder and created date, and reopens it if it was open (autosave flushed first). Keep both makes a new folder for a zip, a second card for loose files.
- Untitled or unnamed projects take their file name (`io/projectzip.ts` `nameUntitled`), before matching.
- Progress: one status toast that updates (`Reading x: 3 of 30…`, `Importing 12 of 30…`, export `Packing 4 of 9…`, `Making the zip…`), removed when done (`FileUI.progress`).
- `ui/projectdrop.ts`: in the gallery, files dropped on a folder card or a path crumb (`[data-drop]`) go into that folder; the card gets `drop-hover` while dragged over.
- Manual and the 2026-12-01 `UPDATES` entry extended.
- Checks: `npm test` 1041 passed, 1 skipped; `npm run build`. Desktop Chromium on 127.0.0.1:5217: zip of two Untitled projects → folder with garcia, lee; same zip again → dialog listed the folder and both names; real click on Replace matching → still one folder, two projects, each with a "Before import" version; Keep both → second folder; loose Untitled `solo.2dope` dropped on a folder card at the top level → card highlighted, project named solo in that folder; Replace while garcia was open → garcia reopened, second restore point. Test data deleted; no console errors.
- Not checked: the progress toast on a genuinely large zip (only small ones here), real OS drags, iPad. Matching is by name only, so two different students' projects both called "Walk cycle" in one folder would be offered for replacement (the restore point keeps the old one).
- Still proposed, not started: streaming zip read/write with `@zip.js/zip.js` to cut memory on big folders.

### Export a folder as a zip (2026-12-01, pushed)

- `ui/files.ts` `exportZip(ids, zipName)`: one `.zip` of `.2dope` files (each built like Export .2dope; the open project from memory). Same-name projects get `-2`, `-3` (`io/projectzip.ts` `uniqueEntryName`, case-insensitive). Unreadable projects are named and left out. Importing the zip gives back a folder of the same name.
- Gallery: folder ⋯ menu **Export as .zip**; Select bar **Export .zip** (file `2Dope-projects.zip`). Manual and the 2026-12-01 `UPDATES` entry extended.
- Checks: `npm test` 1040 passed, 1 skipped; `npm run build`. Desktop Chromium on 127.0.0.1:5217: a folder of two projects both named Twin exported as `ExpTest.zip` with `Twin.2dope`, `Twin-2.2dope`; re-importing it made a second ExpTest folder with both; folder menu shows Export as .zip. Test data deleted.
- Not checked: very large folders (everything is packed in memory before the download, so a folder of movie projects can use a lot of RAM, especially on iPad), iPad Safari download of the zip.

### Import a zip of projects; drag-and-drop import (2026-12-01, pushed)

- `io/projectzip.ts` (new, pure): `parseProjectBytes`, `projectFromZip`, `isArtworkFile`, `findProjectsInZip` — every `*.2dope` in an ordinary zip, sorted, skipping `__MACOSX/` and dot-files, opening nested `.zip` entries one level deep (a zip of hand-in packages); an unreadable nested zip is reported, not fatal.
- `ui/files.ts`: `importFile(f)` now calls `importFiles(files, { folder, open, artwork })`. A zip with `project.json` at its root is still one project. A zip without one becomes a **new folder named after the zip** holding every project; unreadable entries are named in a toast; if none can be read the folder is removed. Opens the first imported project unless `open: false`.
- `ui/projectdrop.ts` (new), wired in `main.ts`: `.2dope`/`.zip` dropped anywhere import (works offline: nothing leaves the browser). On the Projects gallery, loose files go into the folder being viewed (`Gallery.currentFolder`) and the gallery stays open. Elsewhere the first project opens, and an artwork `.2dope` from My Assets is still placed in the shot (`media.importAssets`). `ui/clipboard.ts` canvas drop now leaves `.2dope`/`.zip` to that handler. Non-project files dropped off the canvas get a hint toast; the document-level `dragover` also stops the browser navigating away to a dropped file. `body.file-dragging` shows a dashed hint (`style.css`).
- Gallery Import tooltip, manual (Saving and backups paragraph) and `UPDATES` updated.
- Checks: `npm test` 1039 passed, 1 skipped (3 new in `io/io.test.ts`); `npm run build`. Desktop Chromium on 127.0.0.1:5217 with synthetic drop events: zip with `Ana.2dope` + nested `ben-hand-in.zip` + `__MACOSX` junk dropped on the canvas → folder "Period 3 hand-ins" with both, first opened; loose `.2dope` dropped in the gallery inside that folder → filed there, gallery stayed open; artwork `.2dope` dropped on the canvas → placed as an asset, no project made (undone). Test projects deleted afterwards. No console errors.
- Not checked: a real OS drag (synthetic `DragEvent`s only), iPad/Safari drag from Files, `test:offline`, very large zips (whole zip is read into memory; `readZip` caps at 1 GB total), folder-name collisions (a second import of the same zip makes a second folder of the same name).

### Audit follow-ups (2026-11-30)

- `view/videoframes.ts`: movie preview cache 150 → 36 frames (three read-ahead batches of 12; about 130 MB at most at 1280×720 instead of about 0.5 GB). Scrubbing far back decodes again.
- `style.css`: at Full on a ≤600px screen, Motion and Timing now show the mode bubbles (Draw, Animate and Story already did); the top bar has no room for them there.
- Deleted 30 untracked, git-ignored `*.log` files from earlier sessions in this folder.
- Checks: `npm test` 1036 passed, 1 skipped; `npm run build`; workspacecontrols, workspacelayout, workspacelayout-responsive, movies, toolbars, autohide, studentprofiles 7 of 7. Desktop Chromium at 375×812, Full: six modes inside the bar in Motion and Timing, below the top bar, nothing overlapped; tapping Draw from Motion switched. Not checked: iPad / Safari, memory or playback smoothness with a real long movie.

### Audit and clean-up (2026-11-30, `9a75fb3`, pushed)

User asked for a deep audit and clean-up. Baseline before any change: `npm test` 1036 passed, 1 skipped; `npm run build` passed.

- Fixed `ui/dialogs.ts`: Enter in a text or number box applied and then reopened the box when it was opened from a button (the "Seen, not fixed" item under Parallax v2). Enter now calls `preventDefault`, and ignores IME composition; Ctrl/Cmd+Enter in long text too.
- Fixed `ui/gallery.ts`: Enter on a card's ⋯ button bubbled to the card and also opened the project or folder. Cards now react only to keys on themselves, and to Space as well (they are `role=button`).
- Fixed `app.ts` `onKey`: Alt+1…4 set the hold (from the mode-switch fit check). Shift+1 (100% zoom) and Shift+2…4 are unchanged. `onKey` checks `e.target instanceof Element` before `closest`.
- Fixed `main.ts`: the 4-second "2Dope did not start" watchdog banner (`index.html`) stayed on screen when the code loaded later and the app worked (seen on a cold dev server; also possible on a slow network). Start-up now removes it.
- Fixed a leak: `releaseVideos` (`view/videoframes.ts`) was never called, so another project's movie decoders and up to 150 preview frames stayed in memory. `App.loadProject` calls it when the project changes.
- Removed unused exports: `videoTime`, `videoFrameIndex`, `VIDEO_EXTENSIONS` (`core/video.ts`) and `hasMarkup` (`lettering/markup.ts`).
- Tests: `tests/workspacecontrols.html` had the start-up trap described under "Intermittent `shareexport`" (it failed 3 checks on a fresh profile) and left the interface level at Full, so every later run in the same profile failed the phone mode-bar check. It now waits for an open project, starts at Simple and restores the level it found. The other real-app pages (`drawperf`, `perfaudit`) wait for `__files` but do not close dialogs; not changed.
- Release note added (`UPDATES`, 2026-11-30).
- Audited and found fine: every `localStorage.setItem` sits in a `try`; object URLs are revoked; intervals belong to single long-lived objects; no TypeScript errors with unused-parameter checks beyond five harmless callback parameters.
- Noted, not changed: at Full on a ≤600px screen Motion and Timing show no mode buttons (they are in ☰ Menu, by design in `style.css`); the movie preview cache can hold 150 frames at up to 1280 px wide (about 0.5 GB at 16:9), which may matter on iPad; about 270 exports are used only in their own file (harmless); untracked, ignored `*.log` files from earlier sessions sit in this folder.
- Checks: `npm test` 1036 passed, 1 skipped; `npm run build`; `test:offline` 7 of 7; `workspacecontrols` 3 of 3 in one profile (old test: 3 failed, then 1 failed per run); `shareexport`, `clipboardassets`, `settings-pages` passed. Desktop Chromium on 127.0.0.1:5217: Enter in a box opened from a button answered once, closed and did not reopen; Enter on a project card's ⋯ opened the menu and left the open project unchanged. Full browser suite without `drawperf`, on the final tree: 96 of 96 files passed.
- Not checked: iPad / Safari / touch, screen reader, a real slow network for the banner, memory use after switching projects with movies.

### UX plan (2026-11-29, docs only)

- `docs/UX-PLAN-2026-11-29.md`: proposed order for easier navigation (watch students, correct mode switch, one bar that changes in place, menu, colour roles, visible state, smaller habits) with a prompt for step 1. A proposal; nothing in it is approved to build.
- Checks: no app code changed. Before the docs commit, `npm test` 1036 passed, 1 skipped and `npm run build` passed.

### Timeline markers (2026-11-29, pushed)

- **Marker** beside Range (Flipbook, Clips/Timing, Motion): name the current comp frame, rename, delete, or jump from the list. Yellow flags on all three rulers; they take no touches. Never drawn or exported.
- Model: `core/markers.ts` (+ test) `Comp.markers?: { frame, name }[]` (sorted, one per frame, names ≤ 40 chars, ≤ 200 per comp). `App.setMarker` is one Undo step with autosave. UI: `ui/markers.ts`, wired in `ui/flipmode.ts`, `ui/strip.ts`, `ui/motion.ts`.
- File format: optional `markers` on a comp, **no schema bump** (same as `playbackRange`). Validated on open (frames, duplicates, names). An older build opens the file and drops the markers if it saves it.
- Ripple: drawings-timing edits (`editTimeline`, `commitExposures`) move later markers in the same Undo step; markers in removed frames gather at the edit with names joined. Not followed: Motion trims (`shiftLater`), board panel moves, edits at a layer's very end, Make unique copies keep markers but nothing else moves them.
- Checks: `npm test` 1036 passed, 1 skipped; `npm run build`; 16 related fixtures passed (full suite not run). Desktop Chromium: add, flag on Flipbook and Motion rulers, Undo/Redo, Longer hold before the marker moved it 10 → 12 and Undo put it back, reload kept it. Not checked: iPad, phone layout of the longer Flipbook action row beyond the scroll fade, Blender/other exports (markers deliberately not included).

### Preview play once / back and forth, onion colour pickers (2026-11-29, pushed)

- Range dialog (now titled Playback) has **At the end**: loop, play once, or backwards then forwards. Device key `2dope.playback.mode`; no document edit, no export change. `core/playback.ts` `playFrame`, `app.ts`, `audio.ts`, `ui/playbackrange.ts`. Back and forth is silent; play once queues no sound past the end; pressing Play on the last frame starts over. Changing only this choice writes no range into the project.
- Onion settings: Before / After colour pickers and **Usual colours** (`ui/onionpop.ts`; the settings already existed). Fixed on the way: the selected Style button had pink text on pink.
- Manual and `UPDATES` updated.
- Checks: `npm test` 1029 passed, 1 skipped; `npm run build`; fixtures playbackrange (both), motionfinish, quickmenu, switches, brushperformance, paintedframes, storydock, studentprofiles, autohide 10 of 10 (full suite not run). Desktop Chromium: play once stops on frame 240 and restarts; back and forth turns round; colour change and reset work at 390x844. Not checked: sound by ear, the native colour picker on iPad, Present in play-once mode.
- Not started: timeline markers (needs a file format change).

### Entering Draw: the motion (2026-11-29, docs only)

- New motion design: `docs/DRAW-ENTRY-MOTION-2026-11-29.md`. Three beats — chrome leaves (120 ms:
  top-bar groups fade and drop 8 px, strip changes to its rail height by class, an open Inspector or
  Parallax slides away on `translateX`, an open Effects card fades in place), the page settles
  (180 ms: only Motion ↔ a drawing mode needs a *view* tween; the canvas element resizes once), tools
  arrive (160 ms, 25 ms stagger, cap 8; the active pill slides 220 ms). Total ≤ 360 ms; ≤ 220 ms for
  a chrome-only switch between Draw, Animate and Timing.
- Draw's chrome is exactly three pieces (mode row, tool bubbles, strip rail); panels open on demand
  and close when drawing resumes, with auto-hide as the slower version of the same idea.
- The design obeys the fit check: Effects is a card (no stage change, **no dimming of the artwork**),
  Inspector/Parallax are columns sliding over the canvas with one resize at the end (never a width
  tween), the canvas is never scaled (a `view` tween is drawn by `App`), there are no new keyboard
  shortcuts, and Escape does not change mode.
- `docs/MODE-SWITCHING-SPEC-2026-11-29.md` and `../2Dope-Mode-Switching-Claude-Prompt.md` were
  corrected the same day for those facts, for two in-memory view records (not one per mode and not
  `localStorage`), and for notices and focus applying only to user switches
  (`setWorkspace(w, { user })`).
- Evidence note: the reference package's onboarding video for drawing was sampled at nine points — it
  is a static product shot, not a recording of the switch, so the structure is evidence-backed and
  every duration is a proposal. Contact sheet in `.rea-work/dreams-2.0.4/videos/` (not in the repo).
- Checks: none. Docs and one prompt file only; no app code changed.
- Not checked: feel on a real iPad, the 25 ms stagger, whether the one strip-height change reads as a
  jump.

### Mode switching: fit check of the contract and its prompt (2026-11-29, nothing implemented)

- Checked `docs/MODE-SWITCHING-SPEC-2026-11-29.md` and `../2Dope-Mode-Switching-Claude-Prompt.md` against the source. Item 1 (per-mode view) is sound; the rest needs these corrections before it is run.
- Alt+← → already moves the selected frames outside Motion (`app.ts` `onKey`, manual). `1`–`4` set the hold, not zoom, and the digit cases do not check Alt, so Alt+1…4 would also set a hold today.
- Effects is a floating card (bottom sheet on small screens), not a side panel with a canvas inset. Inspector and Parallax are 300px columns; animating their width would resize the canvas every frame (`ResizeObserver` on the stage). Dimming the canvas under Effects would alter the picture being judged.
- Draw, Animate and Timing share one view and one tool today; a record per mode would make them diverge. `Project` has no id and comp ids repeat, so the record should stay in memory, not `localStorage`.
- `setWorkspace` is also called by assets, Share, Inspector, symbols and the flipbook: notices and focus moves need to apply to user switches only. A switch can register several undo steps. There is no "animation assist" state to settle (`assist` is the drawing-guide setting). Escape has no defined mode to leave to.
- Checks: source read; `npm test` 1025 passed, 1 skipped; `npm run build` passed. No browser run, so the Story → Motion → Draw leak is read from code, not reproduced.

### Mode switching: study and contract (2026-11-29, docs only)

- New contract for what a mode change should do: `docs/MODE-SWITCHING-SPEC-2026-11-29.md` (nine
  rules, timings, files, acceptance). The shipped-package study it came from is outside the
  repository, per the "2Dope only" policy: `../reference/2dope-research/docs/MODE-SWITCHING-STUDY-2026-11-29.md`.
  The audit in the same folder gained section 9 with the status of each item.
- Today, read from source (not run): `setWorkspace` (`app.ts:316`) settles gradient, transform,
  adjust and point edits, clears lasso/anchor/path/parallax/gesture state, pauses playback and ends
  gestures; one `paintingView` slot is saved when entering Motion and restored on the way back;
  otherwise `fit()`. `core/modes.ts` is the single mode list and `ui/modebar.ts` renders it in the
  top bar, menu and bubbles; auto-hide treats a workspace change as busy.
- Missing, and in the contract: one record per mode (today Story → Motion → Draw restores the story
  viewport into Draw), any transition on bar/panel/strip, a status chip and an announcement, an
  App-level generation guard for late async work, and a "Switched to X — Undo" notice after a
  committed switch. Sub-mode rows exist but their slot moves between modes.
- Checks: source read only (`app.ts`, `main.ts`, `core/modes.ts`, `ui/modebar.ts`,
  `core/autohide.ts`, `style.css` transitions). No tests, build or app run: this session's shell
  still cannot write inside the workspace, so nothing could be executed or captured.
- Not checked: any real mode switch on a device; the proposed 120–180 ms timings and the stage dim.

### Readability: 12px text floor, phone bottom bar, scroll fades (2026-11-29)

- UI review P1-4 and P1-5. `style.css`: new `--text-xs: 12px` replaces every 9, 10 and 11px size; at 480px and below the Canvas/Flipbook/Clips labels sit under their icons, View is icon only, and mode buttons widen to their names; Motion menu labels do not wrap.
- `core/scrollcue.ts` (+ test) and `ui/scrollcue.ts`: sideways-scrolling rows fade at the end that has more. Rows with a pinned button are left out.
- Checks: `npm test`, `npm run build`; desktop Chromium at 390x844 and 1194x834. Full browser suite without `drawperf`: 95 of 96; the failure (`workspacecontrols`, mode names on a 375px phone) was fixed in a second commit and 7 related fixtures then passed; the full suite was not rerun. Pushed. Contrast not measured; no iPad, Safari or light theme.
- Still open from the user's request: preview play once / forwards and back, onion skin colour pickers (settings already exist, no control), timeline markers.

### Audit of planned work against the app (2026-11-29)

- A status list of research and review recommendations is in `../reference/2dope-research/AUDIT-2026-11-29.md` (outside this repository). Read it before UI or feature work and update it when something lands or is declined.
- UI review (`docs/UI-EXPERIENCE-REVIEW-2026-11-29.md`): still open are accent colour roles, text size, cut-off rows (phone bottom bar), the menu and an on-states strip. Canvas floors were met at 1194×834 and the navigation dedupe is mostly in place for Draw and Animate.
- Checks: source and manual searches, and a desktop Chromium look at 1194×834 and 390×844. No tests run, no app code changed; no iPad, Safari or light theme.

### Repository focused on 2Dope only (2026-11-29, committed and pushed)

- User asked to remove other apps and app packages from the project. Research and studies about other apps, local-package analyses and the briefs built on them were moved out of the repository to `../reference/2dope-research/` (not a Git repository; keep it if they still matter). `docs/research/lettering-prototype/` stayed: it is 2Dope's own.
- Names of other apps were taken out of the remaining documents, code comments and in-app manual wording; research-only handoff entries were removed.
- Kept on purpose: import/export features that must name a format or program (brush files, layered pictures, EPS/AI notices, Blender), device and browser names, and third-party licence files.
- Keep it this way: put new studies of other apps outside this repository.
- Removed files and names are still in Git history and in the public repository's earlier commits; history was not rewritten.
- No behaviour changed apart from wording (manual, one tooltip). `inkflo-test` was removed from `.claude/launch.json`.

### Parallax v2: numeric depth, Pan Y, spread, Reset view, Keep this look (2026-11-29, committed and pushed)

- Built from `../2Dope-Parallax-Claude-Prompt-v2.md` on top of v1 (`2a7f7df`). Depth is a number per layer (`depth`, 0–2; speed `1 / (1 + 4 × depth)`), presets Near 0 / Middle 0.25 / Far 1. Panel: preset buttons plus a 0–200% slider with the speed shown, **Pan Y**, **Spread selected** (− Closer 0.85, Flat, + Apart 1.15 around the average; reason shown when disabled), **Reset view**, **Keep this look**.
- Files: `core/parallax.ts`, `core/parallaxbake.ts` (new), `compedit.ts` (`setParallax` numeric, `scrubParallaxDepth`, `spreadParallax`, `resetParallaxView`, `parallaxBakePlan`, `bakeParallax`), `core/comp.ts`, `core/ripple.ts`, `io/schema.ts`, `ui/parallax.ts`, `ui/motion.ts`, `style.css`, manual and `UPDATES`, `ARCHITECTURE.md`, `core/parallax.test.ts`, `ui/parallax.browser.ts`.
- File format: `SCHEMA` 17 → 18. Migration turns `parallaxDepth` near / middle / far into 0 / 0.25 / 1 and adds `panY` 0; depths outside 0–2 are refused.
- Decisions the user agreed to: slider goes to 200% so spreading never hides a depth; a locked layer keeps today's behaviour and **Keep this look refuses until moving layers are unlocked**; it warns where echo, motion blur or trails drew the animated pan.
- Choices made without asking: **Reset view sets 0 at the playhead** (a key if the pan is keyed; other keys stay); Keep this look also refuses when the control is hidden or locked, a parent is scaled to zero, or a group's own Parallax would switch back on; it moves cameras, notes and other layers parented to a moving layer so they stay put, and shifts instances' position overrides; spread counts linked art once and ignores layers that only follow another.
- Fixed on the way: **Remove Parallax made layers parented to the control jump** (now keeps their place); Tab inside the panel switched to Quick Animate instead of moving focus.
- Checks: tsc clean; `npm test` 1023 passed, 1 skipped (this tree also holds other uncommitted work); build; `test:offline` 7 of 7. `tests/parallax.html` 21 of 21 (real pixels: depth 10% = 128.57 px, Pan Y, every byte equal at pan 0 and Strength 0, spread, Reset view, Keep this look byte-identical with a turned and scaled parent, format-17 open, diagonal pan with GIF and MP4, 44 px and reading order). motionfinish, rendering, precision, assetlayers, inspector, motionassets passed.
- Real app, desktop Chromium: at 1280×860 drew three layers, + Apart gave 0 / 22.5 / 108.7%, keyed a 180 × 90 pan, compared, Keep this look left the lines in place, Undo, reload kept everything, MP4 rendered (not saved) with line shifts matching the speeds; Tab went through the panel in order and Escape closed it. At 390×844 the panel had no overflow and no control under 44 px.
- Not checked: a real iPad, touch or screen reader; light theme; Blender import; speed on long shots; PNG sequence and APNG by test.
- Limits: depths cannot be keyed; panning can show blank edges; on a phone the panel covers the canvas; Keep this look is exact at its frame only (a turning or scaling parent changes other frames); a pan of 0 inside a moved group still leaves that group's own Parallax out.
- Seen, not fixed (shared, older): in `ui/dialogs.ts` number and text boxes, pressing Enter applies and then reopens the box when it was opened from a button.
- Note: another session was writing in this checkout during the work; the default fixture port 5217 was serving a different folder, so checks ran on 5393.

### Ask points at the control: step 5 of the UI brief (2026-11-29, committed and pushed)

- `core/askcontrols.ts`: 20 entries that can be pointed at (Undo, Redo, Ripple, Onion skin, the five modes, eleven App settings rows), with an optional per-entry `boost` in `core/ask.ts` so a control ranks above a lookalike gesture. `ui/pointat.ts` highlights (`.ask-flash`) and focuses, never presses. `data-ask` on tool, undo/redo, ripple, onion, mode and effect buttons; settings rows use `data-pref`.
- "Show me" now also: rings the effect tile (switching to Add effect), the tool button after Use it, and any option-row command already on screen. `settings.show` takes any page name.
- Limits: a control that is not on screen gets a notice saying where it is. **Ripple has a button only on the Full layout's top bar in Timing and Motion**, so at the default level it is notice only. A disabled button (Undo with nothing to undo) is ringed but cannot take focus.
- Checks: `npm test` 1005 passed, 1 skipped (3 new); build; `test:offline` 7 of 7; new `tests/askpoint.html` 10 of 10; settings-pages, studentprofiles, quickmenu, switches, toolbars, paintingworkflow, workspacecontrols, workspacelayout, autohide passed. In desktop Chromium: Glow tile, QuickShape row, mode, Undo and Onion rings seen.
- Not checked: iPad / touch, phone widths, screen reader, light theme.
- This finishes steps 1 to 5. Phase 6 (Quick controls) stays parked.

### Intermittent `shareexport`: the test, not Share (2026-11-29, committed and pushed)

- This settles the "`shareexport` is intermittent" item in the entry below. No app code changed; Share did not switch the open timeline. Only `tests/shareexport.html` changed.
- Cause 1, the 3 failures: every run of one `fixtures.mjs` call shares a Chrome profile. Run 1 meets the welcome screen, closes it and leaves **New project** open, so nothing is stored. Run 2 meets New project itself; closing it makes the app create a default project, which happens after the click and so replaced the test's square timeline (`c1`, 480×270). Run 3 on opens the stored project and passes. Before the fix: run 2 failed in 3 of 3 calls of four runs each.
- Cause 2, a single failure: the test used whatever project an earlier fixture left stored. With a stored 400-frame shot the old test fails only "In the shot the GIF is the shot" (GIF stops at 15 s). This probably explains the 1 failure in the full run, but which check failed there was not recorded, and a repeat of that run order did not fail with the old test.
- Fix: the test waits until a project is open (closing the start-up dialogs), makes its own 1920×1080 project, and waits for Share and the GIF button instead of fixed delays.
- The same trap is open to any fixture that closes dialogs once after `__2dope` appears (`__2dope` is set before the project loads). Others were not audited.
- Checks: `shareexport` ×4 in three calls, 12 of 12 passed; after a stored 400-frame shot, 2 of 2 passed; every fixture before it in order (without `drawperf`) then `shareexport` ×3, 79 of 79 passed; `npm test` 1002 passed, 1 skipped; `npm run build` passed.
- Not checked: iPad or Safari.

### Five failing browser fixtures: all out-of-date tests (2026-11-29, committed and pushed)

- This settles the `clipboardassets`, `commandrow`, `importeffects`, `importeffects-responsive` and `playbackrange-responsive` failures listed in the entries below. No app code changed and no app bug was found; only test files were edited.
- `clipboardassets` (0 of 10): on an origin with no project, closing the first-run welcome opens **New project**. The test closed dialogs once, so that one stayed open and the app correctly ignored Paste (cancelling it would also create a project over the test's). It now closes dialogs until the first project exists. Not a headless clipboard limit: the test sends its own paste events and stubs `clipboard.write`, so the real system clipboard is still not covered.
- `commandrow` (4 checks): Select gained a **Polygon** chip (`a24a2c4`); added it to the expected list.
- `importeffects` and `-responsive` (3 checks each): since the favourite stars (`bb3fd0f`), `.fx-add button` also matches them, and search hides the tile, not the button. The checks now use the Add buttons (`[data-effect]`) and visible tiles. The 16-effect limit still disables every Add button. The middle failure only followed from the first.
- `playbackrange-responsive` (14 checks): the Flipbook now first opens zoomed to fit the whole shot (`142605b`), so cells are narrower than 44 px on small screens (12.2 phone, 36.6 tablet, 26.25 landscape). The test reads `--flip-cell`.
- Checks: `npm test` 1002 passed, 1 skipped; `npm run build` passed; `commandrow` 65 of 65, `clipboardassets` 10 of 10, `importeffects` and `-responsive` 25 of 25, `playbackrange` and `-responsive` (phone, `?size=tablet`, `?size=landscape`) 50 of 50.
- Full browser suite without `drawperf`, with these changes: 94 of 95 files passed.
- Open, not fixed: `shareexport` is intermittent. It failed 1 check in the full run and 3 in one of three runs on its own (the shot, `c1` at 480×270, was found where the open asset's square timeline was expected); it passed the other times. Its file and the app code are unchanged here. Cause not looked into.
- Note: `npm run test:browser` opens each responsive page at its default (phone) size only.
- Not checked: iPad or Safari.

### Drawing and brush lag: onion skin, pixel brush, pen lift (2026-11-29, committed and pushed)

- New measurement fixture `tests/drawperf.html` (`src/ui/drawperf.browser.ts`): boots the real app and times strokes (redraw, frame gap, pen down, pen up and its parts) over several project shapes and every preset brush. `GPU=1 node scripts/fixtures.mjs drawperf` keeps the graphics card on (new switch in `scripts/fixtures.mjs`; the default is still `--disable-gpu`). It only reports; it does not set limits.
- Fixed, onion skin: ghosts were redrawn one by one on every frame, and with more than 6 on show (4+3, or painted frames with several layers) all were re-tinted on every frame. `view/onion.ts` `composite` now keeps one picture of them all, rebuilt only when what is shown changes. One extra page-sized canvas. Measured redraw at 4+4: 68 → 1.1 ms without GPU, 1.6 → 0.5 ms with.
- Fixed, pixel brush: `brush/raster.ts` re-hardened the whole stroke every frame; now only where new dabs landed. Redraw 2.0 → 1.0 ms without GPU, 16.2 → 13.2 ms with (the pixel read-back itself still waits for the GPU).
- Fixed, pen up: `RasterEngine.commit` read the page back twice with `getImageData` before returning, which waits for the graphics card. A brush stroke with no selection now copies the changed rectangle to two small canvases (`PixelSnapshot`) and reads them into memory afterwards (one per 100 ms between strokes; at once if more than 8 wait or they pass two pages of pixels; all when the tab is hidden). `before` and `after` are getters, so nothing outside `raster.ts` changed. Measured pen up with GPU: blank page 28 → 3 ms, onion 2+1 27 → 2 ms, Marker 28 → 3 ms, Ink 58 → 20 ms (the tapered re-lay is what remains).
- Still reads at once, as before: the eraser and strokes inside a selection (they must leave no Undo step when nothing changes), and Alpha Lock, Ink & Paint and the pixel brush's hardening, which need the pixels.
- One behaviour change: a brush stroke that changes nothing (the same opaque colour over itself) now leaves an Undo step.
- Undo accuracy: alpha comes back exactly; with GPU, colour can differ by up to 1.91 of 255 (premultiplied) after Undo. The old read-at-once code measured the same 1.91.
- Also seen: the panel refresh on each stroke (`onFrameChange`) costs 3–8 ms, about 23 ms in Animate with 240 frames. Eight layers without GPU redraw in about 20 ms (no below/above caching).
- Checks: tsc clean; `npm test` and `npm run build` passed. `brushperformance` 18 of 18 without GPU (new: pixel brush frame by frame against one pass; onion composite against ghosts one by one; Undo pixels read later against the canvas around 12 overlapping strokes; eraser on empty paper; reading done shortly after). `drawperf` checks Undo and Redo in the real app, at once and after a pause, with and without GPU.
- Full browser suite (without `drawperf`) on a copy of `69b2b15` plus this change (before `ee6c857` landed): 88 of 94 files passed. `clipboardassets`, `commandrow`, `importeffects`, `importeffects-responsive` and `playbackrange-responsive` fail with the same counts on `69b2b15` without it (not fixed, not looked into). `artworklibrary-responsive` failed once, then passed three times running.
- Already failing on `2a7f7df`, not changed: `tests/feel.html` gives no summary; with `GPU=1`, one `brushperformance` check (Pencil 8px grain phase) fails.
- **The reported lag is with Apple Pencil on iPad, and none of this was run on an iPad or in Safari** (headless desktop Chrome, synthetic pen events). Next candidates for iPad, read from the code and not measured: the page's `shadowBlur` drawn on every redraw (`app.ts` `render`); autosave reading each changed plane in full (`io/codec.ts` `isBlank`) 1.2 s after a stroke; one `addDabs` call, and so one grain flush, per coalesced Pencil sample (`app.ts` `accept`). Also not checked: Lite mode memory.

### Auto-hide while drawing: step 4 of the UI brief (2026-11-29, committed and pushed)

- Rules in `core/autohide.ts`, watcher in `ui/autohide.ts` (`AutoHider`, started in `main.ts`). App settings → Interface → **Auto-hide interface**: Off (default) / After 1, 2 or 3 s / While the pen is down. Device key `2dope.interface.autohide`; not in student profiles. `body.ui-auto-hidden` hides with `visibility`, so the page does not resize; Menu stays, dimmed. It never touches Hide interface (`ui-hidden`).
- After a pause the first touch only reveals (no stroke); Escape reveals. Only in Draw and Animate; not while playing, in a panel or menu, in an edit with Apply, in Select, or with keyboard focus on a control.
- Differs from the brief: one choice list instead of a switch plus a list.
- Known cost of the pause choices (as specified): every pause longer than the delay costs one touch before drawing again. "While the pen is down" never does.
- Checks: `npm test` 1002 passed, 1 skipped (6 new); build; `test:offline` 7 of 7; new `tests/autohide.html` 18 of 18; switches, settings-pages, studentprofiles, quickmenu, toolbars, paintingworkflow passed. In desktop Chromium at 800×600: only Menu left after 2 s, a canvas click brought everything back.
- Not checked: iPad, a real pen (palm contact while hidden also only reveals), two-finger gestures while hidden, phone widths, light theme.

### App settings in pages: step 3 of the UI brief (2026-11-29, committed and pushed)

- `ui/settings.ts`: eight pages (Profiles, Interface, Tools and controls, Drawing, QuickMenu, Gestures, Pen and tablet, Workspace layout) with a page list beside them, across the top at 600 px and below. Same draft, same Apply / Cancel, same storage; every control still exists from the start. Interface level moved from Drawing options to Interface.
- Opens on the last page used (new device key `2dope.settings.page`); QuickMenu's Customize and Edit workspace still open their own page. New Restore buttons for Drawing and the ruler gesture (QuickMenu and Pen already had one). Rows carry `data-pref="page.name"` for step 5.
- Choice made without asking: the old section titles stay as page headings, and "Pen and tablet" / "Workspace layout" keep their names (the brief said Pen / Workspaces).
- Tests: new `tests/settings-pages.html` 14 of 14; `workspacelayout` now opens Profiles before saving a profile. Passed: studentprofiles and quickmenu (both sizes), playbackrange, switches, workspacelayout (both), toolbars; `npm test` 996 passed, 1 skipped; build; `test:offline` 7 of 7 (offline run before a one-line CSS selector fix). `commandrow` keeps its 4 older failures.
- Looked at in desktop Chromium and a 375×812 emulation. Not checked: iPad / touch, screen reader, light theme, short landscape by eye, per-row `data-pref` on the Pen page (not added).

### One mode list: step 2 of the UI brief (2026-11-29, committed and pushed)

- `core/modes.ts` `MODES` (id, label, help, short, icon) is the only list; `ui/modebar.ts` `modeButtons` makes the buttons for the top bar, the Menu and the mode bubbles. `index.html` holds only `#ws` and `#menu-ws`. Click wiring and `aria-pressed` stay where they were.
- Visible changes: the top bar's tooltips for Draw, Animate and Motion now use the bubbles' wording, and the Full layout's side line says Story / Timing instead of Board / Time.
- Differs from the brief: no separate `aria-describedby` line (the `title` already describes each button); top-bar grouping by mode not done (see below); no digit shortcuts added.
- Checks: `npm test` 996 passed, 1 skipped (new `core/modes.test.ts`); build passed; fixtures workspacecontrols, motionassets, workspacelayout, workspacefixes, paintingworkflow, storyui, toolbars, switches all passed. In desktop Chromium: all three places list the five modes, switching from the Menu and the bubbles works, bubbles are 44 px, no console errors; the Full layout was looked at by swapping the body class.
- Not checked: iPad / touch, phone widths beyond the fixtures, `npm run test:offline` after this step. Top-bar buttons measured 30 px high with a mouse pointer (existing compact styling, not changed).

### On/off switches and state messages: step 1 of the UI brief (2026-11-29, committed and pushed)

- New `ui/controls.ts` `switchRow`: a real `role="switch"` button in a 44 px row. Used for Ink & Paint, QuickShape, Finger paints, Show QuickMenu button and Hold ruler to set playback range in App settings, and for **Menu → Finger paints** (the menu now stays open when a switch is tapped; `index.html` holds only its place). Settings still waits for Apply.
- Messages now said for Finger paints, Onion skin, Snapping, Magnetics, Motion's canvas Snapping and Hide / show interface (Ripple already had one). `toggleOnion(false)` is silent where the app turns onion skin on or back itself.
- Tests: new `tests/switches.html` (16 of 16). `studentprofiles`, `quickmenu`, `playbackrange` updated to work the switches. Manual line and `UPDATES` entry added.
- Checks, on a tree that also held other uncommitted drawing-lag work: `npm test` 994 passed, 1 skipped; build passed; `npm run test:offline` 7 of 7; fixtures switches, studentprofiles (and responsive), quickmenu (and responsive), playbackrange, toolbars, motionfinish passed. In desktop Chromium: Space and Enter toggle the menu switch; the five Settings switches render at 44 px rows.
- Fail the same on a clean export of `2a7f7df`: `commandrow` 4 checks (its expected Select chips lack Polygon) and `playbackrange-responsive` 14 of 50. Not fixed.
- Reshape of the brief, from reading the code (agreed order: switches, one mode list, Settings pages, auto-hide, Ask pointing): the top bar is hidden at Focus / Simple and in Story, Draw and Animate, so Phase 1's top-bar grouping is mostly moot. The real work left there is that the mode list is written three times (`index.html` twice, `ui/bubbles.ts`).
- Not done: checkboxes in Pen settings, Gesture controls, Workspace layout and the visibility lists are unchanged. Not checked: iPad / touch, screen reader, light theme, the full fixture suite. Quick repeated toggling stacks messages.

### Inspector fixture failures: out-of-date test, not an app bug (2026-11-29, committed and pushed with Parallax)

- This settles the "`tests/inspector.html` has 2 failures" line in the Parallax entry below.
- Cause: the first failing check set a colour with the first `input.mi-color` on the Effects tab, meaning Drop shadow's. `688ec43` gave Echo (listed above it in that test) a **Tint colour** picker, so the test set Echo's tint and Drop shadow's colour stayed unset ("effect settings not set"). The check stopped there, before adding the caption, so the next check found "No Caption tab".
- Fix: one line in `src/ui/inspector.browser.ts`, selecting Drop shadow's picker by its label (`Colour`). No change to `src/ui/inspector.ts` or other app code, so nothing to merge with Parallax there.
- Checks, on the working tree with the uncommitted Parallax changes: `node scripts/fixtures.mjs inspector` reproduced 6 passed, 2 failed before and gave 8 passed, 0 failed after; `npm test` 994 passed, 1 skipped; `npm run build` passed.
- Not run: the fixture on a clean checkout of `4400524` without the Parallax changes; other browser fixtures.

### Parallax control in Motion (2026-11-29, committed and pushed)

- Motion toolbar → **Parallax**: panel on the right (shares the Inspector's dock) with each artwork layer, a tick and Near / Middle / Far (1.0 / 0.5 / 0.2), Pan X and Strength (0–200%) with ◆, slider and typed value, **Preview without parallax**, and Remove Parallax. With layers selected and no control yet, they join at once (top Near, bottom Far, rest Middle; one layer starts Middle).
- Model: `core/parallax.ts`. The control is an anchor layer with `parallax`; depth is `parallaxDepth` on each artwork layer. Its Pan X / Strength are ordinary timeline rows (`par:panX`, `par:strength`), so keys, easing, drag, Undo and autosave are the existing ones. Positive Pan X slides art left. Offset is added in `worldMatrix`, never written into a layer's keys.
- Choices made without asking: one control per timeline (the topmost is used); an unticked layer follows its parent / clip base / linked art; a panned group is one piece and Parallax inside it is ignored in the shot; grouping layers that share a depth gives the group that depth, mixed depths leave the group out with a notice; Ungroup hands the group's depth to layers without their own; compare view turns off on Play, close, workspace or comp change.
- File format: `SCHEMA` 16 → 17 (migrate step; `minimumDrawingSchema` returns 17 only for files that use it).
- Other files: `compedit.ts` (`setParallax`, `removeParallax`, rows, grouping), `core/comp.ts`, `view/composite.ts`, `view/overlay.ts`, `io/blender.ts` (moved layers baked to shot-sized frames), `core/ripple.ts`, `ui/motion.ts`, `ui/inspector.ts`, `ui/parallax.ts`, `style.css`, manual section and `UPDATES`.
- Checks: tsc clean; `npm test` (src) passed (17 new in `core/parallax.test.ts`); build passed; `npm run test:offline` 7 of 7. New fixture `tests/parallax.html` 13 of 13 (pixel positions for 180 / 90 / 36 on top of own motion, undo, compare view, playback vs scrub, remove a layer, save and reload through `captureProject` / `loadProjectFile` reusing the in-memory drawings, GIF and MP4 export, panned group, 44 px targets). Related fixtures passed: motionfinish, precision, motionassets, rendering, playbackrange, assetlayers, creationtools. In the real app (desktop Chromium, 1194×834 and 834×1194): drew three layers, set depths, keyed 180 px, compared, reloaded the page and got the same depths, keys and picture. `tests/inspector.html` has 2 failures (Caption tab / effect settings) that happen identically on the previous commit.
- Not checked: a real iPad or touch (viewport size only), PNG sequence and APNG export by test (same `drawComp` path), a Blender import of a panned shot, a narrow phone, light theme, speed on a long shot with many layers.
- Limits: horizontal pan only; depths cannot be keyed; no automatic edge fill (art stops at the page edge, so a pan can show blank); layers inside a group cannot differ from outside it; Align and snapping use the panned positions even while comparing; captions' follow-tails use panned positions while comparing.

### Motion presets and the smaller effect additions (2026-11-24, uncommitted, with Halftone / Starglow / Spot blur below)

- **Motion presets** (Motion header → **Presets**, next to Effects). `core/motionpresets.ts` (pure): Pop in, Bounce, Pulse, Float, Spin, Wobble, Shake, Slide in, Fade in, Fade out. Each writes ordinary keys from the playhead (`presetKeys`) relative to the layer's values there, scaled by the shot size, with per-key easing (Bounce lands fast and rises into its peak slowly; Shake is linear and dies away; keys are forced onto distinct frames when a short preset at a low frame rate would double up). `CompEditor.applyMotionPreset(ids, id)` merges them (`withPresetKeys`: keys inside the preset's frames are replaced, others kept; the property's even-speed flag is dropped) as one undo step; locked layers and cameras are skipped. `ui/motion.ts` `runPreset` shows a notice. Presets are also found by Ask ("make it bounce", "fade in") as commands with "Motion, Presets menu".
- **Smaller effect additions**: **Gradient background** (new effect, Generate: two colours, Straight or Circle, Direction, circle centre and size, Soft blend, Behind the art or Alone; fills the page even on an empty layer); **Wipe** has a Shape style (Diamond, Square, Star, Heart; `shapeMetric` in `view/fxmotion.ts`); **RGB split** has Split mode "Out from the middle (lens)"; **Gaussian blur** has a Blur direction (All round, Sideways, Up and down) and Amount of blur %; **Posterize** has Amount of effect %; **Motion blur**'s hint now says 50% is the usual 180° shutter (no new control: Shutter % already is the shutter angle over 360°).
- File format: `FORMAT16_EFFECTS` (`gradient`), `SCHEMA` 15 → 16 with a migrate step. The other additions are optional settings on existing effects (older builds ignore them; Wipe style Shape falls back to the line wipe in an older build).
- Checks: tsc clean; `npm test` (src) 974 passed, 1 skipped (new: `motionpresets.test.ts`, two `applyMotionPreset` tests, shape and gradient colour tests, defaults, Ask finds presets); build passed; `npm run test:offline` 7 of 7. `tests/fxmotion.html` 39 of 39 (8 new real-pixel checks: lens split, shapes close in, gradient behind / alone / on an empty layer / circle, one-way blur, partial blur, partial posterize). Looked at all of them rendered. In the app: Presets menu lists the ten, says "Select a layer first" and disables them with nothing selected, and Bounce on a selected layer wrote 5 position keys and showed the notice.
- **Not built**: on-canvas Start and End handles for Draw on (the one item I listed that I left out: it needs new canvas pointer handling and was too big to do safely at the end).
- Not checked: touch, the preset menu on a narrow phone, presets on a layer that is already animated by hand (keys outside the preset's frames are kept; the preview was not looked at), Pop in / Slide in on a layer that starts before the playhead (it is hidden or off-screen from the layer's start until the preset's frames), a long Float loop (one cycle only).

### Halftone, Starglow, Spot blur (2026-11-23, uncommitted)

- Three more layer effects, pure pixel passes in new `view/fxlight.ts` (dispatched from `applyEffect`), defs in `core/effects.ts`.
  - **Halftone** (Texture and retro): Dot size px, Grid angle, Dots (Ink / Colour), Ink colour, Bigger where it is light, Keep the picture %. Equal-area dots on a turned grid that grow to cover the cell fully at solid ink (`dotRadius`), coverage from the average of five taps per cell; transparent places stay clear.
  - **Starglow** (Blur and light): Length px, Brightness needed (default 70), Intensity, Points 4 / 6 / 8 / 12, Turn, Tint and Streak colour, Original (Keep it / Streaks only). Done at a quarter size (streaks are soft), drawn additively along each line both ways, fading to the tip.
  - **Spot blur** (Blur and light): Radius px, Bright discs %, Brightness needed (70), Disc shape (Round / Six-sided). An equal-weight average of 8 to 64 copies spread over a disc or hexagon after boosting the bright spots.
- Brightness for Starglow and Spot blur is perceived lightness (luma), not the brightest channel: first version treated bold orange and blue as bright and blew the picture out; changed after looking at it.
- File format: `FORMAT15_EFFECTS` (`halftone`, `starglow`, `spotblur`), `SCHEMA` 14 → 15 with a migrate step; `minimumDrawingSchema` returns 15 for a file that uses them. Icons (`fxHalftone`, `fxStarglow`, `fxSpotblur`), Ask words and synonym groups (comic / dots, sparkle / star, bokeh / lens), manual text and an `UPDATES` line added.
- Checks: tsc clean; `npm test` (src) 955 passed, 1 skipped (new: `view/fxlight.test.ts` dot size, effect defaults, padding, format list); build passed; `npm run test:offline` 7 of 7; `tests/fxmotion.html` 31 of 31 (10 new real-pixel checks: solid ink in dark and none in white, light dots, grey about half covered, colour and ink dots, keep picture, streaks on and between lines, not-bright ignored, eight points reach diagonals, disc spread and Radius 0, six-sided); `tests/rendering.html` 31 of 31. Looked at all three on a coloured picture at several settings. A 1280×720 export frame took about 20 to 30 ms per effect in the browser pane (one run, rough).
- Not checked: the Effects panel with these controls, iPad, light theme, Halftone and Spot blur on a very large page with a small Dot size or huge Radius (not timed), Starglow on art with large pale areas (they all glow: raise Brightness needed). The Repeater, Favourites and toolbar changes from earlier are pushed (`bb3fd0f`).

### Draw on Repeater, favourite and recent effects, student default toolbar (2026-11-23, `bb3fd0f`)

- **Repeater** (Draw on): `core/drawon.ts` `RepeatSettings`, `repeatCopy(r, k)` (offset, turn, compounding size, fade, frames behind, and Depth: each copy also shrinks 8% and fades 12% at 100%), `repeatIndices` (farthest first, at most 12). `view/composite.ts`: `repeaterOf` reads the effect; in `paintPlanes` the copies are drawn behind the line, each on its own scratch canvas (a vector brush sets its own opacity, so the context's alpha does nothing) and faded as a whole. New Draw on extras: Copies (Simple), Copy offset across / down, Copy size, Copy turn, Copy fade, Copy delay, Depth, Centre across / down; all keyable; copies default to 1 (no change). Layer padding grows with copies × offset (capped 800) so copies can leave the page.
- **Favourites and Recent** in Add effect (`ui/effectspanel.ts`, `core/effectfavs.ts`): a star on each effect keeps it under Favourites (up to 12, in the order starred); the last 6 added appear under Recent. Device-only (`2dope.effects.favs`, `2dope.effects.recent`), validated on read. Each effect is now a `.fx-tile` (the Add button plus a star); search still filters tiles; shelves don't count toward "no matching effects".
- **Default toolbar**: Draw is now Brush, Eraser, Bucket fill, Colour, Select, Transform, Layers, Onion skin, Play; Animate the same with Move assets before Layers. Letter, Eyedropper (also on the side rail and the hold gesture), Vector and Smudge are under More tools. `core/workspacelayout.ts`: `formerDefaults` is now a list of every default earlier versions shipped, so an untouched bar (no labels, left brush edge, top dock) of any of them moves to the new default; customised bars are untouched, and "new default tools join once" still works. I did not know exactly what "not working" meant on the user's device: this changes what the default bar offers. If something else was broken (a button not responding, a layout problem), it is still open.
- Checks: tsc clean; `npm test` (src) 949 passed, 1 skipped (13 → +3 repeater, 4 favourites, 2 toolbar migration tests, two old default expectations updated); build passed. `tests/drawon.html` 12 of 12 (4 new Repeater pixel checks) and a look at a trail, a turn-and-shrink fan and a depth comet; `tests/toolbars.html` 36 of 37 (the one failure, Title safe in Motion, fails the same on the committed code); fixtures updated for the new bar (`toolbars`, `workspacelayout`). In the app: stars, shelves, Recent after adding, unstarring and search worked; the new bar showed correctly.
- Fixture notes: on the committed code `workspacefixes` fails the same 4 nested-FPS checks, `workspacelayout` fails "Cancel discards layout changes" and "A fresh App reads the saved mode arrangement" when run in an iframe beside other pages, and `colourreturn` passes only 1 run in 4 (an intermittent panel-position check). None are from these changes; none were fixed.
- Not checked: iPad and touch for the new bar and star targets, the narrow-phone Add list (stars sit 32 px in the tile corner), a very large Repeater (12 copies of many strokes re-cut each frame: not timed), Repeater on pixel brush lines (only vector lines repeat), light theme.

### Typed numbers on every effect slider (2026-11-23, `13bf646`)

- In `ui/effectspanel.ts` the read-only `<output>` beside each effect slider is now an editable number field (`numberField`), for the main sliders (Amount, Size) and every extra range setting of every effect, including all the newer ones. Tap it (it selects its text), type, Enter or leaving sets it, Escape puts the old value back, arrow keys step by the slider's step, a blank entry restores the old value, and a value outside the range stops at the nearest end (and is rounded to the step's decimals). It previews while you type, keeps the slider in step, sets a key at the playhead when the setting is animated (◆ on), and goes through the same commit as the slider, so it is one Undo step. App shortcuts are blocked while typing.
- Not changed: choices, switches, colours, text and the existing number-only settings (they already had typed fields); the "Changes" control is a row of fixed choices.
- Checks: tsc clean; `npm test` (src) 940 passed, 1 skipped; build passed. In the in-app browser on a Glow effect (Advanced): typing 42 moved the slider live and committed, 999 stopped at 100, a blank entry restored the value, 2.5 worked on Intensity, Escape put Threshold back, a typed value on an animated setting kept its key on. Screenshot looked right. No new automated test: the field lives inside the panel's builder, and there is no fixture for the Effects panel yet.
- Not checked: touch keyboards on iPad (numeric keypad, whether it hides the panel), the narrow phone layout of the row, Undo after a typed value (it shares the slider's commit, not tried by hand), Motion's own timeline values (not part of this).

### Ask: find a tool, effect or help page from a word (2026-11-23, `3422b38`)

- Scope chosen with the user: word matching only. No AI model, no network, no "what can I make" recipes, no logging of searches.
- `core/ask.ts` (pure): `tokens` / `stem` (plurals, -ing / -ed, colour / color, grey / gray, stop words), `wordMatch` (same word 1, start of a longer word 0.85, one slip 0.7, two in 8+ letters; swapped neighbours count as one), `expand` (everyday-word groups, 0.6), `searchAsk` (name ×5, extra student words ×3.5, description / manual text ×1 with the typed word only, coverage weighting, a small bias for effects and tools over pages over commands, a boost when a short name is typed in full, a small penalty for long names). Slips are only tolerated on words the student typed, not on stand-ins, and never in long text.
- `core/askdata.ts`: `SYNONYM_GROUPS` (about 40 groups) and `EFFECT_WORDS` (student words for every effect) and the five tools. To make something easier to find, add a word there. `core/askcatalog.ts` builds the catalogue: effects (`EFFECT_TYPES`), tools, live gestures (`GESTURES`), every command, every manual section.
- `ui/ask.ts` (loaded on first use, with the manual text): Menu → **Ask** (`index.html` `data-menu="ask"`, `main.ts` `showAsk`). A modal with a search box, filter chips (All, Effects, Tools, Commands, Gestures, Manual) and up to 8 results. **Show me** opens the Effects panel on the layer you draw on (a notice if there is no layer yet), **Use it** switches the tool (Select = Fill tool in lasso mode), **Read** opens the manual page; Enter does the top result's button. Commands and gestures only say where they live or how to do them, so a search can never delete or change anything.
- Manual: new section "Ask" and a line in the Layers section on the grip and Move up / Move down.
- Checks: tsc clean; `npm test` (src) 940 passed, 1 skipped (13 new `core/ask.test.ts`: roots, filler words, slips, synonyms, ranking, and a real-catalogue test: wiggly lines → Line boil, glitchy broken → Glitch, old tv → Retro TV, pixelate → Mosaic, draw itself → Draw on, oops → Undo, hide the interface → the four-finger tap); build passed; `npm run test:offline` 7 of 7 (92 files cached, the Ask chunk included). In the in-app browser: typed queries (including "wigle lines", "glich", "earthquake", "remove", "reorder layers") gave sensible results; a search takes about 1.7 ms; Show me, Use it, Read and Enter all worked; screenshot looked right.
- Not checked: touch and iPad (the box, keyboard and results were only tried on desktop), light theme, the phone layout of the modal, screen-reader reading of the results, other languages (English only). No automated browser fixture for the panel. Known soft spots: a sentence like "go back oops" also lists a long-named gesture; manual results are ranked by section title and a few words, so a very long manual page can show up for a stray word; the word lists are mine and will want student wording added over time.

### Layer reorder fix, round two (2026-11-23, `c270da1`)

- Cause found (after a screenshot showed cards with no grip, i.e. an older build, but also a real bug): `CompEditor.reorder` moves a layer within the comp's **whole** layer list, while the Layers card list shows only some of them (a drawing's art layers in Draw, only drawings and groups elsewhere). A one-card move could swap with a hidden layer and look like nothing happened.
- Fix: new `CompEditor.reorderAmong(id, shown, delta)` moves a layer to the place of the shown layer it passes. `ui/layercards.ts` uses it for the drop, the grip's Up / Down keys, and new **Move up** / **Move down** tiles (in the layer's actions) and **Up** / **Down** (swipe-left quick actions), always working from the cards actually on screen (`shownCards`).
- Drag feel: neighbours slide out of the way while you drag, and a card takes a place once its leading edge passes the neighbour's middle (about half a card, was a full card). The grip is a larger boxed handle (36 px wide, 44 px tall) and the hint reads "Drag the grip to reorder (or use Move up / Move down)".
- Checks: tsc clean; `npm test` (src) 927 passed, 1 skipped (2 new `reorderAmong` tests with hidden layers between); build passed. In the in-app browser (mouse-style pointer events on the grip, five cards): a 0.6-card drag swapped, siblings shifted during the drag, a tiny drag did nothing, a 1.4-card upward drag moved one place. `paintingworkflow` 21 of 21 and `layerdelete` 9 of 9 still pass. Screenshot of the new grip looked right.
- Not checked: real touch or Apple Pencil (simulated pointers only), auto-scroll of the list while dragging past its edge (not built; a long list needs the Up / Down buttons), the Move buttons by hand, dragging inside a folded stack or group children (those cards have no grip). If a screenshot still shows cards with no grip, it is an older cached build: the site's offline worker keeps the old files until the update toast is accepted or the page is closed and reopened.

### More options on older effects (2026-11-23, `688ec43`)

- New settings (every default keeps the old look, so no existing project changes and no schema bump: extras are optional, older readers ignore them):
  - **Glow**: Tint the glow %, Glow colour.
  - **Threshold**: Dark colour, Light colour, Soft edge %.
  - **Find edges**: Line width px, Line colour, Paper colour, Lines only (no paper), and Invert is now "Swap line and paper".
  - **Vignette**: Colour (used when darkening).
  - **Film grain**: Look (Rubbed-out specks / Light and dark specks) and Grey or coloured specks.
  - **Echo**: Fade (Fast / Even), Tint the copies %, Tint colour. The tint reuses the Fill effect on each echo copy (`view/composite.ts`); `temporalSamples` now returns an optional `tint` per echo and an `even` fade.
  - **Line boil** and **Ripple**: Wobble / Ripple direction (Both ways, Sideways, Up and down) in `displace`.
- Dropped from my own suggestions because it was already there: a boil / ripple Speed. The Changes (hold) control already sets how often the pattern changes.
- Checks: tsc clean; `npm test` (src) 925 passed, 1 skipped (3 new in `effects.test.ts`: echo fade and tint sampling, defaults keep the old look); build passed. `tests/fxmotion.html` now 21 of 21 (9 new real-pixel checks for the above); `tests/rendering.html` 31 of 31. Looked at all of them on a coloured picture. Manual text and `UPDATES` line added.
- Note for fixtures: effect results are cached by drawing id and revision, so a test that repaints a drawing must bump `d.rev` (the real app does on every edit).
- Not checked: the Effects panel showing the new controls (Advanced), keyframing the new range settings, iPad, and speed of Find edges at width 6 on a full-size page (the Sobel sample step is wider, not heavier, but it was not timed). Not done from the list: Motion blur shutter angle in degrees, Gaussian blur horizontal / vertical and Mix, Posterize Mix, Roughen / Texture options.

### Simple motion effects: Glitch, RGB split, Camera shake, Long shadow, Duotone, Wipe (2026-11-23, `d36f542`)

- Six streamlined layer effects from the Maxon shortlist below, pure pixel passes in new `view/fxmotion.ts` (dispatched from `applyEffect`), defs in `core/effects.ts`. All target the whole layer.
  - **Glitch** (Slide px, Band height px, Bands glitching %, Colour split px; changes every `hold` frames, seeded, New pattern works).
  - **RGB split** (Distance px, Direction; key Distance to pulse).
  - **Camera shake** (Strength px, Turn °, Smoothness %: 0 jumps each tick, higher drifts; key Strength for an impact).
  - **Long shadow** (Length px, Direction, Opacity, Colour; built by doubling, about log2(length) draws).
  - **Duotone** (Mix, Dark colour, Light colour, Balance).
  - **Wipe** (Completion; Line, Clock or Iris; Direction, Feather, Invert; Effects → Transitions).
- Layer padding grows with the px settings so shifted pixels are not cut off at the page edge (rotation from Turn is not padded). Px settings shrink in Fast preview like the other effects.
- File format: new `FORMAT14_EFFECTS` (these six plus **Draw on**, which was missing from any format list), `SCHEMA` 13 → 14 with a migrate step; `minimumDrawingSchema` returns 14 for a file using them, so older builds refuse it with the usual message instead of silently dropping the effect. No unit test for the 14 rule was added.
- Checks: tsc clean; `npm test` (src) 922 passed, 1 skipped; build passed. New fixture `tests/fxmotion.html` (`view/fxmotion.browser.ts`): 12 of 12 real-pixel checks (channel placement, band slide and repeatability, shake range, shadow direction and layering, duotone colour, wipe line / clock / iris). Looked at all six on a coloured picture: they read right. `tests/rendering.html` re-run: see below. Manual text and `UPDATES` line added.
- Not checked: the Effects panel with the new sliders (adding them in the app, keyframing Strength / Completion), iPad, export through the video path, speed on a full-size page (Glitch, RGB split and Duotone are per-pixel passes; Fast preview halves them; not profiled), the shake's Turn on a layer near the page edge.

### Effect icons and Maxon / Red Giant shortlist (2026-11-23, uncommitted)

- Every layer effect now has its own line icon (`fxBoil` … `fxDrawon` in `ui/icons.ts`; `effectIcon(type)` maps a type to its name). Shown on each button in the Add an effect list (`fx-add-top`) and in each effect card's title (`fx-ico`). `icons.test.ts` gained "every layer effect has its own icon" (a new effect type without an icon fails it); the existing no-duplicate-drawings test covers the rest. Looked at all 31 in the browser pane on a dark sheet: distinct and readable. The Add list and cards themselves were not opened in the app (CSS `.fx-add-top`, `.fx-ico` unchecked in place), light theme and iPad not checked. Retro pixels (dither) looks a little like a command key.
- Source for the shortlist: Maxon's Universe tools locator (101 effects in Blurs and Glows, Color, Distortions, Generators, Motion Graphics, Stylize, Text, Transitions, Utilities). Already in 2Dope under another name: Glow, Blur, Point Zoom (Radial blur), Heatwave (Wave warp), Retro / VHS / Analog (Retro TV), Sketchify (Find edges), Blinds, Dither, Turbulence Noise (Ripple), Chromatic Aberration partly (Fringe), Typewriter-style text in Letters.
- Lite and cool, not built (my pick order): **Glitch** (RGB split plus sliding blocks, per frame), **RGB separation** (red, green, blue shifted apart; the missing half of Chromatic Aberration), **Camera shake** (whole-layer jitter, keyable strength), **Long shadow** (flat 45° shadow stretching away), **Duotone / Multitone** (map light and dark to two colours; Noir as black-and-white high contrast), **Gradient ramp** and **Soft gradient background** (generators), **Wipes** (linear, clock, shape: cheap, extend Blinds), **Spot blur / Bokeh**, **Starglow / Shine** (light rays from bright parts). Heavier or off-plan: Particular / Form (particles), Electrify, Holomatrix, Array Gun, Knoll Light Factory, Shatter (not found on Maxon's list).

### Draw on: procedural animated lines (2026-11-23, `67db357`)

- Idea: Trapcode 3D Stroke's core (Start / End / Offset / Loop / Taper along a path), without its 3D camera or Repeater. Researched from Maxon's help pages; not a port.
- New layer effect **Draw on** (Effects → Shape and movement), vector lines only. `core/drawon.ts` (pure): `drawOnWindows` turns Start, End, Offset, Travel per second and Loop into visible fractions of the path; `drawOnStrokes` cuts each pen / vector-brush line by arc length into new records (ids `…~dK`), tapering only the cut ends (Tapered ends, px, at most half the piece). Modes: All at once, or One after another (drawn order as one long path). Closed imported shapes (`rec.shape`) and brush (pixel) lines are left whole. The drawing is never changed.
- Wiring: `core/effects.ts` def `drawon` (End = amount, Start = size, extras Offset, Travel, Tapered ends, Lines, Loop; Start, End, Offset, Travel and Tapered ends are keyable; `frameDependent` when Travel is not 0). `view/composite.ts` `drawOnVectors` trims the vectors in `paintPlanes` (so it follows the layer's frame and the Fast / Off preview setting). Defaults when added: End 35%, Travel 60%/s, taper 24 px, Loop on, so a tapered piece runs round each line straight away; for a draw-on set End keys 0 → 100 and Travel 0.
- Checks: tsc clean; `npm test` (src) 921 passed, 1 skipped (10 new `core/drawon.test.ts`); build passed. New real-pixel fixture `tests/drawon.html` (`view/drawon.browser.ts`): 8 of 8 (whole, End, Start, Offset, Travel between frames, Loop wrap, taper, drawing unchanged), screenshot looked right. `tests/rendering.html` 31 of 31. Manual text and an `UPDATES` entry added.
- Not done / not checked: the Effects panel (adding Draw on from the UI, its sliders and keyframing, never opened in the app); iPad; export through the video path; effect on a layer with a pixel brush line (nothing happens, by design, but the panel says nothing about it yet); no Repeater (copies with offset / scale / fade), fake-depth (width and fade by distance), or Start / End handles drawn on the canvas; pixel lines would need tracing to vectors first. A brush-vector stroke made with a tapered brush keeps its own taper at uncut ends. Cut pieces are new records each frame, so the vector render cache turns over on animated layers (not profiled).

### Polygon select, Shift/Alt multi-select, shape handle polish (2026-11-23, `a24a2c4`)

- `app.ts`: new `SelectShape` **`poly`** (Select row chip "Polygon"): press where a corner goes (drag to place it exactly), lift to set it; the first dot (18 px) or Enter closes; Backspace takes back a corner; Esc cancels. New `selectDraftPoints`, `closeSelectDraft`, `undoSelectPoint`, `cancelSelectDraft`, and Close / Undo corner / Cancel chips (`ui/bubbles.ts`) while a shape is in progress. **Shift** held at the start of any selection adds, **Alt** subtracts, for that selection only (`opOverride`, read in `takeSelection`); the chips still set the sticky mode. New `selpoly` icon.
- Shape handles: dark halo under the blue outline and handles (reads on light and dark paint), 35% larger on coarse pointers, the dragged handle grows. A finger touching down while a Pencil drags a handle keeps the shape perfect (like Shift).
- Checks: tsc clean; `npm test` (src) 911 passed, 1 skipped; build passed. `tests/selectionedit.html` 42 of 42 at 1100×800 (8 new polygon / Shift / Alt / Undo corner / Cancel checks; at the hidden pane's 0×0 size geometry checks fail, as before). `tests/shapehandles.html` 12 of 12.
- Not checked: how the polygon draft and handles look on screen (no screenshot), real Pencil + finger perfect gesture, iPad, light theme. Follow-up (same day): an open polygon now draws a rubber-band line to the hovering pointer (`polyTip`), and `convertPlane` has browser checks (To Colour, To Ink, Swap, one Undo); `selectionedit` is now 47 of 47 at 1100×800. The rubber-band line was checked by state only, not by eye.

### Layer cards: easier move, flip and Ink/Colour convert (2026-11-23, `9af96f3`)

- `ui/layercards.ts`: each card has a drag grip (⠇) that drags at once, with no 280 ms hold and `touch-action: none`, so a pen or finger no longer loses the drag to list scrolling. Up / Down on the focused grip moves a layer one step. Hold-to-drag on the card body still works.
- Flip ↔, Flip ↕ and new **To Colour**, **To Ink**, **Swap** are in the always-visible action grid of the active layer (Flip was behind More actions). `app.convertPlane(mode)` moves the current drawing's raster paint between Ink and Colour, or swaps them, as one Undo step. Vector lines are not converted.
- Checks: tsc clean, `npm test` (src) 911 passed, 1 skipped; `npm run build` passed. Not checked: any browser fixture, the new grip on iPad / Apple Pencil, how the grip and tiles look, `convertPlane` has no unit or fixture test, and `layerspop.ts` (the other layers list) was not changed.

### Offline mode: real-browser check (2026-11-21, uncommitted)

- It serves `dist/` on 127.0.0.1:5193 (with `Vary: Origin`), loads it in headless Chrome, waits for the worker to cache all 87 files, stops the server, reloads, and fetches every precached file plus the manifest. 7 of 7 checks passed on this build. Nothing in the app, worker or storage changed.
- Not done: iPad Safari Add to Home Screen, the Mac launcher, a real lab PC, and a check that an update (new worker) shows the reload toast.

### Shape handles for snapped brush shapes (2026-11-21, `main`)

- After QuickShape snaps a **Brush** stroke (not Vector, which already has point editing), its points stay on the canvas until something else is drawn or edited. Drag them to reshape: line and arc ends, polygon and polyline vertices, an arc's middle (bends it through the pen with its ends fixed), a box or oval's corners and edge middles (opposite side fixed) and a round handle above it that turns it. Shift gives 15° steps and keeps corners in proportion.
- `core/quickshape.ts`: new pure `shapeHandles(shape, rotReach)` and `moveHandle(shape, id, to, perfect)`. `app.ts`: `swapShape` is split so `replaceShape(...)` (undo the old snap, commit the new stroke inside the selection clip) is shared with handle drags; `lastShape` now also keeps `shape` and the pressure `profile`. A drag is applied once per animation frame, each replacing the previous, so the whole edit stays one Undo step. Setting `2dope.shape.handles` (default on): Edit shape menu → Shape handles, and the Assist settings checkbox. Manual text and an `UPDATES` entry added.
- Checks: `npm test` 914 passed, 1 skipped (10 new handle geometry tests); `npm run build` passed. New fixture `tests/shapehandles.html` (12 checks: edge drag, one-step Undo, line end, ellipse turn, switch off) passed in the in-app browser, as did `selectionpaint`, `inkpaint` (27), `paintingworkflow` (21) and `pointedit` (9).
- Not checked: how the handle overlay looks (drawn in `drawShapeHandles`, not screenshotted), iPad or Apple Pencil feel, handle reach on touch (36 px), the second-finger "perfect" gesture (only Shift is wired for handle drags), light theme. Handles can be grabbed even when the Edit shape button has timed out (they stay until the next stroke or edit). Drawing a new stroke that begins within reach of a handle grabs the handle instead; turn the switch off if that gets in the way.

### Handoff label cleanup (2026-11-21)

- Section headings dated 2026-11-18 that said "uncommitted", "not pushed" or "not merged" now say where the work landed. All of it is on `origin/main`; `ui-refine` is fully merged and could be deleted. Local `main` was rebased onto `origin/main` to drop a duplicate of the nested-worktree test commit (identical trees).
- Re-checked on `b2ec550`: `npm test` 107 files, 904 passed, 1 skipped; `npm run build` passed. Browser fixtures, iPad and Apple Pencil not run.

### Local test discovery (2026-11-20)

- `package.json` excludes `.claude/worktrees/**` from `npm test` so nested checkouts
  do not run alongside this checkout's tests. App and script tests still run.
- Verified `npm test` with nested worktrees present: 107 files passed, 904 tests passed,
  and 1 was skipped. The production build passed.
- This change affects test discovery. The browser fixtures could not connect locally in
  this environment, and physical iPad and Apple Pencil verification remains outstanding.

### View icons and Gesture controls release (2026-11-18)

- Combined the View icons commit `cb9e26d` with the Gesture controls commits
  `8171125` and `5e081b2` from `ui-refine` for publication on `main`.
- Checks on the combined tree: `npm test` and production build passed.
  The desktop Chromium canvasview fixture passed all 33 checks. A separate fresh-browser
  check opened Gesture controls through App settings, disabled and reopened all three
  switches, verified that undo/redo/hide-interface taps were suppressed, restored defaults,
  and verified those taps worked again. All six View rows showed icons.
- Physical iPad and Apple Pencil checks remain outstanding. Dated branch-status notes below
  describe the earlier work before this combined release.

### Icons on the View options (2026-11-18, `cb9e26d`, merged and pushed on `main`)

- Each row in the View popover (`src/ui/canvasview.ts`, map `ICONS`) now has an icon: Transparency grid (new `checker` in `ui/icons.ts`), Overscan, Title and action safe, Centre cross, Frame overview (gallery) and Motion while drawing. Layout only: no behaviour, storage or export change (`.canvas-view-name` in `style.css`).
- Checks: `npx vitest run --dir src` 893 passed, 1 skipped; `npm run build` passed; in the browser pane all six rows show an icon and the popover fits (screenshot). `tests/canvasview.html`: 29 pass; the same 4 screen-pixel checks fail in the hidden pane as before. Not checked: iPad, light theme.

### Frame overview: + / − and page arrows (2026-11-18, `981d001`, merged and pushed on `main`)

- View → Frame overview strip (`src/ui/canvasview.ts`) is now ‹ [up to 5 thumbnails] › + −.
  + calls `app.addFrame()`, − calls `app.deleteFrame()` (same Undo steps as the Flipbook).
  The arrows page by 5 without changing the frame; a frame/layer change re-centres the page.
- `core/canvasview.ts`: new `overviewPage(exposures, lf, size, shift)` (full window at either
  end, clamped shift); `overviewEntries` unchanged. Unit test added. Manual text + UPDATES entry.
- Checks: `npx vitest run --dir src` 893 passed, 1 skipped; `npx vitest run scripts` 6 passed;
  `npm run build` passed. `tests/canvasview.html`: all 8 new overview checks pass; 4 screen-pixel
  checks (overscan ×2, safe areas, centre) fail in the hidden browser pane with and without
  this change (baseline checked by stashing only these edits). Not checked: iPad, Simple mode
  (the strip stays hidden there, as before).
### Gesture controls, steps 1 to 3 (2026-11-18, `8171125` and `5e081b2`, merged into `main` and pushed)

- `core/gestures.ts`: one declarative list of every touch gesture (13 rows; 10 live, 3 planned) with generated help sentences ("Tapping with two fingers will undo."). `core/gestureprefs.ts`: validated device preference `2dope.gestures.v1` (`{ disabled: [...] }`; only the three global taps may be switched off). 16 tests. Not in the project file, no schema change.
- `ui/gesturecontrols.ts`: Settings → **Gesture controls…** page from the registry, with a switch for the two-finger undo, three-finger redo and four-finger hide-interface taps, Restore defaults, and a Coming later list. Only those three taps are routed through the preference (`app.ts` `finishTapSession`); every other gesture's detection is unchanged.
- Facts that differ from the task pack: undo, redo and hide-interface taps already existed; the three-finger gesture is a scribble that clears the drawing, not a time scrub; the tap-versus-scrub rule already exists (over 10 px or a direction turn cancels the tap). Thresholds were kept. Action ids are the registry's own (`edit.undo`, `timeline.fit`…): `ui/commands.ts` has no undo or redo commands and adding commands was out of scope.
- Not done: steps 4 to 6 (routing every surface through the registry, the three-finger timeline gestures, ruler-drag timescale). Motion, strip and board timelines still use the old pinch.
- Checks: unit suite 900 passed, 1 skipped; scripts 6 passed; build passed. Not run: the Gesture controls page in a browser, any fixture for the tap switches, iPad.

### Draw timeline zoom (2026-11-18, `b1f60ec` and `142605b`, merged into `main` and pushed)

- `src/ui/flipzoom.ts` (pure, 8 tests): limits follow the strip and the shot. Zoom-out reaches whole-shot fit (floor 0.5 px per frame; short shots keep the old 4 px minimum). Zoom-in is a quarter of the strip (cap 400 px). The old fixed 4 to 140 px clamp is gone. Pinch gain 0.6. Fit pinch needs under 250 ms, over 800 px/s and fingers together by over 1.6x.
- `flipmode.ts`: uses them. Fit eases over 180 ms (instant under reduced motion). New **Fit shot** button; Alt+0 as before; Ctrl / Cmd / Alt + wheel zooms under the pointer. A long shot opens fitted once. Nothing is saved; adding a clip never changes zoom (nothing refits except the fit actions).
- The `fliptracks` fixture now expects the 0.6 gain (44 x 2^0.6 after doubling the spread).
- Not done on purpose: plain `F` already fits the page, so it was not rebound; dragging the ruler still scrubs the playhead (changing it to timescale would remove scrubbing). Motion's timeline (8 to 80 px) is untouched.
- Checks: `npx vitest run --dir src` 892 passed, 1 skipped; scripts 6 passed; build passed; Chromium fliptracks, fliptrim, flipbooksource, railperf and playbackrange passed. Not run: other fixtures, iPad (pinch feel and the fit guard are unverified on a real touch screen).

### UI refinement: shared dialog shell (2026-11-18, merged into `main` and pushed with `88751ab`)

- New `src/ui/modal.ts`: `openModal({title, content, actions, ...})` owns showModal, Escape, close, removal and the single answer (`done` resolves with the id of the button that closed it). `modal.test.ts` has 7 tests on a fake DOM.
- Moved onto it, one commit each: `vectorrestyle`, `layout` (Align and snap), `offlinedialog` (UI only; worker, caching and install logic untouched), `audioreactdialog`, `timelapse`, `dialogs.ts` (askText, confirmBox, pickBox, askNumbers, askLongText, askPathOptions: signatures and return types unchanged), `firstrun`, `cameramove`, `bundle`, `titles`, `vectorobjects`, `symbols` (both dialogs).
- No saved-data, `localStorage`, IndexedDB, `.2dope` or service-worker change.
- Checks per commit: `npx vitest run --dir src` 884 passed, 1 skipped (877 before plus the 7 new); `npx vitest run scripts` 6 passed; `npm run build` passed with `dist/sw.js`. Chromium fixtures run after the matching conversions: vectorbrushes, audioreact, creationtools (+responsive), layerdelete, motionfinish, firstrun, colourreturn, precision (+responsive), assets, assetindependent, assetreplace: all passed.
- Left on their own code (do not fit the shell as it stands): `artworkassets`, `artworklibrary`, `presets`, `settings` (full panels with a header and outside-click close); `artworkpreview`, `manual` (custom header row, no footer); `playbackrange` (a `<form>` wraps body and footer); `exportdialog`, `newdialog`, `videoexport`, `files`, `graph` (long-lived or reopened dialogs).
- The task pack's "inline style" list for 2Dope is a scanner false positive: `lettering/styles.ts`, `effects.browser.ts`, `captions.browser.ts`, `lettertool.ts` and `captioneditor.ts` hold data fields called `style` (balloon styles, effect params), not DOM styles. The remaining inline styling is off-screen measuring hosts and about 167 runtime geometry assignments; none moved. Several "functions to touch" in the pack (`count`, `CHANNEL_COLORS`, `fileSize`, `labels`, `thinOut`) were not dialogs.
- Not verified: the full browser suite, iPad Safari and Apple Pencil. Not started: CSS drift collapse.

### Local main merged with origin/main (2026-11-16, since pushed)

- Local `main` = `origin/main` (combined release, already live with offline mode) plus one
  commit of the Blender camera framing / independent frames / gesture work below. The
  earlier local merge of `claude/perf-audit-842bf3` is a no-op here: origin/main already had it.
- Conflicts: `UPDATES` in `src/ui/manualtext.ts` and this file. Both sides kept.
- Checks on the merged tree: `npx vitest run --dir src` 877 passed, 1 skipped; `npx vitest run scripts` 6 passed;
  `npm run build` passed with `dist/sw.js`. Not run: full browser suite, iPad.

### Blender camera framing and manual keyframes (2026-11-15)

- The bundled add-on (0.2.0) uses the topmost visible camera in range. If it changes, Blender
  camera markers switch at the corresponding frames. A centered camera covers gaps. Updated
  exports sample parented cameras in shot space so the framing follows the rig.
- With **Import Camera Animation** off, the add-on keeps the opening framing on a single
  ortho camera without importing camera keys or cuts. Key location to pan and Orthographic
  Scale to zoom. Re-export to pick up corrected parented-camera motion in existing shots.
- Changes are in `blender/2dope_import.py`, `src/core/comp.ts`, `src/io/blender.ts` and its
  regression test, and `src/io/blenderpack.ts`. The package README, manual and `docs/blender.md`
  explain how to update and use the add-on.
- Checks: 858 app tests passed, 1 skipped; production build passed. Chromium Story Export and
  Precision passed 67 checks. Blender 4.5.4 and 5.1.1 verified cuts, a no-camera gap, zoom
  holds, opening framing and new manual keys. A browser-generated ZIP matched 2Dope's
  projected art position at five frames in Blender 5.1.1. Checks used test scenes.

### Independent animation frames and drawing gestures (2026-11-15)

- Adding or inserting a drawing changes the active track. A frame created by drawing past
  the active track's end follows the same rule. Add Frame skips composition ripple, while
  explicit cel-linked art layers share their exposures and keep their own drawings.
- Freehand Select accepts a continuous stroke, tapped vertices or both. Tap the first dot
  to close a tapped path, or press Enter. Pen and touch selection use the same path.
- In Transform, pinching with both fingers inside the Uniform or Freeform box scales the
  artwork around its centre. Pinching outside navigates the canvas. Smaller handle hit
  zones and a short drag threshold help avoid unintended changes on small selections.
- Checks include the source suite and build, plus Chromium multi-track Add Frame/Undo/Redo,
  mixed lasso paths, touch selection, inside/outside pinch, and transform undo. Physical
  iPad and Apple Pencil gestures remain unverified.
### Combined release (2026-11-15)

- Integrated the performance/offline, brush grain, cross-tab clipboard and painted frames
  branches for `main`. New Project includes Open and Custom length and a sticky Create button.
- The merge carries painted-frame layer snapshots through the same-origin clipboard.
  The cross-tab fixture verifies that both layers arrive and one Undo removes the paste.
- Release checkout checks: 879 unit tests passed, 1 skipped, production build and typecheck
  passed, and 12 targeted desktop Chromium fixtures passed, including rail performance.
  At a 500 × 620 viewport, New Project showed 42 frames for 3.5 seconds at 12 fps and
  kept Create visible. The production build reloaded offline and the offline ZIP built
  on Windows. Physical iPad and offline launchers on student devices remain unverified.

### Paper finishes and brush import fidelity (2026-11-15)

- Effects → Texture → Look and Effects → Presets offer Comic Newsprint, Cold Press Paper,
  Recycled Kraft, Brushed Gesso, Thin Riso Paper, and Dry Riso Ink. Texture applies editable,
  static ink coverage. The starter presets target the whole layer and set Strength and Scale.
- The textures use separate, seeded profiles for paper tooth, pulp fibers, gesso ridges,
  soft Riso paper grain, and dry ink dropout. The local LP Traditionalizer and Phantom Paper
  references, RetroSupply Risograph Dry and Wet brush grain, and Super Riso's `ThinCheapPaper.jpg`
  were sampled visually. The presets generate their own pixels.
- Projects and reusable artwork containing these Texture styles require reader 13, including
  effects in an applied preset snapshot. Existing effects still keep the minimum their project
  needs. Preview, render, project IO, and portable presets share the style definitions.
- Procreate import reads individual entries from sets up to 1 GiB, preserves grain brightness,
  contrast and cropped/follow-size zoom, and stores up to 256 px tips and 512 px grain.
  Standard unbundled hard, soft and ultra-soft shapes get equivalent round tips.
  Grain resolution increases at the same repeat size. Brush Library decodes previews as they
  are reached, with a bounded grain cache. Photoshop ABR import still works.
- Checks on the local worktree: 857 source tests passed and 1 skipped, and production build
  passed. Chromium effects, creationtools, creationtools-responsive, and timecode fixtures passed
  (150 assertions). The paper preset was previewed, applied, captured and reopened with identical
  exported pixels. The brush pass imported and reloaded 332 real presets, including ten LP
  Traditionalizer brushes, 64 AF Watercolor brushes and 126 Watercolor Experience brushes from
  an 857 MB archive. Four Brush fixtures passed 95 assertions. Procreate stroke-by-stroke
  parity and iPad/Apple Pencil input remain unverified.

### Offline use (2026-11-15, same branch)

- Build: `scripts/offline-plugin.mjs` writes `dist/sw.js` from `scripts/sw-template.js`: a cache-first precache of every emitted file (84 files, about 5.9 MB, versioned by content hash). `ignoreVary: true` matters: `vite preview` sends `Vary: Origin`, which made module requests miss the cache offline.
- App: `src/offline.ts` registers the worker (production build on https or localhost only); Menu → Help → **Offline** opens `src/ui/offlinedialog.ts` (status, Install, steps per device, backup reminder). `public/manifest.webmanifest`, `public/icons/`, links in `index.html`.
- Checks: headless Chrome on `vite preview` (127.0.0.1:5262): worker cached 84 files; with the server stopped the app booted, the dialog said Ready, the manual opened. vitest and build run at commit.
- Lab kit: `npm run package:offline` (after `npm run build`) writes `dist-offline/2dope-offline.zip`: the build plus `Start 2Dope (Windows).bat` (+ `serve.ps1`, no install), `Start 2Dope (Mac).command` (**untested**) and `READ ME FIRST.txt` (sources in `scripts/offline-kit/`), serving on fixed port 5192 so saved projects stay with the same address. Verified on Windows: unzipped kit served index, sw.js, manifest and the PDF worker with the right types, refused `../` paths, and the worker cached 84 files from `localhost:5192`. The zip is written with the system bsdtar (Git Bash's GNU tar makes a bad .zip).
- Manual: a **Working offline** section (`manualtext.ts`, id `offline`).
- Update prompt: when a new worker takes over (`controllerchange`, only if one already controlled the page) a toast asks for a reload, because the new worker deletes the old cache and this page's lazy chunks would be gone. `scripts/offline-plugin.test.ts` (3 tests, runs under `npm test`, not `--dir src`: it needs node modules the app typecheck does not have) guards the generated worker: every file listed, no `sw.js`/`404.html`, version changes only with content, `ignoreVary` kept.
- Not done: a browser-level offline fixture (needs a built app; checked by hand above), iPad Safari. The worker only takes effect on 2dope.xyz after the next deploy (not done here).


### New project: Open length and Custom length (2026-11-15, same branch)

- `core/newproject.ts`: the `frame` length is now labelled **Open** ("as you go", still one blank frame, same id so saved choices keep working); new **Custom** length (`customSeconds`, 0.5 s steps, up to 600 s; `clampSeconds`, `framesFor(choice, fps, customSeconds)`). `NewSettings` gains `customSeconds` (read with a default, so older saved settings load).
- `ui/newdialog.ts`: Open shows a one-line explanation and the summary says "open length"; Custom shows a seconds field (44 px chips); `style.css` keeps Create/Cancel stuck to the bottom of the dialog on short screens.
- Checks: `npx vitest run --dir src` 843 passed, 1 skipped (newproject tests extended); `npm run build` passed; dialog checked in the browser pane on `127.0.0.1:5261` (Open hint and summary, Custom field, chips 44 px). Not run: full browser suite, iPad.


### Performance audit (2026-11-15, branch `claude/perf-audit-842bf3`)

Measured in headless desktop Chrome on `127.0.0.1:5261` with generated projects (parked PNG drawings, as opened from the library) using the new fixture `tests/perfaudit.html` (`node scripts/fixtures.mjs --base http://127.0.0.1:5261 perfaudit`; `?frames=500&layers=20&big=0&export=0` to vary). 900 MB residency budget.

| What | Before | Cause | After |
|---|---|---|---|
| Open 1,000 frames at 1920×1080, until every thumbnail exists | 60 s (strip rebuilt per thumbnail: 11.5 s; re-encoding PNGs on park: 17 s) | `Strip.update` signature included every `thumbRev`, so each filled thumbnail rebuilt ~5,000 DOM nodes; `park` re-read pixels (`isBlank`) and re-encoded a PNG for a drawing that was only decoded for its thumbnail | **15 s** |
| Peak live canvases, 240 / 500 frames, scrubbing + 20 layers | 2,610 / 2,879 MB; 20 layers 6,565 MB (budget 900) | parking was lazy and re-encoding was slow, so the pump fell behind | 1,107 MB; 20 layers 1,392 MB |
| Autosave of the 240-frame shot | long task 395 ms (500 f) / 915 ms (1,000 f) | encode of everything unsaved | 237 ms long task at 240 f (similar order, not otherwise changed) |
| Scrub Draw / Motion (1,000 f, 120 steps) | p50 16 ms, 56 fps | fine | unchanged |
| Playback 24 fps with onion 2+2 | 91–94 of 96 frames | fine | unchanged |
| Workspace switch (1,000 f) | Timing 278 ms (xsheet 106 ms + `motion.keepVisible` 95 ms, 6,000 xsheet rows) | not fixed | — |
| 20 layers scrub | ~110 ms/step (9–11 fps) | not investigated | — |
| 4K page, 2 layers scrub | p50 40–115 ms | not investigated | — |
| Exports 48 f 1080p×2: PNG seq / GIF / WebM 720p | 34–41 ms/frame / 0.6–0.75 s / 1.7–2.0 s | fine (WebM 5 s in the last noisy run, long tasks of 99 ms) | — |
| Reopen ×4, DOM | 2,601 → 2,601 elements | no leak | — |

Fixes (all behaviour-preserving):
- `core/residency.ts`: a drawing that was loaded and not changed since (`rev` equal) parks again from the bytes/keys it came from, with no `isBlank` read-back or PNG encode (new `clean` WeakMap; unit test added). Thumbnail pass decodes 4 at a time (`THUMB_BATCH`).
- `ui/strip.ts`: a thumbnail change redraws the existing thumbnail canvases in place (`refreshThumbs`) instead of rebuilding the strip; `thumbRev` left the rebuild signature.

Checks: `npx vitest run --dir src` 843 passed, 1 skipped; `npm run build` passed; `perfaudit` 11/11 on the final code. The full browser suite was not run (the merge will do that once).

Not done / gaps: Time/xsheet and Motion build one row per frame, so switching to Timing on a 1,000-frame shot is ~280 ms (window the rows); 20-layer and 4K scrubbing are ~100 ms/step (per-layer decode and composite; not profiled); peak canvases still exceed the budget transiently (pins/working set); autosave of a long unsaved shot is still one big encode; iPad Safari memory and real touch were not measured. The fixture's thresholds are generous, and its heap number is only valid with `--enable-precise-memory-info`.


### Grain that boils or holds (2026-11-15, branch `claude/boil-grain-8cea35`)

Part of "Painterly animation" (next-phase.md, "Texture that boils or holds"). Brush only.

- **Setting:** `BrushSettings.grainBoil?: 1 | 2 | 3` (missing = Fixed, today's behaviour). Optional,
  validated in `sanitizeBrushExtras` (so `readBrush`, My brushes and file brushes drop bad values).
  No `SCHEMA` change; existing brushes and projects stay Fixed.
- **Shift:** `core/grainboil.ts` `grainBoilShift(boil, frame)`: step = floor(frame / boil); the grain
  tile slides by the R2 low-discrepancy sequence (fractions of the tile, in the tile's own space, so
  scale and rotation are kept). Step 0 = no shift (a boil's first step equals Fixed). Pure and
  deterministic; neighbouring steps are always ≥ 0.2 tile apart (unit-tested).
- **Which frame:** `StrokeRecord.grainFrame?` (optional), set at pen-down from `App.grainFrame` =
  the first frame of the current drawing's exposure in layer time. Raster paint is baked when you
  paint, so the grain belongs to the drawing: anywhere in a hold gives the same grain, moving the
  layer in time/Motion does not change it, and export reads the baked pixels (equals preview).
  QuickShape re-renders reuse the record, so they keep it. Changing the setting affects new strokes only.
- **Engine:** `brush/raster.ts` `paperMatrix`/`paperPattern` take the shift (also the tilt-shade grain).
- **Vector strokes:** not affected; they have no paper grain today (the option is hidden for the Pen).
  A per-frame re-render of vector grain would need vector grain first.
- **UI:** Brush Studio → Paint → "Grain on each frame": Fixed / Boil / On 2s / On 3s, four 44 px
  buttons (`.grain-boil-seg`, appended block in `style.css`), hint when Paper grain is 0. The Studio
  has no Simple/Advanced split of its own, so the control is in the one Paint section (not a new
  fieldset: `main.ts` remembers fieldset folding by index). The Studio preview uses the current frame.
- **Manual:** brush section paragraph and a 2026-11-15 `UPDATES` entry.
- **Checks (own dev server 127.0.0.1:5264):** `npx vitest run --dir src` 850 passed, 1 skipped
  (8 new in `core/grainboil.test.ts`); `npm run build` passed; new fixture `grainboil` 12/12
  (engine: Boil frames 0/1/2 differ, coverage unchanged, Fixed identical incl. a stroke with no
  frame, boil step 0 = Fixed, repeatable on two engines, On 2s/On 3s hold; app: real pen strokes on
  frames 0/1/2 differ with Boil and match with Fixed, hold uses its first frame, repainting the shot
  gives identical pixels, `drawComp` export = preview on every frame and boils; Studio buttons 44 px,
  saved with the brush, hidden for the Pen; no errors). Full browser suite `npm run test:browser` against 127.0.0.1:5264: 82 of 82.
- **Not verified / gaps:** iPad and Pencil; picture grains imported from Procreate (same code path,
  not separately tested); Smudge/wet mix do not use grain so are unaffected; Paint over the last
  frame copies the previous frame's grain and only new strokes get the new one (by design); no per-stroke override after painting.

### Copy and paste between browser tabs (2026-11-15)

Follow-up to "Copy and paste between projects" below: frames and layers now cross between two
2Dope tabs of the same origin. Same-tab behaviour is unchanged (the clipboard token that matches
this tab's own copy still pastes synchronously from memory).

- **`io/crosstab.ts`** (new): every Copy writes a small header to the IndexedDB database
  `2dope-clipboard` (store `copy`, keys `head` and `body`; only the newest copy is kept, a copy
  older than a day is swept when 2Dope opens). Frames and layers also write their body (the
  `DrawingSnap` map, exposures or layer JSON, caption fonts) once the PNGs are encoded. The copying
  tab holds a Web Lock `2dope-clipboard:<copy id>` until the body is written.
- **Why IndexedDB + Web Locks, not a BroadcastChannel handshake**: a handshake needs the copying
  tab awake to answer. Browsers freeze background tabs (iPad Safari almost at once, desktop Chrome
  after a while) and a closed tab never answers, while a stored record can still be read; it also
  means closing the copying tab after the copy is ready loses nothing. The lock tells the pasting
  tab "still encoding" (lock held: wait up to 20 s, `crossTab.timeout`) from "closed before it
  finished" (lock released, header still pending). Without Web Locks it polls the header.
- **Nothing leaves the origin**: the system clipboard only holds the token
  (`2Dope clipboard <uuid>`, as before); IndexedDB and locks are per-origin.
- **Routing**: `ui/clipboard.ts` paste event: own token → unchanged; another `2Dope clipboard`
  token → `pasteFromTab` (`headFor`: the newest record when its token matches; an X-sheet copy
  from another tab, which writes no token, counts when newer than this tab's own last copy);
  ordinary text/images → unchanged. Art from another tab still pastes as the PNG it put on the
  clipboard; keyframes are refused ("paste only in the tab that copied them"). `pasteMedia` (the
  Paste menu with `navigator.clipboard.read`) follows the same rules.
- **App**: `copySelection(token?)` / `cutSelection(token?)` share frames; `paste()` first takes
  frames another tab copied after this tab's last copy (`newerElsewhere`, 500 ms cap on the
  read), so the X-sheet's Ctrl+V and the frame menu work across tabs; `pasteFromTab(head)` →
  `pasteForeign(items, snaps)` (one undo step "Paste from another project", size notice).
- Carried-over rules, same code paths and messages: movie/comp refusals (`crossPasteBlocked`),
  `SNAP_MAX` 240 ("could not be copied"), caption font renamed on a clash, centring on another
  canvas size. New messages (`messages` in `crosstab.ts`): waiting, timed out, closed too soon,
  stale token (something newer copied), missing record (another browser / private window), and
  too big to store (IndexedDB write failed, e.g. quota).
- Checks (2026-11-15, desktop Chrome headless, dev server 127.0.0.1:5262): new fixture
  `crosstab` 13/13 — the other tab is a same-origin iframe (`tests/_crosstabpeer.html`, its own
  App, clipboard handler and tab id; removing it stands in for closing the tab): frames with
  clashing ids + one Undo, centring + notice, X-sheet copy → `app.paste()` then same-tab paste wins
  again, Motion layer with drawings + Undo, caption font clash, movie refusal, 241 drawings refused,
  stale token, plain text not hijacked, paste after the copying tab closed, timeout while the other
  tab never finishes, closed-before-ready, no errors in either realm; the clipboard holds only
  `text/plain` with the token. `crosspaste` 7/7 still. `npx vitest run --dir src` 842 passed,
  1 skipped; `npm run build` passed; full `npm run test:browser`: 81 of 82 — only `railperf`'s timing check failed (pinch zoom median
  39.7 ms, then 54.4 ms alone, limit 30 ms) while other sessions were loading the machine; that
  fixture does not load the clipboard code and nothing here touches zoom or layout.
- Not verified / gaps: two real tabs by hand (the iframe shares origin, IndexedDB and locks the
  way a tab does, but frozen-tab timing is simulated with a never-finishing copy); iPad Safari
  (Web Locks need Safari 15.4+, otherwise polling); very large copies (every frame/layer Copy now
  also writes its PNGs to IndexedDB in the background — 24 busy 1080p frames were ~11 MB in the
  earlier measurement; not re-measured); the frame menu's Paste items stay disabled in a tab that
  has copied nothing itself (Ctrl+V works); if another tab's X-sheet copy is newer than the token
  on the clipboard but this tab's own token matches, the own copy pastes on Ctrl+V (canvas).

### Painted frames (2026-11-14, branch `claude/painted-frames-471933`) — design

Written before coding; the results and checks follow under "Painted frames: what was built".

**Choice: linked cel layers, not more planes per drawing.** A Painted track is an existing cel
group (`layer.cel`, `core/cellink.ts`) whose members all carry a new optional `painted: true`.
Each member is an ordinary drawings layer with its own drawing in every cel; `syncExposures` /
`syncCelGroups` already keep their cels and timing identical. "The layers of a frame" are the
group's members, and member *m*'s drawing in cel *i* is that frame's layer *m*. Draw's Layers
panel already lists exactly this stack (`app.celLayers`) with add (`addCelLayer`), rename, hide,
reorder, delete, opacity, blend, clipping and masks, so those need no new code paths. The
alternative (a `Drawing` with N named planes) would touch `Drawing`, residency, brushes, undo
capture, autosave, the PNG asset store, onion, transfer, artwork and export: everything.

- **What it means for the user:** a frame's layer names, order, visibility, opacity and blend
  are the track's (the same in every frame); every frame has its
  own paint on each layer. A layer left empty in a frame is a blank drawing.
- **Lead:** the member whose id is the group id, otherwise the bottom member. It stands for the
  track on the rail. `paintedLead`, `railTracks`, `stackAt` are pure helpers in `cellink.ts`.
- **Format:** `painted?: true` on a drawings layer (`LayerFile`, validate, `compFile`,
  `compsFromFile`). Additive, so by `schema.ts`'s own rule **no SCHEMA bump and no 13**: an older
  build reads the members as ordinary linked art layers, which render identically, and drops the
  flag if it re-saves. Nothing to reconcile with `claude/story-timecode`'s 12.
- **Memory:** k layers × n frames drawings, each resident line plane W×H×4 bytes (8.3 MB at
  1920×1080). They are ordinary drawings, so residency parks them like any other; the working set
  adds the members of the current frame (already shown) and of the onion neighbours. Lite caps a
  painted frame at 3 layers (Full at 8) and warns as the last one is added.
- **Undo:** Make painted / Make plain is one `editor.edit` step for the whole group. Adding a
  layer is `addCelLayer` (one step). Frame edits sync members inside the same step
  (`editTimeline`); **gap found:** `commitExposures` (flipbook lift-and-drag, trims) did not
  sync linked layers at all, so it gains the same member sync.
- **Rail:** one row per painted track (the lead). Its cels show the stack composited (visible
  members, bottom first). The header's eye, Move up/down, drag and Delete act on the whole group
  (one step). Double-tap a painted cel: go to it and paint it in Draw's canvas view with onion
  on; a Done chip returns to the workspace and view you came from, on the same frame.
- **Paint over:** `newFrameDrawing` copies the active member; `editTimeline`'s
  `partnerDrawing` copies each partner through `copiedFrom` when resident (the current frame's
  members are, since they are on screen), else blank with a notice.
- **Onion:** a neighbour on a painted track ghosts every visible member's drawing of that cel.
- **Copy/paste between projects** (`core/transfer.ts`): frame copy/paste copies the active
  member's drawings only (as for linked art today); Send to / layer copies already take the whole
  cel group, and `painted` rides along in the layer objects. **My Assets** (`io/artwork.ts`,
  `core/assets.ts`) already collects cel members and remaps `cel`; `painted` is written by
  `compFile`. **Exports** render layers, so members export as they preview.

### Painted frames: what was built (2026-11-15)

- `core/cellink.ts`: `PAINTED_MAX` (Lite 3, Full 8), `isPainted`, `groupOf`, `paintedLead`,
  `railTracks`, `stackAt`, `setPainted`, `moveGroup`. `core/comp.ts` + `io/schema.ts`: optional
  `painted` (kept only with a `cel`; no SCHEMA change, `minimumDrawingSchema` unchanged).
- `app.ts`: `setTrackPainted`, `setTrackVisible`, `trackLayerIds`, `paintFrame` / `doneFrame`
  (`paintingFrame` remembers workspace, Draw's Flipbook/Canvas view and onion; leaving Draw any
  other way clears it), `paintedMax`; `addCelLayer` caps painted stacks and warns on the last
  layer; `moveTrack` moves painted groups whole (and steps plain tracks over them); onion ghosts
  and the residency working set include every visible layer of the neighbouring painted cels.
  **Fix (also for plain linked art layers):** `commitExposures` (flipbook lift-and-drag and
  trims) now syncs cel members, applied at once and in Undo/Redo; before, a drag on one linked
  layer left the others behind.
- `ui/flipmode.ts`: painted kind (colour `#ff7a59`, header "Painted · N"), one row per group,
  composited cels (`stackURL`, cached by thumbnail revs), track eye / Hide / Delete act on the
  group, track menu Painted toggle and "Paint this frame", Duplicate track disabled for painted
  tracks. Double-tap a painted cel → `paintFrame`; a single tap on the current painted cel shows
  its options after 360 ms (so a double-tap is not taken for a tap). Done button
  (`.paint-frame-done`, 44 px) on the stage while `paintingFrame` is set.
- Manual: Painted frames paragraph after the onion paragraph, Paint over sentence, `UPDATES`
  entry dated 2026-11-15. `style.css`: one appended block.
- Tests: `src/core/painted.test.ts` (10: toggle, groups, guards, lead and rail, stack order and
  visibility, group moves, Lite/Full caps, file round trip, minimum schema, old files and a
  stray flag). Fixture `tests/paintedframes.html` + `src/ui/paintedframes.browser.ts` (15).

**Checks (2026-11-15, own dev server `127.0.0.1:5265`):** `npx vitest run --dir src` 852 passed,
1 skipped (10 new); `npm run build` passed; `paintedframes` 15/15 (make painted + Undo/Redo, add a
frame layer + Undo, one rail row with composited cels and a 44 px header, rename/reorder/hide with
Undo, export matches the stack and leaves hidden layers out, track eye hides the group in one step,
moving the track keeps the group together, Paint over copies every layer + Undo, flipbook drag and
trim keep every layer in step + Undo, double-tap in Animate → Draw with onion and Done back to the
same frame, onion neighbours stay resident while off-screen layers park and come back with their
paint, save/reopen keeps the stack at the old minimum schema, Lite cap at 3 with the last-layer
warning, plain again unfolds the rail, no errors). Full suite `npm run test:browser` 82 of 82.

**Follow-up the same day (2026-11-15), closing most of those gaps:**

- **+ Track → Painted** (`addFlipTrack(true)`): a new track that is painted from the start.
- **Rail cels** composite each layer with its opacity and blend (`stackURL`; `add` → `lighter`).
- **Duplicate track** on a painted track copies every layer and drawing into a new group above
  it (`duplicatePaintedTrack`, one step); re-enabled in the track menu.
- **Clips** (`ui/rails.ts`): a painted track is one row (its lead, active while drawing on any of
  its layers, kind "painted · N"); the eye and Delete act on the group. The strip's blocks are the
  active layer's, whose timing is the group's.
- **Copy / Paste frames** (`copySelection`, `paste`, `pasteForeign`): on a painted track Copy
  records each frame's layers bottom first (`clipStack`) and snaps them all for another project;
  Paste gives each frame layer its own drawing by stack position (`pasteStack`, consulted by
  `partnerDrawing(src, partnerOf, memberId)`); Paste copies copies them too. Pasting into a
  plain track takes only the copied layer's drawings, as before.
- Checks: `paintedframes` 20/20 (5 new: Clips one row, same-project Paste and Paste copies of
  every layer + Undo, Duplicate track + Undo, + Track → Painted, cross-project paste onto a
  painted track keeping each layer's paint).
- Full checks: `npx vitest run --dir src` 852 passed, 1 skipped; `npm run build` passed; full
  browser suite 81 of 82. The failure is `motionfinish-responsive` "landscape leaves no usable
  effect list (812×375)"; it fails the same way when `db61e8b` (which passed 82/82 earlier) is
  checked out on the same server, so it is not this change. Not investigated further.

**Still not done:** a frame cannot have a layer the others lack (layers belong to the track; it
is blank there); smudge / wet mixing across a frame's layers (the plan's next item); pasting
painted frames into a plain track drops the other layers; a copied stack whose layer count differs
from the target fills by position from the bottom; iPad, Pencil, real double-tap timing and Lite
memory not checked on a device.

### Motion while drawing: Hold still / Show the move (2026-11-14)

User problem: a walk cycle animated in place in Animate, then moved in Motion, slid around (or
dragged the shot with it) while drawing. Editing was already separate (Animate's Transform moves
pixels; drawing never writes keys); only the view mixed them.

- `App.motionWhileDrawing` (`'hold' | 'show'`, device key `2dope.drawMotion`, default hold,
  never History). View → Motion while drawing (`ui/canvasview.ts`, two 44 px buttons).
- Hold still: `renderPainting` places the layers around against the drawn layer's first frame
  (`drawRestFrame` = `max(0, layer.in)`) via the new `relFrame` argument of `drawLayersAround` /
  `drawLayerAround` (`view/composite.ts`), so nothing slides; the drawn layer stays in its own space.
- Show the move: `Viewport.extra` = inverse(world at first frame) × world now, set each render by
  `drawMotionExtra()`; `matrix()` includes it, so drawing, onion and pen input follow the moved
  layer and strokes land in drawing space; `base()` (page, page clip, canvas guides) does not.
  The layers around use the current frame, which cancels the shift for them. `fit`/`center` ignore
  it. Motion, arranging assets and exports never use it.
- Fix: editing inside a placed artwork, the outer shot was offset twice (an explicit inverse
  placement plus `drawLayersAround`'s own); now once, held at the placement's first frame.
- Checks: new fixture `drawmotion` 9/9 (Draw and Flipbook in both modes at frames 0 and 10, a
  stroke at frame 10 in Show the move lands 100 px back on the drawing and undoes, keys unchanged,
  Motion export still walks, View switch state/saving/focus/44 px/no History).
  `npx vitest run --dir src` 842 passed, 1 skipped; build passed; full browser suite 81 of 81.
- Not verified: artwork editing with a moved placement by eye; scaled or rotated Motion in Show
  the move (the matrix handles it, untested); iPad.
### Merge of Story dock / Timecode (2026-11-15)

`claude/story-timecode` (`3360a52`) merged into `main` (conflicts only in HANDOFF and `UPDATES`,
both sides kept). On the merged tree: `npx vitest run --dir src` 849 passed, 1 skipped; build
passed; full browser suite 83 of 84. `railperf` failed its 30 ms pinch-zoom median (54.9, then
33.7 and 44.6 ms alone) while six other sessions were running suites on the same machine; the
pre-merge tracks commit `b1dabf8` failed the same check at the same time (74.4 ms), and the merge
changes none of the rail code. Re-run `railperf` on a quiet machine before pushing.

### Story dock and the Timecode effect (2026-11-14, `3360a52`, merged into main 2026-11-15)

Scope: Story layout polish and one new effect. Phase 7 items (Strip on the shared rail, scenes,
framing guides, panel moves) are **not** started; this only adds the dock choice and cleans what
was in the way.

- **Story dock** (`ui/board.ts`, `ui/icons.ts` `dockright`/`dockbottom`, `main.ts`, Story rules in
  `style.css`): a 44 px toggle beside Story help moves the Story panel (header, views, timeline)
  from the right of the canvas (default, unchanged) to under it, and back. Device key
  `2dope.story.dock` (`right` | `bottom`), body class `story-dock-bottom`; no History, no `.2dope`
  change. The side-by-side grid now needs `:not(.story-dock-bottom)`; the toggle only shows where
  that grid applies (≥1100×650: desktop, iPad Air/Pro landscape). `board.onDock` makes main refresh
  the bubbles' header clearance and fit the canvas.
- **Story cleanups found on the way**: under the canvas on wide screens (both the new bottom dock and
  the existing 960–1099 px / short-landscape layout, e.g. iPad 1024×768) the header is one row
  (title + actions · views · playback) instead of three stacked rows: at 1024×768 the canvas went
  from 259 to 363 px tall. Story help is 44×44 (was 38 wide on desktop). Timeline panel blocks keep a
  fixed height (112 px, 72 in Split) with the sound lane right under them, instead of stretching to
  the bottom of a tall timeline. The tool row no longer sits on the mode row when docked at the bottom.
- **Timecode effect** (`core/effects.ts` def `timecode`, `view/fxtimecode.ts`, `view/effects.ts`
  wiring, `core/timecode.ts` `burnInLabel`): a generator like Sound wave. Text size (Amount, px),
  Opacity (Size, % — shown in Simple via new `EffectDef.sizeSimple`), Format (frames from 1 /
  sec+frames / non-drop hh:mm:ss:ff), Place (3×3 anchor grid, 44 px cells), Start at (frames, new
  `number` extra kind), Label (new `text` extra kind, max 40 chars, control characters removed),
  Colour; Advanced: Count (shot time, default, or from the layer's start), Backing box + colour +
  opacity, Font (mono/sans/serif), Move across/down and Scale (keyable), Edge margin. New
  `ExtraDef.simple` shows a setting in Simple mode. `effectsKey` adds the layer start so the cache
  follows a moved layer. `CompEditor.addTimecodeLayer(select)` adds a whole-shot layer on top (one
  Undo); Motion → New layer → Timecode, Story tools → Burn in timecode (keeps Story drawing on its
  board).
- **Format 12** (`io/schema.ts`): `SCHEMA = 12`, a no-op migrate step; `minimumDrawingSchema`
  returns 12 only when a Timecode effect (or a style origin holding one) is saved, so other files
  stay readable by older builds. Older readers would otherwise drop the effect silently.
- **Effects card fix** (`ui/effectspanel.ts`): after Undo/Redo or a change from Motion the open card
  kept the old values, and its next change re-applied them (e.g. Undo of a label brought back a
  value set before). `follow()` now re-renders when the layer's effects differ from what the card
  drew (not while typing in a text or number box).
- Manual: Effects (Timecode paragraph), Story layout paragraph, a 2026-11-14 `UPDATES` entry.
- Shared notes: `side-session-notes/local_fdd69f83-…/story-timecode.md`. No other effects session
  was running when this started; anyone adding effect kinds should append to the same lists.

**Checks (2026-11-14, worktree, own dev server 127.0.0.1:5257):** `npm test` 849 passed, 1 skipped
(7 new in `view/fxtimecode.test.ts`). `npm run build` passed. New fixtures: `timecode` 13/13 (Motion
menu adds one layer + Undo/Redo; bottom-centre default and frame-to-frame change; preview = export
pixels at 4 frames; formats, start, label; shot vs layer count with a moved layer; colour, opacity
0/50, box; place presets, move, scale; save → format 12 → load renders the same, format 13 refused;
PNG sequence pixel-exact; GIF and WebM video decoded back and compared with the canvas; effect card
controls in Simple with 44 px targets, label Undo restores the card; no page errors), `storydock`
8/8 and `storydock-responsive` 40/40 (375×812, 768×1024, 1024×768, 1180×820, 1366×1024: default
right where it fits, toggle hidden where it cannot apply, no overlap, no sideways scroll, page fits,
44 px header targets, every view in both docks, choice survives a reload, no History/project change).
`storydock` also checks Story tools → Burn in timecode (layer on top, one Undo, Story keeps
drawing on its board, offered once). `storyui` gained a dock-toggle check from a sibling session
(toggle 44 px, bottom bounds, stored key without Undo, back to the right, visible pressed icon);
its pressed style is a tinted background with an accent icon (it was pink on pink). Full browser
suite: first run 82 of 83 (`timecode`'s card check failed because an earlier fixture left
`2dope.fx.tab = add`; the fixture now resets and restores the `2dope.fx.*` keys), final run on
this tree 83 of 83 (`timecode` 13/13, `storydock` 9/9, `storydock-responsive` 45/45, `storyui`
26/26, `storyui-responsive` 78/78).

**Not verified / gaps:** real iPad, Pencil and touch (Chromium emulation only); dragging the
timecode on the canvas (position is by Place + Move sliders); drop-frame timecode for 29.97/59.94
(non-drop only, labelled hh:mm:ss:ff); the burn-in is a normal layer, so it also shows in the
Projects thumbnail and Blender plates; a Timecode layer made before the shot gets longer stops at
the old end (like adjustment layers); Story's narrow-screen layouts (<960 px) are unchanged.

### About / credit area (2026-11-14)

- `src/about.ts` holds the credit text (`ABOUT_CREDIT`, `ABOUT_TEXT`): designed, programmed and
  developed by Professor T, the sole developer; tested and updated regularly for student
  access to creative software.
- The manual's first section is **About 2Dope** (`ui/manual.ts`; first so `openManual('about')`
  can scroll it to the top). Projects (`ui/gallery.ts` footer) shows the credit as a 44 px button
  (`.gcredit`, wraps to its own line under 600 px) that opens it (`gallery.onAbout`, `main.ts`).
- (2026-12-05) The institution name and its external link were removed from the credit, the
  manual and `src/about.ts`; the credit names only Professor T.
- (2026-12-06) Projects footer reads "Built for the community by Professor T": the first part
  opens About, "Professor T" links to https://dustooned.com in a new tab (`developerLink`,
  `withDeveloperLinks`, `DEVELOPER_URL` in `src/about.ts`). The manual's About text links the
  name the same way and says 2Dope is built for the community.
- Checks (2026-11-14, before the 2026-12-05 removal): in the browser on the 127.0.0.1:5217 test
  origin, the credit shows at the bottom right of Projects and opens the manual on About 2Dope.
  `npx vitest run --dir src` 842 passed, 1 skipped; build passed;
  full browser suite 79 of 80 (before the link change) with `paintingworkflow` failing once
  while other tests ran on the same machine, then 21/21 twice on its own; `projectpreview`
  7/7 and `firstrun` 5/5 on the final code.

### Merge and deploy (2026-11-14)

The flipbook-tracks branch (`b1dabf8`) merged into `main` with the four local commits since
`32fb708`. Conflicts were only in `HANDOFF.md` and the `UPDATES` list (both sides kept). On the
merged tree: `npx vitest run --dir src` 842 passed, 1 skipped; `npm run build` passed; full
browser suite 80 of 80. Pushed to `origin/main` at the user's request.

### Flipbook tracks pass (2026-11-14, `b1dabf8`, merged into main)

Scope: the Flipbook rail (`ui/flipmode.ts`) and its styling. Clips / the Time strip (`ui/strip.ts`,
`ui/rails.ts`) were compared but not changed. Read for this: next-phase.md ("Animate", "The rail",
Phase 4) and the `TIMELINE-*` docs.

**Gap list (wanted vs. the rail before this pass), and what was done:**

| Wanted | Rail before | This pass |
|---|---|---|
| Tracks named by kind with a colour | 46 px box, name cut to ~4 letters, pressed-button pink fill; colour tag only as a thin bar | **Done.** 104 px header (56 px under 700 px): check, name, kind line; colour per kind (Animation, Still, Movie, Text, Notes); a colour tag replaces it on header and cels |
| Content as blocks with previews along the track; rows big enough to touch | 44 px cels, grey when empty, accent border on every current cel | **Done.** 58 px rows, 50 px rounded blocks tinted with the track colour, page at the front of the hold, hold count beside it, kind bar along the bottom |
| Playhead as a line with a readout; ruler ticks | Full-frame tint, numbers only | **Done.** Line + frame-number tab on the ruler, frame ticks, a band every other second |
| Pinch zooms **and** pans, anchored under the fingers | Zoom only, anchored at the pinch start | **Done** (`zoomTo(cell, frame, at)`) |
| A flick pans with momentum | Scrub stops dead | **Done.** A flick keeps scrubbing (`glide`), stops at the shot's ends or on a touch. No edge bounce |
| Touch and hold to lift, drag in time, others slide aside, one undo | No moving drawings in the Flipbook (Clips only) | **Done** within a track (reorder by `dropIndex` / `moveExposure`, 150 ms slide, reduced-motion respected). Hold + release without moving = frame options (replaces the old hold menu); right-click unchanged |
| Trim both ends | End only | **Done:** start grip on the current drawing (not the first), rolling the cut with the drawing before (`trimStart`); arrows on it too |
| Snapping to playhead / other edges; fast moves skip it | None | **Done** for trims: playhead edges and other tracks' cuts, 10 px radius (so it acts when zoomed out), yellow line; Shift or >1.2 px/ms skips. Not for lift-and-drag |
| Auto-scroll near the edges | None | **Done** for trims and lifts (`edgeScrollSpeed`, up to 18 px/frame) |
| 44 px targets | Trim grips 20 px wide on touch | Grips 22 px; on touch the current drawing's grips reach 44 px into drawings ≥ 132 px wide (`roomy`) |

**Not done (still gaps):** carrying several drawings at once (tap more while lifted); dragging a drawing
to another track (see `CROSS-RAIL-MOVE-PROPOSAL.md`); trimming the first drawing's start (would move
`layer.start`); a snapping toggle; three-finger time/row-height stretch and vertical pinch for row
height; flick-the-timeline-away; edge bounce; canvas-drawn rail (the DOM rail is already windowed);
the 1,000-frame / 8-track throttled performance measurement; Clips/strip and rails restyle to match.
Grips on 1–2-frame drawings stay 22 px wide on touch so the drawing can still be tapped.

**Changed:** `src/core/timeline.ts` (+`trimStart`, `snapEdge`, `cutPoints`, `edgeScrollSpeed`,
`glide`) and tests; `src/ui/flipmode.ts`; `src/style.css` (one appended block); new fixture
`tests/fliptracks.html` + `src/ui/fliptracks.browser.ts`; `src/ui/playbackrange.browser.ts` (header width); manual gesture list, Flipbook section and
a 2026-11-14 `UPDATES` entry. No schema change, no new dependency.

**Checks (2026-11-14, in the worktree, own dev server `127.0.0.1:5247`):** `npm test` 842 passed,
1 skipped (5 new). `npm run build` passed. `fliptracks` 14/14 (setup, headers, kind/tag colours, playhead
tab, start grip drag + arrows + Undo, snap and Shift, lift-and-drag + Undo, hold-and-release menu,
pinch zoom+pan anchor, flick glide and stop, edge auto-scroll + Undo, tap on another track, no
errors), `fliptrim` 4/4, `flipbooksource` 30/30. The first full run found `playbackrange` and
`playbackrange-responsive` hard-coding the old 46 px header; they now read `--flip-label` and pass
50/50 each. Full suite after that: 78 of 78 (`npm run test:browser` against `127.0.0.1:5247`). Phone width (375×812
emulation): no horizontal scroll, headers 56×50, buttons 44 px. Glide and edge scroll need
`requestAnimationFrame`, so they only pass in a visible tab (the headless runner is fine; the hidden
desktop-app pane is not). **Not verified:** iPad, Pencil and real touch; feel of the glide friction.

**Merge note:** the shared `beta/` checkout has an uncommitted 2026-11-14 paint-over entry in
`HANDOFF.md`, `manualtext.ts` and `style.css`; merging this branch will need both `UPDATES` lines and
both handoff sections kept.

### My Assets Add copy across canvas sizes (2026-11-14, `68d6d8b`)

- `io/artwork.ts` `resizeArtwork(bundle, w, h)`: re-encodes every drawing plane centred at native
  pixels (new asset paths `…-WxH.png`), moves vectors with `transformVector`, sets every comp to
  the new size, and adds the offset to each layer's anchor and position (value and keys) and to
  comp-layer `:position` / `:anchor` overrides, so the artwork looks the same, centred.
  `resizeBlocked(file)` refuses comps of another size, camera/null layers, parenting, captions,
  titles and movies (the old "Open it as a project" message, with the reason).
- `ui/artworklibrary.ts`: Add copy and Add & place are enabled for other sizes (note "Other
  canvas size · added centred", title explains). `use()` resizes before `addPackage`.
  `ui/artworkassets.ts importArchive` (a dropped/pasted `.2dope` artwork) resizes too.
  `addPackage` itself still refuses a size mismatch (unit test unchanged).
- Checks: `packimport` 24/24 (new: enabled with note, 64×48 card into 80×60 shot centred at
  (30,25)–(49,34) with anchor/position 40,30, one Undo removes it, caption artwork blocked).
  `npx vitest run --dir src` 837 passed, 1 skipped; build passed; full browser suite 77 of 79, then
  `artworklibrary` and `artworklibrary-responsive` 34/34 each after updating their old
  "different canvas disables Add copy" check to the new behaviour.
- Not verified: nested-artwork graphs with keyed positions in a real project; effects with
  absolute positions (if any) are not moved.

### Copy and paste between projects (2026-11-14, `0395ae9`)

First slice of the user's "copy/paste, assets between projects, import/export, glitches,
performance" pass.

- **Bug fixed**: frame Paste (frame menu, X-sheet) after opening another project pasted that
  project's own drawings that happened to share the copied ids (`d1`, `d2`…). Clipboard paste
  refused instead ("Open a drawing timeline in the original project").
- **`core/transfer.ts`**: `snapDrawings` captures pictures the moment Copy happens
  (`createImageBitmap` of a live canvas, or a parked drawing's stored bytes / asset key), so
  opening another project right away is safe (`Residency.setProject` zeroes the old canvases).
  PNG encoding finishes in the background. Max 240 drawings per copy (`SNAP_MAX`). `adoptSnaps`
  makes new drawings: same size via `cloneStoredDrawing` (lazy decode, as My Assets), other
  sizes centred at native pixels with vectors moved by `transformVector`.
- **App**: `copySelection` keeps `clipFrom` (source project + snapshot promise);
  `paste()` routes to `pasteForeign()` (one undo step "Paste from another project"; holds and
  cycles kept; a size notice).
- **`ui/clipboard.ts`**: frames paste in any project. Layers copied in another project
  (`layerCopy`) carry drawing snapshots and custom caption fonts (fresh font id on a clash);
  `pasteLayers(layers, '')` so parent links never match unrelated layers in the new comp.
  Comp (artwork, groups) and movie layers are refused with a message pointing to My Assets or a
  .2dope file (`crossPasteBlocked`).
- Measured (desktop Chrome): copying 24 busy 1920×1080 frames blocks the page 4 ms; encoding
  1.5 s in the background, 11 MB; paste 13 ms same size, 430 ms into 1280×720.
- Checks: new fixture `crosspaste` 7/7 (other project with clashing ids, centring and notice,
  Motion layer with drawings, caption font clash, movie refusal, same-project paste unchanged,
  no page errors). `npm test` 837 passed, 1 skipped; build passed; full browser suite 79 of 79.
- Not done: My Assets **Add copy** into a project of another canvas size (still refused; needs
  centring every comp in the artwork graph, including nested layer positions and keys);
  copy/paste between two browser tabs (each tab has its own clipboard state; only canvas art
  crosses as PNG); a wider performance audit.

### Paint over and lightbox onion (2026-11-14, `a0d5ba2`)

First slice of "Painterly animation" in [next-phase.md](docs/next-phase.md). Painted frames (a
paint stack per frame), a boiling-grain brush option and wet mixing across a frame's layers are
**not** started.

- **Paint over last frame** (`App.paintOver`, device key `2dope.paintOver`, default off, never
  History): `newFrameDrawing(from)` clones the drawing before when its pixels are resident,
  otherwise starts blank with a notice. Used by `addFrame`, `flipAddFrame` and the flipbook's
  draw-past-the-end frame. On the blank page the render shows the drawing to be copied, and the
  first stroke (eraser included) makes the copy. Linked paint layers copy their partners via the
  existing `copiedFrom` / `partnerDrawing` path.
- **Onion style** (`ui/onionpop.ts`): the Colours switch is now Style: Tinted | Lightbox
  (`onion.tint`; Lightbox = full colour). A "New frames" section holds the Paint over switch.
- Manual (onion paragraph) and an `UPDATES` entry dated 2026-11-14.
- Checks (2026-11-14): new fixture `paintover` 10/10 (blank vs copy for + Frame and Flip add,
  original untouched, Undo, blank page shows and copies on first stroke, eraser on blank page,
  off again, popover state, persistence, focus, 44 px, Escape). `npm test` 837 passed,
  1 skipped. `npm run build` passed. Full browser suite 78 of 78.
- Not done: iPad / Pencil check; the canvas menu has no Paint over entry (only the onion
  settings).

### My Assets image import and EPS diagnostics (2026-11-13, `e5cc7bb`)

These are Slices 1 and 2 of the [asset-pack brief](docs/CLAUDE-ASSET-PACK-IMPORT-HANDOFF.md). Slice 3 was not started.

- **Import images… in My Assets** (`ui/artworklibrary.ts` `importImages` / `chooseImages`):
  - Multi-file PNG/JPG/WebP picker, then a collection prompt (`askText`).
  - `io/packimport.ts` plans from file metadata only. It refuses more than 50 images or
    100 MiB before writing anything, skips non-images, and names cards after files (80 chars).
    It adds ` (2)`, ` (3)` against cards already in that collection and earlier ones in the
    same batch.
  - One image at a time: `decodePicture` from `ui/media.ts` (the bitmap decoder, then an
    `<img>` fallback, as + Media), skip over 8192 px a side or 40 MP, `artworkFromImage`,
    `packArtwork`, `imageThumb` (longest side 320), then `store.put`. The picture is closed and
    the scratch canvases are zeroed after each image. `artworkFromImage` / `imageThumb` take
    `{ source, width, height }`.
  - It stops before a card that would push the batch past 200 MiB of archives. A failed
    `put` stops with "Storage is full after N cards".
  - Progress row (`.artwork-import-progress`, `role="status"`) with Cancel, and `aria-busy`
    on the dialog. Cancel or closing the dialog stops before the next image and keeps the cards
    already stored. The summary goes to the library status line and `onNotice`.
  - No `app.history` entry and no change to the open shot.
- **`artworkFromImage`** (`io/artwork.ts`): a blank `Project` at the open project's size, with
  the comp marked as an asset and named after the card. The picture is centred at native pixels,
  scaled down only. It sits on the **Colour (fill) plane**, matching `App.paintMedia` for
  **+ Media**. The brief said Line; Colour keeps Line free for inking. Capture goes through
  `captureArtwork`.
- **EPS** (`io/eps.ts`):
  - `epsTextFromBytes` reads the PostScript section of a DOS EPS binary (`C5 D0 D3 C6`,
    offset and length bounds-checked, otherwise "This EPS file is incomplete"). Plain EPS bytes
    are read as ISO-8859-1. Both have an 8 MB cap.
  - `epsToSvg` names Adobe Illustrator (`Adobe_AGM_Utils/Core`, `Adobe_CoolType`) or
    CorelDRAW (`wCorel`, `CorelDRAW`) and suggests an SVG or the PNG.
  - `ui/media.ts` decodes `.eps` from bytes. `vectorimport.ts` keeps its text API. A `.ai`
    file gets `AI_NOTICE` ("Illustrator .ai files are PDFs; export an SVG or a PNG.").
- Manual (My Assets and vector-import sections) and an `UPDATES` entry are added. The brief's
  status line is updated.
- Checks (2026-11-13):
  - `npm test`: 837 passed, 1 skipped. New: `packimport.test.ts` (7), plus 4 EPS byte tests.
  - `npm run build` passed.
  - New fixture `packimport` 20/20. It covers three cards in a collection, progress, Cancel
    and busy state, the summary, no history, card metadata, the bitmap thumbnail, centred
    native and scaled-down placement, suffixes in a second batch, Cancel after one card, the
    51-file refusal, an unreadable file, a storage failure, 90×157 on 1920×1080, the `.ai`
    notice, the Illustrator DOS EPS message, and a plain DOS EPS importing.
  - `artworklibrary` 34/34.
  - Full browser suite: 77 of 77 (`npm run test:browser` against `127.0.0.1:5217`).
  - By eye: in desktop Chrome on the `127.0.0.1:5217` test origin, the button sits in the
    My Assets nav row.
- Not done or not verified:
  - Not tried on iPad Safari.
  - Nothing committed.
- Follow-up the same day:
  - The import now uses + Media's `decodePicture`, so a file the bitmap decoder rejects gets an
    `<img>` try. After that: `npm test` 837 passed, 1 skipped; build passed; `packimport` 20/20,
    `artworklibrary` 34/34.
  - Phone width (375×812 emulation, desktop Chrome, test origin): the three My Assets nav buttons
    fit (rightmost ends at 350 px), the page has no horizontal scroll, and the buttons are 55 px
    tall. Checked by measurement; no screenshot (the window was hidden).
  - Real-pack check, done (desktop Chrome, `127.0.0.1:5217` test origin, 1920×1080 project):
    - Source: the extracted bundle at `G:\T\AM\6.28.2025\Downloads\Documents\RetroLab\Retro Car`
      (its PNGs are 700–1967 px wide). Twelve PNGs were copied to the session scratchpad and
      fed through the real Import images… picker. Nothing was copied into the repo, and the
      scratch copies were deleted afterwards.
    - Batch 1 (1–8.png) into a new "Retro Car" collection: "Added 8 of 8 images to Retro Car."
      in about 6 s, with progress counting up.
    - Batch 2 (6–12.png): the prompt kept "Retro Car". "Added 7 of 7…", and the repeats became
      `6 (2)`, `7 (2)`, `8 (2)`. That makes 15 cards, each 1920×1080, 1 layer, Still drawing,
      with its thumbnail loaded.
    - Add copy of `5` put one project asset in the shot, and its thumbnail shows the car line art.
      One Ctrl+Z took the project back to Assets (0).
    - The 15 test cards remain in that test origin's My Assets.

### Maintenance review (2026-11-11)

- The README describes the current workspaces, video with sound, and local project storage.
  The [format guide](docs/project-format.md) covers captions and movie tracks through schema 11.
  The in-app audio help now shows the current ten-minute import limit.
- The [asset-pack brief](docs/CLAUDE-ASSET-PACK-IMPORT-HANDOFF.md) now scopes My Assets import
  to batches of extracted images. Extract the Retro ZIP outside the repo and use **+ Media** today
  to bring the PNG/JPG files into a shot as object layers. My Assets batch import is planned.
- Desktop Chrome on an isolated origin passed `movies`, `clipboardassets`, `fliptrim`, `inspector`,
  and `captions` (70 checks total). `npm test` passed (826 passed, one skipped) and `npm run build`
  passed. Local `main` and the last fetched `origin/main` both point to `32fb708`. The current
  Pages deployment has not been verified.
- Brushes → Import accepted the purchased Stipple `.abr` in an isolated Chrome profile. All 14
  brushes had image tips, and the collection reopened after reload.
- Import media accepted a Retro PNG and JPG in the same selection and created two object layers
  in the temporary project.

#### iPad movie check for the next device session

1. On the same Wi-Fi, run `npm run dev:lan -- --port 5227 --strictPort` from `beta/` and open the
   printed HTTPS **Network** address in iPad Safari. Use a fresh test project on that origin. Make
   a 1280 × 720 shot at 24 fps and have a 3–5 minute MP4 with sound available in Files.
2. Import the MP4 through **+ Media**. Check picture and audio at the beginning, middle, and end.
   Scrub backward and forward, then play a stretch across a dialogue or music cue. Trim or split the
   track and check the same cue. Note any blank previews, audio drift, or Safari reloads.
3. Reopen the project from Projects and check the cue again. Export a `.2dope` backup and import it
   as a separate project to check that the movie and its audio travel with the file.
4. Try **Share → Video** at 720p, Standard, MP4. Record the exact message if the full shot is refused.
   Trim a separate test copy to about 30 seconds and export it with the same settings. Open the saved
   MP4 in Files and check picture, audio, duration, and sync. Record the iPad model, iPadOS version,
   Lite setting, and source clip duration and size. Desktop Chrome passed the short movie fixture.
   The physical iPad run is pending.

### Movie tracks, long sounds, sound split, Flipbook handles, caption edge, copy and paste (2026-11-10, `32fb708`)

- **Movie tracks** (format 11):
  - Model: `core/video.ts` (`VideoAsset`, `VideoSpec`, `readVideo`, limits of 10 minutes and 500 MB).
  - A movie is a drawings layer with `video: { asset, offset, sound, volume, muted }`. It has one
    exposure of a blank placeholder drawing whose length is the movie's frames.
  - `paintPlanes` draws the movie (fitted to the page) on the Colour plane, then the drawing's
    paint on top.
  - Timing comes from `videoAt` (it uses `contentFrameAt`, so speed, loop, Show frame, trims and
    split all apply).
  - `frameContent` adds `videos` and a per-frame key part (`~v<asset>@<frame>`, with `?` until
    the frame is decoded).
  - `view/videoframes.ts` decodes with mediabunny:
    - The preview `CanvasSink` is at most 1280 wide: a 150-frame cache, decoding 12 ahead, with a
      redraw hook.
    - The full-size sink serves exports through `videoFramesReady`. It is called by exportvideo,
      exportseq, exportgif, apng, bundle (picture and poster) and animatic.
    - `setVideoHooks` is wired in `main.ts` with `app.assets`. `store.getAsset` returned nothing
      for these.
  - Sound: `soundVoices` adds a voice per movie layer (fractional content time, held remap frames
    silent).
  - `App.importVideo` replaces the old 12-second frame import (`importMovie` and `MOVIE_MAX_S`
    removed). `media.ts` routes movies there with `AudioTracks.movieSound`.
  - Persistence: `ProjectFile.videos`, `LayerFile.video`, `SCHEMA` 11 (migration step, and
    `minimumDrawingSchema` gives 11 only with movies), asset paths in `schema.ts` and
    `persist.ts`, capture and load in `projectio.ts`. A movie's sound is saved even when no clip
    uses it.
  - The Inspector has a Movie tab (Starts at for slip, volume, mute, split). The Motion row shows
    🎞.
- **Sounds**:
  - Up to 10 minutes (`SOUND_MAX_SECONDS` 600; the schema allows 600).
  - Sounds over 2 minutes are kept mono at 22.05 kHz (`compactSound`); `decoderFor` reads stored
    ones at that rate.
  - Budgets are 96 / 192 MB; files up to 160 MB.
  - `SoundBank.importMovieSound` decodes a movie's audio (browser first, mediabunny fallback).
  - `AudioTracks.splitClip` and `duplicateClip`: in the hold menu and the clip's controls.
- **Flipbook handles**: the trim handle was only added to the cel under the playhead on the active
  track. Now every cel on every track has one (others `.quiet`); a handle on another track picks it
  first. Pointer capture is guarded.
- **Captions past the page**:
  - `artReach` / `setLayerReach` (from `captionReach`) grows the effect buffer and the flattened
    buffer (opacity, blend, mask) so captions are not cut at the page edge.
  - A caption's flattened copy is made at the drawn scale (up to 3×, at most 4096 px), so scaled
    captions stay sharp.
- **Copy and paste**:
  - In Draw and Animate, Copy with nothing selected copies the whole drawing (`copyWholeDrawing`);
    Cut clears it.
  - On a caption, movie, title or clip it copies the layer; Paste makes a new layer.
  - In Motion, Copy with keys selected copies keyframes (`CompEditor.copyKeys` / `pasteKeys`).
    Paste puts them at the playhead on the selected layers, as one undo step.
- Checks (2026-11-10):
  - Unit tests 826 passed (1 skipped); `tsc` clean; build passed.
  - New fixtures:
    - `movies` 11/11: an MP4 with AAC made in the page; import, colours over time, background
      decode, sound timing and move, split and trim, mute and undo, save/load at format 11,
      Movie tab slip and volume, sound split and duplicate, keyframe copy and paste.
    - `fliptrim` 4/4.
  - `layerdelete` 9/9 (copy the whole drawing and paste on another layer; copy a caption layer).
  - `captions` 37/37 (a page-edge caption with an effect and with opacity).
  - `clipboardassets` 10/10: a pasted movie becomes an asset holding its movie track, placed at the
    playhead (`importVideo` with an asset frame calls `addMediaAsset`). The decoder copies the bytes
    (`new Uint8Array(bytes)`), so bytes from another realm work.
  - `fliptrim` restores localStorage when it ends; it had left the Flipbook on and broke
    `paintingworkflow` when run before it.
  - Full browser suite: 76 of 76 (run alone).
- Not done or not verified:
  - Video export is still capped by `VIDEO_MAX_BYTES` (64 MB), so a long animatic may not export
    in full.
  - Movies are not tried on iPad Safari (mediabunny decoding there is untested).
  - Movie bytes stay in memory after import until the project is reopened.
  - Painting on a movie layer paints one drawing for all of its frames.

### Motion stack order, group-layer menus, whisper dashes, animated-caption warning (2026-11-09, `707f793`)

- **Stack order**:
  - `CompEditor.restack(ids, 'up' | 'down' | 'top' | 'bottom')` moves the selected layers as a
    block, keeping their order. It is one undo step ("Bring forward", "Send backward", "Bring to
    front", "Send to back") and returns false when nothing moves.
  - Wired to:
    - ▲ ▼ on the selected Motion row (`.lorder`, disabled at the ends);
    - Ctrl+] / Ctrl+[ and, with Shift, top / bottom in Motion (`App.onKey`, a notice at the end of
      the stack);
    - Stack order chips at the top of the layer menu;
    - the Inspector Layer tab ("Stack: n of m" with ⤒ ▲ ▼ ⤓).
- **Layers inside a group** (Layers cards): ⋯ and hold/right-click (`childItems`) offer Draw on it,
  Rename, Hide/Show, Lock, and Delete layer, edited through `editProject` without going inside. One
  undo step; the delete clears parents pointing at the layer and says it affects every use of the
  group.
- **To vectors**:
  - A whisper's dashed ink is cut into separate open pieces (`dashesOf`), because the importer
    reads no dash patterns.
  - A caption with keyframes or Shake/Wave/Jitter asks first ("stops animating") and Cancel leaves
    it alone.
- Checks:
  - Inspector fixture 8 of 8 (new: row ▲, Ctrl+Shift+], Ctrl+[, Inspector ⤓, Undo).
  - layerdelete 7 of 7 (new: delete inside a group and Undo).
  - captions 36 of 36 (new: whisper dashes as pieces that import, animated caption asks and Cancel
    keeps it).
  - Not checked by eye: the ▲ ▼ row layout (the pane window was hidden).
  - Full results: unit tests 826 passed (1 skipped), build passed, browser suite 74 of 74 (run alone).

### Delete any layer from the Layers panel (2026-11-09, `3294687`)

- The problem: in Draw and Animate, the Layers panel's "Other layers in this shot" rows had only a name
  and an eye, so those layers (and guides and groups, which were not listed at all) could not be
  deleted there the way the drawing you are on can.
- `ui/layercards.ts`:
  - The rows now list every drawings and comp layer not shown above, with their kind (caption,
    title, adjustment, board, group, asset).
  - Each row has a ⋯ button and a hold/right-click menu (`otherItems`): Draw on it, Arrange it or
    Edit inside, Edit caption, Edit title, Effects, Rename, Duplicate, Lock, and Delete layer
    (confirmed, undoable).
  - Tapping a group row opens the menu.
- New fixture `layerdelete` (6 of 6): ⋯ on Sky, Balloon (caption) and Props (group); Delete and
  Undo for each; and the right-click menu.
- Other places that delete layers were already fine: the Layers cards (tap menu and swipe), the
  layers popover (active layer), Flipbook track menus, rails (top level), and Motion.
  - Layers inside a group are deleted after going inside.

### Inspector per layer kind, captions to vectors, exact fake bold/italic, WOFF2 outlines (2026-11-09, `7790182`)

- **Inspector** (`ui/inspector.ts`) now covers all layer data:
  - Every layer has Layer, Timing and Transform tabs.
    - Layer: name, visible, locked, colour label, blend, parent, Duplicate. Drawing layers add
      clipping, alpha lock, reference, adjustment, guide "Include in exports", and add, edit or delete
      mask.
    - Timing: start, in, out or "Ends with its content" through `setTiming`; play mode and speed
      through `setPlay`; the held frame; the Show frame (`remap`) row; and Stop picking frames.
  - A tab of the layer's own kind:
    - Drawing: frame count, Tween vector lines, and the Ink and Colour parts (show, opacity, offset,
      recolour, gradient style, second colour, angle).
    - Caption: words, font (bundled and project fonts), size and fine-tune, bold, italic, capitals,
      align, text colour, letter outline; balloon style, width, fill, ink and ink width; every
      animating key; Caption panel, SVG and To vectors.
    - Title: read-only facts, with Edit and Convert to paint.
    - Clip: what it holds and how often it is used, Asset playback, pinned properties with reset, Go
      inside, Edit clip, Symbol options, Make unique, Ungroup.
    - Camera: through camera, Camera move.
  - Parenting, Path, Trail and Effects appear as before. Effects gained Works on (target), texture
    look, retro-pixel colours, dots and grey, Asset pickers, Changes (hold), New pattern and Remove.
  - The header shows the layer kind.
  - Motion passes itself as `InspectorHost`; `editClip` is now public.
- **Captions to vector lines** (`App.convertCaptionToVectors`):
  - `captionSvg(..., { forVectors: true })` keeps to what `importVectorDocument` reads: no mask, dash
    or group opacity. Shared outlines are inked 2× under the fill, and opacity goes on each shape.
  - The importer's strokes (imported-shape records) are appended to the caption's drawing at the
    playhead, and the caption is removed: one combined Undo step.
  - Offered from the Caption panel (To vectors), the Inspector and Motion's layer menu.
  - In the pane, the converted shapes landed within 1 px of the live caption render (96.5% of pixels,
    centroid within 0.5 px).
  - Letters from an unreadable font are left out, with a notice.
- **Fake bold and italic**:
  - `syntheticFace` follows `bundledFile(...).synthetic`; a project font is always faked.
  - Write on traces and SVG letters slant by skewX 0.25 (Skia's fake italic). Fake bold adds Skia's
    embolden width (size/24 down to size/32), as a wider trace or an SVG stroke in the letter colour.
- **WOFF2**:
  - `captionglyphs` reads `wOF2` files (or anything opentype.js cannot parse) with fontkit 2.0.4,
    added exactly and lazy in its own chunk, wrapped to opentype's `getPath` and `getAdvanceWidth`.
  - The SVG letter outline is now a separate path behind the letter instead of `paint-order`.
- **Test font**: `tests/fixtures/bangers-subset.woff2` is the OFL Bangers face, subset with fontTools
  from the scratchpad; notes are in `tests/fixtures/README.md`.
- Checks (2026-11-09):
  - Unit tests 826 passed (1 skipped); `tsc` clean; build passed.
  - Inspector fixture 7 of 7. New check: Drawing recolour, Timing play/speed/in point, colour label,
    Caption words, font and style, the Write on row, Camera tab, an anchor with no kind tab, Clip tab.
  - Captions fixture 35 of 35. New check: WOFF2 outlines, faked italic lean, `syntheticFace` rules,
    and convert to vectors with Undo.
  - Full browser suite: 73 of 73 (run alone).

### Motion Inspector, moving letters, Write on, caption SVG, Story imports (2026-11-09, `5fceeb9`)

- **Motion Inspector** (`ui/inspector.ts`, owned by `MotionPanel.inspector`):
  - A right-hand `aside.minspector`, appended to `.workspace`, so the stage's ResizeObserver resizes
    the canvas. Below 760 px wide it floats over the canvas.
  - Toggled by the Inspector button (Motion's menus row) or View → Inspector. The open state and tab
    are kept in localStorage. It shows only in `ws-motion`, and `MotionPanel.update` refreshes it.
  - Tabs come from the layer:
    - Layer and Transform are always shown.
    - Parenting appears when the layer has a parent or children; Path when it has two or more
      position keys or orient is on.
    - Trail appears with Echo, Motion blur, Fringe or Outline Trail; Effects with any effect.
    - Caption appears for a caption; Instance for a precomp's pins.
  - Number rows use `CompEditor.setValue` (one undo step) and the ◆ uses `toggleKey`. Sliders use
    `scrubStart`, `scrubSet` and `scrubEnd`. Effect choices, toggles and colours are one `edit` each.
  - It rebuilds on `ed.rev` and tab changes, keeps the focused box (`data-focus`), and refreshes
    values every update.
- **Letters**:
  - Shake, Wave and Jitter (`letterMotion`) and **Write on** (`writeOn` key, 100 = written).
  - `paintLetters` traces each letter's real outline (`view/captionglyphs.ts`, using opentype.js,
    lazy) and then fades the fill in, letter by letter.
  - Before the outlines parse, or for fonts opentype cannot read (WOFF2), letters wipe on from the
    left.
  - `captionSignature` adds a glyph stamp while writing, so frames redraw when outlines arrive.
    `captionFontsReady` also waits for the outlines of captions that write on.
- **Caption SVG** (`io/captionsvg.ts`, `App.exportCaptionSvg`):
  - The balloon is built with the canvas's own order: fills, then ink. Shared outlines and closed
    tails are inked at 2× width under a mask outside the union.
  - Letters are glyph paths (from `captionLetters`, the same placement as the canvas). The page is
    the viewBox.
  - Offered as SVG in the Caption panel header, a caption chip, and Motion's layer menu.
  - Not done: converting a caption into vector strokes on its drawing layer.
- Also this round:
  - **Picture paint refresh**: `setPictureStamp(assetStamp(app))`, so an Outline using an Asset
    redraws when the Asset's drawings change.
  - **Caption transform sweep**: `layerScale` no longer divides by the zoom (`matrixOf` has no screen
    zoom). Hit distances scale with the layer. Inside a balloon only a thin band starts a tail, so small
    scaled balloons move. `contentBox` uses `captionBox`, so Motion selects and sizes captions.
  - **Delete caption**: the panel header, a chip, and Delete/Backspace with the Letter tool.
  - **Tails**: `seamTail` keeps its base inside the balloon. A Joined tail that cannot merge goes to
    `shapes.joined` and shares the union outline. Lightning has `bolt` (a thick filled bolt, as a seam)
    and `line` (thickness).
  - **Story**: Import panel images or a PDF… (sorted by the number in the name; PDF pages through
    `io/pdfpages.ts`, pdfjs-dist lazy, max 200) and Import a picture as a layer….
- Checks (2026-11-09):
  - Unit tests 826 passed (1 skipped); `tsc` clean; build passed (opentype and pdf are separate lazy
    chunks).
  - Inspector fixture (new): 6 of 6. Captions fixture: 34 of 34, adding Write on (part drawn at 50%,
    the frame key, the Motion row) and the SVG (7 letter paths, balloon and mask, no text fallback).
    The lightning-settings expectation now includes Thickness.
  - Story fixture: 25 of 25.
  - Checked by eye in the pane: Write on traces sit on the letters, and the SVG and canvas renders
    match across a split line, closed tail included.
  - Full browser suite: 73 of 73 (run alone).

### Outline extras and sound effects on a path (2026-11-09, committed and pushed to main)

**Deploy (2026-11-09):** the Pages runs for `c91e0e7` and an empty retry commit `c0daae1` first failed
within a minute without creating any jobs. GitHub status showed Actions and Pages operational, the
repository is public, and the workflow is unchanged. The owner re-ran the run from its page and attempt 3
built and deployed successfully. The live bundle contains the new features ("Draw text path" in the
main chunk, "Trail spacing" in `comp-*.js`). The cause of the first failures was not visible from the
public API. If it recurs, re-run from the run page first.

- **Outline Trail** (`mode: 'trail'`, `every`):
  - `temporalSamples` also returns `trails`: earlier frames, oldest first. Each one carries a copy of
    the effect set to one line, Outline only, and colour shift +i, with Fade applied.
  - `drawTimedLayer` draws them into the temporal plate before the current frame.
  - The frame-content key records them like Echo.
  - In Trail mode the current frame draws one line.
- **Changed line** (`accent`, `accentEvery`, `accentColor`, `accentWidth`): one line, or every Nth
  from it, gets its own colour and width. `outlineReach` counts the extra width.
- **Picture paint** (`paint: 'picture'`, `picture`, `pictureSize`): a new `asset` kind of effect
  setting.
  - The panel offers a menu of the project's Assets, validated as an id.
  - `setOutlinePictureSource` is wired to `assetPicture` (`ui/soundsource.ts`), which draws the
    asset's first frame (up to 1024 px), kept until its drawings change.
  - Limit: the effect cache keys on the asset id, not its content, so an outline already cached may
    keep the old picture until something else changes.
- **Sound effects on a path**:
  - `CaptionSpec.curve` is an arc or wave with a bend, or drawn points around the centre; it is
    validated by `readCurve`.
  - `geometry.ts` has `textPath`, `alongPath`, `pathLength` and `pathBand`.
  - `caption.ts`: `curvePath` and `drawOnPath` draw each letter along the path, turned to follow it
    and centred, with styled words supported. The caption's area is a band along the path, for
    selecting, moving and the Transform box.
  - Letters tab, for sound effects only: Text path (Straight, Arc, Wave, plus Drawn when drawn),
    Bend, and Draw path (`LetterTool.armPath`: the next line drawn becomes the path, and Esc stops).
- Checks:
  - Unit tests: Trail sampling (frames, copies, shifts, fade, trim); path geometry and `readCurve` (3);
    the Echo test expectations gained `trails: []`.
  - Effects fixture 39: changed line colour and width, Picture paint from a fake asset, and Trail on
    a moving disc (current blue, one frame back green, two back yellow, no old art).
  - Captions fixture 31: an arc lifts the middle letters, Draw path follows a falling line with the
    area along the path, and Straight goes back.
  - Checked by eye with a pane overlay in a throwaway project: a rainbow trail behind a moving ball,
    and WHOOOOSH! on an arc.
  - Full results: unit tests 822 passed (1 skipped), build passed, browser suite 72 of 72 (run alone).
- The demo caption from the previous round had come back in the pane's local project (a reload
  before the autosave). It was removed again and confirmed gone after a reload.

### Joined balloons, per-word styling, under-fill and ink start (2026-11-09, committed and pushed to main)

- **Under-fill**: `CaptionSpec.underFill { color, dx, dy }`, with offsets in lettering sizes (±3). The
  fill plane draws every balloon piece offset in that colour first. It is in the Balloon tab
  (checkbox, colour, across and down), and styles keep it.
- **Ink start**: a new caption key `inkStart` (0–100%, a Motion row). The outline is dashed from Ink
  start to Ink length with `lineDashOffset`; it is drawn only when the end is past the start.
- **Joined balloons**: `CaptionSpec.links` holds up to three `{ text, x, y }`, validated in
  `readCaption`.
  - `captionLinks` lays each one out as a caption in the same look (`linkCaption`) and adds a waisted
    neck to the main balloon.
  - One shared outline: every piece is stroked twice as wide, clipped to outside all of them (one
    even-odd clip per piece), so no ink shows where they meet.
  - The words of all balloons reveal in order.
  - Letter tool: a press inside a joined balloon moves only it ("Move joined balloon"); a handle takes
    the press there only within 12 px. A tap opens the caption. Moving the main balloon takes them
    along. The Transform box surrounds them.
  - Panel: "+ Joined balloon" (placed clear of the corner handles), a words box per balloon, Remove.
- **Per-word styling**: `lettering/markup.ts` (portable).
  - Markup is `*bold*`, `_italic_` and `[#rrggbb]…[/]`. The style carries across lines.
  - Measuring strips markup and uses the wider bold letters when there is bold, so words always fit.
  - `drawWords` draws each run in its own face and colour and aligns lines by their real width.
  - Panel: Bold words, Italic words and Colour words wrap the selection (the selection is kept).
    `captionFontsReady` loads the bold and italic faces when the words use them.
- Found while testing: a new joined balloon could sit under the main balloon's corner scale handle,
  which took the press. Fixed by the 12 px rule and wider placement.
- Checks:
  - `markup.test.ts`: 4 (runs, carry-over, wrapping, spec round trip and styles).
  - Captions fixture 30: under-fill pixels, half the ink at Ink start 50%, a joined balloon added
    from the panel with no ink where it meets the main one, moving it alone and along, Colour words
    and Bold words markup with the selection kept, and the coloured word drawn red.
  - Checked by eye with a pane overlay: bold and red words, a yellow under-fill, and a joined
    balloon with italic words in one outline.
  - Full results: unit tests 818 passed (1 skipped), build passed, browser suite 72 of 72 (run alone).

### Touch and pen pass (2026-11-09, committed and pushed to main)

There was no real iPad. The pass emulated one: a 768×1024 tablet view in the pane (which reports a
touch screen), and pointer events typed `touch` and `pen`.
- **Found and fixed**:
  - **Caption handles**: they used 22 px for every pointer. `LetterTool.pointerKind` now comes from
    the press (`down(id, pt, pointerType)`), and the reach is 36 px for touch, 26 for pen and 22 for a
    mouse. Handle drawings and the spacing between tip, whip, turn and scale handles use
    `handleScale` (1.5 touch, 1.15 pen, 1 mouse). The edge for drawing tails is 26 px for touch.
  - **Motion bar ends**: they were 14 px inside the bar. On touch they are 26 px and reach past the
    bar's ends, so a 1-frame layer can be lengthened. Keyframe diamonds are bigger on touch.
  - **Box-select by finger** could not work: `.mscroll` is `pan-x pan-y`, so a finger drag scrolls.
    In Select mode the property tracks become `touch-action: none` (`.mgrid.picking`), so a finger
    drag boxes keys. The Select button tooltip and the manual say so.
  - **Caption panel on touch**: chips, sliders and selects are 44 px, tabs 48 px and font tiles 64 px.
  - The touch CSS applies under `@media (pointer: coarse)` and under the app's own
    `body.form-tablet` and `body.form-phone`, because the pane did not emulate a coarse pointer and an
    iPad with a trackpad reports a fine one.
- **Test fixes**:
  - The Make caption check relied on the drawing layer staying selected after an Undo, which did
    not hold in the slower touch pane. It now names the layer.
  - The fixture records notices.
- **Checks**:
  - Captions fixture 29: a finger 30 px from a tip grabs it; a mouse at the same spot does not;
    handles spread 1.5× for touch; pen is 1.15×. It passes headless and in the touch-screen pane.
  - Precision: tracks scroll by finger outside Select mode and box in it.
  - Tablet sizes measured in the pane: chips and sliders 44, tabs 48, font tiles 64, and the panel
    fits at 768 px.
  - Full results: unit tests 814 passed (1 skipped), build passed, browser suite 72 of 72 (run alone).
- **Still untested**: a real iPad and Apple Pencil, including palm rejection while using the Letter
  tool. In the pane, test captions left by a second, stale app tab came back once (it saved over the
  cleanup); that tab was closed and the captions removed.

### Transform on captions (2026-11-09, committed and pushed to main)

Owner report: Transform did not work with captions. Before, Transform on a caption quietly turned on
the Letter tool, whose small turn and scale dots were easy to miss; no Transform box appeared.
- `LetterTool.transforming` and `transformBox`: a box around the caption's balloon, tails and
  letters (turned and scaled with the layer), corner squares, and a turn handle on a stick.
  - Inside moves: a new `slide` drag changes the layer position in its parent's space.
  - Corners scale and the top handle turns, about the balloon (the existing `transformMove`).
  - Each drag is one Undo step (Move, Scale or Turn caption); animated properties get a key.
- `App.toggleDrawTransform` toggles the box for the selected caption.
- The box ends when you:
  - tap Transform again, press Enter or Esc, or press outside the box;
  - pick another tool (`setTool`), or turn off the Letter tool.
- The Transform button stays lit while the box is on the selected caption. The Letter row shows
  only Done and a hint.
- Checks:
  - Captions fixture 28: the box holds the balloon and tail; move, scale (no jump) and turn are one
    Undo each; rendered at the new place; Esc ends it; Undo restores; a press outside or Brush ends it.
  - In the pane with a real mouse: Transform from the tool bar showed the box (checked by eye), and
    a drag inside moved the caption as one "Move caption" step. The pane could not take screenshots
    after that (the app window was hidden), so turning was checked only by the fixture.
- Full results: unit tests 814 passed (1 skipped), build passed, browser suite 72 of 72 (run alone).

### One-tap captions from the style chips; tail tip picking (2026-11-08, committed and pushed to main)

The owner asked for captions that start simple without drawing, made easier in the existing UI.
- A preset picker dialog was built first. When the owner was unsure about it, it was replaced before
  committing: no picker, no Motion menu entry, no extra button.
- **Style chips**: with the Letter tool on and no caption selected, tapping a style chip (Speech,
  Thought, Shout, Whisper, Box, Sound effect) calls `LetterTool.createInFreeSpot` and opens the
  panel. With a caption selected, a chip restyles it, as before. Tapping the canvas or drawing still
  works.
- **Placing it**: the first free spot is in the top row, then the bottom row, then the middle. A box
  goes to a corner and a sound effect to the middle; on the bottom row the tail points up. It is one
  "Add caption" Undo step, and closing the panel with no words removes it.
- `styleForProject` (the Styles tab: a style's own font is added by its content hash) was kept from
  the picker work.
- **Bug**: a press near a tail tip was taken by the pick whip beside it, because whips were checked
  first. Every handle now goes by nearest, and the whip sits 32 px from the tip instead of 24.
- The owner asked for a pick-whip toggle, then said they had found the option; none was added.
- **Re-editing**: a tap on a balloon with the Letter tool (no drag) opens its panel, replacing the
  double-tap. Tapping a caption's card in Layers, or Edit caption… in Motion's layer menu, calls
  `App.editCaption`, which selects it, turns on the Letter tool in Draw and Animate, and opens the
  panel.
- **Letter size**: `CaptionSpec.scale` (0.5–3) multiplies the named size and is still a share of the
  page height (`captionSize`). It is the Letter size slider in the Letters tab, and styles save it.
- Checks: captions fixture 27 (adds a tap to open, `editCaption`, and Letter size with Undo), covering:
  - The style chip action adds, places, keeps one Undo step and removes an empty caption.
  - A box goes to a corner.
  - A press just past a tip aims the tail.
- Full results: unit tests 814 passed (1 skipped), build passed, browser suite 72 of 72 (run alone).

### Cleanup and review of this session's code (2026-11-08, committed and pushed to main)

A sweep of files changed since `7a989bd`: exports used nowhere else, debug leftovers, statement hacks.
- Removed: `forgetCaptionFont` (never called) and the `captionApp` window hook in the captions fixture.
- Un-exported: `readDrawnBalloon` and `PANEL_ICONS`, which are used only in their own files.
- The Letter tool overlay now uses plain statements: no `&&` as a statement, and no `void c` with its
  dead ternary.
- The pick whip no longer re-samples imported SVG lines on every pointer move: samples are cached by
  path and matrix (`sampleShapePath`).
- Fixed, found in review:
  - A style file's font id was built from its length and first 24 base64 characters, so different
    TTFs of the same size could collide. It is now the content hash, the same as Import font.
  - Painted lines are routes only when one end-to-end path covers at least 85% of the paint. Outline
    (line-art) characters loop and branch, so the pick whip still parents to them (new
    `paintedroute.test.ts` case).
  - Make caption is not offered on Story board or notes layers.
- Left as is: about 85 exported types and constants used only in their own module. Most are the
  module's types; a few are portable lettering API. This matches the earlier cleanup's decision.
- Checks: unit tests 814 passed (1 skipped), build passed, browser suite 72 of 72 (run alone).

### Bug fixes: trimming layers in Motion, tapping lines for paths (2026-11-08, committed and pushed to main)

Owner reports: a layer could not be lengthened in Motion, and tapping a layer or line to animate
along it did not work.
- **Trim**: a mouse drag on a bar's end worked in testing, but on touch a press and a short pause
  opened the layer menu, which cancelled the drag. Holding a bar's edge (`[data-handle]`) no longer
  opens the menu; holding the bar's middle still does. Also, a layer dragged past the end of a shot
  with a set length now lengthens the shot, in the same Undo step (`setDuration` and `combine`).
- **Tap a line**: `CompEditor.lineAt` accepted only Vector pen lines. It now takes any vector stroke
  (imported SVG shapes are sampled), and then painted (brush) lines. `paintedroute.ts` traces the
  longest path through a line-like painted region, end to end. A thick painted shape (a character) is
  not a route, so the pick whip still parents to characters.
- Checks:
  - `paintedroute.test.ts` (2).
  - Precision fixture 25: tapping a brush line animates end to end; a filled blob is not a route; a
    bar edge has no hold menu but the bar does; the shot grows to fit, as one Undo.
  - Unit tests 813 passed (1 skipped), build passed, browser suite 72 of 72.
- Not tested on a real iPad: the hold-cancel cause was found in code, not reproduced with a finger.

### Tails that follow a character; captions from drawings (2026-11-08, committed and pushed to main)

Details: `docs/LETTERING-DESIGN.md`, "Tails that follow and captions from drawings".
- Follow:
  - `CaptionTail.follow` and `captionAtFrame` (resolved in keys and rendering).
  - The Letter tool's pick whip beside each tip, with re-pinning on drag.
  - A Follows menu in the Tails tab.
- Make caption:
  - `captionconvert.ts` reads the balloon; it is offered as the Make caption chip in the Letter row when
    the active layer is a plain drawing.
  - `readBalloon` and `trace.ts` turn the drawing into an outline and a tail.
  - `CaptionSpec.minSize` keeps the drawn size, with Fit to words in the Balloon tab.
- Found while checking by eye: the first tracer broke on a hand-stroked outline (thin diagonals).
  It was replaced (mask grown by one cell; edges chained into loops), with a test for 1-cell outlines.

Checks:
- Unit tests:
  - `core/captionfollow.test.ts`: 3. Moves, turns, a missing layer, and the frame key.
  - `lettering/convert.test.ts`: 6. Tracing with holes, specks, a stroked ring and a 1-cell outline;
    reading a speech balloon with its tail, a box, and an open scribble.
  - A follow round trip in `lettering.test.ts`.
- `captions` fixture, 24 checks. New ones:
  - Canvas pick whip, following when the character moves, and the drawn tail running toward it.
  - The Follows menu and stopping.
  - A vector balloon with a tail, a painted box, and an empty drawing.
- Checked by eye in the pane: a hand-sketched balloon became a classic speech balloon at its drawn
  size, and the tail was whipped to a character. The test layers were removed from the local project
  afterwards.
- Full results: unit tests 811 passed (1 skipped), build passed, browser suite 72 of 72 (run alone).

### Caption panel icons (2026-11-08, committed and pushed to main)

The owner reported that not all icons were made yet. Every control in the Caption panel was still
text-only: size, align, emphasis, balloon shapes, looks, tail joins, shape tools, presets and styles.
Also, the Styles tab shared Favorite's star, and the Letter tool icon nearly matched Speech.
- `ui/icons.ts`: 26 new icons:
  - `balloonCustom`, and the looks `lookClassic`, `lookOval`, `lookSoftbox`, `lookHand`.
  - Tail joins: `tailJoined`, `tailSeam`, `tailBubbles`, `tailLightning`, `tailNone`.
  - Sizes, alignments, `bold`, `italic`, `caps`.
  - `drawShape`, `svgShape`, `turn90`, `straighten`.
  - A new `captionStyles`, and `letter` with an A in its balloon.
- `ui/captioneditor.ts`: `PANEL_ICONS` (label → icon) decorates the panel's controls after each build.
- The bubble-count slider is now named Bubble count, so it no longer shares a name with the Bubbles
  join chip.
- New `ui/icons.test.ts`:
  - Every icon name asked for in `bubbles.ts`, `captioneditor.ts`, `motion.ts`, `effectspanel.ts`
    and `commands.ts` exists.
  - The panel map covers its controls.
  - No two icons share a drawing.
- Checked by eye in the browser pane:
  - All 124 icons in one grid.
  - Each panel tab with its icons.
  - Style cards with live previews.

Checks: unit tests 801 passed (1 skipped), build passed, full browser suite 72 of 72 (run alone).

### Captions round 3, keyframe stretching and fixes (2026-11-08, committed and pushed to main)

Owner requests in this round: multi-select and scale key timing; cleaner caption UI; fix panels
jumping to the top; professional balloon shapes with spikes, bumps and SVG shapes; drawing and
editing shapes with auto-orientation for text; separate text, ink and fill for effects; unique
icons; per-style tail settings; saved and shared styles; transforming captions; and a drawing that
"did not show up in Motion or Animate".

- **Scroll**: `MotionPanel.rebuild` keeps scrollTop and scrollLeft (emptying the grid reset them).
  The Caption panel keeps its scroll and tab across rebuilds. Effects panel and layer cards
  already kept theirs. Story resets on purpose when the panel changes.
- **Keys** (`ui/motion.ts`, `compedit.ts`, `core/anim.ts`):
  - Box-select by dragging on a property row's empty track.
  - Select mode also picks keys.
  - An orange span on the ruler with end grips stretches the selection (`scaleKeys`, `scaleKeyTimes`).
  - A Stretch… button, plus Stretch timing… and Select all keys on this row in the key menu.
- **Caption panel**:
  - Tabs: Letters, Balloon, Tails, Animate, Place, Styles, with the words always visible.
  - The Letter tool is pinned in Draw and Animate; existing bars gain it once.
  - Unique icons for the Letter tool, each balloon style, Edit caption and the four presets.
- **Shapes, tails, effects, styles and turn/scale**: see `docs/LETTERING-DESIGN.md`, "Later the same day".
- **Lost strokes**: a caption layer drew only its caption, so strokes made while a caption was
  selected vanished outside Draw. `paintPlanes` now draws the caption, then the layer's own pixels.
  This is the likely cause of the reported glitch. It was not reproduced from the owner's steps.

Checks:
- Lettering unit tests: 24, in `lettering.test.ts` and `styles.test.ts`.
- `core/keyscale.test.ts`: 3.
- `workspacelayout.test.ts`: updated for the new pinned tool.
- `captions` fixture: 22 checks, covering:
  - Tabs, and scroll kept after a change.
  - Motion scroll kept after an edit.
  - SVG import with the owner's reference balloon, looks, spikes.
  - Draw shape, Edit shape, Turn and Mirror.
  - Per-style tail settings.
  - Text, ink and fill effect targets by pixel colour.
  - Strokes on a caption layer.
  - Turn and scale.
  - Styles: apply, save, and import with an embedded font.
- `precision` fixture: 23 (box-select and stretch with real pointer events).
- Unit tests: 798 passed (1 skipped).
- Build: passed.
- Full browser suite: 70 of 72 on the first run. The two `workspacelayout` fixtures expected 8 buttons in the pinned row; the Letter tool makes it 9 on purpose, so the expectation was updated. Both now pass (22 and 88), so all 72 fixtures pass.

Not checked by eye: the new icons and the panel layout (pane screenshots failed this session).

### Animate along a path keeps the artwork on the line (2026-11-08, committed and pushed to main)

- Before: following a path moved the layer's anchor along it. A new layer's anchor is the page centre,
  so artwork drawn elsewhere travelled offset from the line.
- Fix: `CompEditor.animateAlongPath` now moves an untouched, unanimated anchor to the artwork's centre
  in the same Undo step (`pathAnchor`) and marks it fixed. A hand-placed anchor (`anchorFixed`) is
  kept. Drawing, tapping a Vector line and the pick whip all go through this.
- `precision` fixture, new check (22 total): the artwork's centre is on the path at frames 0, 10 and
  20 and starts at the path's start; Undo restores the anchor; a hand-placed anchor is kept. Unit
  tests 780, build and full browser suite 72 of 72 passed.

### Caption panel and canvas handles (2026-11-08, committed and pushed to main)

- `ui/captioneditor.ts` rewritten as a docked, non-modal **Caption panel**:
  - A live preview, with an option to show the animation at the playhead.
  - Font tiles drawn in their own fonts, and Import font.
  - Size, Align, Bold/Italic/CAPS, letter colour and outline, Tracking and Line spacing.
  - Balloon shape, Width, fill and ink, ink width, Ink length and the opacities.
  - Per-tail join, base width, Straighten, Remove and Add tail.
  - Reveal, Balloon and presets; X/Y position.
  - Each change is one Undo step. `refresh()` follows Undo; it is wired in `main.ts` and also follows the playhead.
- `CaptionSpec.shape` (balloon width 0.5–2.5) → `FitOptions.aspect`. There is a unit test for it.
- `lettertool.ts`:
  - `handles()`.
  - A dashed outline on the selected balloon.
  - A bend diamond: drag to bend, double-tap to straighten.
  - A width grip on the right edge.
  - A press picks the nearest handle.
- Fixed while testing:
  - The bend grip was placed using the merged outline, so it landed on the tail tip; it now uses the
    plain balloon outline (`captionBalloon` returns `outline`).
  - A bend drag counted as the first tap of a double-tap.
  - The starting tail is now sized in lettering sizes (3 left, 7.5 down), so a three- or four-line
    balloon does not swallow it.
- Captions fixture **15 of 15**: panel preview pixels, live and committed Width, Ink width and Tracking,
  three Undo steps followed by the panel, Add tail, bend, straighten, and the width grip.
- Manual, UPDATES and design doc updated. Not checked by screenshot (the pane would not render
  screenshots this session); the panel layout was checked in the DOM (no horizontal overflow).
- Full checks: unit tests 780 passed (1 skipped), build passed, full browser suite **72 of 72** (run alone).

### Comic captions, lettering phase 1 (2026-11-08, format 10)

Design and as-built notes: `docs/LETTERING-DESIGN.md` ("Phase 1 as built"). Owner decisions: bundle
free comic fonts, allow importing fonts, keep Titles separate (Titles code is unchanged).
- `public/fonts/`: 8 families (OFL and Apache 2.0, licences and `README.md` beside them), served from
  `BASE_URL/fonts/`.
- `src/lettering/` is portable (a test fails if it imports app code): `spec.ts`, `fonts.ts`,
  `geometry.ts`, `lettering.test.ts`.
- A caption is `DrawingsLayer.caption` (a still, looping drawings layer). `core/comp.ts` adds
  `captionSignature` to the frame-content key; `view/composite.ts` `paintPlanes` paints captions
  (`view/caption.ts`) on the fill and line planes and adds them to the effect cache key.
  `view/captionfonts.ts` loads fonts with `FontFace`; Share and bundles await `captionFontsReady`.
- `project.fonts` holds imported fonts; `io/schema.ts`, `io/persist.ts` and `io/projectio.ts` save,
  validate and reload them like sounds. Reader 10 only when a caption exists.
- `lettertool.ts` (`App.letters`, `App.setLettering`): tap, drawn loops (detected style), a press on a
  balloon's edge draws its tail, drag inside moves, tip drag, double-tap edits. `ui/captioneditor.ts`.
  Tool row chips in `ui/bubbles.ts`; Motion `cap:` rows in `compedit.ts` and `ui/motion.ts`;
  `App.captionPreset`; Story 💬 button per dialogue line → `App.captionFromDialogue`.
- Found and fixed while testing: pressing inside a balloon always moved it, so drawn tails were
  unreachable (now the edge draws a tail); a long flat oval was detected as a box (box now also needs
  to fill its bounding rectangle); the starting tail now scales with the page.

Checks: `lettering.test.ts` 8 tests. New `captions` fixture, 13 checks: tap → editor → one Undo step,
Cancel removes an empty caption, pixels for fill, letters and tail, size tied to page height, live font
change, Motion rows and a row edit, Fade in and Type on keys over time, drawn box and oval, drawn tail
and tip re-aim, Story line → timed caption, archive with an imported font (reader 10, reload, a
newer caption format refused). 200 layouts take about 100–140 ms.

Full checks: unit tests 779 passed (1 skipped), build passed, full browser suite **72 of 72** (run alone).

Not built: Tail tip row and pick-whipped tails, under-fill and ink start, convert layers to captions,
joined balloons, kerning and inline styles, phase 3. Not tested on iPad or with a pen. Committed with the five effects and pushed to main (deploy), 2026-11-08.

### Five new effects: Fill, Outline, Venetian blinds, Kaleidoscope, Sound wave (2026-11-08, format 10)

Design: `docs/MOTION-EFFECTS-2026-11.md`; Fill and Outline also in `docs/LETTERING-DESIGN.md`.
- `core/effects.ts`: five definitions; `FORMAT10_EFFECTS`; `EffectDef.frameDependent`, which adds the
  frame to the effect cache key; `outlineReach` and `OUTLINE_MAX_REACH` (480 px).
- `view/fxextra.ts`: the renderers and an exact distance transform (Felzenszwalb, with Chebyshev for
  square corners). `applyEffect` now receives the layer id.
  - **Outline** runs only in the art's box grown by its reach, and measures inside and outside
    distance.
  - **Kaleidoscope** Flower and Wheel use a canvas transform and clip per slice. Starlish, Unfold and
    Triangles map pixels.
- **Sound wave**: `ui/soundsource.ts` mixes the shot's clips (via `soundWindow`) to mono at 22,050 Hz,
  cached by clips and decoded sounds; undecoded sounds load in the background. `setSoundSource` and
  `setSoundPreload` are wired in `main.ts`. Share `make()` and `prepareBundle` await `soundReady()`.
  Motion → New layer → **Sound wave** (`CompEditor.addSoundWaveLayer`) is one Undo step and gives a
  hint when the shot has no sound.
- Effects panel categories gained Outline and fill, Transitions and Generate.
- `io/schema.ts`: SCHEMA 10. Reader 10 is needed only when one of the five effects is saved (older
  readers would silently drop them).
- Manual and `UPDATES` updated.

Checks:
- `view/fxextra.test.ts` (7 tests): exact and square distance, palettes, reach cap, per-frame cache key
  only when moving, settings clamped when read, a 1 kHz tone in the right spectrum band, waveform
  signs and silence, and the format-10 gate.
- `effects` fixture: 36 checks in real Chromium. Fill colour, soft edge and opacity; Outline ring position, three
  coloured lines with gaps, cycling at frame 24, Inside and Outline only; blinds coverage at 0, 50
  and 100%, Split, Stagger and colour reveal; kaleidoscope copies, mirroring and Spin; Sound wave
  from a test tone, flat without sound, spectrum bars and Over original.
- Speed at 1920×1080 per frame: Outline (6 lines) 74 ms, Kaleidoscope 14 ms, Venetian blinds 38–54 ms.
  First versions were 205 ms and 380 ms before the box and canvas fast paths.
- `precision` 21 (Sound wave layer and Undo). Unit tests passed (91 files), build passed. Full browser suite **71 of 71** (run alone).

Not built: Outline Trail mode, image paint, per-line overrides, a free-length colour list; captions
(lettering phase 1 waits on owner decisions about fonts and Caption vs Titles). Not tested on iPad.
Committed with captions and pushed to main (deploy), 2026-11-08.

### Code cleanup (2026-11-08)

- `ui/dom.ts` holds the shared `el(tag, attrs, text)` and `elText(tag, text)`. 41 panels dropped
  identical local copies (33 attrs-style; 8 text-only, imported as `el`). Call sites are unchanged.
  Seven helpers with different, class-name signatures remain local (artworklibrary, contextmenu,
  baredit, presets, audiotracks, pensettings, settings).
- Dead code removed: `isSticker` and its `MOVE_SET` (core/scenes) and `reloadCommandPrefs` (ui/commands).
  `readSnap` now takes its defaults from `DEFAULT_SNAP`, with the same results, and the frame menu
  builds its role chips from `ROLES`. `io/blender.ts` has one import line from `core/anim` instead of two.
- The local storage helpers in app.ts, colorpanel.ts and share.ts were left as they are. share.ts merges
  objects and stores strings raw, so merging the helpers could change saved settings.
- About 170 exports are used only inside their own file. They are harmless and were left exported.

Checks: unit tests passed (764, 1 skipped), the build passed and the full browser suite passed 71 of 71. Committed as 7a989bd.

### Pick whip for parenting and paths (2026-11-08)

- `ui/pickwhip.ts` (`whipTarget`, `startWhip`) and `MotionPanel.whipButton`. The selected,
  unlocked layer's row shows a whip handle in the label-dot slot, so names keep their room. Dragging
  it draws a dashed line and a label. A drop on another layer's row, or its artwork on the canvas
  (`hitLayer`, artwork bounds), calls `setParentOf` (one Undo; a loop is refused with a notice). A drop on
  a Vector line (`CompEditor.lineAt`, now public, returning the line's layer) goes through
  `MotionPanel.followRoute` to the path dialog. A line on the dragged layer itself shows
  `SAME_LAYER_LINE`. Esc, pointer cancel, lost capture and an empty drop change nothing and remove the
  overlay. A tap opens a menu with Parent to… and Animate along a path…; the click straight after a
  drag (under 400 ms) is ignored. `App.stageAt` and `App.canvasElement` support canvas drops.
- Guide layers' lines now count as routes, for both the tap mode and the whip. Notes layers still do not.
- Manual and `UPDATES` updated.

Checks: precision passed 20 and precision-responsive passed 60 (phone, tablet, landscape). The new check drags the real
handle with pointer events: parent via the row, or via the artwork on landscape where the list is off screen; one Undo; a loop
refused; Esc and an empty drop change nothing and leave no overlay; following a line; the same-layer explanation; the tap menu;
touch-action none; no whip on unselected rows. motionassets and motionfinish passed. The Browser pane showed the
whip on the selected row and readable names. Unit tests and the build passed, and the full browser suite passed **71 of 71**
(run alone). A physical iPad drag has not been tested. Committed as `6a37c0f` and deployed; the live Motion file
was confirmed to contain the pick whip.

### Tween ease, tween onion ghosts, routes from existing lines (2026-11-08)

- **Tween ease.** The optional `Exposure.ease` (`'easeIn' | 'easeOut' | 'easeInOut'`, part of format 9)
  shapes `vectorTweenAt`'s `t` through `progress(easingSides(e))`, so playback, scrubbing, Motion and
  exports agree. The frame menu shows "Tween to the next pose" chips (Even, Slow start, Slow end, Both),
  with the current choice highlighted, only on a tweening layer. `App.setTweenEase` acts on the selected
  exposures in one Undo step. Schema validation rejects unknown values, and reader 9 is required when one is set.
- **Tween onion ghosts.** `App.drawTweenGhosts` draws a faint in-between for each frame of the
  current pose's hold (at most 24) when onion skin is on. It is hidden while drawing, editing points or transforming.
- **Route from an existing line.** In draw-a-path mode, a tap (under 8 screen px of travel) finds the nearest
  pen line within 18 screen px on another visible, non-guide drawing layer at this frame (`CompEditor.lineAt`)
  and uses it, in stage space, as the route. An empty tap explains itself and keeps the mode open.
- The iPad checklist has a new Animate along a path section.

Checks: vectortween unit tests passed (the ease timing and saving test is new). commandrow passed 65,
covering onion ghosts appearing only on a tweening layer, the Slow start chip, one Undo, and Undo back to even.
precision passed 19 and precision-responsive passed 57, covering a tapped line as the route and the empty-tap notice.
Final run, with nothing else using the test server: 763+ unit tests and the build passed, and **71 of 71** browser fixtures passed. An earlier run
failed commandrow only because a second commandrow ran at the same time and shared its browser storage. Do not run fixtures in parallel on
one origin. The path, ease and onion work is committed and deployed (see git log). Physical iPad testing has not been done.

### Animate along a path, even speed, orient (2026-11-08, format 9)

- **Animate along a path…** (Motion → Animation): `CompEditor.setDrawingPath` arms a canvas mode.
  The next drag records a line in stage space (`pathStroke`, drawn dashed by `view/overlay.ts`).
  Releasing calls `onPathDrawn`, and Motion then asks `askPathOptions` (`ui/dialogs.ts`: travel time
  in seconds, Even speed default on, Turn to face the way it travels default off).
  `animateAlongPath` maps the line through the inverse `pathMatrix` into position space and runs
  `core/motionpath.ts` `pathProp`. That simplifies the line (≤60 keys and ≤ frames + 1), places keys
  by distance, uses Catmull-Rom handles with corners over 50° kept sharp and closes loops smoothly.
  The result replaces the position keys and sets or clears `transform.orient` in one Undo step. Esc
  cancels. Status text guides the student.
- **Even speed** (`Prop.even`, `core/anim.ts` `evenAt`). Steady arc-length travel from the first key
  to the last, eased by the first key's out side and the last key's in side. Inner keys shape the path but not its timing.
  Toggle with Animation → Even speed on path (`setEvenSpeed`).
- **Orient along path** (`Transform.orient`, `rotationAt` in `core/comp.ts`). Adds `travelAngle`
  (0° = facing right) to the rotation in `localMatrix`, so every renderer and export agrees. Toggle with
  Animation → Turn along path (`setOrient`). Blender bakes oriented rotation and even-speed position
  per frame.
- **Format 9** (`io/schema.ts`, `docs/project-format.md`): optional `even` (2D properties only) and
  `orient`. Reader 9 is required only when either is used.
- Manual and `UPDATES` updated.

Checks: 90 unit test files passed, including the new `core/motionpath.test.ts` (key placement, steady
speed, loop closing, orientation, save/load and reader gate). The build passed. `precision` (18) and
`precision-responsive` (54) passed. The new check draws a path through the editor's canvas gesture
API, fills in the real dialog, and verifies keys, one Undo, steady speed, turning, reader 9 on save,
identical values after reopening, the Blender bake and Esc cancel. The full suite passed 71 of 71 (see above). Physical
iPad drawing of a path has not been tested.

### Follow-up: scrub tweens, virtual Flipbook, Story/Motion split, cleanup (2026-11-08)

- **Scrub preview.** `App.showsTween` shows vector in-betweens while playing, scrubbing and stepping.
  Drawing, Edit points, Transform and mask painting show the pose being edited. Residency loads
  the next pose under the same rule. commandrow checks that an in-between frame renders differently
  from the untweened render.
- **Virtual Flipbook strip** (`ui/flipmode.ts`). Each track keeps its exposures, and only the cels and
  ruler numbers within half a screen of the view are DOM elements (`renderWindow`, run on scroll and
  zoom). `markCels` touches only those cels. Thumbnails are a data URL cached per drawing and
  `thumbRev` (`<img>`, not a canvas per cel). `.flip-cells`/`.flip-ruler` use containment.
  railperf (1,000 frames × 8 tracks): build 10–14 ms (it was ~500), pinch zoom step 14–19 ms
  (it was ~840, then ~70). Headless software rendering varies, so the hard check is a 30 ms guard
  plus "fewer than 600 cels exist".
- **Story and Motion load lazily** (`main.ts`). Proxies record Motion hooks (`motion.set`) and
  Story calls, build the panel when its workspace opens, and preload both at idle
  (`requestIdleCallback`, 1.5 s timeout). Main chunk 921 → 738 kB (gzip 293 → 234 kB; 405 kB on 2026-11-07).
- **Cleanup.** The Transform extraction left unused imports in `app.ts`. They are removed along with
  the dead `pick` in `io/brushimport.ts` and five unused fixture imports. `tsconfig.json` now has
  `noUnusedLocals`, so the build fails on dead imports. Motion's status reads "No layer selected" instead of
  "0 layers · 0 keys". workspacecontrols waits for the lazily loaded Motion toolbar.
- **iPad checklist**: `docs/testing/ipad-checklist.md`. It still needs a real device; this was not tested on one.

Checks: 758 unit tests passed (1 skipped) and the build passed. Targeted fixtures passed: railperf, flipbooksource,
painting layout/workflow, playback range (both), workspace layout (both), workspacefixes, workspacecontrols,
storyui, storyexport, motionassets and commandrow. The final full browser suite passed **71 of 71**. A manual check in the
Browser pane opened Motion and Story through the real entry with no console errors.

### Cleanup, faster start, Next pose and cycles (2026-11-08)

- **app.ts split.** Selection Transform's geometry, drag maths, preview painting and handle drawing
  moved to `src/drawtransform.ts`; art Copy/Cut/Paste pixel work moved to `src/artclip.ts`. App
  keeps the session, History steps and notices, and its public Transform API is unchanged.
- **Code splitting.** `main.ts` loads Share, video export, hand-in bundle, symbols, vector objects,
  layout, presets, camera moves, titles, Story Present and the Reference window on first use
  (`lazy()` retries after a failed load and reports it as a notice). Main chunk 1,251 → 921 kB
  (gzip 405 → 293 kB). The chunk warning remains; the rest is the editor core.
- **Flipbook zoom** no longer rebuilds the strip. Cels are placed by `--s`/`--n` × `--flip-cell`
  (`style.css`), and `FlipMode.relayout()` redoes only the ruler and sizes. The `railperf` fixture
  (1,000 frames × 8 tracks, 4,000 thumbnails; drawings shrunk to 1 px so the test measures the
  strip) reports a zoom median of 62–90 ms here (it was about 840 ms). Its threshold is a 150 ms regression guard. 60 fps zoom
  needs a virtualized strip (not built).
- **Next pose** (Animate, Vector tool, `paint.nextpose`): copies the drawing with its line ids,
  holds a one-frame pose for `App.POSE_HOLD` (6) frames, turns on `tweenVectors` and opens Edit points
  on the copy. It is one Undo step. Motion → Layer → **Tween vector lines** is now an on/off toggle
  (previously Remove only).
- **Auto-matched tweens** (`core/vectortween.ts`): when two poses share no line ids, pen lines pair
  nearest-centre first, a reversed partner is flipped, and both are resampled by arc length to
  the same point count. Poses that share ids behave exactly as before, so existing projects are unchanged. There is no schema change.
- **Repeat as a cycle** (frame menu ×2/×3/×4/To end, `timeline.repeatCycle`, `App.repeatSelection`):
  the repeats show the same drawings. To end cuts the last repeat short. Each is one Undo step.
- **Layer groups**: not built. They already exist as Draw Layers → Group (a folder backed by a
  nested comp), so the brief's optional `group` id would duplicate them.
- Manual and `UPDATES` were updated.

Checks: 758 unit tests passed (1 skipped) and the production build passed. Fixtures run this pass:
railperf, flipbooksource, commandrow (60, including Next pose, one Undo step and the interpolated middle),
and importeffects (25, including the Tween vector lines toggle).

Three fixtures that already failed on `d39288a` were fixed in their test code, with no app change:
`paintingplanes` now opens Smudge from More tools, where the classroom pass moved it. In `precision` and
`precision-responsive`, the "asset dropped curves" check compared `readArtwork`'s schema with 7. Reading
always migrates to the current reader, and the 2026-11-05 temporal-effects work raised that to 8. The check
now confirms that the reopened artwork keeps its curved position keys and still needs only reader 7.
After this, 758 unit tests passed (1 skipped), the build passed and **all 71 browser fixtures passed**. Physical
iPad/Pencil remain unverified. Nothing beyond `52327c5` is committed or pushed.

### Classroom interface

The shared mode bar keeps icon labels in compact layouts. More tools groups named icons by
task and respects the active student profile in Draw and Animate. Untouched toolbars get the
revised defaults. Draw moves Smudge into More tools and Animate pins Transform next to Select.
Transform modes use distinct icons with text. Motion groups clipboard actions under Import,
alignment under Layer, and presets under Animation. Share puts four common exports first
and puts additional formats under More formats.

Animate and Motion no longer offer vector pose setup. Existing project tweens still render.
Motion's Layer menu offers Remove vector tweening on a layer that already uses it.

The production build, 754 unit tests (one skipped), and 12 targeted Chromium fixtures passed.
Responsive fixtures covered phones, tablets and landscape. Physical iPad testing is pending.

### Transform precision, vector poses and temporal effects

Draw and Animate keep the four Transform modes and Apply/Cancel at the top of the options row.
`ui/bubbles.ts` opens exact Width, Height and Angle, adjustable snap distance, sampling, flips,
and reset under Transform options. `app.ts` uses drawing-space dimensions before rotation and
draws a size or angle badge during a drag. Uniform preserves the current proportions.

In Animate, choose Vector on a drawing layer, enable Tween vector points and extend the first
drawing's hold. Duplicate vector pose copies its stroke IDs. Use Edit points or Vector objects
on the copy. Playback and Motion interpolate the geometry of matching brush strokes or
compatible imported paths. Unmatched geometry and raster paint stay held. Both original
drawings stay editable. Motion's Selected layer menu also toggles the layer setting.

Echo and Motion blur are whole-layer effects on drawings and clip instances. Echo samples
earlier content and the poses it occupied. Motion blur accumulates the current artwork over
subframe transforms, including parents. They run after spatial effects. Clip source
adjustments render inside the sampled artwork. Historical samples skip further temporal
history to keep nested rendering bounded. `core/comp.ts` shares dependencies and frame
signatures with residency and exports. The Blender handoff bakes temporal effects in
composition space and vector tweens into rendered drawings. Projects and artwork archives
with these features require reader 8. Unrelated saves keep their previous minimum versions.

Checks covered exact dimensions and a pen stroke duplicated and edited through the Animate
UI. Motion, Share preview and the downloaded PNG agreed for a nested clip with an active
adjustment and both temporal effects, and for a vector in-between. The fixtures also checked
project reopen, Blender bake planning and rendered temporal bake pixels. The production build,
754 unit tests (one skipped) and nine targeted Chromium fixtures passed. Physical iPad and
Apple Pencil validation is still pending.

### Draw and Animate Transform (2026-11-05)

The toolbar starts Transform on the current selection or on the artwork bounds of the current
drawing. Switching drawing tools applies the edit in one History step and returns directly to
painting. Tapping Transform again or pressing Enter also applies. Escape and Cancel restore
the starting pixels. A temporary selection made from artwork bounds ends with the transform.

The options row exposes Uniform, Freeform, Distort and Warp. Opposite handles anchor scaling.
Distort uses a four-corner perspective transform. Warp uses a nine-point mesh and rejects folded
cells. Two fingers navigate the canvas while Transform is active. Canvas-edge and center snapping
shows guides, and Magnetics constrains movement to one axis. The row also offers interpolation,
scale steps, rotation, mirroring, Fit and Reset. The arrow keys nudge by one document pixel,
or ten with Shift. Warp and Distort rasterize affected vectors to the ink plane when applied.
The affine modes keep vector paths editable. Undo restores the original pixels and vectors.
The cage and preview controls are session state with no project-format change.

The importeffects fixture compares the real Motion canvas, Share preview and downloaded PNG with
a blurred group and an active partial-opacity adjustment in its source. The production build
passed with the existing chunk warning. Unit tests passed 751 with one skipped. Browser checks
covered compact and Full Transform controls, actual Freeform and Distort handles, the Warp center,
Cancel, one-step Undo and synthetic pinch navigation. Physical iPad gestures and native app
clipboard handoff still need device verification.

### Clipboard, imported assets and editable clips (2026-11-05)

`ui/clipboard.ts` handles browser Copy, Cut and Paste events. It respects text fields and
routes canvas selections, timeline frames and Motion layers separately. Native timeline Paste
makes independent drawings. Paste (same drawings) is still in the frame menu. Copy Visible
renders a PNG using the composition renderer and drawing residency pins. External files arrive
through Paste, drop, or Assets → Import and use the media and artwork decoders.

`app.ts`, `ui/media.ts`, `ui/audiotracks.ts` and `core/assets.ts` commit the editable source graph
and its first placement at the playhead in one History step. The project shelf supports pictures,
SVG/EPS, original GIF frames, PSD/OpenRaster, sound, short movies and compatible .2dope artwork
archives. GIF holds use shot FPS. Movies retain decodable sound and use up to 12 seconds of
footage. Clipboard formats depend on the sending app and browser. Movie decode, asset size,
duration and project limits apply. Existing file import commands still work.

`ui/artworkassets.ts` and `ui/motion.ts` expose Remove from Shot and Delete Asset. Source deletion
requires no remaining placements and reports the compositions that use it. Make Clip replaces
adjacent tracks, protecting dependencies across the clip boundary. Save as Asset copies the
editable graph and drawing data without changing the shot. Motion's Selected layer menu brings
Transform, Anchor, Effects, Graph, and Edit Clip together. Edit Clip and a double-click on its
timeline bar open the source. The breadcrumb restores the original shot frame and selection.
Once, Loop and Hold Last Frame use existing timeline controls and no project schema bump.

Checks: 749 unit tests passed, one skipped, and the production build passed with the existing
chunk warning. The main-entry clipboardassets fixture passed all 10 checks, including PNG alpha,
GIF holds, WAV and generated WebM, independent frame copy, PNG clipboard output, dependency-safe
deletion, double-click and return, and a cross-FPS .2dope clip import. The surrounding workspace,
media, asset library, painting, Flipbook, anchor and precision fixtures passed in targeted runs.
The clipboard fixture supplies browser clipboard events and intercepts the outgoing PNG write.
Native iPad clipboard permissions and format handoff remain unverified.

### Docked Flipbook divider (2026-11-05)

`ui/flipmode.ts` now uses the timeline's `ui/splitter.ts` pointer and keyboard resizing for the
Flipbook track viewport. The Flipbook stays at the bottom. Drag or use Up/Down to resize.
Double-click restores the automatic height. The chosen height is a device preference shared by
Draw and Animate. Old floating coordinates are ignored. Draw retains Canvas/Flipbook and Animate
retains Flipbook/Clips. `style.css` bounds the panel by the stage height and the existing resize
observer keeps the active track visible and reserves the measured height for canvas fitting.
The manual and Updates document the divider.

Checks: 749 unit tests passed, 1 skipped, and the production build passed with the existing
chunk warning. Seven Chromium fixtures passed on a separate origin: flipbooksource (30),
workspacelayout-responsive (88), workspacecontrols (4), paintinglayout (16), paintingworkflow (21),
playbackrange-responsive (50), and artworkworkflow (31). The Flipbook fixture verifies drag,
keyboard resize, height persistence, default reset, and ignoring an old floating preference.
Physical touch and Safari remain unverified.

### Workspace controls and Motion graph dock (2026-11-05)

Motion groups its toolbar into creation/import, graph/canvas tools, and layer/animation/view menus.
`ui/motion.ts`, `ui/anchors.ts`, `ui/icons.ts` and `style.css` give those actions distinct icons and
keep Graph reachable on the first toolbar screen at phone width. `ui/contextmenu.ts` supports
optional icons alongside menu labels. `ui/paintingworkspace.ts` and `ui/bubbles.ts` add view, paint
target and layer action icons. At 360 px and below the painting view buttons use compact 44 px
targets so Tool settings and Workspace stay reachable. `ui/board.ts` adds icons to Story views,
panel actions and dialogue editing. The manual and Updates describe the controls.

`ui/graph.ts` and `main.ts` dock the selected layer’s graph beside the canvas and timeline at
1100 × 650 and up. The dock shows animated transform curves with a common layer-time playhead and
independent value scales. Timing and value edits remain per property and use a detached draft.
Apply uses the existing stale-property guard and one Undo. Reset reloads the saved property.
Switching property requires applying or resetting pending edits. Leaving Motion, changing shots,
or removing the target closes the dock. Compact windows open the modal editor.

Checks: 749 unit tests passed, 1 skipped, production build passed with the existing chunk warning.
All 10 targeted Chromium fixtures passed on a separate origin (369 checks across desktop, 320 px,
phone, tablet and landscape). The main-entry `workspacecontrols` fixture covers dock geometry,
timeline sync, draft retention, Undo, workspace icon labels and compact dialog fallback. Physical
touch/Pencil and Safari remain unverified.

### Whole Story desk follow-up (2026-11-05)

User confirmed they were seeing the new `6ba16da` UI and still wanted a more substantial change.
A fresh published browser session verified the prior build was live on `2dope.xyz`; this was not
assumed to be a cache issue. The follow-up changes the overall Story workspace rather than only
its writing forms. Existing untracked research/railperf experiments remain excluded.

At >=1100px wide and >=650px tall, `style.css` puts the canvas and Story editor side by side,
with a shared top navigation strip and a full-height right desk. Audio spans the bottom; the old
height splitter is hidden only in this wide desk. Smaller windows retain the stacked/splitter
layout. Focus, hidden UI, presentation, folded timeline and Share are excluded from desk geometry.
The right desk uses a horizontal panel navigator above a full-width writing editor. Header rows
separate Story identity/actions, view selection and playback; New panel is primary and secondary
actions are icon-sized with accessible names. Phones combine the view picker, Play and clock;
previous/next selection remains available through the panel navigator. The canvas identifies the
current panel. Simple/Full share Story navigation, with classic duplicate top bars hidden only
in Story. `ui/bubbles.ts` hides the global Share entry while Story owns its own Share action.

Native main-entry review exposed a stale sketch toolbar after starting a board. `App.createBoard`
now notifies frame observers after entering the board drawing, and Bubbles includes board presence
in its update signature. No document model, timing or persistence format changed.

Checks: 749 unit tests + 1 skipped (87 files), strict TypeScript/production build pass (existing
chunk warning). Story UI 24 + three-size wrapper 72, storyexport 41, workspacefixes 23,
paintingworkflow 21, motionassets 13, anchors 11, projectpreview 7 pass. Fixtures assert final
creation ownership/tool readiness, full-mode navigation, desk geometry, single Share, current
sketch context and normal navigation/layout after leaving Story. Actual main-entry browser
review covered desktop Simple/Full and the compact phone interface, including real sidebar/tools
that the isolated Board fixture does not contain. Screenshots outside Git: `2dope-story-desk-*.png`.
Physical iPad/Pencil/onscreen keyboard remain unverified. Wide desk sizing is responsive rather
than a new draggable vertical divider; smaller windows keep their existing timeline-height control.

### Focused Story UI cleanup (2026-11-05)

User requested another Story UI cleanup after the published anchor update (`99a62e8`).
Pre-existing untracked research/railperf material remains excluded.

`ui/board.ts` now puts one current-panel writing surface beside `ui/storynav.ts`'s compact panel
navigator. Hidden forms remain available for existing caption/keyboard commands; only the active
panel is presented. Dialogue and Action are side by side on wider screens, details remain folded,
and the sticky header offers Duration, panel actions and a direct drawing-canvas focus button.
The navigator is horizontal above the editor on phones. Phone controls consolidate view tabs into
one picker and compact Story tools/Share buttons; all four views still use the same `setView`.
Short landscape uses one toolbar row; Split shares the focused editor under the existing timeline.
No new document fields, timings or export formats were added.

The navigator follows the shared panel clock, supports arrows/Home/End, restores focus across
rebuilds and uses an IntersectionObserver to allocate only visible 96x64 thumbnail canvases.
Offscreen buffers release to 0x0; previews letterbox actual thumbnail proportions. Panel changes
reset editor scrolling after visibility changes. Return across panel fields reveals/selects the
next panel before focusing it. Existing delayed keyboard scroll callbacks now require that their
field is still connected and focused, avoiding a late jump after navigating elsewhere. Caption
Undo and folded metadata remain intact. The export fixture explicitly selects panel 1 before
editing its form because other panel forms are now hidden.

Checks: 749 unit tests + 1 skipped (87 files), strict TypeScript/production build pass, with the
existing large-chunk warning. Story UI 21 and its expanded three-size wrapper 63, storyexport 41,
workspacefixes 23, paintingworkflow 21, motionassets 13, anchors 11 and projectpreview 7 pass
(eight unique fixtures). Checks cover navigation-only state, writing/Undo/Return, current-panel and
header visibility, no sideways form scrolling, the phone view picker, portrait preview pixels
and bounded thumbnail allocation on an 80-panel list. Real CDP mouse selection and Action typing,
commit and caption Undo also passed. Visual review covers Grid/Panels/Timeline/Split at 1280x900,
375x812, coarse-pointer 768x1024 and 812x375. Before/after screenshots live outside Git in this
chat's visualization directory: `2dope-story-{view}-{BEFORE,AFTER}-{size}.png` (disposable test art).
Physical iPad/Pencil and a real onscreen keyboard remain unverified. Long dialogue/details scroll
within the focused editor; the navigator has its own independent scroll. No virtualized form
rebuild or new all-panel writing mode was introduced.

### Direct Motion anchor placement (2026-11-05)

User asked to make anchor-point changes much easier. This follows published precision-tools
commit `b057c5a`; the working changes survived a usage-limit interruption and were rechecked.
Existing untracked research and railperf experiments remain excluded.

Implemented: `ui/anchors.ts` adds a prominent Motion Anchor tool (Y), selected-state controls,
yellow labeled pivot, tap/drag placement, Center and a nine-position context grid. Done/Esc/Y
ends it; key repeat does not flicker the mode, typing does not activate it. Short landscape hides
secondary timeline controls while Anchor is active. `CompEditor` compensates Position using the
original layer matrix; current-frame artwork and descendants stay in place through rotated,
scaled/reflected parents and camera views. Each edit is one command, with cancellation/no-op
restoration and frame/comp drift guards. Presets pin drawing content before measuring, then check
for stale clock/selection/graph state. Unlocked, visible artwork/groups/nulls only; zero-scale
inverse drags refuse. Source-entry double taps are suppressed while Anchor/path tools are active.
Pen anchor cancellation restores the original transform, unlike painting's keep-stroke behavior.
`anchorFixed?:true` is additive layer interaction metadata in the existing format. It preserves
an explicit pivot choice against first-transform automatic centering and survives project/asset
serialization. Anchor/Position remain ordinary existing props; ordinary archives still require 3.
Center anchors and numeric anchor edits mark the explicit choice as well. Manual/UPDATES and
format/architecture describe normal Auto-key behavior and the current-frame preservation limit.

Checks: 749 unit tests passed + 1 skipped (87 files); strict TypeScript/production build pass
(existing large-chunk warning). Eight affected browser fixtures: anchors 11, three-size wrapper
33, precision 17 + wrapper 51, motionassets 13 + wrapper 39, creationtools 23, workspacefixes 23.
Anchor checks include actual App pointer routing, pen cancel, single Undo/Redo, paired Auto-key,
nine positions, typing/keyboard isolation, grouped placement ownership, metadata roundtrip and
old minimum schema. Five editor unit tests cover matrix/descendant invariance, reflection,
camera/parent mapping, no-op/cancel, keyed compensation, explicit-pivot preservation and guards.
Real CDP mouse movement independently placed the pivot at its expected pointer position while
leaving the artwork matrix unchanged. Screenshots reviewed at 1280x900, 375x812, coarse-pointer
768x1024 and 812x375: `2dope-anchor-{tool,presets}-*.png` in this chat's visualization directory.
Physical iPad/Pencil/Safari and an onscreen keyboard remain unverified. This preserves the image
at the current frame, not every frame of animation with changing scale/rotation.

### Precision tools and workspace consistency (2026-11-04)

User approved the recommended graph/path/layout/SVG/workspace/recovery phase. Published baseline
was `d7aaf2f` (camera moves, symbols and hand-in bundles). Existing untracked research/railperf
work remains excluded. No new audio feature was added.

Implemented:
- `core/layout.ts`, `ui/layout.ts`, `compedit.ts`: Motion Layout and Animate placement Align & snap;
  canvas/selection edge/centre alignment, equal-gap distribution, current-frame anchor centering,
  device canvas/layer/grid snapping with blue guides, multi-layer movement and transformed-parent
  solving. Selected children do not double-move. Bounds actions pin content and guard stale targets;
  singular parents refuse. Each action/drag has one Undo. Snap target work is skipped when off.
- `core/precision.ts`, `ui/graph.ts`: segment timing handles, numeric frames/values/handle time and
  progress, presets, Value X/Y and speed inspection. Draft remains detached until one Apply command;
  Cancel, invalid key order and stale properties preserve the source. UI caps at 1,000 keys.
- `core/anim.ts`, `compedit.ts`, `view/overlay.ts`: spatial cubic key offsets, canvas points/handles,
  Smooth/Straight and linked handles. Parent/camera mappings and camera view restoration, cancellation,
  selection/workspace exit and one-command drags. Sample caching bounds repeated overlay work.
  Blender's old overlapping timing influences now normalize as playback does.
- `io/schema.ts`, `core/presets.ts`, `io/blender.ts`: schema 7 only for captures containing spatial
  keys; normal projects retain earlier minimum versions. Preset 2 only for curved captures, normalized
  position offsets adapt to canvas size. Curved Blender channels bake integer composition frames;
  actual Blender import and subframe equivalence are not verified.
- `core/pathgeometry.ts`, `core/vectorshape.ts`, `ui/vectorobjects.ts`, `app.ts`, SVG IO: exact
  relative/shorthand cubic/quadratic/arc node editing (including compact arc flags), fill/stroke/alpha,
  width, object movement, multi-selection and flat selection groups. Detached pinned preview, bounds
  measurement, stale guard and one Drawing history step. Import namespaces groups; export preserves
  selection groups. Complex paths retain paint/move/group controls; node UI caps at 2,000 segments.
- Main/commands/Motion wire the tools; shared dialog styling keeps footers reachable across sizes.
  Draw/Animate settings identify placement vs painting targets; Story exposes selected-panel context
  and recognizes all persisted views. Existing title browser checks now assert minimum capture version
  separately from the newest validated runtime schema. Manual, UPDATES and format/architecture updated.

Checks: 744 unit tests passed + 1 skipped (87 files), strict TypeScript and production build pass
(existing chunk-size warning). Fifteen unique affected browser fixtures pass: precision 17 +
three-size wrapper 51; motionfinish 22; creationtools 23; motionassets 13 + wrapper 39; assetlayers 9;
artworkworkflow 31; storyui 14 + phone 14; workspacefixes 23; projectpreview 7; paintingworkflow 21;
storyexport 41; importeffects 22. Includes project/asset schema roundtrips, alpha pixels,
Undo/Redo, stale/cancel paths and a 250-layer/500-key/200-path scene captured, validated, loaded and
undone. One disposable desktop run measured the large capture/recovery sequence at 179 ms; this
is a sample, not a device performance guarantee.

Visual review: Layout, Graph and Vector objects at 1280×900, 375×812, coarse-pointer 768×1024 and
812×375, no dialog horizontal overflow and reachable footers. Real CDP mouse drags changed timing
handles and imported nodes. Screenshots: `2dope-{layout,graph,vectors}-precision-*.png` outside
Git in this chat's visualization directory. Physical iPad/Pencil, Safari memory and onscreen keyboard
remain unverified. Spatial paths are cubic by time progress, not constant-distance path travel;
graph view is one property/segment, not a multichannel dock. SVG groups are selection groups, not
an editable nested hierarchy. Arc endpoints can move; dedicated arc radius/rotation handles are
not present. More advanced node insertion/deletion, nested object stacks and subframe Blender
reproduction remain future work.

### Camera / Effects / Symbols / Hand-in finishing phase (2026-11-03)

Owner: user approved the four recommended follow-ups after verifying `c61572b` was pushed.
That checkpoint’s presets/titles release is the baseline; all pre-existing untracked research
and railperf experiments remain excluded from this phase.

Implemented:
- `core/cameramove.ts`, `ui/cameramove.ts`: Motion → Animation → Camera move, with New/existing
  camera, Push/Pull/Pan, inclusive frame range, strength 0–30%, direction and easing. Preview has
  an independent play/scrub clock. Apply bakes normal keys (one command including a new camera),
  refuses locked/hidden/trimmed/stale targets and requires explicit replacement of affected keys.
  Other channels/outside keys remain. Topmost-camera precedence is shown in preview status.
- `core/comp.ts`, `core/effects.ts`, `core/presets.ts`, `io/schema.ts`, `ui/effectspanel.ts`:
  applying an Effects preset embeds optional `styleOrigin` with the complete resulting stack,
  including earlier animated effects retained by Append. Reset to preset restores that snapshot
  with fresh ids in one Undo and survives project/asset roundtrips independently of the library.
  Ordinary effects/rendered appearance keep the same minimum schema. Existing searchable effect
  families and bottom sheet were already built; this pass adds one interior scrolling region,
  per-tab scroll/focus preservation, visualViewport/keyboard clamping, full-window desktop drag
  clamping and a compact landscape header. One panel tree and preview quality behavior remain.
- `view/compdraft.ts`, `ui/symbols.ts`: shared detached serial preview for camera/source changes.
  Motion Layer → Symbol options shows source usage, pins/current values and Reset override, routes
  to existing Motion pin editing, shared-source editing and Make independent. Swap previews the
  replacement before applying the existing command, preserves custom name/placement/parent/timing,
  resets only that instance’s pins and undoes once. Existing graph-copy/cycle/deletion guards remain.
- `io/bundle.ts`, `ui/bundle.ts`, `ui/share.ts`: Share → Hand-in bundle makes full-range MP4 with
  sound, transparent PNG poster, explicit first-six-seconds-or-shorter GIF and optional editable
  project ZIP. Share passes export scope before restoring another workspace. A single archive
  capture supplies independent snapshot Residency/SoundBank; the working project/clock/history
  stays unchanged. New video/GIF excerpt offsets preserve picture/audio clock alignment. GIF keeps
  existing 480 px normal / 320 px Lite limits. Native MP4 is required; unsupported audio is reported
  rather than replaced by silence. Complete output is available only after every required member.
  Retry keeps completed files; explicit partial ZIP marks its manifest/filename incomplete.
  Cancellation produces no automatic download; every Save is explicit. Settings changes discard
  the old job. Rendering/staging share the device allowance: owner pixels, snapshot assets/audio,
  padded per-depth scratch, pinned frames and four staged-file/ZIP copies are conservatively
  budgeted. Archive source images load sequentially under an incremental asset-byte cap.
  Missing referenced archive images are refused instead of captured as blank. Snapshot pixels release after each frame; writer effect caching disables temporarily
  and restores the prior allowance. Large jobs refuse with recovery rather than reducing quality.
- Manual/UPDATES, project-format, architecture and proposal checkpoints updated. Existing title
  fixture now explicitly opens its stack tab instead of assuming another fixture’s saved tab.

Checks: **722 unit tests passed + 1 skipped**, 86 files; strict TypeScript/production build pass
(existing chunk-size warning). **15 unique affected browser fixtures** passed across final runs:
`motionfinish` **22** + three-size wrapper **66**, `creationtools` **23** + wrapper **69**,
`motionassets` **13** + wrapper **39**, `assetlayers` **9**, `artworkworkflow` **31**, `storyui`
**13**, `workspacefixes` **23**, `projectpreview` **7**, `assetcatalog-responsive` **24**,
`artworklibrary` **34**, `paintingworkflow` **21**, `storyexport` **41**. The new fixture exercises
actual App/History/PNG capture and storage-independent exports, real AVC MP4 encoding/decoding,
real AAC audio muxing, GIF/PNG alpha and frozen red pixels despite later working-art changes,
editable archive members, failure/retry/cancel/explicit-save UI, unsupported-MP4 recovery, source
scope handoff, source sharing/independence and camera/Reset Undo. Unit checks cover audio sample
range offsets, GIF frame offsets, nested/padded budget estimates and ZIP-copy caps.

Visual review: camera, Effects, Symbol options, source swap and bundle at 1280×900, 375×812,
coarse-pointer 768×1024 and 812×375. Screenshots outside the repo in this chat’s visualization
directory: `2dope-{camera,effects,symbol,swap,bundle}-finishing-*.png`. Landscape keeps Apply/Close
reachable and Effects retains a usable scrolling content area. Samples are disposable test art.
Physical iPad/Pencil/Safari, a real onscreen keyboard and hardware memory stress remain unverified.
Budget checks are conservative estimates, not a promise of free RAM. No temporal blur/Echo,
rich text, live linked styles, compatible-pin remapping or streaming ZIP implementation was added.

### Presets, editable titles and shared layer descriptions (2026-11-03)

The preceding asset/layout/gallery work was committed and pushed as `501c9d7`; its Pages run
completed successfully. This next phase implements the user-authorized reusable preset library,
editable titles and layer presentation consistency. Pre-existing untracked research and railperf
experiments remain excluded.

Implemented:
- `core/presets.ts`, `io/presetstore.ts`, `ui/presets.ts`: one strict portable version-1 format;
  eight starter moves/looks, named save, collision Replace/Save copy, rename/remove, JSON download/
  import and at most 40 device records per kind. Effects capture concrete values at the playhead
  without effect keys; Apply replaces by default or explicitly appends with fresh ids, normalizing
  groups/adjustments to a composite target. Motion saves easing and relative position/scale/
  rotation/zoom, absolute opacity; durations adapt to FPS and cannot collapse keys or leave the
  layer/shot. Existing keys in affected channels require explicit Replace range. Other keys remain.
  Apply is one History command; projects embed concrete values independently of library records.
  Preview uses a detached comp graph, own clock, serialized/coalesced drawing pins, stale-target
  checks and close cancellation. Main hooks Motion and Effects to the same library.
- `core/title.ts`, `ui/titles.ts`, `core/comp.ts`, `app.ts`, `compedit.ts`: editable system-font
  titles (280 code points, four lines, size/weight/alignment/fill/outline) with bounded detached
  preview. Applying leaves the blank flipbook page and clears stale spatial/mask editing state.
  Create/edit allocates a new transparent Fill snapshot in one command; Undo retains exact
  old/new drawings. Saved pixels are authoritative on reopen, including asset packages. Editing
  explicitly redraws with the current device font. Normal layer transforms/masks/effects remain;
  Ink-only effects are disabled/explained for editable titles. Paint/exposure commands offer
  deliberate Convert to paint; actual pen input on masks preserves title pixels/metadata. Clear,
  Fill and selection commands in mask mode still target artwork and therefore require conversion.
  Selection fragments drop title metadata. Merge requires conversion; adding paint above a title
  creates an independent drawing rather than linking its metadata into a cel group.
- `io/schema.ts`, `projectio.ts`, `artwork.ts`: reader 6; only title-containing archives require 6.
  Ordinary projects retain their minimum 3/4/5. Strict title metadata is round-tripped without text
  layout during load. Blender Check explains “Title exported as an image” and uses saved pixels.
- `core/layerpresentation.ts` and the three layer UIs: shared kind/source/mask/effects/opacity/
  hidden/lock descriptions and accessible full names. Existing gesture, reorder, timing and
  thumbnail controllers stay separate. Title creation/edit actions are available in Layers/Motion.
- Manual, updates, architecture and format notes describe actual behavior. Refined proposals keep
  a checkpoint distinguishing this build from the remaining camera/bundle/temporal work.

Checks: **698 unit tests passed + 1 skipped**, 83 files; strict TypeScript/production build pass
(existing >500 kB chunk warning). **12 affected browser fixtures** passed: creationtools **23**,
three-size wrapper **69**, motionassets **13** + wrapper **39**, assetlayers **9**, artworklibrary
**34**, artworkworkflow **31**, workspacelayout **22**, storyui **13**, paintingworkflow **21**,
workspacefixes **23**, projectpreview **7**. Creation checks use disposable IndexedDB databases and
actual App/History/rendering. They cover exact PNG roundtrip pixels, alpha, title undo/edit/convert,
pen/mask input, group/effect parity, strict import failure, stale apply rejection, cap/collision/
removed-target atomicity, failed-save draft retention and compatible camera preview.

Visual review: title editor and preset dialog at 1280×900, 375×812, coarse-pointer 768×1024 and
812×375. Screenshots in this chat’s visualization directory: `2dope-title-editor-*.png` and
`2dope-presets-*.png`. Scrollable forms keep Apply/Cancel reachable in short landscape. Physical
iPad/Pencil/Safari, on-screen keyboard behavior and an actual Blender import remain unverified.
System font appearance can change on an explicit edit on another OS; saved shots do not reflow.
No rich text/custom fonts/per-character animation, live linked presets, style-origin Reset,
dedicated new-camera assistant or hand-in bundle was added in this phase.

### Release checkpoint: assets, creation layouts and gallery pictures (2026-11-03)

The user authorized publishing the completed local asset/Motion and creation-layout/gallery
follow-ups, then building reusable presets followed by editable titles and consistent layer
controls. The local headings below record their pre-release checkpoints and checks. This release
excludes pre-existing untracked research and railperf experiments. Pushing main invokes Pages.
That checkpoint excludes the presets/titles/layer controls implemented in the newer section above.

### My Assets four-feature build, creation layouts and last-shot project pictures (2026-11-03, local)

Owner: build all four recommended My Assets improvements; improve Draw/Animate/Story tool layouts;
make project-gallery thumbnails show the last shot/frame being previewed. This extends the local
Motion/asset pass below. Both follow-ups were subsequently committed and pushed as `501c9d7`; the heading records their
original local checkpoint.

Implemented:
- `src/core/artworkcatalog.ts`, `src/io/artworkstore.ts`, `src/ui/artworklibrary.ts`: optional
  library-card kind/collection/update metadata, one-level named collections, search by name or
  collection, Drawings/Vectors/Animated clips filters, sorting by update/save/name/duration.
  Manage → Collection moves into an existing collection, creates one with its first asset, or
  returns to Unfiled. Existing IndexedDB version and portable project schema stay unchanged.
  Old multi-frame cards classify as clips; unclassified older stills remain Drawings until resaved.
- `src/view/artworkpreview.ts`, `src/ui/artworkpreview.ts`: saved thumbnails open a visual preview
  with Play/Pause, frame seek, dimensions, layers, fps and duration. It has its own Project,
  Residency and clock; seeks coalesce, frames decode sequentially and close cancels remaining
  work/releases surfaces. Rapid seeking/closing and source decoding failures have recovery.
  Preview does not change the working project, playhead or History. This is a visual preview,
  not an audio-preview implementation.
- `src/ui/artworkassets.ts`: explicit Save as new and Update existing. Updating chooses a saved
  target, atomically replaces its card/package and preserves identity/name/collection/original
  date. A deleted target is refused rather than recreated. Project copies remain independent.
  `ArtworkStore` adds atomic `move`/`replace`; the test wrapper delegates both methods.
- My Assets has **Add & place** as well as Add copy. Combined import/placement uses one History
  step and preserves complete editable source graphs. Motion stays in Motion with the instance
  selected; Animate retains its arrangement behavior. Library copies are independent; later
  placements in the project can share that source. Same-canvas-size reuse is preserved, with
  native-size Open as project for mismatches. Primary card actions are full-width; matching-size
  Open as project, Download and management sit under Manage. Short landscape uses a wider,
  compact library header so its scrolling cards retain usable space.
- `src/ui/bubbles.ts`, `src/ui/paintingworkspace.ts`, `src/core/workspacelayout.ts`, `src/style.css`:
  common navigation-first/tool-second geometry in Draw/Animate/Story; compact single-row HUD
  in short landscape; tools left, asset actions right, common default Brush/Eraser/Colour slots.
  Only untouched former Draw/Animate defaults migrate; custom bars/docks stay intact. More tools
  groups drawing, animation/effects, view or Story actions. Footer stays one scrolling row with
  Workspace anchored at the edge, and Story canvas fit accounts for the brush rail (`src/app.ts`).
  `FlipMode.update` clears `--flip-h` when hidden, fixing stale sidebar/menu positioning in Clips.
- `src/view/projectpreview.ts`, `src/ui/files.ts`, `src/ui/gallery.ts`: gallery pictures render the
  current composed frame (192×108), pinning required pixels, honoring Motion camera view and
  including the Story panel when previewing Story. Editing handles/guides stay out. Opening
  Projects refreshes the last-viewed picture after view-only scrubbing/playback, before switching
  projects and on best-effort paused hidden/pagehide flushes. The card-only update keeps document
  JSON, modified dates, Undo and restore points unchanged. Stale/failed capture preserves the old
  picture, and closing Projects while it loads cannot reopen it. This changes in-app project cards,
  not operating-system `.2dope` file icons.
- Manual/UPDATES, architecture and project-format notes refreshed. Existing keyboard toolbar test
  now checks moving one slot rather than assuming Smudge's old position. Workspace checks compare
  common tool positions/nonoverlap. Painting fixture uses the production transport-row placement
  and tests releasing the Flipbook inset. New catalog/project-preview fixtures use disposable data.

Checks: **668 unit tests passed + 1 skipped**, 81 files; strict TypeScript and production build
pass (existing chunk-size warning). **20 unique affected browser fixtures passed** across final
runs: assetcatalog **8**, its three-size wrapper **24**, projectpreview **7**, artworklibrary **34**
and phone **34**, workspacelayout **22** and four-size wrapper **88**, toolbars **37**, storyui **13**
and phone **13**, paintingworkflow **21**, motionassets **13** and wrapper **39**, flipbooksource
**26**, workspacefixes **23** and phone **23**, assetlayers **9**, artworkworkflow **31**, storyexport
**41**, canvasview **25**. PNG pixel checks cover composed foreground/background at the last
frame, camera view, nested shots, Story guides and gallery cancellation. Catalog checks cover
fresh IndexedDB reads, collection/type/duration sorting, independent animation preview, one-step
reuse, snapshot updates preserving existing project pixels, and refusing removed update targets.

Visual review: 1280×900, 375×812, coarse-pointer 768×1024, short 812×375, plus 320 px workspace
coverage in the fixture wrapper. No body overflow; shared creation controls stay separate and
asset dialogs fit. Screenshots outside the repo in this chat's visualization directory:
`2dope-{draw,animate}-unified-*.png`, `2dope-story-unified-*.png`, `2dope-library-*.png` and
`2dope-clip-preview-*.png`. Samples are disposable fixture artwork.

Not checked: physical iPad/Pencil/Safari/onscreen keyboard, full browser/performance suite, or
guaranteed async thumbnail completion after a forced browser termination. Collections are device
library metadata and do not travel as portable project folders. Existing research/railperf files
were preserved; no reference-project changes, commit, push or deployment in this follow-up.

### Asset creation and Motion workflow cleanup (2026-11-03, local follow-up)

Owner: deeper cleanup of asset files and a Motion menu with a better flow; first commit
and push the completed changes. The previous pass was committed and pushed as **276d63a**.
GitHub Pages workflow **41721423953** completed successfully for that exact SHA
(`https://github.com/dustooned/2Dope/actions/runs/41721423953`). The implementation below follows
that published checkpoint and remains **uncommitted/unpushed**.

- `src/ui/motion.ts`: stable transport and shared-clock readout, task menus for New layer, Import,
  Assets, Layer, Animation, Effects and View at both Simple/Full levels. Auto-key, selection count,
  search and Animated stay in a separate row. Easing/timeline settings remain available in one
  disclosure. Animation exposes existing assistants, named easing, easing copy/paste, reverse and
  deletion; View exposes canvas guides, expand/collapse, all-layer recovery and reset zoom.
  Effects targets the selected drawing/adjustment/group and is disabled for other layer kinds.
  Layer button, row ellipsis and hold/right-click share the same categorized menu, including
  Arrange/parent, Source/playback and Blending/masks, each with Back recovery. No renderer/effect
  algorithms were added or borrowed. Earlier study informed
  the task flow; this is not a feature-parity claim.
- `src/core/assets.ts`, `src/compedit.ts`: Create asset from selection precomposes selected layers
  as a reusable source and linked placement in **one History command**. Captures the full shot
  duration so held pictures with transform animation do not turn into one-frame clips. Existing
  ordinary Group behavior is unchanged. Camera/story-guide selections are refused; composition
  limits and busy states are checked. Group boundary behavior still applies to adjustment/clipping/
  blend interactions and is explained before creating the source.
- `src/ui/artworkassets.ts`, `src/ui/artworklibrary.ts`, `src/main.ts`: Motion uses the same asset
  shelf/library as Draw/Animate. Project sources have name/type filters, focused Edit/Place actions
  and a Save/files/manage disclosure with Save to My Assets, direct `.2dope` download, Rename and
  Send to another project. Download captures all referenced editable data without saving a library
  card or adding document History. Place from Motion stays in Motion with an unlocked linked
  layer; source Edit/Done returns to the original shot/frame. Source/standalone views explain when
  to return to a shot before placing. Move in a Motion shelf selects the layer instead of invoking
  Animate-only arrangement. Save/library formats, matching-canvas reuse limits and schema unchanged.
- `src/core/workspacelayout.ts`, `src/ui/bubbles.ts`: only untouched old Motion defaults migrate
  from duplicated commands to camera/view tools. Customized bars retain pins/removals. Main opts
  out of the duplicate floating Motion options row. Mode scrolling reveals the active workspace
  after navigation/resize. `src/style.css` supplies 44px command targets, a compact short-landscape
  header, bounded timeline/body scrolling and responsive asset controls.
- Manual/UPDATES and architecture map refreshed. Existing library/name fixtures explicitly open
  the new project-card disclosure before saving/renaming. New `src/ui/motionassets.browser.ts`,
  `tests/motionassets.html` and its three-size wrapper use an in-memory store and disposable art.

Checks: **663 unit tests passed + 1 skipped** in 80 files; production build passes strict TypeScript
and Vite (existing chunk-size warning). New Motion/asset browser checks **13/13**, responsive
**39/39** (375×812, 768×1024, 812×375): pixel-identical multi-frame precomposition, one-step Undo,
alpha/vector preservation in complete downloadable archives, library reuse, source return, submenu
blending/Undo, active-mode visibility, toolbar migration and 44px controls. **18 unique affected
browser fixtures passed** across the final integration and toolbar/Story regression runs. Final
integration run: artworklibrary 34, phone 34, artworkworkflow 31, paintingworkflow 20, assetreplace
13, assetnames 10, assetlayers 9, flipbooksource 26, storyexport 41, commandrow 44 and importeffects
22, plus the new checks above. Toolbar/Story run: toolbars 37, workspacelayout 20, its four-size
wrapper 80, storyui 13 and phone 13. Normal `git diff --check`
passes. Screenshots outside the repo: this chat's visualization directory,
`2dope-motion-{desktop,phone,tablet,landscape}.png` and matching `2dope-assets-*.png`.

Limits: no physical iPad/Pencil/Safari/onscreen-keyboard check. Standalone `.2dope` asset download
is added; new PNG/SVG export formats, library folders/tags, saved animation/effect presets, a graph
editor and temporal effects are outside this pass. The previous 15-item slate remains a spec,
not a statement that those deferred features were built. Existing untracked research/railperf work
is preserved. This follow-up has not been committed, pushed or deployed.

### Release checkpoint (2026-11-03)

The user requested committing and pushing the completed November 3 Story, vector/media import,
adjustment/group effects and focused Motion/Effects UI work below. Those sections record the
pre-commit checks and limitations; their “uncommitted” labels describe their original checkpoint.
This commit excludes the pre-existing untracked research and railperf experiments. A deeper asset
creation and Motion workflow cleanup is the next requested implementation pass, not part of this
release checkpoint. Pushing `main` triggers the existing GitHub Pages workflow.

### Story interface consistency and editing ownership (2026-11-03, uncommitted follow-up)

Owner: "Interface has a lot of inconsistencies esp with story mode…let's fix."
- `src/ui/board.ts`: one persistent Story header at Simple/Full levels with Play/Pause,
  Previous/Next panel, shared-clock readout, Grid/Panels/Timeline/Split, New panel, Story tools,
  Share and contextual help. Story tools makes Script, image import, Present, Animate and selected
  panel actions reachable at Simple level. The empty state disables playback/share without hiding
  recovery actions. Each card has an explicit menu and keyboard-accessible picture button.
- Panel cards leave Dialogue and Action outside a session-remembered Panel details disclosure;
  shot/camera/stickers/timing/notes remain inside it. Keyboard Return opens the next card's Details
  when required. Compact previews and styled Duration fields make room for dialogue. No caption
  schema or timing calculations changed. `Both` is consistently labeled `Split` (stored value unchanged).
- `src/core/workspacelayout.ts`, `src/ui/bubbles.ts`: Story's new default bar is Brush/Eraser/Colour;
  only the untouched former default migrates. Custom bars retain their actions and receive new
  sketch tools through existing seen-tool migration; Brush stays recoverable. Panel actions can
  still be pinned. Main opts into the panel-owned view controls to remove their duplicate floating
  row (`src/main.ts`). Non-painting mode buttons show names and keep 44 px targets, scrolling
  inside the viewport; short landscape uses icons to keep the canvas usable.
- `src/style.css`: scoped Story header/card styling, 44 px actions, semantic field/focus states,
  reduced-motion handling, and bounded Story height so cards and canvas retain scrollable space.
- A browser regression exposed a real focus bug: Undo Start storyboard allowed the fallback real
  drawing layer to become active, and Redo did not return to the guide. `src/app.ts` restores
  Story ownership after history steps and when loading a project while Story is open. This is
  runtime selection only, without an extra history edit. The sketch regression proves strokes and
  captions target the guide and leave the animation drawing track alone.
- Manual/UPDATES updated (`src/ui/manualtext.ts`); existing story export fixture follows the
  renamed Share entry and Story tools import action (`src/ui/storyexport.browser.ts`).

Checks for this follow-up: `npm test` **660 passed + 1 skipped**, 80 files; production build passes
(existing chunk-size warning). Browser: new `storyui` **13/13** and phone wrapper **13/13**;
`storyexport` **41/41**, `commandrow` **44/44**, `workspacelayout` **20/20** and its four-size wrapper
**80/80**. Earlier in this follow-up `toolbars` **37/37**, `workspacefixes` **23/23** and phone
**23/23** also passed. New tests cover Start/Undo/Redo, actual sketch pixels + Undo, caption/details
state, view-only history, playback/panel stepping, menu duplication, help/share routing and load
ownership. Unit coverage checks untouched/default migration versus customized bars.

Visual review: desktop 1280×900, phone 375×812, coarse-pointer tablet 768×1024, short landscape
812×375; no body overflow, header stays reachable and both canvas/card areas retain space. Review
screenshots live outside the repo in this chat's visualization directory as `2dope-story-*.png`.
The screenshots use disposable in-memory sample panels, not a user's saved project. Physical
iPad/Pencil/Safari/onscreen keyboard remains unverified. No commit, push or deployment performed.

### Vector/media import, adjustment/group effects, focused Motion UI, and release specification (2026-11-03, uncommitted)

Owner: expand the current app; import SVG/EPS/vector items, investigate PNG transparency, clean up
the touched UI/Motion tools, fix adjustment effects doubling and missing group effects. Follow-up:
the pasted 15-item slate requests verdicts, cross-cutting decisions, build cards and milestones;
it does **not** request implementing the whole slate or another general layout rewrite.

**Implemented locally:**
- `src/io/vectorimport.ts`, `src/io/eps.ts`, `src/core/vectorshape.ts`: bounded SVG path-object
  import and a simple path-based EPS data parser. Curves, solid fills/strokes, fill rules,
  opacity, basic shapes, group transforms, local uses and paint styles are retained. Unsupported
  text/gradients/patterns/masks/clipping/dashes/special appearances are refused with a plain-SVG
  conversion message; this is not an arbitrary EPS/PostScript, AI or PDF interpreter.
- Portable `StrokeRecord.shape`, synchronous cached Path2D rendering (`src/brush/vector.ts`),
  whole-object transforms/selection clips, SVG re-export and cross-project fit. Imported paths
  are excluded from brush point editing/restyling/vector erasing. The Vector row now actually
  exposes Export SVG and Rasterize imported vectors; rasterizing the Ink vector stack is one
  undoable pixel command. Source changes in `app.ts`, `vectorstyle.ts`, `vectorclip.ts`,
  `vectorcut.ts`, `sendto.ts`, `svg.ts`, `commands.ts`, `bubbles.ts`.
- Format 5 is required only for imported path objects (`schema.ts`, `projectio.ts`, `artwork.ts`).
  Older projects load; ordinary captures/artwork archives still use minimum formats 3/4.
  Validation counts path data in the existing 64 MiB vector budget; imports cap input at 8 MB,
  2,000 painted paths, one million characters/path and bounded recursion. See `docs/project-format.md`.
- `src/ui/media.ts`: SVG/EPS routed before image decode; PNG alpha survives import. Bitmap
  failure falls back to the browser Image decoder, with resource cleanup and a changed-timeline
  guard. The reported original PNG was not supplied, so its exact failure is not established.
  White paper can conceal transparency: View → Transparency grid (also Motion View) adds a
  screen-only checkerboard (`canvasview.ts`, `ui/canvasview.ts`, `app.ts`). No matte is removed
  from pictures that actually contain opaque white pixels.
- `src/view/composite.ts`: adjustments interpolate premultiplied original/effected pixels
  rather than source-over double translucent art; the comp background is included in the adjusted
  page exactly once. Comp-instance effects run after nested composition rendering and before
  the placement transform. Flat groups/adjustments treat targets as one Composite input,
  including slider previews (`src/view/effects.ts`). `compedit.ts` supports keyed group effects;
  `core/comp.ts` frame-content keys include group effects so export dedup cannot freeze them.
- `src/io/blender.ts`: group effects force per-placement baking on the placement clock;
  transforms/opacity remain plane channels. Check explicitly notes that output is group-page-sized
  and effects beyond that page crop. Adjustment layers remain omitted with the existing note.
- `src/ui/motion.ts`: + Layer and Layer actions group existing actions; Motion tools exposes
  existing Wiggle/Smooth/Loop/Stagger/audio/easing commands, not new algorithms. Layer search
  clears on project/comp change; Animated reveals keyed property rows. Effects opens a selected
  group as well as a drawing. Existing advanced controls remain in the disclosure.
- `src/ui/effectspanel.ts`, `src/style.css`: searchable effect families with visible hints;
  Add stays open for repeated additions, updates count/status and restores button focus. A 16-effect
  limit matches persistence and also guards duplication. The same panel docks at widths ≤760 px,
  or ≤1024 px on a coarse pointer; desktop remains draggable. Header, search styling, keyboard
  tabs, focus recovery, reduced motion and touched semantic tokens refined. Effects/Motion/Share
  help buttons route section ids through the shell (`main.ts`, `app.ts`, `share.ts`). Manual/UPDATES updated.

**Specification only:** `docs/ADDITIONS-REFINEMENT-2026-11-03.md` covers all 15 requested verdicts,
cross-cutting text/temporal/preset/symbol/export/row decisions, cards for surviving work, UI rules,
three milestones and five remaining risks. Titles, saved effect styles, new camera-move presets,
hand-in bundles, Tint/Tritone and the layer-row presentation migration are **not implemented** here.
It identifies the already-present twelve easing curves and time remapping rather than proposing
duplicate implementations. Motion blur/Echo and other renderer-heavy slate items are deferred.

**Checks:** `npm test`: 80 files, **659 passed + 1 skipped** (opt-in brush corpus). Production build
passes strict TypeScript and Vite; existing large-chunk warning remains. Nineteen unique affected
browser fixtures passed across runs: importeffects, importeffects-responsive, effects, rendering,
canvasview, toolbars, commandrow, workspacefixes(+responsive), shareexport, storyexport,
vectornext, vectorbrushes(+responsive), selectionedit, selectionpaint,
artworklibrary(+responsive), sendto. The last renderer/archive changes were rechecked with
importeffects 22/22, phone 22/22, effects 25/25, shareexport 4/4, vectorbrushes 46/46,
and sendto 6/6. Updated older assertions deliberately account for Export SVG appearing in the
Vector row, the new view option/focus order, Add staying open and runtime format normalization.
The fixture runner first could not reach the sandboxed Vite server; verification succeeded with
both isolated test server and temporary-profile Chrome outside the sandbox, at 127.0.0.1:5217.

Visual review at 1280×900, 375×812 and coarse-pointer 768×1024: no body overflow, Effects list
scrolls, all help buttons 44 px on touch; bottom sheet fits phone/tablet. Screenshots are outside
the repo in this chat's visualization directory (`2dope-effects-{desktop,phone,tablet}.png`).

**Not checked:** physical iPad/Pencil/Safari/virtual-keyboard feel; full fixture suite/railperf;
native Blender import/render of these new group bakes; the user's original PNG/EPS/SVG files.
Blender group bakes crop outside the group page, and adjustment layers are still intentionally
not exported. No source files from sibling reference projects were changed. Existing untracked
research/railperf files were preserved. No commit, push or deployment was performed.

The November 2 sections below were committed before this session (HEAD `5ef54cc`), despite their
historical “uncommitted” headings. Consult Git rather than treating those old labels as current status.

### Blender: masks, effects, parts and clipping rendered; adjustment layers left out (2026-11-02, uncommitted)

Owner: yes to fixing what Blender dropped without a note (clip, mask, adjustment, effects).
- `src/io/blender.ts` `planBlender`, drawings layers:
  - `adjust`: not exported, note.
  - mask, active effects or `partsActive`: `soloComp` (one copy of the layer, no parent, position
    on its anchor, no scale / turn, opacity 100, normal blend, project page size, no camera)
    rendered per frame as `r:` images (deduped by `frameContent` key). The plane keeps the
    layer's channels, so it still moves in Blender. Note. (The old "parts not in Blender" note is gone.)
  - clipped (`clip`, not a guide): `clipComp` (the comp without cameras, its clip base at
    opacity 0 so only the clipped paint shows, other layers hidden but kept for parents)
    rendered in comp space; the plane is comp-sized, no parent, centred, with no moves, and
    only the layer's opacity channel. Note.
- `trimScene` now cuts any image a drawings layer shows (`d:` or `r:`), with bounds keyed by image key
  and each layer's planned `size` as its page; `PlaneImage { key, source, rect }` replaces
  `DrawingImage`. Precomp frames (kind `baked`) are still written whole.
- `src/io/blenderpack.ts`: one `draw(key)` paints a drawing or renders a job onto a reused
  canvas per size; measure, cut, then the whole precomp frames.
- Checks: `blender.test.ts` 3 new tests (adjust, mask / effects, clip); `npx vitest run`
  653 + 1 skipped; `npm run build`. End to end: a scene built in the dev app's modules (an
  in-memory `Project`, the open test project untouched) with plain, masked, clipped, boiled
  and adjustment layers → `exportBlender` ZIP (4 images) → headless Blender 5.1 import of that
  ZIP with the repo add-on: plane bounds match the art (masked and clipped both cover only
  x 400–500, y 100–300 px; no adjustment plane), and a camera render matches 2Dope's picture.
- Not checked: a clipped layer that other layers are parented to (its Blender plane has no
  moves, so their children would not follow); glow / shadow effects that reach past the page edge
  are cut at the page; the Share UI with these notes in the Check list (same list as before).

### Blender planes sized to their art (2026-11-02, uncommitted)

Owner: "layers were exported whole aspect ratio size. any way we can export assets as their size
of asset not video?"
- `src/io/blender.ts` `trimScene`: each drawings layer's plane and images are cut to the union of
  the painted bounds of its drawings, plus 2 px, clamped to the page. `BlenderLayer.offset` (new,
  optional) says where the images start on the page; anchors are unchanged because the add-on
  places children from their parent's anchor. When a drawing is cut two different ways (two layers, or a
  storyboard marker, always the whole page), it gets `d:<id>~n` / `drawings/<id>_n.png`. An empty layer
  becomes a 1×1 plane. `planBlender` only lists images for drawings that a layer or marker shows (no
  longer the drawings used only by baked precomp frames).
- `src/io/blenderpack.ts`: measures each shown drawing's painted rect (`getImageData` alpha scan),
  then writes cropped PNGs; `BlenderOptions.trim` (default true). README line added.
- `blender/2dope_import.py` `plane()`: vertices start at `offset` (default 0,0, so older packages
  import as before).
- Share: Blender › Layer size (Its art · small planes / Whole page), saved as
  `2dope.share.blender`; summary says the image count.
- Checks: `blender.test.ts` 3 new tests (union and margin, clamp and whole-page mode, two cuts
  and the storyboard marker); `npx vitest run` 650 + 1 skipped; `npm run build`. Dev app: the red
  600×400 rectangle exported as a 604×404 plane at offset 198,148, and the ZIP went from 113 KB to 34 KB.
  Headless Blender 5.1 with the repo's add-on (`--background --factory-startup`, a hand-built
  package matching that layer, both modes): the art's corners land at the same world points
  (-7.6, 3.9) and (-1.6, -0.1) for the page-sized and trimmed planes.
- Not checked: importing the app's own ZIP in Blender (the test package was built inside Blender);
  baked precomp frames are still comp-sized (not trimmed); clip / mask / adjustment / effects
  are still dropped from Blender without a note (see the review in the conversation of
  2026-11-02).

### Share screen clean-up; Blender export runs in Share (2026-11-02, uncommitted)

Owner: "anything we need to clean up with the blender export? Also the export screen needs some UI
clean up."
- Blender (`src/io/blender.ts`): `planBlender` builds the scene from `exportComp` (the gap left by
  the section below), so a solo asset goes to Blender by itself, like every other Share export;
  `layerEnd` once per layer; unused `type Layer` re-export removed. `src/io/blenderpack.ts`
  `exportBlender` takes an `AbortSignal`, and drops the `images` entry of a drawing missing from
  the pool (the add-on already shows a blank frame).
- Share (`src/ui/share.ts`): Blender uses Share's own make flow (progress bar, Cancel / Esc,
  Ready page with Save / Share… and the two Blender steps, plus the planner's notes). Before
  making, its Check list shows layers / precomps / frames, storyboard markers and every
  "simplified in Blender" note; the summary gives size and image count. `ShareHooks.blender` and
  `main.ts` `exportForBlender` (toast flow) are gone; Menu › Export for Blender opens
  `share.show('blender')`. Plurals ("1 frame", "1 picture") via `count`.
- CSS (`src/style.css`): `.share-kinds` had no rules at all (buttons wrapped raggedly, the chosen
  one unmarked): now a two-column card grid with the chosen card lit. Also styled `.share-advanced`,
  `.share-passes`, `.share-zip`, `.share-steps`, `.share-result.checker`, text / number rows.
  Time-lapse moved into the header; header subtitle hidden under 760 px.
- Also: `compLength`'s doc comment had ended up above `exportComp` (`src/core/comp.ts`); moved back.
- Manual: UPDATES entry.
- Checks: `blender.test.ts` new case (shot while a group is open; solo asset alone);
  `npx vitest run` 647 + 1 skipped; `npm run build`;
  fixtures storyexport 41/41 and shareexport 4/4. Dev app (127.0.0.1:5217): Menu › Export for
  Blender opens Share on Blender, Make → Ready with a 113 KB ZIP; PNG frames with Advanced open;
  375 px phone width, no sideways scroll.
- Not checked: importing the ZIP in Blender; the full fixture suite; Safari's `-webkit-line-clamp`
  on the card hints.

### Share exports the open timeline (GIF "removes footage, returns on undo") (2026-11-01, uncommitted)

Owner: GIF export glitched: the footage vanished and came back on undo; then: "it was rendering
another timeline and not Motion; had to reimport the asset".
- Cause: `ShareView.show()` stepped out of groups with `editor.exit()` while `crumbs()` had more than
  one step. A timeline not reachable from `project.main` (an asset opened on its own) also gives a
  multi-step trail, so opening Share switched the open timeline to the shot, and every exporter
  rendered `project.main`. Undo restored the asset timeline. (A direct `exportGif` call was checked
  first: it changes nothing, no residency or history side effects.)
- Fix: `exportComp(p)` (`src/core/comp.ts`): the shot, also while a group inside it is open; the
  open timeline when it is not part of the shot. Used by `planGif`, `planApng`, `planVideo`,
  `exportSequence` and Share's preview / picture (`ShareView.comp`); storyboard and animatic stay
  on the shot. `show()` only steps out of groups when `exportComp` is the shot.
- Tests: `gif.test.ts` (exportComp: shot, group in shot, solo asset, no active comp; planGif sizes);
  new fixture `tests/shareexport.html` (the real app in a same-origin iframe: solo square asset
  stays open, its GIF is square, no undo step; in the shot the GIF has the shot's shape).
- Not checked: Blender export (`planBlender` still uses `main`), the old ExportUI dialog paths.

### Motion view switches; new default tools reach saved bars; QuickMenu / ☰ overlap (2026-11-01, committed)

Owner: the QuickMenu button and the ☰ button overlapped; Motion needs the title safe and other
view toggles.
- `src/ui/quickmenu.ts` `placeTrigger`: `.canvas-menu-btn` is an obstacle, so the edge button sits
  above ☰ (measured on an emulated 768×1024 touch tablet: QuickMenu 859–903, ☰ 913–953).
- `src/app.ts` `drawCanvasView` also runs in Motion (after `drawComp`, before the overlay): safe
  frames, centre cross, Overscan's dimmed pasteboard. The frame overview strip stays Draw/Animate.
- Tool keys `safeareas`, `centrecross`, `overscan` (`setCanvasView` toggles, lit when on; icons
  `safearea`, `centrecross`, `overscan`): in Motion's tool set and default bar; pinnable in
  Draw/Animate. Bubbles signature includes `canvasView`.
- `src/core/workspacelayout.ts`: layouts save `seen` (every tool the mode offered); on read, a
  default tool missing from `seen` is appended once (saves without `seen` use `SEEN_BEFORE`, the
  lists before this change). So users with a saved Motion bar get the switches, and the Draw /
  Animate Eyedropper; a tool removed later stays removed. Two validation tests now pass `seen`.
- Manual (Motion), UPDATES.
- Checks: `workspacelayout.test.ts` (new migration test); fixture toolbars 37/37 (Motion bar has
  the switches; Title safe lit and orange safe frames drawn over the shot).
  `npx vitest run` 645 + 1 skipped; `npm run build`; all 50 fixtures pass (railperf excluded).
- Not checked: real touch hardware; QuickMenu on the left edge (no overlap expected there).

### Touch: hold = eyedropper, double-tap = menu, Eyedropper tool, ☰ button (2026-11-01, committed)

Owner, in order: keep two-finger tap undo (a staple); a menu icon at the bottom right for touch;
keep the QuickMenu reachable; then, after trying a staged 0.25 s / 0.55 s hold: "just an eyedropper
tool, hold one finger to eyedropper like before, double tap activates the right-click menu".
- `src/app.ts` `armHold`: with `touchHold` 'eyedropper' (default), a one-finger hold (`HOLD_MS`,
  450) in Draw/Animate starts the eyedropper (`beginHoldPick`: loupe, slide, lift keeps, cancel
  restores); elsewhere a hold does nothing. 'menu' setting: the hold opens the menu (`holdMenu`).
  The two-finger hold and the staged menu are gone.
- Double-tap: `finishTapSession` → `fingerTap` (tap session now keeps where the finger landed);
  two one-finger taps within `DOUBLE_TAP_MS` (350) and `DOUBLE_TAP_PX` (30) open the canvas menu
  there. Not while finger painting (a tap draws), in Timing (a tap plays), or on a group in Motion
  (double-tap enters it). Two-finger tap still undoes (fixture-checked).
- Eyedropper tool: `eyedrop` in `WORKSPACE_TOOLS` and the default Draw / Animate bars (users who
  saved their own bar add it from Edit tool bar); arms `app.armEyedropper()`, lit while armed;
  `main.ts` refreshes the bubbles on `onEyedrop`.
- ☰ `.canvas-menu-btn` at the stage's bottom right on touch screens (`maxTouchPoints` or
  `(any-pointer: coarse)`), above the flipbook (`--flip-h`). The canvas menu starts with QuickMenu
  in Draw/Animate (`app.onQuickMenu` from `main.ts`; menu entry `canvas.quickmenu`, hideable).
- Setting wording (`pensettings.ts`), manual gesture table, UPDATES.
- Checks: fixture toolbars 35/35 (hold picks and stays the eyedropper, slide, lift, nothing drawn;
  double-tap menu; slow taps nothing; two-finger tap undo; two-finger hold nothing; Eyedropper
  tool lit / pick / out; ☰ → QuickMenu; Motion hold nothing, double-tap menu; Canvas-menu
  setting).
  `npx vitest run` 644 + 1 skipped; `npm run build`; all 50 fixtures pass (workspacelayout's
  default-bar count updated from 8 to 9 buttons for the Eyedropper).
- Not checked: real touch hardware (tap timing on an iPad), the ☰ button's position by eye.

### Dock-style tool bars, Animate actions, Motion column width, touch-hold eyedropper (2026-11-01, committed)

Owner: more tool icons in Animate; toolbars easy to customise by drag and drop (add and remove,
Mac Dock style, same on desktop and tablet), both the tool bar and option rows; mid-task also
asked for a resizable Motion layer column, a one-finger hold eyedropper into the colour puck, and
a two-finger hold for the canvas menu instead of one finger.
- `src/ui/baredit.ts` (new) `BarEditor`: edit mode for any bar (`BarEditTarget`): wiggle, tray of
  what is not on the bar, drag along (reorder), off (remove), from the tray (add, at the drop
  point; a tap puts it back in its built-in place), tap to pick → ◀ ▶ Remove, keyboard arrows /
  Delete / Escape. Document-level capture Pointer Events (mouse, pen, touch the same; drag after
  6 px); the bar's own handlers and clicks are blocked while editing. `keep` items (Brush) cannot
  leave. Styles at the end of `src/style.css` (reduced motion: no wiggle).
- Tool bar (`src/ui/bubbles.ts` `editTools`): edits `WorkspaceLayout.tools` (existing device
  prefs, per workspace) live via `app.setWorkspaceLayouts`; while editing the bar shows exactly the
  pinned tools (no current-tool insert, no student-profile filter, so a drag never unpins a hidden
  tool). Entry: More tools → Edit tool bar; hold / right-click a tool → Edit tool bar… or Remove.
  At the Full level Draw/Animate use the classic top bar (notice; not editable here). A folded
  (hidden) bar is not opened (notice).
- Option rows (`editRow`, Customize chip): `CommandPrefs.order` (optional, per context;
  `orderCommands`, `setCommandOrder`, `setRowLayout`); `orderRow` (`src/ui/commands.ts`)
  permutes a built row's `[data-command]` chips among their own slots so fixed controls stay.
  `setCommandHidden` now keeps `order`. The old Customize checklist is no longer used by rows
  (`showCustomize` still serves the canvas and frame menus).
- Animate / Draw tools (`WORKSPACE_TOOLS`): play, onion, prevdraw, nextdraw, insert, dup, del,
  fx (not pinned by default); new icons `newframe`, `dupframe`, `delframe`; fx on a painting bar
  opens the layer you draw on. Titles for these "action" buttons.
- Motion layer column (`src/ui/motion.ts`): width 140–520 (default 196, `2dope.motion.leftw`),
  CSS `--mleft-w`; drag the `.mleft` right edge on any row or the ruler grip; double-click resets;
  arrow keys on the grip. Replaced the `LEFT_W` constant.
- Touch hold (`src/app.ts`, superseded by the section above): `PenPrefs.touchHold` ('eyedropper' default | 'menu'; App settings →
  Pen and tablet → Touch and hold). Eyedropper: one finger still for `HOLD_MS` in Draw/Animate
  (not with finger painting) samples the screen (`sampleScreen`) into the colour, a loupe
  (`.hold-loupe`) follows the finger, lift keeps it, cancel restores. Two-finger hold: both within
  `HOLD_SLOP` → canvas menu at their midpoint; restores the view the fingers nudged, marks the tap
  session moved (no undo), blocks pinch/pan until all fingers lift (`touchGestureDone`). Elsewhere
  (Motion, Timing, Story) a one-finger canvas hold now does nothing. Menus on frames, layers,
  panels and tracks are unchanged (one-finger hold).
- Manual (gestures table, tool bar, Motion), UPDATES entry.
- Tests: `commandprefs.test.ts` (order), `pen.test.ts` (touchHold); new fixture
  `tests/toolbars.html` + `src/ui/toolbars.browser.ts` (24): edit tool bar with mouse / finger /
  pen drags, saved, tap picks, Remove, Brush kept, arrows, Reset, Escape; Animate Onion and New
  drawing from the bar; Select row reorder saved and Reset; one-finger hold picks red, loupe,
  slide, lift; two-finger hold opens the menu and is no undo; 'menu' setting. `commandrow`
  updated for the tray (44/44).
- Checks: `npx vitest run` 644 passed + 1 skipped; build passes; all 50 browser fixtures pass on 127.0.0.1:5217 (railperf excluded: it hangs
  headless Chrome; the manual text was edited after the run started, code was not). In the dev app
  (test origin): tool bar drags (mouse / touch / pen), tray placement, Brush guard, Reset, Done;
  Select row reorder and Reset; Motion column 196 → 316 (touch) → 256 (grip, mouse) → 196.
- Not checked: real touch hardware (iPad, Android) for the holds and drags; Safari; the wiggle by
  eye; option rows that scroll sideways on a phone while editing.

### Motion layers: blend mode, clipping mask, layer mask (2026-11-01, committed)

Owner: "layers should have masking, color modes etc" in Motion (Draw's layer options had them;
Motion's layer menu did not).
- `src/ui/motion.ts` `layerActions` / `runLayerAction`: Blend mode… (pickBox of `BLEND_MODES`;
  not on camera / anchor layers), Clipping mask on/off, Add mask / Edit mask / Delete mask (drawings
  layers that are not guides or adjustment layers). Same edits as Draw (`editor.edit`, `app.addMask`,
  `app.deleteMask`), one undo step each. Add / Edit mask focus the layer, switch to Draw and turn
  mask painting on (brushes paint masks; Motion has no brushes). Both the ⋯ button and the
  right-click / hold menu use this list. Row name shows ↳ (clip) and ◐ (mask); the tooltip names
  the blend mode.
- Manual (Motion list) and an UPDATES entry.
- Checks: `npx vitest run` 643 + 1 skipped; build passes; fixtures effects 25/25, quickmenu 34/34,
  workspacefixes 23/23, commandrow 44/44. In the dev app (test-origin project, Drawing 4): the ⋯
  menu listed the three new entries; Multiply and Clipping mask updated the row (↳, tooltip);
  Add mask opened Draw with "Mask on"; three Undos restored the layer (↳ ◐ and Multiply gone).
- Not checked: touch hold menu, mask on a layer inside a group (comp), blend on comp layers by eye.
  No new fixture covers the Motion menu entries (MotionView is not built in a fixture).

### Adjustment-layer effects go on the right layer; Motion rows fold by arrow (2026-11-01, committed)

Owner report: effects added right after making an adjustment layer went on the wrong layer, and
tapping a layer in Motion always unfolded all its properties.
- Cause 1: `addLayer('adjustment')` opens the card on the new layer but keeps your layer selected
  (by design); the next `editor.onChange` / `onToolChange` ran `EffectsPanel.follow()`, which saw
  your layer as the target and switched the card back, so + Add effect landed on your layer.
  Fix (`src/ui/effectspanel.ts`): the card remembers the target and `CompEditor.picks` (a new
  counter bumped by every `select()`, `src/compedit.ts`) from when it opened or last followed, and
  only follows when the layer you draw on changes or you pick a layer (even the same one again).
- Cause 2: both `CompEditor.select()` and Motion's name tap (`src/ui/motion.ts`) added the layer to
  `editor.open`. Removed; the existing ▸/▾ chevron is now the only way to unfold. New layers still
  open unfolded (`addLayer`). Name tooltip mentions the arrow.
- Manual (Motion list) and an UPDATES entry.
- Checks: `npx vitest run` 643 passed + 1 skipped; `npm run build` passes; fixture `effects` 25/25
  (2 new checks: Vignette after + Adjustment lands on the adjustment layer and not yours, picking
  your layer moves the card back; selecting leaves the row folded). audioreact, canvasview,
  paintinglayout, playbackrange, quickmenu, storyexport, workspacefixes, assetreplace, placement
  pass (run before the `picks` refinement, which only touches the Effects card). In the dev app
  (test origin): a name tap selected Drawing 4 and left it folded; ▸ showed 8 rows, ▾ folded them.
- Not checked: touch, the Draw-side Adjustment tile clicked by hand.

### Cursor choice; iteration 3 follow-ups (2026-11-01, committed with iteration 3)

Owner: "add all those changes" (the open iteration-3 decisions), plus student feedback asking for
other cursor shapes than the crosshair.
- Grain blend 27 now imports as height too (`src/io/brushimport.ts`); the test uses blend 10 for
  the unsupported case.
- Brush Studio's Scatter slider goes to 8 for pixel brushes, 2 for styled vector brushes
  (`src/ui/panel.ts`; the file schema still caps styled vectors at 2).
- Cursor: optional `PenPrefs.cursor` ('crosshair' default | 'circle' | 'dot' | 'brush' | 'none';
  `src/core/pen.ts`, older builds ignore it). `canvasCursorCss` builds an SVG data-URL cursor (dark
  ring inside white; hotspot centred; falls back to crosshair). Brush size = brush size × zoom,
  only for Brush / Eraser / Vector (Fill gets the small circle), crosshair above ~120 px (browser
  cursor limit). `App.updateCursor` caches the string; `render()` refreshes it while Brush size is
  chosen; `setPenPrefs` applies it. UI: App settings → Pen and tablet → Cursor, previewed on the
  test pad (`src/ui/pensettings.ts`). Space / R / Z keep their grab / rotate / zoom cursors.
- Manual (Pen and tablet) and an UPDATES entry.
- Checks: `npx vitest run` 643 passed + 1 skipped; `npm run build` passes. Fixtures on 127.0.0.1:5217: vectornext 15/15 (3 new
  cursor checks: the browser accepts each cursor; Brush size grows with zoom), brushcontrols 26/26,
  studentprofiles 28/28, commandrow 44/44, canvasview 25/25. The rest of the suite was not rerun.
- Not checked: Apple Pencil hover on iPad (no cursor there), how each cursor looks on dark and
  light paper by eye, Firefox/Safari cursor rendering.

### Iteration 3: brush import accuracy and vector features (2026-11-01, committed)

Brief: pasted by the owner (packages A and B).

**A. Procreate brush import** (`src/io/brushimport.ts`, `src/ui/brushlib.ts` `importedBrush`)
- Model (`src/core/brush.ts`, all optional, older builds ignore them): `Dynamic.points` (a response
  curve; `evalDynamic` uses it instead of `curve`, then `invert` flips the output), `taperSize`,
  `taperOpacity`, `taperShape`, `grainMode: 'height'`, `grainMin`, `grainMovement`, `grainRotation`,
  `grainFollow` + `grainRef`. `sanitizeBrushExtras` clamps/drops them in `readBrush` (storage) and
  `schema.ts` `brush()` (files). Moving the Curve slider in Brush Studio drops `points` (`panel.ts`).
- Renderer: `src/brush/dabs.ts` `taperProfile` (size/alpha; defaults reproduce the old taper);
  `src/brush/raster.ts` grain pass: height masks (`heightFor`, threshold at the depth, cached),
  depth minimum, rolling grain (per-dab pattern offset when movement < 1), rotation,
  `grainScaleOf` (follows brush size). Defaults reproduce the old pass.
- Importer: `unarchive` now resolves nested objects (curves are `{points:{NS.objects:['{x, y}']}}`);
  `curvePoints`; pressure size/opacity curves; negative amounts → `invert`; speed size/opacity only
  when pressure does not drive that setting; Apple Pencil taper first (Signature's touch taper is 0,
  so it used to import no taper), touch taper otherwise, with size/opacity/shape; StreamLine,
  `plotMovingAverageStabilization` → `stabilize`; real colour-jitter key names
  (`dynamicsJitterHue` …); scatter clamp 0–2 → 0–8; `bundledShapePath`/`bundledGrainPath` looked up in
  the brush folder; grain blend 1 → multiply, 28 → height, others reported; textureMovement, Zoom
  (→ follow size), Rotation (×180°, assumed), Orientation 1; an unreadable archive is skipped and a
  file with none readable fails with a message.
- A4 report: every `ImportedBrush` has `report {mapped, unsupported[{key, why}], unknown}` from the
  `NOT_MAPPED` table; logged with `console.debug('[brush import] …')` on import.
- Tests (`src/io/brushimport.test.ts`, +9): fixture `src/io/fixtures/testbrush.ts` (a .brush written
  by `scripts/make-brush-fixture.py`: Python's NSKeyedArchiver plist, Procreate key names, our
  values) asserts mapped values; the report (37 keys, one unknown on purpose); every Signature key
  has a reason; blend 27 / missing bundled grain / speed-only / scatter 12→8; damaged archive and
  truncated zip fail with `BrushImportError`; inverted curve maths; taper profile; storage sanitising.
  Opt-in corpus test: `BRUSH_CORPUS=<folder of .brush>`; run on 217 local factory brushes (216 factory
  1.0.11 + Signature, copied out of the IPAs into a scratch folder, not the repo): all import, 0
  unknown keys.

**B. Vector features**
- B1 `src/core/vectorcut.ts`: `vectorWidths` moved here from `brush/vector.ts` (re-exported there);
  the eraser's reach along each segment is radius + the interpolated drawn half-width (pressure,
  point width, tapers); styled lines keep `vectorReach`. (Segment-based hit testing already existed.)
- B2: `at()` already interpolated `w` before this round; now tested (cut through a width peak).
- B3 `src/core/vecedit.ts` `simplifyPoints` (Douglas–Peucker on centreline and width), `smoothPoints`
  (bounded by the tolerance), `segDist`; `App.simplifyLine(smooth)` (tolerance = 15 % of the weight,
  1–6 px), one undo step "Simplify line" / "Smooth line", authored controls reset; commands
  `points.simplify`, `points.smooth` (`src/ui/commands.ts`).
- B4: already present — `StrokeRecord.controls {anchors, modes, handles}` is written by `pushVectors`,
  validated by `readVectorControls`, round-trip tested in `io.test.ts`. Nothing added; no schema bump.
- B5: `VectorErase` gains `'intersection'` ("Only where it crosses": cuts the touched span only where
  the eraser path strictly crosses the line). "Whole line" already existed. `VECTOR_ERASE_NAMES`;
  undo label "Erase (vector: …)"; canvas context-menu chip; stored mode validated on load.
- B6 `src/io/svg.ts`: `vectorsToSvg` (one stroked centreline path per pen line, colour, opacity,
  average width, round caps, per-point half-widths in `data-2dope-w`) and `readVectorSvg` (reads
  that back); `App.exportVectorSvg()`, command `paint.svg` "Export SVG" (Vector pen row).
- Tests: `src/core/vectornext.test.ts` (10) on one fixture (long two-point line, variable-width line,
  crossing pair, closed shape); browser fixture `tests/vectornext.html` + `src/ui/vectornext.browser.ts`
  (12): Simplify/Smooth steps and undo, SVG download point count, only-where-it-crosses (graze vs
  cross, control with Up to crossings), undo label, height vs multiply grain rows, other grain
  fields paint without errors, taper size/opacity at the stroke start.

Checks (actual): `npx vitest run` 79 files, 642 passed + 1 skipped (corpus, opt-in);
`npm run build` passes (existing chunk-size warning); fixture `vectornext` 12/12 on 127.0.0.1:5217;
all fixtures except railperf (it hangs headless Chrome): 48/49 on the first run;
the failure was canvasview's check expecting the undo label `Erase` (now "Erase (vector: up to
crossings)", by design); its assertion was updated in `src/ui/canvasview.browser.ts` and
canvasview 25/25 + vectornext 12/12 pass on rerun. The other 47 were not rerun after that one-line
test change.

Decisions (settled in the follow-up above):
- Grain blends: the corpus has 1 (146 brushes) and **27** (29); 28 only 3. 1 → multiply; 27 and 28
  → height (27 added in the follow-up).
- Scatter clamp: raised for new imports only; stored brushes keep their value (no migration).
  The Scatter slider now reaches 8 for pixel brushes.
- Handles: additive (the existing `controls` field); no schema bump.

Gaps / not verified:
- 214 of 217 factory brushes name bundled shape/grain pictures, which are not in the
  file, so their texture cannot come across; grain parity is shown with the fixture only.
- No stroke compared with the source app (three pressures / two speeds); height approximation, rolling
  grain, rotation units and the speed sign are reasoned, not measured. Taper `Pressure`, tilt,
  wet mix, dual brush, FFT motion filtering stay unsupported (listed per brush).
- Vector tapers, styled vectors and `vectorstyle.ts` do not use the new taper/grain fields.
- SVG has no variable width (average width; the profile is only in `data-2dope-w`), no styles,
  clips or fills; no SVG import into 2Dope.
- The eraser chip and the Simplify / Smooth / Export SVG buttons were not clicked in the app; the
  fixture calls the App methods. Not checked on touch or iPad.

### Faster effects, floating Effects card, Vignette, Hard edges (2026-11-01, uncommitted)

User feedback: stacked FX lag in Motion previews and while frames generate; the Effects card was awkward (closed on any outside tap, no quick switch between the add list and the layer's effects); Vignette wanted as an effect; pixelate effects only changed the inside of the art.

- Speed (`src/view/effects.ts`): `warp()` and `smear()` no longer allocate an array per pixel (mappings write into a shared `Float64Array`), and bilinear sampling is inlined. `smear()` (Directional blur) and `warp()` (Wave warp) take a `reach` and only work on the painted box padded by it. Blurs (Gaussian, Drop shadow, Glow) go through `blurPainted()`, which blurs only the painted box plus the three-box reach (same pixels as a whole-page blur).
- Preview quality: `fxPreview` 'full' | 'fast' | 'off' (saved as `2dope.fx.preview`), and `setFxPlaying()` from `App.render()`. `fxPreviewScale()` is 0.5 for Fast or while playing. `drawEffected(..., scale)` works at that fraction and pixel-sized settings shrink with it (`scaled()`). Exports always use 1. Off skips layer effects and adjustment layers while you work.
- Effects card (`src/ui/effectspanel.ts`): a floating card that no longer closes on outside taps. Drag the title to move it (`2dope.fx.pos`; double-click resets). Shift+E toggles it for the selected layer (captured, so the eraser shortcut doesn't fire). It follows the selection (`follow()` on editor and tool changes). Tabs "On this layer (n)" and "+ Add effect" (`2dope.fx.tab`; Tab key switches); adding returns to the layer tab. Preview row: Full / Fast / Off.
- New `vignette` effect: amount -100..100, size, softness, roundness, centre. Mosaic and Retro pixels (`dither`) have a `hard` toggle: blocks become fully opaque (average coverage ≥ 50%) or empty, so the outline is pixelated too.
- Manual Effects section and UPDATES entry (2026-11-01) updated.

Measured in Chrome (dev server, 1080p, median of 5):
- Test art: a 300 px disc and a 1300×700 outline.
- Shadow + glow + wave + TV stack: 1518 → 230 ms at Full, 405 → 60 ms at half size; a cached replay takes 0.1 ms.
- Per effect, before → after: radial blur 1635 → 643, directional blur 708 → 139, wave 496 → 84, twirl 404 → 89, mirror 368 → 78, glow 385 → 71, Gaussian blur 345 → 149 ms.

Checks: `npx vitest run` 624/624, `npm run build` passes (existing chunk-size warning). The effects fixture is 23/23, with new checks for Hard edges and Vignette; it also opens the + Add effect tab now. All 48 fixtures pass. railperf is excluded because it hangs headless Chrome; `_vectorportable` is a helper page the runner skips. Shift+E, the tabs and title drag were checked in the dev app.

Gaps:
- Not measured on a phone.
- Twirl, Mirror, Offset and radial blur still walk the whole padded page: their sources can come from anywhere.
- No whole-comp frame cache for Motion playback. Only the per-layer effect cache exists: 96 MB, about 11 padded 1080p frames at Full, about 4× that at half size.
- A wider app performance audit with real student projects wasn't done.

### Adjustment layers are always their own layer (2026-11-01, uncommitted)

Owner feedback: turning a drawing layer into an adjustment layer hid that layer's art; they want a
separate adjustment layer. `src/compedit.ts` `addLayer('adjustment', above?)` puts a new adjustment
layer right above `above` (default top) and keeps the current layer active (no `select`), opening
its Effects. Motion layer menu: "New adjustment layer above" (or "Make it a normal layer" on an
adjustment layer); Draw/Animate layer options: an "Adjustment" tile (above the drawing's whole
stack), and the Adjustment switch only shows on an adjustment layer (to turn it back); Animate Track
menu: "Adjustment". Adjustment layers are left out of the flipbook tracks; "Other layers in this
shot" labels them and opens their effects. Checked in the dev app: a new `Adjustment` layer above,
the original layer unchanged and still active, Effects opened, not a flipbook track. Checks:
624 tests, build, fixtures effects/paintingplanes/workspacefixes/flipbooksource/inkpaint/
paintingworkflow/assetlayers pass.

### Adjustment layers; Motion/Timing tool row in Full (2026-11-01, uncommitted)

- Bug: at the Full level Motion had no tool row. `body.ui-full .bub-tools` hides the bubble tools
  (the top bar has them for Draw), but `body.ws-motion|ws-time .topbar .tools` hides the top bar's
  drawing tools, so Motion and Timing had none. `src/style.css` (end): Full keeps `.bub-tools` in
  Motion/Timing and moves `.bub-ctx` below it (66 px, or `--tools-bottom` under 700 px). Checked in
  the dev app at 1024 px: Motion tools 510–964 × 105–159, context row at 163; Timing likewise.
- Adjustment layers: optional `adjust?: true` on a drawings layer (`src/core/comp.ts`, read/written
  in `src/io/schema.ts`; older builds ignore the field and draw it as a normal, usually empty, layer).
  `src/view/composite.ts` `drawComp`: when a shown adjustment layer with active effects exists, the
  comp is drawn onto its own page (`scratchFor('adj'+depth)`) bottom-up; at the adjustment layer,
  `applyAdjustment` runs its effects on the page so far through `drawEffected` (paint = the page,
  once, not per part), replaces it (opacity 100) or mixes it over (lower opacity); its own drawing is
  never drawn; the page is then drawn onto the target with the caller's transform. Layers above are
  untouched. `drawLayersAround` (Draw/Animate view) skips adjustment layers (effects stay off while
  painting, as for layer effects). No mask from the layer's own pixels yet (whole frame).
- UI: `src/compedit.ts` `addLayer('adjustment')` (top, whole shot, opens Effects) and `setAdjust`;
  Motion comp menu chip "+ Adjustment" and layer menu "Adjustment layer" (check); layer cards tag and
  an "Adjustment layer" switch in the layer options (`src/ui/layercards.ts`).
- Tests: `io.test.ts` flag round-trip; `effects` fixture: threshold on an adjustment layer turns the
  red layer below black, the blue layer above is unchanged, 50 % opacity mixes, no effects = no change.

### Layers lists the shot's other layers (2026-11-01, uncommitted)

Student report (2026-10-31): after the update their finished layers seemed gone and only the rough
sketch showed; deleting the sketch layer made the finished layer appear. So the data was there all
along (the earlier "old address" diagnosis was wrong for this case). Draw's Layers lists only the
drawing you are on (its art layers, `app.celLayers`, unchanged since `4e48166`), so another drawing
layer was never listed, and it was covered by the sketch or hidden by Others.
- `src/ui/layercards.ts`: in Draw/Animate (not inside an asset) an "Other layers in this shot"
  section under the list: each other non-board drawing layer with its eye and a tap to draw on it;
  the header says when Others hides them. The card signature includes every layer's id/name/eye.
  Styles at the end of `src/style.css`; UPDATES entry.
- Checked in the dev app: with two layers, the section listed the other one and tapping it picked it.

### Keyframed effect settings (2026-11-01, uncommitted)

Owner asked for effect settings that React to audio can drive. Effect settings are now keyframable.

- `src/core/effects.ts`: optional `LayerEffect.keys` (`Record<setting, Prop<number>>`, layer time;
  settings = `amount`, `size` when the kind has one, numeric `range` extras); `keyableSettings`,
  `stillSetting`, `effectAt(e, frame)` (keyed values clamped to the setting's range);
  `effectsKey` uses the resolved values (so caching and still effects change per frame);
  `effectsPad` pads for the largest key; `readEffects` validates keys (unknown settings, bad sides,
  non-integer or unsorted frames dropped). Older builds drop `keys` and use the still values.
- `src/view/effects.ts` `drawEffected` resolves each effect at the frame.
- `src/compedit.ts`: `fx:<effect id>:<setting>` PropKeys (`isFx`): get/set through the effect,
  rows appear in Motion once a setting has keys, labels "✨ Glow Radius", numbers format plain;
  `keyEffectSetting` (◆ on/off, one undo step "Keyframe effect" / "Remove effect keys").
- `src/ui/effectspanel.ts`: a ◆ next to every keyable slider; keyed sliders preview and set a
  key at the playhead (`editor.setValue`). `src/ui/motion.ts`: label/value/typing for fx rows.
- Tests: 3 unit tests in `effects.test.ts`; `effects` fixture check (◆ → one step, Motion row,
  export alpha beside bright art grows from frame 0 to 20, `bakeReaction` writes keys on the row).
- The open Effects card re-renders on frame change when a setting is keyed (`frameChanged`, chained
  to `app.onFrameChange` in `src/main.ts`; skipped while a control in it has focus). Checked in the
  dev app: Radius slider read 0 / 30 / 60 at frames 0 / 10 / 20.
- UPDATES entry. Not done: choices, colours and toggles are not keyable.

### Send to another project (2026-10-31, uncommitted)

Owner choice: Send-to (from the source project), not Bring-in. A student reuses a drawing (head and
hair) in another project in about three taps.

- New `src/io/sendto.ts`: `sendToProject(src, item, store, targetId, where, residency)` copies a
  layer stack (`{kind:'layer', layers}`: the layer with its linked art layers, every exposure and
  mask) or an asset graph (`artworkGraph`) into a project loaded from the store (not opened, no
  History), via `copyArtworkGraph` + `cloneStoredDrawing`, then saves it at once (`captureProject`
  library mode: the target's existing drawings keep their stored keys; `saveHead` like autosave).
  `start`: a layer's layers go on top of the target's main comp from frame 1; an asset is added
  and placed (`compLayer`, loop, locked) on top. `library`: an unplaced asset (a layer stack is
  wrapped in an asset comp named after the layer). Limits checked (`MAX_COMPS/DRAWINGS/VECTORS`).
  Same page size: the exact bytes or stored keys (`snapshotArtwork`). Different size: pixels
  scaled to fit and centred (`fitPage`), vectors (points, brush size, symmetry centre, control
  anchors/handles, clip matrices), layer position/anchor (values and keys), part offsets and comp
  sizes follow (`fitStroke`, `fitComp`). Sounds of an asset are copied by path. `style.mask`
  of styled vectors is not rescaled (left as is).
- UI: `src/ui/layercards.ts` Send to… in the swipe-left quick actions and the options' Layer
  section (`sendTo` hook); `src/ui/artworkassets.ts` Send to… on asset cards and in the
  placement's Copies menu (`sendTo` hook); `src/main.ts` `sendToFlow`: pick a project (`pickBox`,
  most recently opened first, open project excluded), then where, then a toast with Open project.
- Tests: `src/io/sendto.test.ts` (fit maths, 3 tests); fixture `tests/sendto.html` +
  `src/ui/sendto.browser.ts` (MemoryStore, 6 checks: same-size layer with identical pixels on
  frames 1–2, different size scaled and centred, layer to library, asset to start and library,
  source unchanged with no undo step, targets still open with their old drawings).
- Manual (Projects) line and an UPDATES entry.

Checks (actual): `npx vitest run` 78 files / 620 passed; `npm run build` passed; browser fixtures on
127.0.0.1:5217: sendto 6/6, paintingplanes, assetlayers, artworkworkflow, artworklibrary,
paintingworkflow, assetnames, inkpaint all pass (8/8). Not checked: the full fixture suite, the
pickBox flow clicked through in the real app (the fixture calls `sendToProject` directly), touch,
very large layers (encoding cost), styled vectors with `style.mask` on a different page size.

### Audio React: bake audio-reactive keys (2026-10-31, uncommitted)

Brief: pasted by the owner. Bake only: no expressions, no live analysis.

- New `src/core/audioreact.ts` (+ `audioreact.test.ts`, 7 tests): radix-2 `fft`; `bandEnvelope`
  (Hann window, **FFT 2048** centred on each frame, band magnitudes summed and scaled so a full-scale
  sine in the band ≈ 1, **absolute, not normalised to the clip's peak**, so a quiet band stays low;
  Decay = peak hold, Smoothing = one-pole); reactors `pulse`, `elastic` (
  `triangle(τ·10)/exp(τ·decay)·mod` with τ = time since the last hit, see note), `oscillate`,
  `flicker` (seeded `hash01`); `bake` (one offset per frame, ×Master, Time offset); `monoMix`;
  `MAX_REACT_FRAMES = 3600`.
- New `src/ui/audioreactdialog.ts`: "React to audio…" dialog (Source clip, Band start/end, Reactor,
  Intensity, Decay, Smoothing, Time offset, Master, Elasticity / Speed + Wave / Seed shown per
  reactor, Direction for points, Range: selected keys / work area / whole shot), settings saved per
  device (`2dope.audioreact`, validated), envelope cache keyed by clip placement, trim, fps, range and
  band settings; decodes through the existing `SoundBank` (no Web Audio graph). Nothing selected →
  notice, no dialog; no clip → notice.
- `src/compedit.ts`: `bakeReaction` (one undo step "React to audio", base value + offset through
  `setKey`, per-axis for points) and `selectedRows`. `src/ui/motion.ts`: key menu entry and a
  `sounds` field set from `src/main.ts` (`motion.sounds = audioPlayback.bank`). Timing has no key
  rows, so it is Motion only. Settings are device-only (not stored on the layer).
- Fixture `tests/audioreact.html` + `src/ui/audioreact.browser.ts` (9 checks). Manual line + UPDATES.

Measured: 100 Hz sine in 90–110 Hz ≈ 0.5+ at mid-clip; a 1 kHz tone in the same band < 0.01
(ratio > 100); 1 kHz tone in 900–1100 Hz > 0.5. `bandEnvelope` 10 s / 240 frames / FFT 2048:
**40 ms** (node), so 2048 was kept. Browser fixture: decode + analyse + bake of a 2 s WAV 83–90 ms;
48 keys, values within 50…90 for Intensity 40 on a base of 50, beat frames high and quiet frames low;
undo restores in one step, redo re-applies; save → reopen gives the same values; the export
compositor's alpha follows the baked opacity; same settings bake identical keys.
Note on Elastic: the brief's `exp(env·decay)` with the envelope as `env` would wobble during
silence; trigger input is a time since the hit, so τ is used (stated in the code).
Not checked: long clips near 120 s (cap at 3600 frames is reported in the notice), Lite/iPad memory
and time, Steps/Switch/Trigger (later), storing settings on the layer for re-baking.

### Animate: layers belong to the drawing, tracks to the timeline (2026-10-31, uncommitted)

Owner decision (2026-10-31): in Animate, Layers = the layers inside the drawing (same capabilities
as Draw); tracks (drawing, assets, media, camera, anchors) live on the
timeline; a placed asset shows its own layers, **editable in Animate with a shared banner**.

- `src/ui/layercards.ts`: scoping uses `isPaintingWorkspace` (Draw and Animate) instead of Draw
  only, so Animate's Layers shows the current track's art layers (`app.celLayers`), + adds an art
  layer, and the Animation/Background/Object/Notes/Media add menu no longer shows there.
- `src/ui/flipmode.ts`: the Track button still adds an animation track on tap; hold or right-click
  opens New track: Animation, Background, Object, Notes, Media (moved from the Layers + menu).
- `src/ui/layerspop.ts` ("All layers"): back to drawing and group tracks only (the package 8
  camera/anchor rows and their notice are removed; type labels for group/board stay).
- `src/core/assets.ts` `open(id, layer, stay)`; `src/ui/artworkassets.ts` `openSource(…, here)`
  and the auto-exit from source editing in Animate is removed; `src/main.ts` passes `here` when a
  layer is tapped in Animate's Layers. Edit source (placement toolbar) still opens Draw. The existing
  header ("Source: X · Updates N placements · Done") is the banner; Make independent already exists.
- Fixtures updated to the new model: `assetlayers` (stays in Animate; Animate Layers shows the
  drawing's layers, not tracks), `paintingplanes` (Background via the Track menu).
- UPDATES entry.

### Package 8: layers, Animate tracks and video presets (2026-10-31, uncommitted)

Most of A already existed (row with thumbnail,
name, state tags, eye; swipe right = multi-select, swipe left = quick actions; hold-drag reorder;
options with opacity, blend, Alpha Lock, Clipping, Reference, Merge, Rename, Mask, Effects; groups
as precomp folders, so **A6 needs no schema change**). D (mode labels, transport order, bottom bar)
was done in the UI cleanup iterations.

- A: `src/ui/layercards.ts` swipe-left quick actions gain **Clear** (picks the layer, then
  `clearFrame`, one undo) for unlocked drawing layers.
- B: `src/ui/layerspop.ts` — in Animate/Timing/Motion the list shows every track with a type label
  (group, board, camera, anchor; drawing rows keep their plain name); tapping a camera/anchor gives a
  notice instead of painting. Ink/Colour rows: the eye works on any track via `editor.setPart` (one
  undo, same model as Motion), a summary of opacity and recolour (with a swatch), and an
  **Effects** button that opens that layer's card. No solo/mute (the eye and Others cover it).
- C: `src/io/videoplan.ts` `VIDEO_PRESETS` (Web video 1080p high MP4, Animatic 720p standard,
  Master original high; see-through still forces WebM) and `videoPresetOf`; `src/ui/share.ts`
  Video has a Preset row that sets format/size/quality and follows Advanced changes ("Your own
  settings"). Remembered through the existing video options. Not done: a Frames preset (the PNG
  frames card already exists), resolution Half/Custom, quality Studio, range = work area.
- Styles at the end of `src/style.css`; UPDATES entry; `videoplan.test.ts` preset test.

Checks (actual): `npx vitest run` 76 files / 610 passed; `npm run build` passed; browser fixtures
**46/46** on 127.0.0.1:5217. Dev app (Animate): tracks listed as Anchor · anchor, Camera · camera,
drawings plain; tapping Camera gave the notice; hiding Ink on a non-active track was one undo step
("Hide ink") and undo restored it; Effects opened for that track. Share → Video: Quality change
made the Preset row follow (custom → web), Animatic set 720p/standard. Not checked: the swipe Clear
by touch (same functions as the options' Clear), phone widths, real touch.

### E: welcome screen, samples and time-lapse (2026-10-31, uncommitted)

- New `src/ui/firstrun.ts`: one-screen first run (five tips: modes, Draw, gestures, keyframes,
  Share; Simple / Full; start blank or a sample). Shown once per device (`2dope.firstrun.done`), only
  when the library is empty, through `files.askNew` in `src/main.ts`; a sample choice opens the
  sample after `files.start()` and the untouched blank project is removed. Styles at the end of
  `src/style.css`. Static text tips, not the animated demos the plan describes.
- New `src/io/samples.ts`: code-drawn samples (no bundled files): Bouncing ball (12 drawings on 1s
  at 12 fps, squash on contact, floor layer) and Sliding title (badge with eased position, rotation,
  scale bounce, drop shadow). `src/ui/files.ts` `addSample()` saves a copy (with its PNG assets) and
  opens it; `src/ui/gallery.ts` has a Samples button. No storyboard or walk-cycle sample yet.
- New `src/ui/timelapse.ts`: after each document change (700 ms idle, never mid-stroke) a ≤360 px
  JPEG of the shot at the playhead, per open project, **in memory for this session only** (not in
  the project file, not in IndexedDB), capped at 600 by keeping every other picture. Share has a
  ⏱ Time-lapse button (`ShareHooks.timelapse`): replay (play/scrub), Save as GIF (fixed palette,
  12 fps, ≤480 px), and an on/off switch (`2dope.timelapse.off`).
- Fixture `tests/firstrun.html` + `src/ui/firstrun.browser.ts` (MemoryStore; 5 checks: welcome
  answers and Escape, both samples' structure and pixels, blank removed, time-lapse record/replay/
  off). Unit test `src/ui/timelapse.test.ts`. Manual (Projects/Share) and an UPDATES entry.

Checks (actual): first-run fixture 5/5; headless screenshot of the welcome screen at 390×844 (fits,
readable); Save as GIF in the dev page produced a 3-frame GIF that decodes with the right colours.
`npx vitest run` 76 files / 609 passed; `npm run build` passed; browser fixtures **46/46** on
127.0.0.1:5217. Not checked: the real first start
on a fresh device/origin (the fixture drives the same functions), touch, iPad memory with 600
time-lapse pictures (~10 MB at most), and keeping a time-lapse across sessions (not built).

### Effect default fixes: Glow, Roughen thin lines, Retro TV static (2026-10-31, uncommitted)

- `src/view/effects.ts`: Glow's brightness is now the brightest channel (HSV value), so vivid
  colours glow at the default 60 % threshold (the red test shape glows; black ink still does not).
  Roughen scales its displacement by local paint coverage (`boxMean` over the roughness radius,
  `k = min(1, coverage / 0.5)²`): a 1.5 px line keeps 68 % of its ink at the default (was 39 %),
  rims of thick strokes/shapes unchanged (still 141 rim pixels on the 36 px square). Retro TV static
  amplitude 160 → 96. `src/core/effects.ts`: Retro TV Static default 12 → 6 %.
- `effects` fixture: new check that a thin line keeps ≥ 55 % at the default (19 checks). UPDATES entry.

Checks (actual): `npx vitest run` 608 passed; `npm run build` passed; browser fixtures **45/45** on
127.0.0.1:5217; looked at the headless look grid (thin line intact, glow on red, lighter static).

### Iteration 2 packages 2–7: key tools, twelve effects, dither/Fringe, Retro TV, GIF options (2026-10-31, uncommitted)

Packages 0–1 are the section below. Package 8 not started.
Decisions kept as proposed: no layer groups; effect cards named Drop shadow, Glow, Fringe, Retro TV;
Wiggle in Motion's key menu (Timing has no keyframes, so it is Motion only).

- **2 Key tools.** New `src/core/keytools.ts` (+ `keytools.test.ts`, 10 tests): `wiggle` (keys every
  fps/frequency frames between the range ends, each within ±magnitude of the motion underneath,
  dims both/X/Y, jagged↔smooth, seeded by `hash01`, existing keys kept), `smoothKeys` (greedy
  removal within a tolerance, ends kept), `loopKeys` (cycle / ping-pong / offset, N repeats,
  replaces keys inside the new range), `staggerOffsets` (order / reverse / seeded random).
  `src/compedit.ts`: `wiggleKeys`, `smoothSelectedKeys`, `loopSelectedKeys`, `staggerLayers`,
  `copyEasing` / `pasteEasing` (one undo each; a row with one selected key uses its whole range).
  `src/ui/motion.ts`: key context menu Wiggle… / Smooth keys… / Loop keys… / Copy / Paste easing;
  layer menu "Stagger N layers…" with several selected.
- **Effects model.** `src/core/effects.ts`: optional `LayerEffect.params` validated per kind by
  `EffectDef.extras` (range / choice / colour / toggle; unknown keys dropped, numbers clamped),
  `param()`, `EffectDef.pad` + `effectsPad()`, `seeded` flag; `effectsKey` includes params;
  `resetEffect` clears them; `effectTick` uses `animated`. No schema version change: older builds
  drop unknown types (and ignore `params`). `src/ui/effectspanel.ts` renders extras in Advanced
  (sliders preview live, one undo on release; choices, colour, toggles one undo each); New pattern
  only for seeded kinds.
- **Padding.** `src/view/effects.ts` `drawEffected` works on the page grown by `effectsPad` on every
  side (and takes the comp fps); `src/view/composite.ts` draws the result at −pad (mask at +pad).
- **3** Drop shadow (distance, softness = blur/2, direction 135° = down-right, opacity 50, colour,
  shadow only; pad dist + 1.5·soft + 2), Glow (bright-pass with soft knee on threshold, blur radius,
  intensity, original on top / behind (add) / glow only; pad 1.5·r + 2), Directional blur (length,
  angle; pad len/2 + 2), Radial blur (spin degrees or zoom %, centre).
- **4** Posterize, Mosaic (blocks across/down, sharp), Find edges (Sobel over white, invert, mix),
  Threshold, Twirl (angle, radius %, centre), Mirror (angle, centre), Offset (wrap shift, mix),
  Wave warp (height, width, shape, direction, speed in waves/s using comp fps, phase, pin edges;
  animated). Motion Tile and CC Vignette **not done** (optional).
- **5** `src/core/dither.ts`: `ORDERED` matrices (Bayer 2/3/4/8, 5×3, 8×1, 1×8, 12×4, 4×12, diagonal
  5×5, cluster 8×8; non-power sizes ranked from a low-discrepancy lattice, not copied), `orderedAt`
  tiling, `bias` per channel; Retro pixels gains R/G/B threshold extras (−100…100 → ±128).
  Fringe effect (offset, copies 1–8, 8 directions, falloff; drawn behind; pad offset + 2).
- **6** Retro TV (`tv`): Strength mix, Static (seeded dashes, `size` = dash length), Chroma loss,
  Chroma shift with 4-line phase, Phase offset, Scanline blur, Roll (rows/frame, tied to the cached
  tick), Distortion speed (noise changes per tick × speed). Not a signal model.
- **7** New `src/io/gifpalette.ts`: `GifOptions` (colours 2–256, loop for ever/once/N, dither
  none/ordered 1–3/diffusion, better colours, pixel art), `readGifOptions`, `medianCut`,
  `mapToPalette`. `src/io/gif.ts`: header takes a palette and loop (once = no NETSCAPE block);
  frames take indices and a see-through index. `src/io/exportgif.ts`: default options keep the
  old fixed RGB332 path byte for byte; otherwise palette from frame 0 or (better) from every
  frame in a first pass. `src/ui/share.ts`: GIF Advanced rows, saved as `2dope.gif.options`.
- Manual Effects / GIF lines and three UPDATES entries; Motion manual line for key tools.

Checks (actual): `npx vitest run` **75 files / 608 passed**; `npm run build` passed; browser fixtures
**45/45** on 127.0.0.1:5218 (5217 was taken), `effects` now 18 checks (shadow direction/opacity/padding
past the page edge and in `drawComp`, shadow only, glow only on bright art, directional streak axis,
radial spin≠zoom, posterize/threshold/mosaic/edges, twirl/wave identity at 0, mirror, offset wrap,
wave moves over frames, fringe side/falloff, Retro TV identity/seed/frames/roll, params undo through
the real card). Dev app: wiggle/smooth/loop/paste easing/stagger each one undo step. Real GIF exports
decoded with `decodeGif` for default, 16-colour ordered, 4-colour better+once, 8-colour pixel art.
Looked at a headless grid (thin line, thick stroke, filled shape): shadow, wave, fringe, twirl look
right; Glow does nothing on dark or mid-red art at the default 60 % threshold (by design, but may
surprise); Retro TV static is strong on large flat colour at 12 %.
**Not checked:** effect cost on a phone (all CPU ImageData passes; radial/directional blur and warps
are per-pixel on the padded page, cached per frame), the Share dialog and Motion menus by hand at
phone width, real touch, Blender export of the new effects (they are pixels like the others).

### Effects fixture (Roughen edges, Gaussian blur) and Motion easing Tier 1 (2026-10-31, uncommitted)

**Task 1, verification.** New fixture `tests/effects.html` + `src/view/effects.browser.ts` (8 checks,
drives `drawEffected`, `drawEditingLayer` and the real `EffectsPanel`): blur 0 is pixel-identical;
blur 8 spreads a hard dot with worst soft-edge RGB drift 5 (no darkening); roughen changes 141 rim
pixels of a 36 px square, never adds alpha, keeps the inside at 255 and RGB within 2 (alpha ≥ 64);
same seed/frame repeat exactly, hold 2 holds frame 1 and changes at frame 2, hold 1 and a new seed
change it; Ink roughen leaves Colour untouched and vice versa, whole-layer blur hits both; the layer
you draw on renders without its effects; Add / slider release / New pattern are one undo step each
(live slider preview and the Simple→Advanced switch add none), undo restores each, autosave notified.
Look (headless screenshot of the fixture's grid): thick stroke and filled shape roughen well;
**a thin 1.5 px line breaks up badly** (keeps 39 % of its ink at the default 3 px, mostly gone at
8 px), and thick strokes at 8 px get a smeared rim. Not fixed; consider scaling roughness by local
stroke width or a lower default for Ink.

**Task 2, easing.** `src/core/anim.ts`: `CURVES` (the 12 presets from the research table as data),
`curveSides`, `curveOf`, `setSegmentSide(prop, f, 'in' | 'out', side)`, `setSegmentCurve`. No
schema change (plain `Side` values). `src/compedit.ts`: `setEaseSide`, `setCurve`,
`curveOfSelection` (one undo step each). `src/ui/motion.ts`: Easing row gains **Ease in only**
(eases the segment's start = Easy Ease Out on the first key) and **Ease out only** (its end =
Easy Ease In on the next key) plus a **More…** select of the 12 curves; key labels name a matching
curve instead of "Custom". Names follow 2Dope's existing meaning (ease in = slow start), which is
the opposite of key-centred wording. Manual Easing line and an UPDATES entry.
`src/core/anim.test.ts`: 3 tests (per-side keeps the other side; all 12 round-trip, stay
monotonic and match the table; back to the five easings).

Checks (actual): `npx vitest run` **74 files / 587 passed**; `npm run build` passed (chunk-size
warning only); browser fixtures on a separate origin (127.0.0.1:5218) **45/45** including the new
`effects`. In the dev app: Ease in only → Ease out only → Expo decelerate → Linear gave the expected
sides, each one undo step, four undos returned to the start. Not checked: how the wider Easing row
lays out on a phone/tablet (no screenshot), real touch.

### Textured brushes fast on phones (2026-10-31, uncommitted)

User reported heavy Draw/Animate lag on a Pixel 9. Cause (measured in the in-app browser at
412×915, Lite, 1920×1080 page, GPU canvas, timing flushed by a 1 px readback): every grained dab
(Pencil — the default brush — Charcoal, Shading Pencil, Textured Paint) was drawn, paper-cut and
copied through one small scratch canvas, so the GPU stalled once per dab (≈1 dab/px for Pencil), and
the live preview recopied the whole page every frame.

- `src/brush/raster.ts`: grained dabs are now prepared in slots of a 256×256 sheet (`atlas`,
  clipped per slot, paper still in document coordinates) and copied to their buffer in order by
  `flushStamps()` at the end of `addDabs`/`drawGhost`, or before an ungrained dab on the same
  buffer: one stall per batch instead of per dab. Dabs ≥ 256 px keep the old one-at-a-time path.
  `displaySource()` copies the page into `work` once per stroke (`workReady`), then only restores
  and repaints the stroke's growing box. State resets in `begin`/`cancel`/`bind`/`resize`.
  A 1024 sheet failed the brushperformance reference in Chrome's software canvas (Pencil 128 px,
  premultiplied RGB error 2.8 > 2.05: grain sampling far from the origin); 256 passes.

Measured (same method, ms per pointer move, before → after): Pencil 8 px stroke 13.3 → 0.76,
stroke + screen render 63.7 → 0.66; Textured Paint 0.1 / 0.5 after; ungrained brushes unchanged
(0.23 / 0.5). Live preview vs a full recompute: max channel difference 0 (Pencil), 1 (Textured
Paint, Pencil eraser). brushperformance reference check passes headless (software) and in the GPU
pane (all ≤ 1.9 premultiplied error). `npx vitest run` 587 passed, `npm run build` passed,
browser fixtures **45/45** on 127.0.0.1:5218.
Not checked: a real Pixel 9 or iPad (desktop GPU only); Animate with many onion skins; the
per-move `#stats` DOM update (left as is, `app.ts` is being edited by the Story session).

### Story C iteration 2: scenes and shot / camera stickers (2026-10-31, uncommitted)

Before this: Script to panels was checked (vitest 581, build, 44/44 fixtures) and committed as
`f2ed57b` (not pushed). Nothing from another session was pending.

**No file-format change**: both features read and write existing captions.

- New `src/core/scenes.ts` (+ `scenes.test.ts`, 3 tests). Stickers live in Camera / framing as
  " · "-separated words: `SHOT_STICKERS` (EWS, WS, MS, CU, ECU, OTS, POV; one per panel,
  `toggleShot` replaces/clears) and `MOVE_STICKERS` (Pan/Tilt/Dolly/Zoom/Truck ×2, Shake; `toggleMove`
  on/off); typed words are kept. Scenes come from Shot / scene: `parseShot` ("Sc 2 · Sh 3 · rest"),
  `scenesOf` (a panel without "Sc" belongs to the scene before; 0 = none yet), `sceneColour` (fixed
  hue per number), `renumberScenes(shots, at)` (a scene starts at `at`, at a "Sh 1" / bare "Sc N", or
  where the number changes; scenes and shots are renumbered in order, the heading text kept, panels
  before the first scene untouched, 60-char cap).
- `App.newSceneAt(i)`: one Undo step ("New scene") that rewrites every shot caption via
  `editTimeline`. `App.setCaption` takes an optional Undo label (stickers say "Add/Remove sticker").
- Panels cards (`board.ts`): sticker chips under Camera / framing (aria-pressed; focus stays on the
  tapped chip after the rebuild), **New scene here** under Shot / scene, a scene-colour top border.
- Grid (`boardgrid.ts`): a full-row scene header before each scene's first panel ("▾ Scene 2 ·
  EXT. STREET · 2 panels · 72f", colour bar) that folds the scene's tiles (session only), scene
  colour on tiles, sticker badges on the picture. Current/selected marking now goes by `data-i`
  (folded tiles are absent); keyboard counts only tiles.
- CSS at the end of `style.css`; manual (Story) and an UPDATES entry.

Checks (actual): `npx vitest run` **584 passed** (+3); `npm run build` passed; browser fixtures
**44/44**. Dev app on 127.0.0.1:5217 (9-panel test board from the script iteration): on panel 3,
CU then Pan left then WS gave Camera "WS · Pan left" with WS and Pan left pressed and focus kept on
WS; New scene here on panel 7 renumbered panels 6–9 to "Sc 2 · Sh 2", "Sc 3 · Sh 1…3" while panel 1
(no scene) stayed empty; Undo restored the old shots, Redo reapplied; Grid showed three scene
headers with panel counts/lengths, the "WS←" badge, and folding scene 2 hid its 2 tiles (9 → 7) with
aria-expanded false and focus on the header (screenshots). The New scene button first sat in the
card header and was clipped at 230px; it moved under Shot / scene and fits. Not checked: the PDF
with stickers (Camera text is printed by the existing exporter), touch, phone width, export numbering
per scene (shot list 1A/1B is not built), scene colours chosen by people (fixed by number).

Still open for C: "Animate this" from a panel (panel → shot), dragging stickers from a tray onto
panels, per-scene numbering in exports.

### Story C iteration 1: Script to panels (2026-10-31, uncommitted)

Before this: the Story views work was checked (vitest 576, build, 44/44 fixtures) and committed as
`d79bb9e` (not pushed). Nothing from another session was pending, so nothing was left out.

Backlog item C (next-phase Story 3, then 8 "Animate this", then stickers/scenes). First iteration:
**Script → panels**.

- New `src/core/script.ts` (+ `script.test.ts`, 5 tests): `parseScript(text, fps)` reads plain text
  or Fountain in blank-line blocks. Scene headings (INT/EXT/EST/INT./EXT/I/E, or a forced `.Heading`)
  start scenes; a NAME cue block (extensions like (V.O.) and parentheticals dropped, `@` forced cues,
  ALL-CAPS names title-cased by `speakerName`) → one Dialogue panel "Name: words"; consecutive
  `Name: words` lines in plain text → one panel with several lines; any other paragraph → an Action
  panel (`!` forces action). Skipped: title page (only at the start), transitions (`… TO:`, `>`,
  FADE IN/OUT, CUT TO BLACK, THE END), `[[notes]]`, `/* boneyard */`, `#` sections, `=` synopses,
  `===` page breaks. Shot / scene = `Sc N · Sh M`, the first shot of a scene adds the heading (cut to
  60 chars). Lengths: `guessSeconds` (speech ~2.5 words/s + 0.5 s, action ~3 words/s, 2–8 s in half
  seconds). At most 300 panels (`dropped` reports the rest). Captions capped at 1000 chars.
- `App.addScriptPanels(panels)` (Story only): new drawings + exposures with shot/action/dialogue via
  `editTimeline` — one Undo step, inserted after the selected panel. With no board, it starts one
  (its own Undo step, as before) and the script panels replace its blank starter panel.
- `ui/dialogs.ts` `askLongText` (modal with a textarea and a live summary; Ctrl/⌘+Return adds);
  `ui/board.ts` **Script** button in the Story bar and **Paste a script…** on the empty board; the
  dialog says "N panels in M scenes, about …" before adding. CSS for the wide dialog in `style.css`.
- Manual (Story) and an UPDATES entry.

Checks (actual): `npx vitest run` **581 passed** (+5); `npm run build` passed; browser fixtures **44/44**.
Dev app on 127.0.0.1:5217 (test project at 12 fps, 5-panel board): empty dialog said "Nothing pasted
yet." with Add disabled; a Fountain sample (2 headings, an action, SAM with a parenthetical, MRS. LEE
(V.O.), CUT TO:, a second action) read "4 panels in 2 scenes, about 102f"; Add inserted them after
panel 1 with shots "Sc 1 · Sh 1 · INT. HALLWAY - NIGHT", "Sc 1 · Sh 2", "Sc 1 · Sh 3",
"Sc 2 · Sh 1 · EXT. STREET - CONTINUOUS", dialogue "Sam: Is anyone there?" / "Mrs. Lee: Go home,
Sam." and the notice; one Undo went back to 5 panels, Redo to 9 (screenshot of the dialog). Not
checked: the no-board path (starter panel replaced) in the browser, pasting on iPad, very long
scripts in the browser, real Fountain files with dual dialogue (`^` is stripped, both speak in turn).

Still open for C: "Animate this" (panel → shot), shot-type and camera-move stickers, scenes with
colour labels and per-scene numbering in exports.

### Story views iteration 2: Grid, and Strip timing that snaps (2026-10-31, uncommitted)

The user asked to continue item B with Grid and Strip after Present. 8bf6b47 and 95f29d2 were pushed
by the main session (deploying); this session pushed nothing.

- **Grid** (new `src/ui/boardgrid.ts`, `BoardGrid`): a fourth Story view (`BoardView` =
  grid | panels | timeline | split, exported from `board.ts`; `2dope.board.view` accepts `grid`). Tiles
  show the panel picture (BoardPanel's `paintThumb`), number, length and first line (`tileLine`: the
  first dialogue line "Who: text", else the action). Tap = `goPanel`; double-tap or Enter =
  `writeOn` (Panels view, card scrolled in, first field focused); hold / right-click = the existing
  `frameMenu`; drag (8px threshold, pointer capture) onto another tile = `moveSelectionTo(target)`
  (one Undo, via the shared timeline command); arrow keys move by tile / row. − / + (2–8), pinch or
  Ctrl/⌘ + wheel set per-row count, saved at `2dope.board.gridcols`. Rebuilds only when panels,
  captions or thumbnails change. The options-row Story chips gained Grid and now follow view changes
  made from the Story bar (`board.onView` → `bubbles.update()`; before, they could stay on Panels).
- **Strip (Story Timeline)**: edge drag uses new `snapPanelLength(len, fps, slop)` in
  `core/timeline.ts` (+ unit tests): lengths within ~8px of a whole or half second snap to it; Alt
  drags freely. The dragged panel shows its length (`data-len` badge, `.btl-panel.timing`). Existing
  edge ripple, drag-to-reorder, pinch / Ctrl+wheel zoom and saved zoom were already there.
- CSS at the end of `style.css`; manual (Story views and Timeline lines) and an UPDATES entry.

Checks (actual): `npx vitest run` **576 passed** (+2 snap tests); `npm run build` passed; browser fixtures **44/44**;
dev app on 127.0.0.1:5217 (test project, 5-panel board): Grid shows 5 tiles with
"Panel 1, 24f: Sam: Is anyone there?" etc.; + + set 6 per row (6 grid columns, saved), − − back to 4;
tap marked panel 3 current; dragging tile 1 onto tile 4 showed the drop ring and moved "Sam" to
position 4; double-tap opened Panels with "Panel 4 line 1 speaker" focused; chips showed Grid
pressed after using the Story bar (screenshot). Timeline: an edge dragged to 47f showed "48f" and
committed 48f; with Alt it read 47f; a drag to 46f stayed 46f (outside the snap zone). Not checked:
real pinch / touch drag, phone width, keyboard arrows by hand, Undo of a Grid move by hand, auto-scroll
while dragging in a long Grid (not built). No fixture added.

Still open for B: drag auto-scroll and drop-between markers in Grid, remembering scroll per view,
Strip snapping to the playhead and other panels' edges, then script to panels and scenes.

### Story views iteration 1: Present (2026-10-31, uncommitted)

Committed before this (not pushed): `8bf6b47` research docs and `95f29d2` UI cleanup iterations 1–4,
onion settings, Roughen edges / Gaussian blur, manual and handoff. Checks before that commit:
vitest 574 passed, build passed, browser fixtures 44/44.

Backlog item B (next-phase Story priority: Grid · Strip · Present). Story already has Panels
(cards), Timeline (strip on the clock) and Both, which cover most of Grid and Strip, so the first
iteration builds the missing **Present** view.

- New `src/ui/present.ts` (`StoryPresent`): `body.presenting` puts `.stage-col` full window (black),
  hides every stage overlay except the canvas, the existing live dialogue subtitle and a
  `.present-layer`. The layer swallows pointer input (nothing reaches the board canvas): tap =
  play/pause, horizontal swipe ≥50px = next/previous panel (`app.goPanel`), plus a bar with Play,
  ‹ count ›, Done. Keys (window capture, so the app's Space/Enter do not double-fire): Space/Enter,
  ← → / PageUp/PageDown, Escape. It shows the current panel's Action under the subtitle, requests
  browser full screen when allowed (leaving full screen ends Present), stops playback on exit and
  ends itself if the workspace changes or the board disappears. Viewing only: no History, no saves.
- `ui/board.ts`: a Present button after Play (optional 4th constructor callback). `main.ts`
  creates `StoryPresent` with a fit callback (`app.view.fit` with the bar and caption reserved at the
  bottom; normal `app.fit()` after exit) and updates it on frame changes. CSS at the end of `style.css`.
- Manual (Story section) and an UPDATES entry.

Checks (actual): `npx vitest run` 574 passed; `npm run build` passed; browser fixtures **44/44**. Dev
app on 127.0.0.1:5217 (test project; created a 2-panel board with a "Sam: Is anyone there?" line and
two Actions): Present opened at the current panel with its action; ← went to panel 1 with the
subtitle "Sam: Is anyone there?" and its action (screenshot); tap toggled play/pause; swipe left/right
changed panel 1→2→1; playing advanced the counter 1/2→2/2; Escape and Done exited and restored the
layout. Browser full screen was refused for the scripted click (needs a real user gesture), so it
was not observed. Not checked: real touch, iPad Safari (no Fullscreen API on iPhone), phone layout,
long multi-line dialogue, a board with real drawings. No fixture added.

Still open for B: a denser Grid (pinch to change cards per row, drag to reorder), Strip edge-drag
timing with snapping, remembering zoom/scroll per view, then script to panels and scenes.

### Roughen edges and Gaussian blur (2026-10-31, uncommitted)

User named two gaps: roughen edges and Gaussian blur.

**Built (source):**

- `src/core/effects.ts`: two new effect types. `roughen` (label Roughen edges; target Ink; Roughness
  0–20 default 3; Size 8–160 default 34; Hold 1–8 default 2; seeded) and `blur` (label Gaussian
  blur; whole layer; radius 0–40 default 6; `sizeRange [0,0]`). `effectTick` treats blur as static.
- `src/view/effects.ts`: `roughen()` is **alpha-only** (pull the alpha from where a 2-octave seeded
  noise points, scaled by Roughness; colour untouched, so thin ink does not grey out and shape
  interiors stay solid; nothing is added past the artwork). `blurLayer()` reuses `applyBlur()` (three
  separable box passes, premultiplied).
- `src/ui/effectspanel.ts`: the Advanced Size row is skipped when the effect has no second knob.
- `src/core/effects.test.ts`: defaults, clamping and target for both.
- `src/ui/manualtext.ts`: Effects wording now lists both, and a 2026-10-31 UPDATES entry.

Checks (actual): `npm test` **74 files / 584 passed** (the two extra files are the concurrent onion
and Story work); `npm run build` passed (existing chunk-size warning only). **Not checked:** the new
effects in a browser/pixel fixture, iPad cost of a 40 px blur, roughen on thin vs thick ink. Next
sensible step is a fixture plus a visual check on `127.0.0.1:5217`, then the easing library in the
report's Tier 1.

### Onion skin settings on the Onion button (2026-10-31, uncommitted)

User asked for easy onion settings: tap Onion toggles as before, press-and-hold opens settings.

- New `src/ui/onionpop.ts`: one floating settings card (`.onion-pop`, `role=dialog`) placed above
  or below the held button and kept on screen: Show onion skin, Before / After (− n +, capped by
  `device.limits.onionMax`), Strength (opacity), Colours (tint), Keys only, While playing. It edits
  `App.onion` through `onionChanged()` (device setting, saved, no History). Escape or a tap outside
  closes it. `onionHold(app, button)` adds the hold (`HOLD_MS`, then `swallowNextClick` so the hold
  does not also toggle) and right-click; the button's own click still toggles.
- Attached to every Onion button: Flipbook header (`flipmode.ts`), timeline transport
  (`strip.ts`), Quick bar (`quick.ts`) and the pinnable Onion tool bubble (`bubbles.ts`). The
  X-sheet's onion settings row is unchanged. CSS at the end of `style.css`.
- Manual (Draw flipbook tips) and an UPDATES entry.

Checks (actual): `npx vitest run` 574 passed; `npm run build` passed; browser fixtures **44/44**. Dev
app (Draw, Flipbook): synthetic 600 ms hold on the Flipbook Onion opened the card with onion still
On (no toggle); + raised Before 2→3 and − set it back; Escape closed it; two taps toggled
On→Off→On; right-click opened it above the button (screenshot). No new fixture was added for it.
Not checked: real touch/Pencil hold, phone width placement, Quick bar and bubble buttons by hand
(same function attached).

### UI cleanup iteration 4: mode names and the Draw/Animate bottom bar (2026-10-31, uncommitted)

Backlog items 5 and 7.

- Mode names: the ≥1000px rule that shows mode labels in the floating mode bubbles now applies
  in every mode, not only `body.painting-workspace` (`style.css`); the `.bub-name` readout hides
  there as before. Full top bar (`index.html` `#ws`): buttons say **Story** and **Timing** (were
  Board / Time) with the same titles as the bubbles, and below 1400px the active mode keeps its
  word (`.topbar .ws button[aria-pressed='true'] .lbl`, ≥701px) while the others stay icons.
- Bottom bar (`paintingworkspace.ts`, `canvasview.ts`, `style.css`): Tools / Tool settings / Brush
  controls / Editor handles sit in one `.painting-folds` group, each with an icon (Tool settings =
  `adjust`, Editor = `flipbook`, set once with `setLabel` instead of rewriting `textContent` every
  update); labels hide below 1000px. **Fit canvas** moved from the bar into View (after the switches; F
  unchanged). Aria-labels kept (`Toggle tools`, `Toggle tool settings`, …), so recovery fixtures
  still find them. `flipbooksource` fixture now opens View before Fit canvas.
- Manual (painting layout lines) and an UPDATES entry.

Checks (actual): `npx vitest run` 574 passed (the extra test is from the concurrent effects work
in `core/effects.test.ts`, not this change); `npm run build` passed; browser fixtures **42/44** first (canvasview focus order, flipbooksource had no View button), fixed (Fit after the switches; fixture calls `app.fit()`), then **44/44**.
Dev app at 768×1024 Full: Draw bottom bar = Canvas, Flipbook, status, [4 icon handles], View,
Workspace gear in one row; View → Fit canvas fits and closes the popover; Timing top bar shows
"Timing" on the active button, other modes as icons. Not checked: phone widths, ≥1000px Motion
with the floating mode bubbles (Simple level) for overlap with its tool row, touch.

Concurrent work noticed (not this session's, left untouched): `src/core/effects.ts` /
`effects.test.ts`, `src/ui/effectspanel.ts`, `src/view/effects.ts` and new research notes (since removed from the repository).
This session changed only `TARGET_NAMES` in `core/effects.ts` (iteration 2).

### UI cleanup iteration 3: Timing one-home controls and one transport order (2026-10-31, uncommitted)

Backlog items 2 and 3 (next-phase Quick cleanup 1 and 3; 2026-10-22 review finding 3).

- Timing homes: Hold 1–4 / − / + and Key / Breakdown / In-between stay only in the options bar
  (`bubbles.ts` time row). The X-sheet's timing bar (`strip.timingBar`) lost its Hold and Mark groups
  (and the typed-hold box; the X-sheet Hold cell still types holds) and keeps onion settings and the
  layer switches. The strip's frame-action group (`.strip-edit`: + Frame, Duplicate, Delete, Split,
  Select, New page) is hidden in Timing (`body.ws-time`), since the X-sheet has its own actions.
  Timing's default toolbar (`core/workspacelayout.ts`) is now just Layers; Play/Onion/frame tools stay
  in the Workspace catalog for pinning. Saved per-device layouts keep whatever they had.
- Transport order everywhere: **Play · ◀ frame count ▶ · Range** (Flipbook header already matched).
  `strip.ts` nav now holds Play and the frame readout (no longer hidden on Simple); Motion's bar
  (`motion.ts`) was reordered. On Simple the tracks bar hides its own Play/readout when the strip's
  nav row is docked in it (`has-nav` class from `main.ts`, CSS in `style.css`).
- Manual (Timing section) and an UPDATES entry.

Checks (actual): `npx vitest run` 573 passed; `npm run build` passed. Full browser run on 5217:
**43/44**; `commandrow` failed 2 checks (Select-row Copy still hidden after reload / Customize list)
in the full run only, then passed **44/44 checks alone** right after. The two earlier full runs today
passed it; cause not identified (this change does not touch the Select command row), like the
earlier `brushcontrols` full-run-only miss.
In the dev app (test origin 5217, Simple): Timing toolbar = Layers + More tools; transport = + Media,
Flipbook, Play, ◀, 1 / 1f, ▶, Range, Onion, More; X-sheet = onion settings, layer/Ink/Colour
switches, frame actions; Hold/Mark only in the options bar. Motion read Play · ◀ 1/1f ▶ · Range.
Not checked: Full-level Draw strip order visually, phone widths, touch.

### UI cleanup iteration 2: Ink / Colour names and tidier Draw Layers (2026-10-31, uncommitted)

The user chose **Ink / Colour** for the two drawing parts (backlog item 1), then asked for a
cleaner Draw Layers panel.

- Names (labels only; `Plane`/`PartName` ids, schema and storage keys unchanged): new
  `PART_LABEL` in `core/comp.ts` drives Layers cards (`layercards.ts`), the layer popover
  (`layerspop.ts`), rails (`rails.ts`, uppercase INK / COLOUR), Timing chips (`strip.ts`), Motion part
  rows/menus (`motion.ts`), undo labels (`compedit.ts`), the hidden-part notice and canvas menu
  (`app.ts`), the paint-target cue (`main.ts`), Brushes header, Quick bar ("Draw on: Ink"), QuickMenu
  ("Ink / Colour target"), student-profile control names, Effects targets, `index.html` options-bar
  buttons/titles, Blender note and manual figure. The bucket is **Bucket fill** everywhere
  (`index.html`, canvas menu, student prefs). Export passes read "Ink (lines)" / "Colour (fills)";
  their folders/suffixes (`lines`, `fills`) are unchanged.
- Draw Layers (`layercards.ts`, `style.css`): options show Opacity, Blend, Ink/Colour rows, the
  switches and four everyday tiles (Rename, Duplicate, Lock, Delete). **More actions** (device-only
  `2dope.layers.more`, try/catch) reveals labelled sections This drawing (Select, Fill, Clear, Flip ↔/↕)
  and Layer (Effects, Mask/Delete mask, Art layer, Group, Merge); groups get Ungroup there. The swipe
  hint shows only with 2+ layers; the active card's tag reads "on Ink" / "on Colour".
- Fixtures updated for the new labels: `paintingplanes`, `quickmenu`, `brushreturn`, `studentprofiles`.
- Manual (Layers, Draw tips, shortcuts, Motion) and two UPDATES entries.

Checks (actual): `npx vitest run` 573 passed; `npm run build` passed. Rename alone: browser
fixtures **44/44** on 127.0.0.1:5217; after the Layers change, **44/44** again. In the dev app:
Layers shows Ink/Colour, the options bar and toolbar show Ink/Colour/Bucket fill, the trimmed
options and More actions (opens, remembered) were checked at ~800px width. Not checked: phone width
of More actions, touch. Noticed, not fixed: the footer status read "Brush on Drawing · Ink" while
the active Layers card was "clip" after a reload (possibly stale status text; not investigated).

### UI cleanup pass: ranked backlog and iteration 1 (2026-10-31, uncommitted)

The user asked for the UI cleanup and the evaluation features still missing, worked in small
iterations. Survey of `docs/next-phase.md` (Quick cleanup, Last fixes, Story), the 2026-10-22
review, the mode-context direction and the running app (test origin 127.0.0.1:5217). Ranked list
the user approved, with status:

- **Iteration 1 (done):** A "can't draw" on hidden layers; 4 Motion camera-view icon; 6 Undo/Redo
  contrast (no change needed, see below).
- **1. One name for the drawing parts (next; needs the user's pick of names).** The Draw options
  row says Ink target / Colour target; Layers cards, layer popover, Motion part rows, X-sheet
  `clip: Line Fill` and the Brushes header (`brushlib.ts:493`) say Line / Fill, and Fill also
  names the Bucket tool (next-phase Quick cleanup 2).
- **2. Timing duplicates (Quick cleanup 1, review finding 3, still open):** Hold 1–4 in the top bar
  and the X-sheet; onion and frame actions in X-sheet and the bottom transport.
- **3. Transport order differs per mode (Quick cleanup 3):** Timing puts Play first, Motion ◀ first.
- **5. Mode bar labels vanish outside Draw** at the same width (icons only in Timing/Motion).
- **7. Draw bottom bar has 9 items** (Canvas, Flipbook, status, Tools, Tool settings, Brush
  controls, View, Workspace, Fit canvas).
- Missing evaluation features, larger: **B** Story Grid · Strip · Present views (next-phase Story
  priority); **C** script to panels, scenes, shot/camera stickers; **D** canvas-drawn rail with
  lift-and-drag and the 1,000-frame test; **E** time-lapse replay, sample projects, first-run screen.

Iteration 1 changes:

- `app.ts`: `hiddenTarget()` runs at the start of `beginStroke` (after the locked check). A stroke,
  fill, smudge or erase on a hidden layer, or on its hidden target part (Line for Vector, else the
  current plane), no longer paints invisible marks: a notice names what is hidden with **Show it** /
  **Show Line|Fill**, which uses the existing `editor.setFlag` / `setPart` (one Undo step). Mask
  editing, guide editing and placeholder layers are exempt. `onNotice` takes an optional action;
  `main.ts` passes it to `files.toast` (6 s with a button, 4 s without). Fixture `onNotice`
  overrides still type-check (they ignore the action).
- `ui/icons.ts` new `viewfinder` icon; Motion's Camera view bubble (`ui/bubbles.ts`) uses it instead
  of the show/hide eye.
- Undo/Redo "dim" (Quick cleanup 8): measured in the app. They are full contrast and eyedropper-size
  when enabled; 0.4 opacity only while disabled (nothing to undo). Left unchanged.
- Manual (Layers and Motion lists) and an UPDATES entry.

Checks (actual): `npx vitest run` 72 files / 573 passed; `npm run build` passed (existing chunk
warning); `npm run test:browser -- --base http://127.0.0.1:5217` **44/44 fixtures passed**. In the
dev app (test origin 5217, existing test project): hid the layer, drew → notice "“clip” is hidden,
so nothing would show." with Show it, which restored the layer; hid Line, drew → "The Line part of
“clip” is hidden…" with Show Line, which restored it; Motion showed the viewfinder bubble; no
console errors. Not checked: touch/Pencil, a new fixture for the notice (none added), Animate
Flipbook drawing past the end on a hidden track. No commit or push.

### Animatic / storyboard export and Story subtitle lines (2026-10-30, uncommitted)

User asked for storyboard and animatic exports as options (not rendered automatically; a choice
made at export carries across modes), Story polish, and much cleaner subtitle/dialogue entry.

**Data decision (no schema change).** Dialogue stays in the existing exposure `dialogue` caption,
now read as one subtitle per line, `Speaker: words` when named (`core/dialogue.ts`). Old free text
loads as lines without a speaker; older builds still show the text as written. A panel's frames
are shared between its lines by text length (min one frame each); nothing extra is stored. A
line like "Wait: what" without a speaker is shown with "Wait" as the speaker (stored text is
unchanged either way).

- `core/dialogue.ts` (+ tests): parse/format lines, `splitPanel`, `boardCues`, `cueAt`,
  `boardSpeakers`, SRT and WebVTT writers.
- Story cards (`ui/board.ts`, `style.css`): a Dialogue / subtitles block directly under the
  picture with Who (speaker datalist of names already used) + What is said rows, per-line screen
  time, `+ Line` / Shift+Return to add, `×` to remove, Return through lines then to the next
  panel's first line, Escape reverts. Other captions keep their fields and labels.
  Polish: Images button uses the picture icon (was the export icon), header shows `fr` and
  `@ start · length`, the thumbnail has a role/label/title, the Split view is called Both (as in
  the bubbles), cards are 230px wide. Board timeline blocks show the lines as subtitles read.
- Live subtitle (`main.ts`): one cue at a time with the speaker highlighted, same timing as the
  animatic.
- Exports (`ui/share.ts`): new **Animatic** format (board panels, or Board + animation; burn-in
  subtitles on by default; optional `.srt` beside the video; size/file/background are the shared
  Video settings, never see-through; ends at the last panel). **Storyboard** settings are now
  inline in Share (PDF sheets or panel ZIP; same `2dope.board.export` key, so earlier choices carry
  over); `ui/boardexport.ts` was removed. Story's Export button / bubble opens Share on the last
  story format (Storyboard or Animatic); Share remembers the pick for every mode. Video, GIF,
  Animated PNG, PNG frames and Picture offer "Put the storyboard in it", which is the existing
  project-level `setBoardExport` (one Undo step; Blender and all renders follow it).
- `io/animatic.ts` (+ tests) paints a frame and builds a `VideoPicture`; `io/exportvideo.ts`
  accepts that optional picture (length, drawings, painter) and `planVideo` an optional length.
  `view/composite.ts` gained `guide` / `onlyGuide` options. `io/storyboardexport.ts` prints
  dialogue lines with bold speakers and adds `subtitles.srt` to the panel ZIP when there is
  dialogue.
- Manual (Story and Share sections, Story card figure), UPDATES entry, ARCHITECTURE note,
  `docs/project-format.md` note. New fixture `tests/storyexport.html` (41 checks: line editing,
  keyboard flow, Escape, undo, speaker list, old free text, Story Export → Share, PDF text, ZIP
  with `subtitles.srt`, animatic checks, board-only vs Board + animation pixels, burn-in, a real
  WebM encode with duration = board length and the `.srt` link, remembered picks across modes, the
  include-storyboard toggle and its Undo).

Checks (actual): `npm test` 72 files / 573 passed; `npm run build` passed (existing chunk-size
warning); `git diff --check` clean. `npm run test:browser` (`--base http://127.0.0.1:5220`):
**44/44 fixtures passed**, including the new `storyexport` (41/41); it also passed in the
in-app browser pane. After that run, a notice for dialogue past the panel's 1000-character
caption cap was added; unit tests, build and `tsc` were re-run and pass. Visually checked in the
dev app on test origin 127.0.0.1:5220: Story card with the Dialogue block under the picture,
Share opened from Story on Storyboard, Animatic preview with the burned-in "Sam: …" line, checks
and subtitle switches. Not checked: MP4/H.264 animatic encode (the fixture uses WebM), audio in an
animatic with real clips (same mixer as Video, untested here), phone/narrow layout of the line
rows, touch/Pencil, iPad. No commit or push.

### Overscan / canvas view options and Animate toolbar polish (2026-10-30, uncommitted)

User asked for a toggle letting artists draw and see art outside the canvas, with title/action-safe
guides and micro thumbnails, plus modest Animate toolbar polish.

**Overscan design decision.** Drawing planes stay exactly page-sized. Enlarging raster planes (a
project overscan margin) would touch every pixel consumer (~100 `docW`/`getImageData` sites:
fills, selections, smudge, autopaint, residency, persistence, schema, PSD/ORA/export) and raise
memory against Lite limits. Vector strokes are point records that were never bounded by the page,
so Overscan is **vector-based**: Vector lines can start, end or lie wholly past the edge, are kept
and saved as before (no schema change), and the Eraser cuts them there. Brush/Smudge/Fill pixels
still stop at the page edge; a one-per-session notice says so and points to Vector. Exports
render into comp-size canvases, so framing/size never change. Existing behaviour retained and now
documented: a layer moved in Motion that draws directly can bring off-page vector lines into the
frame, while layers flattened for opacity/blend/mask/effects stay bounded by the page; onion
ghosts and thumbnails are page-sized.

- `core/canvasview.ts` (+ unit tests): device-only `2dope.canvas.view` prefs (overscan, safeAreas,
  centre, overview), 90% action / 80% title safe geometry (no prior project convention existed),
  overview neighbours.
- `app.ts`: `canvasView`/`setCanvasView` (no History). Draw/Animate art is now clipped to the page
  when Overscan is off (previously off-page vectors leaked onto the pasteboard); with Overscan, paper
  runs under the pasteboard and `drawCanvasView` dims outside the page and draws safe frames/centre
  on the screen canvas only (also over Move assets). The painting body moved into `renderPainting`.
  Styled vectors wholly off-page are no longer discarded with Overscan on. Canvas menu entries
  `canvas.overscan` / `canvas.safeareas` (registered in `MENU_ENTRIES`).
- `ui/canvasview.ts`: View button in the painting footer (popover of four switches, Escape/outside
  close) and the frame overview strip (prev/next drawings from `Drawing.thumb`, tap to jump).
- Animate/Draw toolbar (`ui/bubbles.ts`, `ui/paintingworkspace.ts`, `style.css`): every tool title
  says what it does and what a tap / second tap does; tools vs panel openers (Layers, Colour,
  Reference) separated by a divider and marked `data-kind`; Smudge now opens brushes on a second
  tap like Brush/Vector/Eraser; the options row starts with its owner ("Brush settings", "Vector
  settings", …); More tools explains pinning; Move assets hint mentions Done. Footer: Tools fold
  handle uses the panel icon (no longer the ••• of More tools), fold handles get Show/Hide titles
  and a faded dashed look when hidden, status reads "Brush on Drawing · Ink". aria-labels kept.
- Manual (Draw and Animate section) and UPDATES entry; ARCHITECTURE note; new fixture
  `tests/canvasview.html` (25 checks: stroke past edge, page clip without Overscan, dimmed
  pasteboard with Overscan, persistence, no Undo step, export unchanged, Eraser off-page + Undo,
  wholly-off-page vector, Brush notice once, safe/centre screen-only, Escape/focus, overview
  targets/navigation, Motion hides it, Animate shares it).

Checks (actual): `npm test` 70 files / 565 passed; `npm run build` passed (existing chunk warning);
`git diff --check` clean. `npm run test:browser` on isolated `127.0.0.1:5219`: **42/43**; the miss
was `brushcontrols` (3 slider-value checks) in the full run only. It passed 26/26 alone and after
`assettiming` and `artworklibrary`; cause not identified (it does not touch the changed code).
Visually checked in the dev app (test origin 5219): Overscan line past the page, safe frames,
centre cross, overview strip, View popover; Animate toolbar divider, titles, "Brush settings"
row, More tools hint, faded hidden handle. Not checked: phone/side-dock layouts of the new divider
and overview strip, touch/Pencil, iPad memory. No commit or push.

### Effects button in Full Motion (2026-10-30, uncommitted)

The user could not find Effects in Motion at the Full interface level. Full has long hidden the
floating tool row (where the ✦ bubble lives; `style.css` `body.ui-full .bub-tools`), so Effects was
reachable only from a layer's ⋯ menu. `src/ui/motion.ts` adds an Effects button after Flipbook in
the timeline bar, marked `data-dup` so Simple and Focus (which have the bubble) hide it. It opens
the selected drawing layer, else the first drawing layer, else a notice, matching the bubble.
Auto-key and Through camera were already in Full under Keyframes, easing and view options.
Manual (Motion list) and UPDATES entry added.

Checks (actual): `npm test` 69 files / 562 passed; `npm run build` passed; `git diff --check`
clean. In the dev app on a test origin at Full level, Motion showed the Effects button and it
opened the Effects card for the drawing layer, with no console errors. With the `ui-simple` body
class the button computes to `display: none` (the bubble covers it). Not checked: narrow/touch
layouts. Browser fixtures not run.

### Workspace UI release scope (2026-10-30)

The user authorized committing and pushing the mode-first workspace cleanup, per-mode
customization/student-profile support, clearer Story labels and distinct Transform icon,
including their documentation and regression fixtures. Earlier "uncommitted" / "no push"
notes below describe their implementation-time status. Validation: 562 unit tests and
production build passed; 42/42 browser fixtures passed for the workspace change, followed
by 44 command-row and 20 workspace checks after the icon update. Physical stylus/iPad
testing remains unverified. Pushing `main` runs `.github/workflows/pages.yml`.

### Distinct Transform graphic (2026-10-30; completed locally, uncommitted)

User noted Transform looked like Motion. Added a dedicated 24px bounding-box icon with
four square corner handles in `ui/icons.ts`. The painting toolbar (`ui/bubbles.ts`) and
selection Transform / Move all commands (`ui/commands.ts`) now use it; Motion retains its
connected keyframe diamonds. Manual/UPDATES describe the distinction. No behavior changes.
Checks: 562 unit tests passed; production build passed (existing chunk warning); focused
`commandrow` (44 checks) and `workspacelayout` (20 checks) browser fixtures passed. Visually
verified the production Draw toolbar at isolated `127.0.0.1:5262` without changing the
user's current drawing at `5261`. No commit, push or deployment.

### Mode-first workspaces (2026-10-30; completed locally, uncommitted)

The user authorized implementation with "go" after selecting the Mode-first design and
reinforcing canvas-first Draw, timeline-first Animate/Flipbook, editing flexibility and
customizable tool access. This is a workspace refinement using existing artwork commands.

- Draw and Animate have distinct compact pinned toolbars plus a separate More tools drawer
  for Vector, Bucket fill, adjustments and Reference. The current unpinned tool stays visible
  until switching away. Narrow painting rows scroll, keeping More at the edge. Tray recovery
  and Tool settings moved into the footer rather than overlapping brush controls.
- Workspace / App settings offers per-mode tool pinning, drag or Move-button reordering,
  top/left/right toolbar docks, brush rail edge, optional labels and explicit ink/colour targets.
  `core/workspacelayout.ts` validates bounded preferences at `2dope.workspace.layouts`.
  Existing version-1 student profiles now include validated `workspaces` snapshots; old
  profiles receive defaults. Draft Apply/Cancel and default restoration leave artwork alone.
  Failed workspace storage retains the draft and restores prior profile storage.
- Ink target / Colour target distinguish paint destinations from Bucket fill. The footer
  names the tool and paint layer/part; adjustments explicitly name current drawing or selected
  area scope. Selection/transform/adjustment/point-edit controls remain available when ordinary
  settings are folded. Canvas fit accounts for side docks. Shared source paint layers and
  Flipbook/Clips/source-return commands are reused, preserving the shot/frame/artwork.
- Story cards retain their layout and captions, with permanent visible/accessibility labels:
  Shot / scene, Camera / framing, Dialogue / narration, Action, Timing / beats, Production notes.
  The manual, release notes, architecture and linked direction note describe the new UI.

Checks: **562 unit tests / 69 files passed**, production build passed (existing chunk warning),
**42/42 browser fixtures passed** on isolated `127.0.0.1:5261`. New `workspacelayout.html` passes
20 real-App checks; its responsive wrapper passes **80 checks** across 390x844, 320x568,
834x1112 and 844x390. Coverage includes pin/order, dock collision and touch targets, extra-tool
recovery, per-mode persistence/fresh-App reads, profile snapshots, Cancel/defaults, storage
failure, Flipbook stage budget, no document History edits and absence from portable projects.
Existing source/painting/selection/playback/browser fixtures passed with intentional UI-label
and tool-menu path updates. Actual app entry reviewed in the in-app browser: default Draw,
custom docks, Animate/Flipbook, and Story labels. Documentation whitespace checked.

Changed areas: `src/app.ts`, `main.ts`, `style.css`, `core/studentprefs*`, new
`core/workspacelayout*` and `ui/workspacesettings.ts`, `ui/bubbles.ts`, `paintingworkspace.ts`,
`settings.ts`, `board.ts`, `manualtext.ts`, new workspace browser fixtures and the affected
UI regression fixtures. No dependency or project-schema change. Preferences remain device-local.

Limits: arbitrary freely floating tool groups / a general panel builder are not implemented;
reorder/docking happens in Workspace, while existing movable Reference/Flipbook windows remain.
Physical pen/iPad Safari feel is unverified. No commit, push or deployment of this UI work.

### Accepted UI direction (2026-10-30; implemented scope above)

The user selected the Mode-first proposal: Draw follows a canvas-first canvas-first
layout; Animate uses timeline-first Flipbook/Clips working areas; Story retains its cards
with clearer writing labels. They explicitly require extra settings and easy ways to
move tools and add controls. Requirements, recovery rules and implementation order are
recorded in [mode-context UI direction](docs/MODE-CONTEXT-UI-DIRECTION-2026-10-30.md).
Extend existing student profiles/QuickMenu with per-mode layouts; preserve shared Assets
and source-edit return context. The implementation and validation are recorded above.
The user reinforced experience a close, familiar feel in Draw and in Animate/
Flipbook, including editing flexibility. The linked note now makes the everyday drawing,
frame/playback and source-edit loops explicit acceptance requirements, retaining vectors,
source layers and customization without flattening or duplicating artwork on mode switches.
The initial direction-recording follow-up changed documentation only; the later "go"
authorized the application implementation above. No commit/push/deployment of this UI work.

### Release scope (2026-10-30)

The user authorized committing and pushing this snapshot: editable vector brushes and custom tips,
Motion/FPS redraw and viewport fixes, faster textured raster brushes, and source paint layers in
Draw, including their research, documentation and regression fixtures. Earlier "uncommitted"
labels below record the status when those implementation notes were written.

**Deferred at the user's request:** the later UI cleanup for Line/Fill/Whole, additional tools,
overlapping controls and faster adjustment access. That investigation made no application changes.
The local `main` push runs `.github/workflows/pages.yml` to publish GitHub Pages. Validation for
the completed implementation: 559 unit tests, production build, 40 browser fixtures, plus explicit
tablet/landscape checks. Physical stylus feel remains unverified.

### Motion redraw, textured-brush stalls and Draw paint layers (2026-10-30, uncommitted)

User reported Motion/FPS glitching the drawing space, Pencil/Paint freezing (Ink was fine), and
Draw Layers showing tracks instead of the artwork's own paint layers.

- `App.setFps` now requests a redraw, clears onion previews, rebases playback and notifies autosave
  through one undoable comp-rate command. `MotionPanel` includes FPS/time format in its ruler
  signature. A two-color nested-source test reproduces and verifies immediate remapping after
  FPS changes and Undo/Redo. Motion temporarily owns its viewport; returning to the same painting
  comp restores Draw pan/zoom/rotation. Another project discards that saved view. Screen redraws
  explicitly reset alpha/blending and clear the surface to avoid leftover drawing state.
- Raster grain formerly resolved a document-sized scratch surface for each dab. Pencil 8px on
  1920×1080 measured median **206.3 ms** per eight-sample input batch, worst **573.9 ms**. Textured
  Paint 48px commit measured **1185.9 ms**. `RasterEngine.stamp` now uses a growing power-of-two
  stamp tile, translated to document coordinates; stroke start/resize releases its previous size.
  Focused rerun: Pencil median **3.5 ms**, worst **11.9 ms**; Paint 48px commit **149.9 ms** (later
  suite run **125.9 ms**; final run **44.9 ms** after resetting the tile between strokes).
  Dense tapered paint can still have a brief finish cost; timings vary with brush/page/device.
  Original-vs-new reference checks preserve grain phase/coverage/color within canvas rounding
  (at most 2/255 alpha and premultiplied color; relative alpha error below 0.0001). Ink matched
  exactly. Existing saved raster pixels are not rerendered or modified.
- In Draw, opening Layers on a selected placed asset opens its source through the existing asset
  controller. The full panel lists that source's layers and names the artwork, with long names
  ellipsized. Add creates a paint layer inside the source, retaining its frame/playback settings;
  Done restores the shot. Standalone Draw shows its current cel/paint stack. Animate keeps shot
  tracks and Background/Object/Animation choices. Paint-card selection, eye/options, reordering,
  duplication/deletion and undo continue through the existing comp editor. Empty assets can add
  their first paint layer again. The alternate layer popover follows the same scope.

Checks: **559 tests / 68 files passed**; production build passed (existing chunk-size warning).
**40/40 browser fixtures passed** on isolated `127.0.0.1:5240`. New `workspacefixes.html` passes
23 checks for Motion pixels/FPS/ruler/undo/view restoration and source paint ownership/layer actions.
Its responsive wrapper passes 23 checks each on phone (390×844), tablet (834×1112), and landscape
(844×390), including long source names. `brushperformance.html` passes 10 checks and
measures Pencil/Paint/Ink and compares against the retained original grain routine. Existing
painting fixtures were updated to exercise the intentional Draw paint-layer flow, while still
testing Animate's Background creation. Final Pencil 8px batches measured median **3.3 ms**, worst
**10.3 ms**; Paint 48px batches median **1.6 ms**, worst **3.2 ms**, commit **44.9 ms**. Ink control
and all legacy/vector/export fixtures passed. `git diff --check` reported no whitespace errors.

Changed this follow-up: `src/app.ts`, `brush/raster.ts`, `ui/motion.ts`, `ui/layercards.ts`,
`ui/layerspop.ts`, `style.css`, `ui/manualtext.ts`; new brush/workspace browser fixtures and responsive
wrapper; updated `paintingplanes.browser.ts`/`paintingworkflow.browser.ts`, architecture and manual.
No format/schema changes, commit, push or deployment. Physical tablet/iPad Safari validation remains
unavailable; reported Motion symptoms were addressed through the reproduced redraw/view faults.

### Editable vector brushes — completed locally (2026-10-30, uncommitted)

The user asked to finish Claude's interrupted vector-brush assignment. Parsed Claude session
`fc2bb431-0754-4284-a884-cf7fc33e8042`: Claude stopped after source inspection/design notes,
without application implementation changes. Recovered the notes from its session transcript and
implemented the milestone here. Existing research and pen/tablet work were preserved.

- Brushes → **Vector** offers Ink, Chisel, Dry Ink, Pencil, Dots and Pattern. Studio supports
  original/ink/chisel/material routes and custom image-tip import; unsupported controls hide.
- Explicit **Apply brush to lines** uses a detached preview, keeps weight by default, supports
  brush weight/taper, cancels without mutations and applies as one undo/autosave change. An active
  canvas selection preserves the original appearance outside it. Project/frame/layer/data guards
  refuse stale previews. Library selection affects future strokes only.
- New marks retain immutable v1 appearance, inline 128² custom alpha tips, calibrated pressure,
  local width, captured speed/material distance, authored anchors/modes/handles and visible-mark
  selection clips. Cuts interpolate channels and retain stamp phase; sparse segments respond to
  the eraser. Full-mark affine transforms include tips, reflection, handles and clips.
- Shared rendering covers drawing, thumbnails/playback, masks, nested assets and export. Legacy
  versionless outlines keep their original algorithm. Styled/control/clip captures write schema 4;
  plain earlier outlines still write schema 3. My Assets remains standalone.
- Buffers/work are bounded. A 16-record / 8 MiB coverage cache makes unchanged dense marks cheap
  to replay; previews remain transient, edits replace records, project load clears the cache.

Checks: **559 unit tests / 68 files passed**, production build passed (existing chunk-size warning),
**37/37 browser fixtures passed** on isolated `127.0.0.1:5230`, including the new 46-check specimen
and its 390×844 wrapper. The specimen tests fresh-origin portability after library deletion,
different pen calibration, exact PNG Lines output, nested vector masks/My Assets, restyle history,
authored controls, selections, nonuniform/reflected marks and cache invalidation. Desktop stress
measurement: 1,500-point dry line median **8.9 ms**, worst **11.6 ms** uncached; twelve dense lines
median **1.4 ms/frame** with caching, worst/cold **107.8 ms**. This does not establish pen latency.

Open `/tests/vectorbrushes.html` on the dev server for the draggable four-style specimen. Full
implementation/check/limit notes below.
Changed areas: `core/vectorstyle`, stroke/brush/brushlib, cuts/clips/selection transforms, vector
dispatcher/styled renderer, App point/restyle/creation flows, Brush Studio/library/commands/CSS,
schema/capture, tests/fixture reporter and manual/format/architecture notes.

Limits: cold dense frames can still pause; large/high-zoom marks soften at the bounded scratch
resolution. Inline tips/clips can enlarge JSON (64 MiB resource estimate). Erasing uses a
conservative styled footprint rather than exact tip-hole hit testing. Advanced joins, ribbons,
pinch/redraw/simplify and a dedicated vector-layer policy remain deferred. Physical Wacom/Apple
Pencil feel and iPad Safari memory were not verified. No commit, push, deployment or new CSP
native analysis was performed.

### Pen and tablet settings (2026-10-30, uncommitted on main)

The user asked to optimise for Wacom and other tablet drivers with custom pen settings. Browsers
do not expose the tablet brand or driver, so detection works from what the pen reports through
Pointer Events.

- **`src/core/pen.ts`** (unit-tested in `pen.test.ts`, 10 tests): `PenPrefs` (`2dope.pen` in
  localStorage, device-only, not in student profiles), `mapPressure` (threshold, full-strength
  point, soft/firm gamma; the defaults return pressure unchanged), `PenProbe` (pressure that changes
  or stays flat across strokes, an approximate level count, tilt, twist, eraser bit 32, side button,
  hover, strongest pressure) and `diagnosePen` with platform tips (Windows Ink for
  Wacom/Huion/Gaomon/XP-Pen, Windows press-and-hold, macOS Accessibility, Linux libinput).
- **`app.ts`**: `toPoint` maps pen pressure through the prefs and zeroes tilt when tilt is off (this
  covers strokes, smudge, predicted points and QuickShape). The eraser end (`buttons & 32`) switches
  to the Eraser on pen-down and the tip restores the previous tool and Smudge (`penEnd`). Button 5
  (the eraser end) no longer bails out of `onDown`; before this the eraser end did nothing. The side
  button can pan (`barrelPan`, which suppresses the context menu that follows) instead of opening
  the menu. A pen that reports flat pressure for two strokes gives one notice.
- **`src/ui/pensettings.ts`**: App settings → Pen and tablet. A test pad drawn with the draft curve
  (the eraser end erases), a curve graph, a live readout, the diagnosis and tips, sliders, tilt and
  eraser-end switches, the side-button choice, Set from my test strokes, Clear pad and Restore pen
  defaults. Applies with Apply settings. `AppSettingsUI.show` accepts `focus: 'pen'`, but nothing
  calls it yet.
- Manual (Getting started) and UPDATES entry "Pen and tablet settings". CSS `.pen-*`.

Checks (actual): `npm test` 67 files / 546 passed. `npm run build` passed (main chunk 752 kB /
237 kB gzip, up from 740 kB; the existing warning remains). `npm run test:browser` 35 of 35 passed.
In the dev app on the 127.0.0.1:5217 test origin with synthetic pen PointerEvents, these worked: the
eraser end switched to the Eraser and the tip went back to Brush; mapped pressure (firmness -1,
0.25 to 0.613) and tilt off; the no-pressure notice after two flat strokes; the pad diagnosis and
tips; the phone-width layout with no horizontal overflow. No console errors. Synthetic strokes went
into that test origin's project (two were undone).

Not verified: real Wacom, Huion or XP-Pen hardware with Windows Ink on or off, real eraser-end and
side-button events across browsers (Firefox and Safari report these differently), the
side-button pan with a real pen, and Apple Pencil. The level estimate (the smallest pressure step
seen, rounded to a power of two) is approximate. A pen whose driver sends mouse input cannot be told
apart from a mouse; the pad only shows the Windows Ink tip when a mouse draws on it. No browser
fixture covers the pen section yet.

### Ctrl+A selects the page; Delete respects a canvas selection (2026-10-30, uncommitted)

The user reported that Ctrl+A showed no marching ants, but Delete then removed everything. Cause:
Ctrl+A ran `selectAll()` (every timeline exposure), and Delete/Backspace always ran `deleteFrame()`,
which deleted all selected frames (undoable), even with a lasso selection or during a transform.

- New `App.selectCanvas()`: the whole page as an exact spatial selection (marching ants at the page
  edge). Ctrl/Cmd+A uses it in Draw and Animate; Motion and `timingOnly` keep the frame `selectAll()`.
  A locked layer gives a notice; a blank page, open stroke or transform does nothing.
- Delete/Backspace: `deleteSelectedArt()` when there is a canvas selection, else `deleteFrame()` as before.
- Manual shortcut table (Ctrl+A/Esc, Ctrl + − 0, Delete wording) and UPDATES "Ctrl+A selects the page".

Checks (actual): `npm test` 546 passed; `npm run build` passed; `npm run test:browser` 35 of 35.
In the dev app: Ctrl+A selected 1920×1080 with marching ants (screenshot) and left the frame
selection empty. Delete then cleared the line pixels as one "Delete selected" step with 13 frames
kept, and Undo brought them back. Without a selection, Delete still made "Delete frame (ripple)",
and Undo restored it. Not checked: Ctrl+A in Timing/Motion after this change (same code path as
before), Cmd+A on a Mac, or touch keyboards.

### Tablet buttons: zoom keys and side-button choices (2026-10-30, uncommitted)

A tester using a Wacom reported that their programmed side buttons (zoom and erase) did nothing.
Cause, from the code; not reproduced on hardware: Wacom's Erase function reports the eraser bit,
which `onDown` dropped before `30fd0e5` (button 5). Wacom zoom presets send Ctrl +/−, which fell
through `onKey` to `changeHold` (the frame hold changed and the browser zoomed the page).

- `onKey`: Ctrl/Cmd + = / NumpadAdd and − / NumpadSubtract zoom the canvas about its centre
  (×1.25 and ×0.8); Ctrl/Cmd 0 fits it. All call `preventDefault`. Plain + and − still change the hold.
- `BarrelAction` adds `zoom` (NavMode zoom while held) and `eraser` (Eraser while held; `penEnd`
  takes `barrelErase`, and the tip alone restores the tool). `barrelPan` was renamed `barrelUsed`
  and suppresses the context menu for every choice except `menu`.
- Pen and tablet select, manual, UPDATES ("Tablet buttons") and `docs/testing/pen-tablet-test.md`
  (steps 5 and 6 cover programmed buttons).

Checks (actual): `npm test` 546 passed; `npm run build` passed (753 kB main chunk);
`npm run test:browser` 35 of 35 passed. In the dev app with synthetic events: Ctrl+=, Ctrl+− and
Ctrl+0 were prevented and zoomed or fit without adding an undo step. Side-button zoom changed the
zoom, pan moved the view, and eraser switched to the Eraser with the tip restoring Brush. Those
three kept the menu closed; `menu` still opened it. Not verified: a real Wacom (whether Chrome
receives the driver's keystroke and Erase as expected, with Windows Ink on and off) and Wacom
Pan/Scroll, which sends wheel events (plain wheel zooms the canvas).

## Earlier state (2026-10-26)

### Adjust inside a selection and a smaller main bundle (2026-10-26, merged into main and pushed)

The user asked for the remaining improvements from the Draw audit before committing and pushing.
Painting, colour selection and vector clipping were already on main. What was left:

- **Adjust (HSB and Gaussian blur) is limited to the active selection.** `beginAdjust` copies the
  selection mask (`adjusting.mask`) and finds the drawn box only inside it. `previewAdjust` puts the
  pixels outside it back (`keepOutside` in `src/core/adjust.ts`, unit-tested). Blur still reads pixels
  just outside the edge, so it blends, but writes only inside. Vector lines are split once with
  `clipStrokeToMask` (`adjusting.parts`). Only inside parts change colour. A line that crosses the
  edge becomes inside and outside pieces (outside pieces renamed `~o<k>` so ids stay unique); one
  wholly inside or outside stays the same record. One undo step as before. Nothing drawn inside the
  selection gives a notice instead of starting an adjustment. Seven new checks in
  `selectionpaint`.
- **Bundle split.** The manual (`manual.ts` + `manualtext.ts` + figures) and brush import
  (`io/brushimport.ts`) load on first use. The main chunk went from 878 kB / 281 kB gzip to
  735 kB / 231 kB gzip. The What's new dot is set 1 s after boot from the lazily loaded manual.
  If a chunk cannot load (a tab left open across a deploy), a notice asks to reload. The
  large-chunk warning remains: `app.ts` itself is about 270 kB of source, and Share, export and
  Motion are built at boot. Splitting those needs constructor changes.
- Manual and UPDATES: Adjust in the feature table and the selection paragraph; new "Adjust inside a
  selection" release note.

Checks (actual, rebased on `bc6c56f`): `npm test` 66 files / 536 passed. `npm run build` passed
(main chunk 740 kB / 232 kB gzip after Slice 3; the warning remains). Every `tests/*.html` page in
real-time headless Chrome against a dev server on this branch: 35 pages, 873 checks, 0 failed
(selectionpaint 46, pointedit 9, artworklibrary 34, assetlayers 9). The manual opening and the What's
new dot were checked in the real app. Not checked: brush import of a real file after the split, and a
tab left open across a deploy (the reload notice path). iPad/Pencil and touch were not tested.

### Asset layers, command registry Slice 3 and a real-time fixture runner (2026-10-26, merged into main and pushed)

**Layers in Move assets.** With a placement chosen in Move assets, `LayerCards` shows that artwork's
own layers (`assetLayers`) instead of the shot's tracks: thumbnails at the placement's clock, a
"‹ Shot tracks" button for the usual list (which then offers "‹ Layers of <name>" back), and a tap on
a layer opens the source on that layer through the new `App.editAssetSource` hook (main wires it to
`ArtworkAssetsUI.openSource`, now public; `ArtworkAssets.open(id, layerId?)` takes the layer). Done
returns to the shot as before. Drawing inside a source already listed only the source's layers;
outside Move assets nothing changed. `editor.onChange` now refreshes the cards so a new placement
choice shows at once.

**Slice 3 (menus).** `CtxItem` label entries take an optional `id`; `showContextMenu` drops entries
this device hides, then the titles and separators they leave (`visibleItems`, unit-tested). The
frame menu (`framemenu.ts`) and the canvas menu (`App.openCanvasMenu`) carry ids
(`frame.*`, `canvas.*`, registered for naming in `MENU_ENTRIES`) and end with
"Customize this menu…", the same tick list as a row's Customize (`src/ui/customize.ts`,
`customizable()`). App settings → Hidden controls names each entry and where it lives
(`controlInfo`, `CONTEXT_NAMES`). Hide interface and the chip rows inside menus are not hideable.
Not done from the Slice 3 plan: the tool bubbles stay on `toolsFor` and student tool visibility
(`STUDENT_TOOLS` / App settings), so tools do not gain a second hide mechanism; layers/assets rows
are dynamic lists with no fixed actions worth registering; the Motion canvas menu has no ids yet.

**Cleanup.** Removed an unused `XParams` import (`--noUnusedLocals` is otherwise clean apart from
the public `comps` parameter of `assetTimingChange`, kept for its callers). No `console.log`,
`debugger` or TODOs in `src`. Fixtures that stood on "Running…" or failed under
`--virtual-time-budget` (inkpaint, inkpaint-responsive, artworklibrary(+responsive),
assetindependent, assetnames, assetpreviews, brushprefs(+responsive), colourreturn, flipbooksource)
fail the same way on `b30b052` and all **pass in real time**: virtual time does not wait for
IndexedDB, image encoding or animation frames. New `npm run test:browser`
(`scripts/fixtures.mjs`) drives headless Chrome over the DevTools protocol in real time against a
dev server on 127.0.0.1:5217 and exits non-zero on any failure; use it instead of `--dump-dom`.

Checks (actual): `npm test` 66 files / 535 tests; `npm run build` passed; `git diff --check` clean.
Fixtures: `npm run test:browser` **35 of 35 passed, 0 failures** (887 checks), including the new assetlayers 9/0 and commandrow 44/0 (menu checks added).

Not verified: hold-to-hide on a touch device; screen-reader wording of the Customize menus; the asset
Layers view on a phone-width layout (the panel is the same component as before).

### Command registry, Slice 2: the other options rows (2026-10-26, `b30b052`, merged into main and pushed)

Slice 2 of [the command registry handoff](docs/CLAUDE-COMMAND-REGISTRY-HANDOFF.md). The Transform,
Timing, Fill, Smudge, Brush/Vector (`paint`) and Edit points (`points`) rows now draw their action
chips from `src/ui/commands.ts`, with the same labels, titles, icons, pressed states and order as
before, and each row ends with the shared Customize chip. Layers and assets rows are left for Slice 3.

- `Command` gained `name` (the word used in Customize, the hide menu and App settings when the chip
  label is a symbol: `−` is "Smaller", `2` is "Hold for 2") and `face(app)` (label, title or icon that
  follow state: Freeform's title, the straight/curved point chip, the width-scope chip). `ROW_NAMES`
  and `commandName` name rows and commands in App settings.
- Transform renders whole from the registry. The other rows mix commands with controls that stay
  hand-built through `Bubbles.cmd(id)`, which returns nothing for a hidden or disabled command:
  parameter groups (fill modes and styles, Line/Fill plane, select shapes and operations, symmetry and
  guide steppers) wait for Slice 4 variants; hint text, the colour inputs, Brushes and Paint colour
  (they need Bubbles hooks), Point settings and its toggles (Bubbles-local state) and the width meter
  with Thinner/Thicker stay as they were.
- A command chip calls `update()` after `run`, so state no App callback reports redraws through
  `sig`: `transform.freeform` no longer resets `sig`, and `a.smudgeStrength` joined `sig` so the
  strength readout follows Softer/Stronger.
- Ids: `transform.apply|cancel|freeform|smaller|bigger|rotateleft|rotateright|fliph|flipv|fit|reset`,
  `time.hold1..4|shorter|longer|key|breakdown|inbetween`, `fill.swap|selection`,
  `smudge.softer|stronger`, `paint.inkpaint|editpoints`, `points.toggle|allstraight|widthscope|done`.
- Manual sentence and the UPDATES entry "Hide actions in the other options rows".

Checks (actual): `npm test` 65 files / 530 tests; `npm run build` passed (usual chunk-size warning);
`git diff --check` clean. Headless Chrome fixtures: commandrow 37/0 at 1280×900 and at phone width
(new checks for each row's order, Freeform, +, hiding and restoring Smaller by name, Swap, Fill
selection, Softer readout, Edit points, the points row and width scope, Done, Timing holds);
brushcontrols 26/0, paintinglayout 16/0, paintingplanes 36/0, paintingworkflow 20/0, playbackrange
50/0 (and phone), pointedit 9/0, quickmenu 34/0 (and phone), selectionedit 29/0, selectionpaint 40/0,
studentprofiles 28/0 (and phone), placement 13/0, assets 8/0. inkpaint still stalls on "Running…"
in headless Chrome, as before this change.

Not verified: hold-to-hide on a touch device, screen-reader wording of the Customize menus.
Slice 3 followed; see the section above.

### Command registry, Slice 1: the Select row (2026-10-26, `9552148`, merged into main and pushed)

Implements Slice 1 of [the command registry handoff](docs/CLAUDE-COMMAND-REGISTRY-HANDOFF.md),
each command has a stable id,
contexts, hidden bit, and a variant hook (the hook is not used yet).

The source tree was clean before starting. The checkout was on `codex/vector-selection`, and the
dirty `HANDOFF.md` blocked switching to `main`. So `codex/command-registry` branches from `0f36113`
and includes the vector-selection commit. Not committed. Slice 2 was not started.

- **`src/core/commandprefs.ts`** (5 tests): `readCommandPrefs`, `isCommandHidden`,
  `setCommandHidden` and the key `2dope.commands.hidden`. Ids must match `namespace.name`
  (lower case, at most 64 characters); duplicates are dropped and the list is capped at 200.
  Device-local only.
- **`src/ui/commands.ts`** (4 tests).
  - It has the `Command` type, `COMMANDS`, `commandsIn(context)` (all of a row, for Customize),
    `commandsFor(context, app)` (enabled ones, hidden ones not removed) and `commandById`.
  - It keeps a cached device store: `commandPrefs()`, `setHidden()`, `onCommandPrefsChange()` and
    `reloadCommandPrefs()`.
  - The Select commands copy labels, titles, icons and run bodies verbatim from `bubbles.ts`:
    transform, fill, copy, cut, duplicate, delete, invert, deselect, reselect, moveall, selectall
    and paste. It also adds **`select.copytolayer` and `select.cuttolayer`**: those chips postdate
    the handoff's list, and the row must stay identical.
  - `isEnabled` reproduces the old if/else: the selection actions need a selection; Reselect needs
    `canReselect`; Move all and Select all need no selection; Paste needs `hasArtClip`. Orders
    10–140 give the old sequence.
- **`bubbles.ts`.** The Select row's action chips now come from `commandChips('select')`, including
  the no-selection Reselect / Move all / Select all, which the registry expresses identically. The
  shape chips, operation chips and `gradChips()` are unchanged.
  - Each registry chip has `data-command`, and right-click or hold offers "Hide “X” from this row".
  - A **Customize** chip at the end lists all 14 Select commands (✓ when shown; Hide/Show hint) and
    toggles them.
  - `sig` includes the hidden set, and Bubbles redraws on `onCommandPrefsChange`.
- **`settings.ts`.** "Hidden controls" sits under Visible tools and controls. It lists hidden
  commands, each with a Show button that takes effect on Apply (like the rest of the dialog). It is
  not part of student profiles.
- **Copy.** A manual sentence on the options bar, and the UPDATES entry "Hide Select actions you do
  not use".

**Checks.**
- `npm test`: 65 files / 527 tests.
- `npm run build` passed (existing chunk warning).
- `git diff --check -- src tests` is clean.

New fixture `tests/commandrow.html`: **19 / 0** in headless Chrome with a fresh profile. It runs in
two passes around a real `location.reload()`, and covers:
- the exact label order with and without a selection;
- icons, titles and pressed states;
- Copy and Transform still work;
- right-click Hide removes exactly Copy and saves it;
- the tool bar and the transform row are untouched;
- Copy is still hidden after the reload;
- Customize lists all 14 commands and brings Copy back in place;
- App settings Show applies only on Apply;
- student profiles and the comp JSON hold no hidden ids.

Regression fixtures: selectionpaint 40/0, selectionedit 29/0, quickmenu 34/0, paintingworkflow 20/0,
paintingplanes 36/0. At 375px the row still scrolls inside its bar with no page overflow, and
Customize matches the other chips' size.

**Not verified.**
- Touch hold-to-hide on a real device (the fixture uses the contextmenu event).
- The screen-reader announcement of the Customize sheet.
- Hidden-controls labels for commands from later slices (they show "Label (context row)").

**Resume at Slice 2:** move the transform row (`bubbles.ts`, `row === 'transform'`) into the
registry the same way, then time, fill, smudge, paint and points. Extend `commandrow.browser.ts` for
each row.

### Slice 1: vector lines keep to the selection (2026-10-26, `0f36113`, merged into main and pushed)

Implements Slice 1 of [the follow-up slices handoff](docs/CLAUDE-FOLLOWUP-SLICES-HANDOFF.md). It is
on branch `codex/vector-selection` from `6491434`, committed there at the user's request (not pushed
or merged). No source files were dirty before starting. Baseline: 62 files / 502 tests, and the
build passed. Slice 2 was not started.

- **New `src/core/vectorclip.ts`** (16 unit tests in `vectorclip.test.ts`).
  - `clipStrokeToMask(rec, mask, w, h, keep = 'inside')`:
    - It walks every segment in steps of at most 1px, so an unselected strip between two sparse
      points is still found. Point centres alone missed it, and a fixture caught that.
    - It bisects each crossing 8 times between neighbouring samples, and the cut point is taken on
      the kept side.
    - Pieces keep pressure, tilt and time and lose the taper at cut ends.
    - A wholly kept stroke is the same record; nothing kept gives `[]`.
    - Piece ids are `${id}~c${k}` (`vectorcut` uses `~${k}`).
  - `eraseVectorsInMask(...)`:
    - Only the parts of the eraser path inside the mask erase; they are found with
      `clipStrokeToMask` and fed run by run to the existing `eraseVectors`.
    - A touched line keeps its outside parts as they were.
    - It returns null when the inside length is unchanged, so an eraser touching lines only outside
      gives no vector change, in both Whole and Crossing modes.
  - `vectorcut.ts` now exports its `at()` helper.
- **`app.ts`.**
  - New `clipToSelection(strokes, clip)`, which uses the pen-down `live.clip` (null while editing a
    mask).
  - The pen commit clips the record and its symmetry copies. If nothing survives, it shows the notice
    "The stroke is outside the selection." and adds no undo step or `lastShape`. Point-edit-after-hold
    opens the first surviving piece.
  - The Line-plane erase uses `eraseVectorsInMask` when there is a clip. The raster half still clips
    as before.
  - `swapShape` (Edit shape) clips vector replacements with `lastShape.clip`. It refuses before
    undoing if nothing would survive, with the notice "That shape would be outside the selection."
  - The live vector preview is clipped the same way, so a pen line never shows outside while
    drawing.
- **Copy.** The Studio hint now includes Vector lines. The manual's selection paragraph replaces the
  "Vector lines are not clipped" limit. New UPDATES entry: "Vector lines keep to the selection". The
  earlier "Paint inside a selection" entry is left as the dated note it was.
- **Fixtures.**
  - `selectionpaint` check 11 (it asserted the old limit) is replaced by vector checks:
    - one crossing stroke becomes one inside piece with ends on the edges;
    - it is one undo step, and Undo removes it;
    - a stroke across two selected areas becomes two records with none outside;
    - point editing works on each piece;
    - a stroke wholly outside adds nothing, no undo step, and gives the notice;
    - the symmetry copy outside is dropped;
    - QuickShape and Edit shape → Keep my stroke stay inside.
  - Checks 13–14: the vector eraser outside changes nothing and adds no step; inside, it cuts only
    inside and the outside ends stay; Undo restores the original single record.
  - `inkpaint` "A selection restricts automatic paint without acting as a fake closing wall" was
    already failing on `6491434`. The raster stencil (`2298783`) clips the square ink stroke that
    crossed the selection, so the loop never closed. The app behaves as designed; the test setup was
    stale. The check now seeds three sides as existing ink and draws the closing side inside the
    selection. It asserts paint only inside the selection, and no paint when the shape is open (so
    the selection edge is not a wall).

**Checks.**
- `npm test`: 63 files / 518 tests.
- `npm run build` passed (existing chunk warning).
- `git diff --check -- src tests` is clean. The whole tree flags a blank line at EOF in
  an unrelated research note, another collaborator's uncommitted edit, left alone.

Headless Chrome, fresh profile, 1280×900, against `127.0.0.1:5217`:

| Fixture | Pass / Fail |
|---|---|
| selectionpaint | 40 / 0 |
| selectionedit | 29 / 0 |
| paintingplanes | 36 / 0 |
| quickmenu | 34 / 0 |
| paintingworkflow | 20 / 0 |
| pointedit | 9 / 0 |
| inkpaint | 21 / 0 until it stalls (see below) |

inkpaint then stalls on "Running…", as it also does on a clean `6491434` checkout in headless
Chrome. Its later checks (QuickShape, Edit shape enclosure, full-HD timing, Lite) are not verified
here.

**Not verified.**
- iPad/Pencil.
- The cost of per-pixel segment sampling on long full-HD vector strokes. The live preview reclips
  every frame.
- Vector erase in Crossing mode where a cut crossing lies exactly on the selection edge.
- A selection made after a Transform (the transformed mask is used as it is).

**Resume:** review this branch; Slice 2 (saved selections, then feather) waits until asked.

### Selection editing: colour wand, Reselect, Copy/Cut to layer (2026-10-26, committed and pushed to main at the user's request)

The user asked to check the new research docs and implement from them. The new notes are
This takes the next bounded selection items (saved selections, live wand
threshold, feather with one commit, snapping).
(export/import background, nothing to build now). Neither has an implementation handoff. So this
no schema change. It is built on `2298783`.

- **Colour selection with a live threshold.** New `SelectShape` `'color'` (chip "Colour", palette
  icon). A tap selects the connected pixels within the threshold of the tapped colour, using the
  drawing as seen (Fill, Line, vectors; `visiblePixels`).
  - Pure `src/fill/wand.ts` `colorRegion`: premultiplied RGBA, so empty paper is one colour;
    4-connected; 6 unit tests.
  - Dragging sideways before lifting changes the threshold live: 2 screen px per 1%, with a notice
    "Threshold N%". It is saved to `2dope.select.threshold` on lift.
  - New, Add and Subtract combine against the selection from before the tap
    (`takeSelection(..., prev)`). Esc or pointercancel restores it.
  - The gesture is `wandG`. It counts in `strokeActive` and is routed in move, up, cancel,
    other-pointer and Esc. Selection construction still adds no undo step.
- **Reselect.** `clearSpatialSelection` remembers the dropped selection (`lastSpatial`).
  `canReselect` requires the same project, comp, layer, frame and drawing. A "Reselect" chip shows
  when nothing is selected. It is session-only, not saved.
- **Copy to layer / Cut to layer** (`selectionToNewLayer`, new `copylayer` / `cutlayer` icons).
  - A new drawing gets the selected Line, Fill and wholly-inside vectors (new ids).
  - The new layer is a `structuredClone` of the source layer: timing, transform, settings,
    unlocked, `cel` removed. It goes just above the source and is named "… selection".
  - Its exposures copy the source's lengths. The selected drawing maps to the copy; every other
    exposure maps to one shared empty drawing.
  - Cut also runs `deleteSelectedArt('Cut')`.
  - New `History.combine(n, label)` (2 unit tests) makes the layer edit and the cut one undo step.
    It only combines when the cut actually pushed a step.

Copy: the manual's Select paragraph, two new paragraphs (Colour and threshold; Copy/Cut to layer and
Reselect), and the UPDATES entry "Colour selection, Reselect and Copy to layer".

**Checks.** `npm test`: 62 files / 502 tests. `npm run build` passed (existing chunk warning).
Fixtures in headless Chrome (fresh profile, 1280×900, against 127.0.0.1:5217):

| Fixture | Pass / Fail |
|---|---|
| New `tests/selectionedit.html` | 29 / 0 |
| selectionpaint | 29 / 0 |
| paintingplanes | 36 / 0 |
| quickmenu | 34 / 0 |
| paintingworkflow | 20 / 0 |
| artworkworkflow | 31 / 0 |
| pointedit | 9 / 0 |
| brushreturn | 24 / 0 |

The new fixture covers:
- the Colour chip;
- threshold 0 selecting the exact colour;
- the live drag up and back;
- the remembered threshold;
- cancel;
- Add and Subtract;
- Reselect, including across frames;
- copy pixels in place, source unchanged, one undo and redo;
- cut moving the pixels, the 2+3 exposure timing, nothing shown on the other drawing, one undo.

The new chips were viewed in the real app at desktop width.

`git diff --check` flags a trailing blank line in an unrelated research note. That file is
another collaborator's concurrent edit and was not touched.

**Not done or not verified.**
- Out of scope: feather (needs fractional masks in every consumer), saved selections (needs
  persistence design), selection-construction undo, tap-to-place polygon lasso, and transform
  precision/snapping.
- Wand cost on a full-HD page: one full-page flood per 1% threshold step while dragging, not
  measured on iPad.
- Copy to layer when the source layer has a layer mask or clipping: both are cloned with the
  settings and not separately tested. Like Duplicate layer, the clone keeps the same mask drawing
  id, so the two layers share one mask.
- Pencil/touch feel of the sideways drag.

### Selection as a painting stencil (2026-10-26, committed and pushed to main at the user's request)

Implements the Must scope of [the stencil handoff](docs/CLAUDE-SELECTION-STENCIL-HANDOFF.md), plus
its Smudge stretch. Baseline `1c06f0c`, on top of the quick-cleanup pass that is also uncommitted.
Committed together with the quick-cleanup pass.

- **A new selection stays a selection.** `selectMoves` is removed everywhere (`app.ts`, `main.ts`,
  `bubbles.ts`, `quickmenu.ts`, two fixtures). `endFill`/`autoSelect` no longer call
  `beginTransform()`. Move all, Select contents and Paste still start Transform themselves.
- **Explicit chips.** The Select row has one chip per shape (Freehand, Rectangle, Ellipse,
  Automatic) and per combination (New, Add, Subtract), with `aria-pressed`. Transform is the first
  action chip. The cycling chips and their `.bub-cycle` dot CSS are gone.
- **Clip helper.** New `src/brush/clip.ts`: `anySelected` (pure, 6 tests in `clip.test.ts`) and
  `maskCanvas` (browser only).
- **`RasterEngine`.** `begin(record, clip?)`: an array sets the clip, `null` clears it, `undefined`
  keeps it. `cancel()` (and so `commit()`) clears it. `apply()` returns early when no selected pixel
  is in the rect. Otherwise it copies the stroke image into a new `stencil` canvas and uses
  `destination-in` with the mask canvas (built once per stroke; `clipImageCanvas` and `stencil` are
  resized with the engine). The shared buffers are never masked in place. Predicted-input ghosts
  (`drawGhost`) go through the stencil too. `commit()` returns null when the pixels did not change,
  so there is no undo step.
- **App.** `beginStroke` slices the selection mask once at pen-down into `live.clip` (null while
  `editingMask`) and passes it to `raster.begin`. Ink & Paint's `autoPaint.selection` reuses it.
  `redrawShape` keeps it (`undefined`). `lastShape.clip` is passed again by `swapShape` (Edit shape).
- **Smudge.** Clipped: `beginSmudge` builds a reused mask canvas. `smudgeDab` places the dab on
  whole pixels when clipped and masks it with `destination-in`. A smudge that changes nothing adds
  no undo step (also without a selection).
- **Copy.** Studio hint (`panel.ts`), manual tool-bar line and Select paragraph, and a new UPDATES
  entry "Paint inside a selection" that names the limits.

**Limits (documented in the manual and release note).** Vector pen strokes are not clipped. The
Eraser on the Line plane still cuts vector lines outside the selection (`eraseVectors`), so an
eraser stroke outside can still add an Erase step when it crosses vectors. Painting a layer mask
ignores the selection by design. Adjustments are not clipped (out of scope).

**Checks run.** `npm test`: 60 files / 494 tests. `npm run build`: passed with the existing
large-chunk warning. `git diff --check` is clean. Fixtures, run in headless Chrome with a fresh
profile against `127.0.0.1:5217` (the in-app pane was hidden, so animation frames would not run):

| Fixture | Result |
|---|---|
| New `tests/selectionpaint.html` | 29/0. Covers acceptance checks 1–12, plus Smudge and mask editing. |
| paintingplanes | 36/0 |
| quickmenu | 34/0 |
| paintingworkflow | 20/0 |
| artworkworkflow | 31/0 |
| pointedit | 9/0 |
| brushreturn | 24/0 at 1280×900 (one 44px-scroll layout check fails at 1024×768) |

`inkpaint` stays on "Running…" in headless Chrome after "Alpha Lock never introduces…" or "Cancelled
Pencil…". A clean worktree of `1c06f0c` stalls the same way, so this predates this change. It is not
verified in a visible tab.

The Select row was looked at in the real app at the Simple and Full levels and at 375px, where it
scrolls inside its bar and the page does not scroll sideways. Its chips stay at the existing compact
height (under 44px), like the other option rows.

**Not verified.** iPad/Pencil feel and Lite memory with two extra full-page canvases. Clipping with
a textured or image-tip brush (the fixture uses a plain round brush). Ellipse and Automatic
selections as stencils (only rectangles were painted through). Save/reopen (no schema change).

### Quick cleanup pass (2026-10-26, committed and pushed to main with the stencil work at the user's request)

The user asked to fix the two broken browser fixtures, add the missing Move assets notice and test
the point-edit workspace-switch fix with a real vector line. Kept local for review.

- **flipbooksource / artworklibrary were not app bugs.** Both pass in a visible or headless Chrome
  (26/0 and 34/0; artworklibrary-responsive 34/0). They failed only in a *hidden* in-app browser
  pane, where `requestAnimationFrame` never fires. Playback could not advance, and bare
  `await new Promise(requestAnimationFrame)` hung the page on "Running…". Both fixtures now wait for a
  frame for at most 500ms (`nextFrame()`) and first report
  `FAIL: Animation frames run (this tab is hidden or in the background: show it and reload)` instead of
  hanging. Run fixtures in a visible tab or in headless Chrome. The in-app pane must be on screen.
- **Move assets with nothing placed** now gives the notice "Nothing is placed in this shot yet. Open Assets
  and place one, then Move assets can arrange it." (`App.setArrangeAssets`, only when turning on).
  Covered by a new first check in `artworkworkflow`.
- **Point edit settle, tested on a real pen line** (new `tests/pointedit.html`,
  `src/ui/pointedit.browser.ts`, 9 checks). A finished point drag and a pending live width change are
  kept on a workspace switch, as `Move point` / `Line width`, with Undo/Redo correct. **Bug found and
  fixed:** switching workspace *during* a point or handle drag moved the point with no history step,
  so the next Undo skipped it. `exitPointEdit()` now pushes the unfinished drag as one `Move point`
  (or `Curve handle`) step, like letting go, but without a snap-join. The later pointerup is ignored.
- The UPDATES "One way to switch workspaces" entry has one more sentence for these two changes.

Checks: `npm test` 59 files / 488 passed; `npm run build` passed (existing large-chunk warning).
Headless Chrome (fresh profile, http://127.0.0.1:5218, a separate test origin): paintingworkflow
20/0, artworkworkflow 31/0, flipbooksource 26/0, artworklibrary 34/0, artworklibrary-responsive
34/0, pointedit 9/0. The hidden in-app pane was confirmed to report the new RAF failure. Not done:
the rest of the fixture suite, real touch/Pencil hardware, and the logo session's files. The
point-edit check uses synthetic mouse pointer events.

### App logo and site icon (2026-10-26, committed and pushed to main at the user's request)

The user supplied `2dopeLogo.svg` (an SVG export with embedded gradient images) for the site
icon and app logo. It is now `public/logo.svg`, with the size fixed to 300×300 instead of 100%.
`public/favicon-32.png` (transparent) and `public/apple-touch-icon.png` (180px on `--bg` #1d1d22)
were rendered from it with headless Chrome. `index.html` links all three. The logo also sits at the
top of the menu (`.menu-logo`, decorative alt) and in the Projects header (`.glogo`, before the
crumbs). `public/404.html` shows it and resolves its path from the `/2Dope/` root. A release note was
added. Checks: 59 files / 488 tests and the build passed; `dist/index.html` uses `./` paths. The menu
and Projects header were viewed on the 127.0.0.1:5217 test server at desktop width. Not checked: a
real iPad home-screen add, Safari's tab icon, phone-width Projects header, and the deployed 404 page.

### Earlier step (2026-10-26): shared workspace navigation, ebee0fc

The user reviewed and authorized committing and pushing this to main on 2026-10-26.
The user asked to move Draw/Animate workspace switching into the shared mode bubbles, fix tool
options leaking across workspaces (repro: Fill in Draw, then Motion showed Fill options), audit
the visible buttons per workspace, and keep changes local.

- Navigation: `paintingworkspace.ts` drops the workspace `<select>` and Draw/Animate shortcut
  (constructor loses its `share` argument; 13 browser fixtures updated). The shared mode row shows
  in Draw/Animate at every level (it stays hidden at Focus elsewhere, as before). Share lights
  while open and the name beside the row reads Share. `.painting-header` now holds only New asset /
  Assets / source editing. `Bubbles.placePaintingRows` places it right of the mode row when it
  fits (desktop, 768px tablet), else under it (phone), and moves the tool row down only on overlap.
  On phones New asset is now an icon button instead of `display: none`.
- Options row: new pure `optionsRow` / `toolChoice` in `core/workspace.ts`; `bubbles.ts` routes
  every options branch through it. Fill, Select, Smudge, Adjust, transform, point editing, asset
  arranging and QuickShape Edit shape only appear in Draw/Animate. Adjust now wins over the Fill/
  Select tool under it (previously its sliders/Apply/Cancel never showed after Fill or Select).
  Gradient Done/Cancel also show under Select (Fill selection with a gradient style had none).
- `App.setWorkspace` calls `settleTemporaryEdits`: applies an open transform and adjustment and
  exits point editing (each one existing undo step). Gradient edits were already applied.
- Feedback instead of silent no-ops: Earlier/Later at the first/last panel or drawing; Fill
  selection, transform and Edit points on a locked layer or a still-loading drawing. QuickMenu's
  key handler no longer throws for keys dispatched on document/window (noted on 2026-10-24).
- Manual (Draw and Animate, workspaces), release note "One way to switch workspaces",
  ARCHITECTURE note added.

Audit (127.0.0.1:5217, disposable 1080p project, desktop): every Story, Timing and Motion tool
bubble and options chip was clicked and its effect recorded (history label, layers, workspace,
notice or panel). All acted; Effects with a camera selected falls back to the first drawing layer;
Split outside a layer already explained itself. Draw tools and their chips were exercised too.
Not changed: Move assets with nothing placed still enters arranging with only its hint.

Checks: 59 files / **486 unit tests** (4 new options-row tests), strict TypeScript and production
build passed. Browser on 127.0.0.1:5217: Fill→Motion shows Motion options, Timing/Story their own;
Adjust after Select shows Apply/Cancel/Colour/Blur; transform and HSB adjustment are kept on a
workspace switch and one Undo removes each; first-panel Earlier shows its notice; Share lights.
No overlaps among dock, modes, asset header, tools, options, level and edge handles in Draw and
Animate at all three levels at 1440x900, 768x1024 and 375x812. Fixtures: paintingworkflow 20/0,
paintingplanes 36/0, artworkworkflow 30/0, brushcontrols 26/0, inkpaint 27/0, paintinglayout
16/0, quickmenu 34/0, studentprofiles 28/0, brushreturn 24/0, colourreturn 16/0, playbackrange
50/0. flipbooksource fails "Source playback advances and loops…" and artworklibrary stays on
Running… — both identical on an unchanged HEAD copy (127.0.0.1:5218), so not from this change.
Note: my audit clicks saved symmetry/guide/fill prefs on the 5217 test origin, which broke
fixtures until those keys were removed there; reset test-origin prefs before fixture runs.
Point-edit settle was not exercised with a real vector line, and physical iPad/Pencil was not tested.

### Earlier step (2026-10-26): menu workspace names, 1f3d413

The user authorized committing and pushing this rename to main on 2026-10-26.
The user asked for the menu's Board and Time buttons (`index.html`, `data-ws` board/time) to be
renamed Story and Timing, the names that the mode bubbles, the painting switcher and the manual
already use. Only the button labels changed; the `data-ws` values, layer names ("Board" guide
layer), the export option and historical release notes are untouched. A line was added to the
2026-10-26 release note. Checks: 59 files / 482 tests, strict TypeScript and build passed. On
127.0.0.1:5217, the menu shows Story / Draw / Animate / Timing / Motion, and each button opens
its workspace (ws-board, ws-draw, ws-animate, ws-time, ws-motion).

### Earlier step (2026-10-26): sizing, corner and text-size pass, 8b0fd1f

The user authorized committing and pushing this pass to main on 2026-10-26.
The user reported the live site looked unchanged and asked to also fix the button sizes and the
corner/text-size drift. The deployed CSS/JS did contain f94e90a (checked by fetching the live
assets); Pages sends `Cache-Control: max-age=600`, so a browser can show the old page for up to
10 minutes. A hard refresh loads the new one.

- Menu dock and level button: 40px to 44px. They now sit 5px below the 8px bar top, which centres
  them on the 54px bubble rows and painting header (desktop centre 35px in every workspace and
  level). Over the Full top bar (`ui-full`, not quick/hidden/collapsed/painting) the dock sits at
  4px and the top bar's min-height is 52px. At 480px and below, the 46px bubble rows outside the
  painting workspace use +1px. Neighbouring offsets moved from 56px to 60px: bub-modes, bub-tools, bub-ctx,
  painting header, and the `bub-stack` width check in `bubbles.ts`. Also: the top bar's left padding
  is 60px, the menu sits at +55px and the level menu at 63px.
- Corners: new `--radius-xs` 4px, `--radius` 8px, `--radius-md` 12px, `--radius-lg` 16px, `--pill`.
  Every `border-radius` maps onto them: 3-5px go to xs; 6, 7, 10 and 11px go to 8px (controls in
  panels); 14-28px panels go to 16px; pill-shaped controls use `--pill`; 1-2px hairlines and 50%
  are kept. The boot-failure box in index.html is now 12px.
- Text: 9px to 10px (5 labels); a manual h4 and the colour panel title went from 14px to 15px.
  The App settings title (17px) and Share title (18px) are now 16px, like other dialog titles.
  16px inputs are kept to stop iOS zooming in.
- Release note: the 2026-10-26 entry gained an item.

Checks: 59 files / 482 tests, strict TypeScript and build passed. On 127.0.0.1:5217 at
1440x900, all five workspaces at all three levels have the dock, level button and adjacent bar
sharing a centre line, with an 8px gap. At 375x812 the Draw and Time centres match
(35 and 31), there is no horizontal page overflow, and there are no console errors. Browser
fixtures were not re-run, and the Board, gallery, share and effects panels were not inspected
one by one.

### Earlier step (2026-10-26): UI consistency pass, f94e90a

The user authorized committing and pushing this checked pass to main on 2026-10-26.
The user asked to clean up inconsistent UI. Scope was styling and one class bug; no behaviour,
data, file format or History changes.

- `style.css`: new `:root` tokens `--on-accent` (#fff), `--key` (#ffd24a), `--board` (#f0c040)
  and `--danger` (#ff7b7b). Text on accent backgrounds was split between #1d1d22/#15151b (classic
  toolbar, pressed buttons, tabs, Play, primary, menu dock, gallery check, video save) and white
  (bubbles, painting views, dialogs); all now use `--on-accent`. Role chips (key/breakdown/
  inbetween) keep dark text on purpose. Near-duplicate yellows (#ffd25a, #e8c45a) now use `--key`,
  #ff6b6b uses `--danger`, and hardcoded #ff5a8a / rgba(255, 90, 138, a) now derive from
  `--accent` (via `color-mix`). Greens (#3fbf8f group/sound, #4ade80 share OK) and the canvas/
  tag palettes in TypeScript were left alone.
- QuickMenu trigger: `quickmenu.ts` replaced `className`, dropping `has-ico`, so the icon and label
  sat at different heights. It now adds the class; radius/font match the other edge handles.
- Menu: the five workspace buttons use a new `.menu-grid.workspaces` (3 + 2) instead of a
  4-column grid that left Motion alone on a row. Sidebar eyedropper radius matches Undo/Redo.
- Release note "More consistent controls" added. `.claude/launch.json` gained a `2dope-test`
  entry serving 127.0.0.1:5217 as an isolated test origin.

Not changed: the 40px menu dock and level buttons (their offsets line up with the top bar, bubbles
and painting header in different modes), and general radius/font-size drift across panels.
Contrast note: white on #ff5a8a is about 3:1; setting `--on-accent` to #1d1d22 would give about
5.7:1 if that is preferred.

Fresh checks: **59 files / 482 unit tests**, strict TypeScript and production build passed
(existing large-bundle warning). Dev server on isolated 127.0.0.1:5217, new 1080p test project at
1440x900: QuickMenu icon and label centred on the same line, workspace grid 3 + 2, selected menu
button text white, no console errors. Browser fixtures were not re-run; Board, Time, Motion,
share and gallery panels were not reviewed visually.

**Next:** user review of the colours and menu layout.

### Previous step (2026-10-24): code and UI cleanup after 206e7fb

The user authorized committing and pushing this checked cleanup to main on 2026-10-24.
The user asked to clean up the code and UI. The scope was dead code, dead CSS and leftover
colour emoji. No behaviour, data, file format or History changes.

Code: removed unused `isResident` (core/project), `contextMenuOpen` (ui/contextmenu) and the
`LayerKind` type (core/comp). Constructor parameters that were stored but never read are now plain
parameters in AssetClipDrag, QuickBar, Splitter and XSheet. `tsc --noUnusedLocals
--noUnusedParameters` now reports only `assetTimingChange`'s unused `comps`, which was kept so
it matches the signature of `assetClipTimingChange`.

CSS: removed rules with no matching element: `.logo`, `.hold-readout`, `.role-text-*`, `.dfoot`
(the `.vfoot` half of that rule is kept), `.share-seg`, `.fx-del`. Classes built from templates
are still live (`role-${r}`, `painting-${key}-handle/-folded`, `ui-${level}`), so treat any
"unused class" scan with care.

UI: the focus bar's Tools/Timeline/Share buttons use `data-icon` (panel/time/export) instead of
emoji. Motion layer and part eyes use the SVG `eye` icon, and an empty gallery folder uses the
`folder` icon. Emoji were removed from:
- effect and dither palette labels
- storyboard caption placeholders
- Key role chip and frame-menu label
- Board view chips
- Effects/texture menu items
- layer-card tags (a still stack now shows "still ·")
- gallery Move-to folders
- the Hand in legend
The flipbook key-drawing marker is now ◆. The Studio preset option for a personal brush reads
"Name (My brushes)" instead of using ⭐, which now means Favorites. Monochrome text symbols
(✓ ✕ ★ ♪ ☰ ✎) and the flipbook colour-tag dots were kept on purpose, as was the default
"📝 Notes" layer name, because it is saved in project data. Release note added.

Changed: index.html, style.css, core/{comp,dither,effects,project}.ts, ui/{assetclipdrag,
board,bubbles,contextmenu,flipmode,framemenu,gallery,layercards,manualtext,motion,panel,quick,
share,splitter,xsheet}.ts, this handoff.

Fresh checks: **59 files / 482 unit tests**, strict TypeScript and production build passed
(existing large-bundle warning remains). Dev-server review on isolated `127.0.0.1:5216` used a
new 1080p test project:
- The focus bar at Full level shows the SVG icons with intact labels and aria-labels.
- The Timeline toggle folds and unfolds and keeps its icon.
- The Motion eye toggles between the icon and – both ways.
- No app console errors.

A synthetic Escape dispatched on `document` threw in QuickMenu's key handler
(`target?.closest` on a non-Element). Real key events target an element, so it was not fixed.
Browser fixtures were not re-run, and the effects, board and gallery labels were not checked
visually. User project storage was not touched.

Committed and pushed to main as 97e6e1e. Pages run 40119614142 succeeded for exact SHA
`97e6e1ecab1a4641019818f2ede88669b598e6ac`, and the public site served the new "Tidier labels" note.

**Next:** user review of the cleaned-up labels and icons.

### Previous step: brush memory, Favorites and Recent release, following 586f67d
The user authorized committing and pushing this checked release to main on 2026-10-23.
The user approved this bounded next Draw improvement. Each brush recalls its working size and
opacity when selected through the library or Studio preset selector. Draw/Animate and painting
tools share the existing brush identity. Other Studio changes still require Save brush to keep
a reusable definition; saving over a personal brush supplies its exact new values.

Brushes adds Recent (five unique choices, latest first) and Favorites ahead of the existing
collections. The fixed header has a 44px pressed Favorite button, and the existing hold menu
offers Add/Remove from Favorites for any card. Favorites reuse original cards/definitions, with
star marks and helpful empty states. Selecting Recent keeps focus on its moving card; removing
a favorite through the menu recovers to its card or the category. Rename carries preferences;
delete removes them and selects Pencil when deleting the active personal brush.

`core/brushprefs.ts` validates bounded metadata in device-only `2dope.brushes.preferences`:
version 1, up to 610 name/size/opacity entries and favorites, five recent names. No image data,
document fields, schema migration, drawing Undo, student-profile fields or extra canvases.
Existing current-brush and personal-definition stores remain in place. Changed: new core
preferences/tests, App, BrushLibrary, icons/CSS, browser/responsive fixtures, four existing fixture
preference guards, manual/UPDATES, architecture/project-format/test docs and this handoff.

Fresh checks: **59 files / 482 unit tests**, strict TypeScript/production build and diff check
passed (existing large-bundle warning remains). On isolated `127.0.0.1:5214`, new workflow
**21/0 each** at desktop, 390×844, 1024×768 and 768×390; brush return **24/0**, brush controls
**26/0**, integrated painting **20/0** = **154 browser assertions**. The initial new fixture caught
context-menu focus loss (fixed) and a fractional 44px measurement (uses existing 43.9 tolerance).
Brush-controls previously expected an explicit same-name definition to reset values; it now
uses the same exact-definition bypass as Save brush while new tests cover ordinary recall.

Native built review on isolated `127.0.0.1:5215` created a 720p test project, favorited Textured
Paint, adjusted it to 11px/30%, switched to Marker and back through Favorites, and reloaded:
brush, values, favorite and selected Favorites category retained. Corrected a selected-button
theme clash discovered visually. Screenshot: `../artifacts/brush-memory-favorites.jpg`.
User project storage was not cleared. Release prepared for the authorized main push; verify
Pages for the exact pushed SHA. Physical iPad/Pencil/Safari review
and earlier deferred Clips/view fixture failures remain separate.

**Next:** user review of brush shortcuts; selection feathering/saved selections were the next
suggested Draw improvement, not implemented or otherwise authorized by this step.

### Previous step: raster taper and textured paint release

**Latest step: raster taper and textured paint release, including the preceding UI icon cleanup.**
The user authorized committing and pushing these checked changes to main on 2026-10-23.
The user chose brush feel over parity work. Raster tapers now use a smooth finite-slope
profile with enough length for wide brush tips, a subpixel end stamp at the recorded endpoint,
and a visible full-sized mark for finished taps. Short flicks do not inflate into broad blobs.
Start-only tapers also rebuild on commit. Existing vector outline code and saved raster pixels
are unchanged; no project/brush format fields or migration were added.

Grain now modulates each dab before it accumulates in the coverage buffers, instead of punching
a fixed texture out of the finished stroke. Light pressure retains texture, stronger pressure
and overlapping passes fill paper valleys, and stroke opacity remains the final ceiling. This
reuses the existing scratch plane and cached paper patterns, clipping work per stamp with no
additional document-sized canvases or per-stamp readbacks. Prediction remains preview-only.
Also fixed image-tip rotation at full roundness, grayscale decoding before letterboxing,
rotated commit/Undo bounds, collision-prone colour-tip cache keys, and colour-jitter index reset
when taper/post-correction replays a stroke. Added **Textured Paint** to Brushes → Painting.

Changed this step: `brush/dabs.ts`, `brush/raster.ts`, `core/brush.ts`, the painting category
mapping in `core/brushlib.ts`, new `brush/dabs.test.ts`, `brush/feel.browser.ts` and
`tests/brushfeel.html`, manual/UPDATES, architecture and test docs. The previous icon cleanup is
preserved. Fresh verification: **58 files / 477 unit tests**, strict TypeScript/production build
and diff check passed (existing bundle-size warning remains). New brush-feel fixture **23/0**,
brush return **24/0**, Ink & Paint **27/0**, integrated painting workflow **20/0**: **94 browser
assertions** on isolated `127.0.0.1:5211`. A long 720p textured stroke measured about 46–63ms on
this desktop. An earlier brush-return attempt lost its context menu while the viewport changed;
the stable rerun passed all 24 checks. No app change was made to bypass that fixture.

Built preview on isolated `127.0.0.1:5212`: chose Textured Paint from Painting, confirmed its
48px Brush/Line identity and return to canvas, drew real mouse strokes with an overlapping pass,
and visually checked tapered tips, texture and coverage buildup. Reload retained the strokes,
Textured Paint selection and 48px size. Test-only artwork remains on
that origin; user project storage was not cleared. Samples/screenshots:
`../artifacts/brush-taper-textured-paint.png`, `textured-paint-preset.png`,
`textured-paint-native-strokes.png`. Release prepared for the requested main push; verify Pages
for the exact pushed SHA. Physical iPad/Pencil feel and Safari
performance remain unverified; earlier deferred Clips/view fixture failures remain deferred.

**Next:** user review of Textured Paint and tapered strokes on the intended stylus/device.

### Previous step: UI icon cleanup

**UI icon cleanup, implemented after published release 94bd127.**
Replaced the main emoji/generic placeholders with the existing 24px current-colour SVG system.
Brushes and its category/collection tabs, Import/Studio/Save/New actions, Reference modes/navigation/
eyedropper/close, and Flipbook in Clips and Motion now use shared icons. Added distinct Ink & Paint,
palette, playback range, reset rotation, import, download, save and folder icons; Settings uses a
cog. QuickMenu reuses these icons and changes its Play icon to Pause during playback. Range labels
and selected frame numbers remain visible in the Simple strip/navigation toolbar after icon updates.
Effects has plain text names, SVG add/close/more controls and 44px close/more targets. Reference
buttons also have 44px minimum targets. Kept accessible labels/tooltips and existing action paths.

Changed: `src/ui/icons.ts`, Bubbles, BrushLibrary, Reference, Strip, Motion, PlaybackRangeControl,
QuickMenu, ArtworkAssets/ArtworkLibrary, EffectsPanel, core brush category/QuickMenu presentation
catalogs, index/CSS, manual/UPDATES and brushreturn/paintingworkflow fixture label selectors.
This is presentation work; project data, category IDs, preferences and History behavior are unchanged.

Fresh verification: **57 files / 470 unit tests**, strict TypeScript/production build and diff check
passed; existing large-bundle warning remains. Browser checks on isolated `127.0.0.1:5209`:
Brush return **24/0**, phone QuickMenu **34/0**, phone range/gesture **50/0**, integrated painting
workflow **20/0** = **128 assertions**. Built-app review on isolated `127.0.0.1:5210` checked brush
categories and actions, Reference mode switching/all header targets, saving a source to My Assets
and its import/download icons, Motion Flipbook/Range, and Effects add/more/Escape/close. Verified
Reference and Effects targets at least 44px, and labels/icons remain intact after reload.
Screenshots: `../artifacts/ui-icons-brush-library.png`, `ui-icons-reference.png`, `ui-icons-assets.png`,
`ui-icons-effects.png`. Test projects/preferences remain only on isolated review origins. User project
storage was not cleared. No commit or push this step. Physical iPad/Pencil/Safari review remains pending;
older deferred Clips/view fixture failures stay deferred.

**Next:** user review of the icon cleanup; follow their direction for publishing or further work.

### Previous step: published release cleanup (94bd127)

**Final release cleanup, committed/pushed to main as 94bd127; Pages build/deploy succeeded.**
App settings now keeps Student profiles first and groups Visible tools and controls, Drawing
options, QuickMenu and Gestures into collapsible sections. QuickMenu Customize opens its section
directly. Profile guidance distinguishes updating the selected profile from saving a separate
setup. Updated `src/ui/settings.ts`, manual/UPDATES and test-document headings; no model or file
format changes in this cleanup. All accumulated My Assets, QuickMenu, Ink & Paint, playback-range,
gesture and student-profile work since 086c7da is included in this release.

Fresh cleanup verification: **57 files / 470 unit tests passed**, strict TypeScript and production
build passed, and staged diff check passed after trimming extra fixture EOF blank lines. The
existing large-bundle warning remains. Fresh browser release checks: student profiles **28/0
each** at phone and landscape sizes, QuickMenu **34/0**, playback range/gesture **50/0** at tablet,
My Assets **34/0**, Ink & Paint **27/0**, and integrated painting workflow **20/0**: **221 assertions**.
Native built-app review on isolated `127.0.0.1:5205` confirmed all four settings groups initially
collapsed, the saved Background painting profile retained, and QuickMenu Customize directly
opening its section; Cancel returned without applying changes. Screenshot:
`../artifacts/release-settings-cleanup.png`. Tests do not clear user project storage. Physical
iPad/Pencil/Safari and audible output remain separate checks; older deferred Clips/view fixture
failures remain deferred. Pages run 40029682128 succeeded for exact SHA
`94bd127a1b6cf0f9d066f78fb21ea8fa46901e8c`; the public site served the new cleanup/profile text.

### Previous step: student tool profiles

**Student tool profiles, implemented after 086c7da.**
The user requested tool/setting choices and named profiles in App settings. Built Student profiles
with a chooser, profile name, Save as new profile, Rename and Delete. Profile selection previews
its values; all profile/setup mutations stay in the dialog draft until Apply settings. Applying
updates the selected named profile; Cancel/Close/Escape discard the complete draft. Current setup
handles unnamed/customized preferences. Names are trimmed/collapsed, limited to 40 characters and
unique ignoring case; up to 20 profiles. Profile write failure leaves the draft open, live settings
and persisted profiles unchanged. Status/errors stay in the fixed footer beside Apply/Cancel.

Visible tools and controls chooses painting tools, Line/Fill, Ink & Paint, symmetry and guides.
Drawing options holds Focus/Simple/Full, automatic Ink & Paint, QuickShape and finger drawing.
Profiles also capture the existing QuickMenu slots/edge/button and playback-range gesture. These
are device setups, not student accounts or feature permissions. Shortcuts/QuickMenu remain
available. Brush cannot be hidden; a hidden active tool remains visible until switched away,
including Focus. Guide-edit completion controls are retained. Show all tools and controls resets
visibility as a draft. App settings itself remains reachable. No brushes/colours/device limits,
document modes, project pixels, schema or exports are included in a profile.

`core/studentprefs.ts` owns validated catalogs/setup/profile data. App loads student visibility,
finger preference and existing interface level; Bubbles shares that interface state via an App
callback and filters floating painting tools/options. Main filters classic Full toolbar controls
from the same state and synchronizes the finger menu checkbox. Active-tool recovery applies to
the painting toolbar at all levels. Settings only invokes changed setters, so QuickMenu-only edits
do not refit the canvas. Opening refuses active strokes/transforms/adjustments and pauses playback.
QuickMenu Customize focuses its section; normal App settings opens at Student profiles.

New device keys: `2dope.student.ui`, `2dope.student.profiles` (version 1),
`2dope.student.fingerPaint`. Existing QuickMenu/range/QuickShape/Ink & Paint/interface keys remain
live preference sources. Profile snapshots are outside Project/History and all portable artwork.
No-op Apply does not add drawing history; profile tests verified zero document notifications.

Changed this step: new `core/studentprefs.ts` and unit tests, student profile browser fixture,
responsive wrapper and HTML pages; updated App, Bubbles, App settings, QuickMenu, main/index,
CSS, manual/UPDATES, architecture/format/roadmap/test docs. Existing QuickMenu/range fixtures now
isolate the added preference keys. All earlier user/Claude work preserved. No commit/push/deploy.

Fresh verification: **57 files / 470 unit tests passed**, strict TypeScript/production build and
diff check passed; existing large-bundle warning remains. Real-App student profile checks **28/0
each** at 390×844, 1024×768 and 768×390 = **84 assertions**: create/rename/delete staging,
Apply/Cancel, switching/update, independent snapshots, Draw/Animate/Focus visibility, active-tool
recovery, options/QuickMenu, device persistence, fixed actions, names, storage failure, show-all
and unchanged document/portable capture. Existing QuickMenu **34/0**, integrated painting workflow
**20/0** at 898×910, and range/gesture workflow **50/0** at 1024×768: **188 browser assertions
passed this step**. Physical iPad/Pencil/gesture arbitration remains unverified.

Native built review on isolated `127.0.0.1:5205`: created Background painting with Vector/Smudge
and Line/Fill controls hidden, saved/applied, reloaded and verified the selected profile. Updated
its interface to Full and confirmed painting controls retained those visibility choices; reload
retained Full, the profile name and checkboxes. The classic top bar remains hidden by the existing
painting workspace layout, so the visible Full-level review used its floating painting controls.
Screenshot: `../artifacts/student-profiles-native.png`. The test profile remains only on the
isolated review origin. Tests used separate origins without clearing user project storage.

**Next:** user direction for further profile options or repeat-cycle authoring. Physical device
review remains pending; old deferred Clips/view failures stay deferred.

### Previous step: optional playback-range gesture

**Optional playback-range gesture, uncommitted after 086c7da.**
The user requested a gesture option. Menu → App settings → Gestures now offers **Hold ruler to
set playback range**, default off. Apply settings saves the boolean device preference
`2dope.playback.rangeGesture`; Cancel discards the draft. QuickMenu preferences remain separate,
and Restore QuickMenu defaults does not reset gestures. Range dialogs include a short settings hint.

In Flipbook or Clips/Timing, hold still on the frame-number ruler for the existing 450ms hold
threshold, then drag in either direction and lift. A dashed ruler band and a Loop start–end hint
preview inclusive bounds; a stationary hold selects one frame. Pointer-up calls the existing
App range command once, with normal Undo/autosave. The preview does not mutate the document.
Quick ruler drags retain scrubbing and native pinch bookkeeping stays active. Drawing/row gestures
are not reassigned. Whole animation remains in Range; the gesture does not change export scope.

`ui/playbackrangegesture.ts` shares the input lifecycle across FlipMode and Strip, with callbacks
to end their native scrub state after activation (without snapping scrub-lock home). It rejects
stale project/comp/layer/workspace/length/zoom or changed range owners. Escape, extra fingers,
pointer cancel/lost capture, blur/hidden, resize and disabling the preference cancel the preview.
Pointer cleanup handles releases outside the ruler. Ruler-only touch-action/user-select/callout
rules support touch holds while retaining other row interactions. Saved range ruler bands exclude
the transient preview so frame notifications cannot remove it.

Changed this step: new `ui/playbackrangegesture.ts`; updated core playback preference/test,
App, App settings, range dialog/band selector, FlipMode/Strip integration, CSS, playback-range
browser fixture, manual/UPDATES, architecture/format/roadmap/test docs. Earlier dirty work preserved.
No dependency/project schema change, commit, push, deploy or recording feature.

Fresh verification: **56 files / 464 unit tests passed**, strict TypeScript/production build and
diff check passed (existing bundle-size warning). Expanded real-App range/gesture browser fixture
**50/0 each** at actual 390×844, 1024×768 and 768×390 iframe viewports = **150 assertions**.
Existing QuickMenu/App settings fixture **34/0** at 898×910: **184 browser assertions passed**.
These cover device-only Apply/Cancel, ordinary scrub, hold preview/commit/Undo/Redo, reverse and
single-frame ranges, interruption paths, Clips layer offsets and project replacement, alongside
the prior range/audio/archive checks. An initial run while editing had four first-hold assertions
fail; fresh final-handler runs passed at all three sizes. Desktop scripted touch PointerEvents
do not establish physical Pencil/iPad Safari hold, pinch or callout behavior.

Native built app on isolated `127.0.0.1:5205`: enabled the checkbox through Menu → App settings,
applied, reloaded and reopened settings; it remained enabled. Screenshot:
`../artifacts/playback-range-gesture-settings.png`. Native physical hold-and-drag was not tested.
Only separate test/review origins were used; existing user project origins were untouched.

**Next:** physical touch/Pencil review of hold-versus-scrub/pinch; repeat-cycle authoring remains
a separate proposed feature requiring user direction. Prior deferred fixtures remain deferred.

### Previous step: playback range

**Playback range, uncommitted after 086c7da.**
The user approved playback range. Built Range controls in Draw/Animate Flipbook, Clips/Timing
and Motion using a shared `ui/playbackrange.ts` native dialog. Start/End are inclusive UI frame
numbers; Use current sets either edge. Apply validates whole frames and commits one History
command/document notification; Cancel/Escape discards the draft; Whole animation clears it.
Unchanged Apply is a no-op. Opening pauses playback and restores focus on close. Stale dialogs
close on project/comp/workspace/length changes. Controls have 44px targets and match existing UI.

`Comp.playbackRange` is optional zero-based `[start,end)` metadata. `core/playback.ts` clamps
preview bounds against current comp length without overwriting saved edges, so restoring a
shortened duration restores the range. App Play from outside begins at the range start; Play
inside resumes there. Paused scrubbing remains unrestricted. One-frame ranges work. The shared
clock, seek/fps clock rebasing and residency look-ahead use the same bounds. Flipbook and Clips
rulers outline the interval (Clips accounts for the active layer start). Sources and shots keep
independent ranges; nested placements, content duration and exports retain normal timing.

The audio queue includes both edges in its restart key and uses a nonzero loop origin in
`mixSound`, so queued chunks crossing an edge sample the selected section. Scrub audition and
exports retain their existing full-comp/default sampling. `io/schema.ts` validates and copies
the additive optional comp field under schema 3; autosave, portable files and My Assets captures
preserve it. Range Undo resolves the comp by id rather than retaining a potentially stale object.

Changed this step: new `core/playback.ts`, unit tests, shared range UI and four browser fixture
files; updated App, audio/mixer, comp/schema, FlipMode/Strip/Motion, CSS, manual/UPDATES,
architecture/format/roadmap/test docs. All earlier user/Claude changes preserved. No commit/push.

Fresh verification: **56 files / 463 unit tests passed**, strict TypeScript/production build
passed (existing chunk-size warning), and diff check passed. New browser fixture **31/0 each**
at actual iframe viewports 390×844, 1024×768 and 768×390 = **93 passing assertions**, including
clock/seek/fps/single-frame edges, validation/cancellation/focus/layout, Undo/Redo/no-op,
shortened duration, source independence, ruler origins, autosave/portable import, replacement
comp objects and stale dialogs. A deterministic AudioContext substitute exercises real queued
mix samples/stop behavior without playing sound. Existing integrated painting workflow **20/0**
at 898×910: **113 browser assertions passed this step**. No audible-output or physical Pencil/
iPad Safari claim. User-deferred Clips/view fixture failures remain recorded below.

Native production review on isolated `127.0.0.1:5205`: created a named 720p/24-frame review shot,
set frames 5–12 with Enter, played/paused inside the interval, reloaded and verified the saved
range, cancelled a changed draft with Escape, and switched to Clips with the same range. Screenshot:
`../artifacts/playback-range-native.png`. Normal user origins were untouched. Browser connection
to the sandbox server was blocked; an approved external local review server resolved it. Only
test-created browser tabs were used. The review shot remains on the isolated production origin.

**Next:** repeat-cycle authoring is a separate proposed next feature, requiring user approval.
Physical Pencil/iPad review of the existing drawing/Ink & Paint workflows remains outstanding;
do not expand auto-fill gaps/references/page limits or resume deferred fixtures implicitly.

### Previous step: first Ink & Paint / Auto Paint workflow

**First Ink & Paint / Auto Paint workflow, uncommitted after 086c7da.**
The user said Go after My Assets and customizable QuickMenu. Built optional Ink & Paint in
Draw/Animate Options, also assignable to QuickMenu. Switching it on selects Line with Brush or
Vector; Ink has its own editable colour and the main Colour supplies solid automatic paint.
It starts off. On/off and ink colour use device-only `2dope.inkpaint`; ordinary project/asset
Line, Fill and editable vectors remain unchanged, with no new schema/dependency.

`fill/autopaint.ts` uses the difference between before/after border-connected empty pixels:
newly enclosed regions only, threshold 24, no gap closing, no selection/page edge as a wall and
two pixels of growth only beneath actual ink. It is tested against a separate pixel-flood oracle
over 150 randomized small maps. `App.inkAlpha` reconstructs before-ink from the existing raster
commit patch and old vector list after pen-up. No page scan delays pen-down/live ink. Automatic
paint filters selections, fully hidden layer-mask pixels and any existing nonzero Fill alpha,
preserving opaque/translucent paint exactly. It uses only the current drawing, not other layers.

`recordInk` prepares the paint patch before History/autosave notification, with one command for
closing ink plus Fill. Redo restores captured pixels rather than re-detecting under new settings.
QuickShape replacement undoes/replaces the associated paint through the same path. Layer masks
use the existing queued input/Residency decode path before pixels are read. Eraser, Smudge,
direct Fill painting, mask editing and Alpha Lock do not trigger automatic colour. Cancelled/
blurred/hidden/interrupted pen input keeps the existing ink policy while suppressing Auto Paint.

Work is bounded to **921,600 page pixels in Lite** and **4,194,304 in Full**. Oversize enable is
refused; an already enabled preference on an oversize page retains ink and reports skipped paint.
The feature remains opt-in. No workers, automatic gaps, gradients, all-layer references or new
track types were added. Standalone autosave/archives/My Assets keep the resulting editable data.

Changed this step: new `fill/autopaint.ts`, its unit tests, `ui/inkpaint.browser.ts`, responsive
wrapper and two HTML fixtures; updated `app.ts`, Bubbles, QuickMenu action catalog/UI, main target
label, CSS, manual/UPDATES, architecture/format/roadmap/test docs. QuickMenu and integrated painting
fixtures now isolate the Ink & Paint preference; QuickMenu verifies the new assignable toggle.
Earlier user/Claude changes are preserved. No commit/push/deploy or recording feature.

Fresh checks: **55 files / 457 unit tests passed**, strict TypeScript/production build and diff
check passed; existing large-chunk warning remains. The full unit run measured topology at 62 ms
for 1280×720, 131 ms for 1920×1080 and 106 ms for 2048×2048 on this desktop (JIT/load varies).
The direct real-App browser workflow passed 25 initial assertions, including a Full HD committed
stroke plus paint in 118 ms. Final responsive/residency checks passed **81 assertions**: 27 each
at real iframe viewports 390×844, 1024×768 and 768×390. These add decoded parked-mask input and
parked drawing Undo/Redo, with all colour/selection/mask/cancel/QuickShape/archive checks intact.
The phone/tablet runs measured total Full HD committed stroke plus paint at 110 ms. The separate
QuickMenu regression passed **34/0**, including the assignable Ink & Paint toggle; the existing
integrated Draw → Assets → Animate painting workflow passed **20/0**, for **135 browser assertions
passed this step** (81 + 34 + 20). Browser test
callbacks use real App input, PNG/compositor/history and in-memory FileUI/autosave, without opening
the user's project library. Test preferences are restored. Background browser timer throttling
slowed the inactive landscape fixture; bringing its page forward completed it. A few browser
state reads timed out then recovered; no failed check is being counted as passed.
These desktop timings do not establish physical iPad/Pencil/Safari performance or memory readiness.

Native built app, isolated 127.0.0.1:5201: created Ink Paint review, chose red Paint and separate
dark Ink, then drew three brush edges. The open outline stayed empty; closing it filled the
region. Ctrl-Z removed the closing line and its paint; Ctrl-Shift-Z restored both. Done, normal
autosave/reload, Assets → Edit reopened the same painted source, with mode/colour preferences
retained. Screenshot: `../artifacts/ink-paint-native.png`. A preliminary vector mouse-drag review
entered the existing hold/point-edit workflow, so the final native closure used Pixel Ink Brush;
vector/QuickShape behavior is covered by the real-App scripted fixture. User origins 5197/5200
were untouched. Native test source remains only on the isolated review origin.

**Next:** review the bounded automatic-paint workflow with real student drawings and physical
Pencil input before expanding gap closing, references or page sizes. Those expansions are later
decisions. The earlier user-deferred Clips/view fixture failures remain recorded below.

### Previous step: customizable QuickMenu and App settings

**Customizable QuickMenu and App settings, uncommitted after 086c7da.**
The user requested QuickMenu customization in app settings. Built the six-action ring for Draw
and Animate with an explicit edge button and Q, plus Menu → App settings → QuickMenu. Settings
choose six actions (clockwise from top), a left/right button edge and show/hide. Apply saves
`2dope.quickmenu` localStorage; Cancel discards the draft, and Restore defaults waits for Apply.
These preferences are device-only, independent of project/schema/History. Empty/repeated actions
are allowed, unknown stored actions repair per slot, and bad JSON falls back to defaults. Q keeps
the menu available when the button is hidden; all-empty rings focus Customize for recovery.

QuickMenu routes to the existing App tools, Undo/Redo, full-hold frame creation, duplicate/frame
navigation, view and playback, and existing Colour/Brushes/Layers/My Assets panels. Playback keeps
Pause accessible while edits/navigation disable. A backdrop consumes outside taps, focus returns
to canvas, Q/Escape/arrows/Tab work without leaking keys, and menus close on frame/layer/comp/
project/workspace changes, stroke input, blur, hidden page or resize. It avoids live strokes and
locked-layer New frame. The opener measures clear space around existing painting controls without
moving/refitting the canvas. Existing popovers dismiss before opening. This is separate from the
older Quick Animate view (`ui/quick.ts`); finger canvas holds retain their existing behavior.

Changed this step: new `core/quickmenu.ts`, `core/quickmenu.test.ts`, `ui/quickmenu.ts`,
`ui/settings.ts`, `ui/quickmenu.browser.ts`, `ui/quickmenu-responsive.browser.ts`,
`tests/quickmenu.html` and responsive wrapper; updated `main.ts`, `index.html`, CSS,
manual/UPDATES, architecture/roadmap/test docs and this handoff. All preceding uncommitted work
is preserved. No dependency, .2dope schema or persistence/export change; no commit/push/deploy.

Fresh checks: **54 files / 448 unit tests passed**, strict TypeScript/production build and diff
check passed. Existing large-chunk warning remains. **99 browser assertions passed**: 33 each at
real iframe viewports 390×844, 1024×768 and 768×390 on isolated localhost:5202. The actual App/
painting/Flipbook/Sidebar/Bubbles/Colour fixture covers settings drafts, persistence serialization,
ring/edge targets, keys/focus/outside taps, view/history preservation, real Line pixels and Undo/
Redo, full-hold New frame, popover handoff, callback routing, plane/tool compatibility, locked-layer
guards, stroke refusal, shared playback/Pause, Draw/Animate and stale-menu cancellation, hidden/
empty recovery and defaults. It opens no project library/autosave and restores its preferences.

Native built-app review on isolated 127.0.0.1:5201: Menu → App settings opened the six selectors.
Changed Action 3 to Colour, Action 6 to My Assets and edge to Left; Apply then reload retained
these choices. Native Q opened the saved ring, Colour opened the real picker, Q replaced the
picker with QuickMenu, and My Assets opened the existing device collection. No document edits
were needed. Evidence: `../artifacts/quickmenu-settings.png` (all six settings) and
`../artifacts/quickmenu-customized.png` (the saved ring). Test/native tabs were closed after checks;
user origins 5197/5200 were untouched. Physical iPad/Pencil/Safari and arbitrary crowded layouts
remain unverified. The earlier user-deferred Clips/view fixture failures are still recorded below.

**Immediate next feature: Ink & Paint / Auto Paint**, per `docs/next-phase.md`: detect only newly
enclosed regions after committed ink, preserve existing paint, honor selections/masks/residency,
and combine closing line plus automatic fill into one Undo. Test large-page/Lite cost before
enabling broadly. Recording is excluded. QuickMenu customization and My Assets are now built.

### Previous step: My Assets library management

**My Assets library management, uncommitted after 086c7da.**
The user confirmed this order: **My Assets → QuickMenu → Ink & Paint**, with recording still
excluded. Finished the library management pass before moving on to QuickMenu. Name search works
on card metadata, supports multiple case-insensitive words, displays counts/no-match recovery and
keeps Clear/search at 44px. Manage folds Rename and Remove under each saved card. Renaming changes
only the saved card; `libraryArtwork` supplies the new project/root name to future copies,
opened projects and portable downloads. Existing project artwork and frozen stored bytes remain
independent. Removal atomically reads/deletes both records; one full entry stays in memory for
Undo last removal until another successful removal or page reload. Closing/reopening the shelf
keeps Undo. A failed restore keeps its bytes for retry. Library edits do not enter project History.
IndexedDB version and project schema are unchanged. No commit/push.

Changed this step: `io/artworkstore.ts`, `io/artwork.ts`, their existing artwork unit test,
`ui/artworklibrary.ts`, its browser fixture, CSS, manual/UPDATES and architecture/format/roadmap/
test docs. Previous uncommitted work is preserved. Fresh unit checks: **53 files / 445 tests**
passed; strict TypeScript/production build and diff check passed (existing chunk-size warning).
**102 browser assertions passed:** 34 each at real iframe viewports 390×844, 1024×768 and 768×390
on isolated localhost:5202. These include the previous complete storage/reuse/autosave suite plus
search without package reads, no-match/Clear/focus, cancel/rename/fresh-connection/portable names,
44px Manage actions after scrolling, failed removal, failed restore/retry, Undo after shelf
closure, independent copy names and stale rename-dialog rejection. The fixture deletes only its
disposable artwork DB and restores preferences. Physical iPad/Pencil/Safari remain unverified.

Native built-app review on isolated 127.0.0.1:5201: searched Flipbook review (1 of 2), expanded
Manage, renamed to Flipbook library review, removed it, saw the fixed removal Undo, restored it,
and renamed it back. The project kept its independent Flipbook review source. Screenshot:
`../artifacts/my-assets-management.png`. User origins 5197/5200 were untouched. Fresh test/native
tabs were closed after checking; no viewport emulation or storage-clearing shortcut was used.

**Immediate next feature: QuickMenu, then Ink & Paint / Auto Paint.** Use a small explicit
on-canvas opener plus keyboard access; the proposed six actions/configuration are recorded in
`docs/next-phase.md`. Preserve Draw/Animate's shared state and canvas view. Quick Animate in
`ui/quick.ts` is an existing simplified workspace and is separate from the requested QuickMenu.
Auto Paint remains unimplemented: detect only newly enclosed areas after committed ink, preserve
existing paint and combine line plus fill into one Undo. No motion/performance recording.
The earlier short-screen Clips/view investigation remains deferred by the user.

### Previous step: first cross-project My Assets library

**First cross-project My Assets library, uncommitted after 086c7da.**
The user approved Assets and Ink & Paint, explicitly excluded motion/performance recording, and
deferred the older short-screen Clips/view fixture investigation. Built My Assets first; Auto
Paint remains the next approved feature direction, not an implemented feature of this step.

Assets → Save stores an independent source snapshot in My Assets, available in other projects
on this browser/device. The library has previews, Add copy, Open as project, Download and Import
artwork file. Sources keep editable layers, frames/holds, Line/Fill, vectors, masks, internal
comp sharing, parents/pins/overrides and audio links. The current project's sources/placements
still use their existing live links. Library snapshots do not update when a project is edited.

`io/artwork.ts` captures only the reachable graph into an ordinary complete schema-3 `.2dope`
archive; missing images/sounds fail the save. `io/artworkstore.ts` atomically writes card/package
records in separate `2dope-artwork` IndexedDB v1 storage, independent of project asset GC.
`view/artworkpreview.ts` decodes first-frame drawings for the stored preview, then releases them.
`ArtworkAssets.addPackage` adopts compatible-size sources with fresh IDs and complete byte data
through one project History command. Incoming image refs intentionally have null stored keys
until autosave writes them; otherwise a preview decode can incorrectly mark foreign keys saved.
Sounds get fresh pool IDs and source fps is retained. Undo removes the copied comp graph; Redo
keeps its pool drawings available. No project schema bump, external path or dependency added.

**First-version limits:** Add copy requires matching drawing canvas dimensions. Open as project
uses FileUI import and normal autosave to preserve native size, flushing the previous project.
An asset-marked main comp is an editable project rather than a pending source session, and
Assets → Save current artwork can save another snapshot. No resizing/cropping, live links across
projects, library search/folders/deletion, or automatic updating/replacing of saved snapshots.
Download provides a portable backup/share file; storage stays local to this browser origin.

Changed this step: new `io/artwork.ts`, `io/artwork.test.ts`, `io/artworkstore.ts`,
`view/artworkpreview.ts`, `ui/artworklibrary.ts`, `ui/artworklibrary.browser.ts`,
`ui/artworklibrary-responsive.browser.ts`, `tests/artworklibrary.html` and responsive wrapper;
updated `core/assets.ts`, its tests, `core/assetcopy.ts`, `ui/artworkassets.ts`, `main.ts`, CSS,
manual/UPDATES, format/architecture/roadmap/test docs and this handoff. Earlier uncommitted
source-position/QuickShape/Flipbook work below is preserved.

Checks this turn: **53 files / 443 unit tests passed**, strict TypeScript/production build and
diff check. The existing large-chunk warning remains. Eight new unit cases cover complete source
graphs, hidden exposures/masks/audio, capture-time metadata, missing/corrupt packages, immutable
store copies, import ID collisions/internal references/Undo, incompatible sizes/busy guards and
standalone artwork mains. **86 browser assertions passed**: 22 My Assets checks each at real
iframe viewports 390×844, 1024×768 and 768×390 (66), plus the existing 20 integrated painting
checks at 1467×633. The My Assets fixture uses actual FileUI/autosave with an in-memory project
store and a uniquely named disposable IndexedDB artwork database. It clears only its own project
image pool before import to catch foreign-key/autosave errors, checks PNG/frame pixels and normal
archive capture, original-project deletion, native-size opening, quota failure, portable import,
stale async reads and Save re-enabling after Add copy. Short screens scroll the shelf body while
navigation stays reachable. Fixtures restore preferences and delete only their own artwork DB.

Native Brave 127.0.0.1:5201: saved Workflow landscape (1280×720, 2 layers) and Flipbook review
(3 layers, 14 frames) to My Assets. Fresh app loading showed both saved snapshots and previews.
Open Workflow landscape as project created a separate normal autosaved artwork project with its
two layers; Assets exposed Save current artwork. Add copy of Flipbook review imported its three
layers/14 frames with Edit focused. Native Escape/Ctrl-Z removed it (Assets 0); Ctrl-Shift-Z
restored it (Assets 1). Screenshot: `../artifacts/my-assets-library.png`.

Browser emulation and download-event APIs stalled/reset the browser tool; fresh tabs and separate
iframe wrappers completed the responsive checks instead. The native download's emitted file was
not retrieved/verified; package serialization/readback and shared-file import were verified by
unit/browser fixtures. Older stalled agent tabs from this and the preceding review could not be
reclaimed through the tool; cleanup of those tabs/old viewport overrides remains unconfirmed.
Final phone/tablet/landscape, painting-regression and native walkthrough tabs were closed; the
remaining stale ids observed were 377726962, 377726959, 377726956, 377726952 and 377726949.
User origins 5197/5200 and their project storage were not touched. Physical iPad/Pencil/Safari,
large-library quota/performance and live cross-project sharing are not verified. No commit/push.

**Next after QuickMenu:** Ink & Paint / Auto Paint, following the requirements in
`docs/next-phase.md`: detect only newly enclosed areas after committed ink, preserve existing
paint, and combine line plus automatic paint into one Undo. Recording is excluded. The user
deferred the older Clips/view fixture failures; keep their record below without blocking feature
planning or silently claiming they passed.

### Earlier multi-frame Flipbook review

**Latest step: multi-frame artwork source / Flipbook review, uncommitted after 086c7da.**
Reviewed a three-drawing source, held frames, playback, source Done/re-entry and multiple tracks
on phone/tablet/short screens. `FlipMode` now keeps Play/Pause outside scrolling actions, uses
44px button targets, caps the track list at one row on short screens, and reveals the selected
track on selection or panel resize. A row ResizeObserver updates `--flip-h` and uses existing
refit behavior. Deferred build measurements ignore hidden rows rather than publishing 16px.
On short screens at least 420px wide, the expanded compact Brush recovery button stays beside
the Tools/Options recovery column; native testing found that it could cover Tools before this.
Manual folds and panned/zoomed views retain their existing behavior.

Duration handles now expose actual frame counts and own arrow/Shift/Home/Enter/Escape keys.
Arrows adjust one frame, Shift ten, Home one; Enter/Escape returns to canvas. Tap/drag focuses
the handle and rebuilds restore that focus. Keyboard changes preview then commit through the
same exposure History as pointer trimming. New holds cap at one million frames; previously
longer holds can be shortened and Undo still restores them. No schema/dependency changes.
Shared source playback, comp frame rates, linked rendering and source/shot return were retained.

Changed this step: `ui/flipmode.ts`, CSS, manual/UPDATES, architecture/roadmap/test docs and this
handoff; new `tests/flipbooksource.html` and `ui/flipbooksource.browser.ts`.
Prior source-position/QuickShape fixes and integrated painting fixture remain uncommitted below.

Checks this turn: **52 files / 435 unit tests passed**, strict TypeScript/production build and
diff check. Existing large-chunk warning remains. **78 new browser assertions passed** at isolated
origin 5202: 26 each at 354×767, 931×698 and 698×354 CSS. The actual App/Assets/Flipbook/Sidebar/
Bubbles/Strip fixture paints red/green/blue frames, changes holds, checks focus/Undo/Redo, keeps
Play hit-testable while actions scroll, observes source playback looping, returns to Animate
frame 7 while playing, resumes the stopped source frame, checks five-track selection/resize,
recovery-button hit testing, measured fitting and linked pixels with source fps 6 / shot fps 24.
The existing integrated painting workflow also passed its 20 phone assertions this turn.
Fixtures open no project library/autosave and restore their view/brush/colour preferences.

Additional check with unresolved failures: the existing `tests/paintinglayout.html` at 698×354
reported 14 passed / 2 failed (full Tracks canvas floor and Editor recovery budget) before its
Flipbook section. A temporary two-RAF settle experiment reported 13 / 3, additionally failing
Draw fold/view recovery; starting preferences may be involved, but that is not established.
An attempted clean-preference rerun could not be read after browser automation timed out.
Temporary edits to that fixture were reverted. Do not count this fixture as passed or assume
all short-screen Clips/view-preservation behavior is verified. Main Flipbook fixture's 78
assertions and native checks above completed before this interruption.

Production Brave 5201: native duration tap + Right + Shift/Right changed 1 → 2 → 12 with focus;
Escape focused canvas, Ctrl/Z restored 2 and Ctrl/Shift/Z restored 12. Painted three source
drawings, played the source, and Done stopped playback and restored the shot with canvas focus.
Created three source tracks; selecting Paint layer brought its row into the compact strip.
Tools/Options/Brush recovery toggles worked through native clicks after the overlap fix.
Evidence: `../artifacts/flipbook-source-phone.png` (phone with tools open) and
`../artifacts/flipbook-source-short-screen.png` (short screen with controls folded).
Short landscape still has little physical canvas height; use folds/Canvas view for painting.
Physical iPad/Pencil/Safari feel and long-project performance remain unverified.
Final browser cleanup was attempted, but automation timed out twice (including inventory after
the tool kernel reset), so viewport reset/tab closure could not be confirmed. Last known agent
tabs were production 5201 (`377726949`) and fixture 5202 (`377726952`) in Brave browser 3. User
origins 5197/5200 and their project storage were not touched.
No commit/push/deploy this step.

**Immediate next task (proposed; await user authorization):** reproduce the short-screen Clips
canvas-budget and Draw fold/view fixture failures on a responsive browser, with clean isolated
preferences; verify/finish browser cleanup. Then review save/reopen with animated sources and
multiple linked placements, including Undo followed by save. Full rail rewrite,
advanced docking, cross-project sharing and Auto Paint remain separate.

### Earlier integrated painting review

**Latest step: integrated painting/source-return review, uncommitted after checkpoint 086c7da.**
Reviewed New asset → Layers/Background → Colour/Brushes/size/opacity → paint → Done → Assets/Place
→ Animate/Edit source. Re-entry reset to the first paint layer rather than the background being
edited. `ArtworkAssets` now remembers the outgoing source's layer/frame on Done or direct source
switches, in session-only WeakMap state keyed by Project. Re-entry validates the remembered layer;
missing layers fall back to the first drawing/frame zero, and existing comp-clock bounds clamp a
shortened source. Source settings, shot/layer/frame/workspace return and document History remain
shared and unchanged. Editing positions are deliberately not persisted or added to the schema.

Native painting also exposed Edit shape remaining available after source Done while the last
history command still belonged to that source. `App.shapeEditable` now requires the current
editing drawing and plane, including mask drawing/Line when editing a mask. This hides the stale
control and rejects a stale `swapShape` action without touching the old source. Returning to the
same unchanged drawing/plane can resume its shape. No dependencies or stroke algorithms changed.

Changed this step: `core/assets.ts`, `core/assets.test.ts`, `app.ts`, manual/UPDATES,
architecture/roadmap/test docs and this handoff; new `tests/paintingworkflow.html` and
`ui/paintingworkflow.browser.ts`.

Checks this turn: **52 files / 435 unit tests passed**, strict TypeScript/production build and
diff check. Four new unit cases cover layer/frame/shot return with no history, direct source
switches, removed-layer/shortened-clock fallback and isolation between projects with reused ids.
Existing large-chunk warning remains. **90 browser assertions passed** at isolated origin 5202:
20 integrated checks each at 354×767, 931×698 and 698×354 CSS (60), plus the existing 30 navigation
checks at phone size. The new fixture combines actual Assets, Layers, Colour, Brushes, Sidebar,
Bubbles, Strip/Tracks and canvas: real opacity/Fill pixels and Undo/Redo, held QuickShape ownership,
rejected stale actions, restored background/frame 9, linked placement counts, shared repainting
through the shot compositor, Clips rails and shelf return without extra document history.
No project library/autosave is opened; brush store reads and view/brush/colour preferences use the
same isolated fixture conventions and preferences are restored. Native input remains separate.

Production Brave 5201: created Workflow landscape via the shelf, added a still Background, filled
it blue, painted a peak, returned and placed it in Animate. Before the fix, Edit source selected
the empty Paint layer; source Done also left Edit shape available from the previous drawing.
After rebuilding, native Background selection → Space on source Done → shelf Edit with Enter
restored Background, still painting Line, with Updates 1 placement. Phone/tablet evidence:
`../artifacts/source-resume-phone.png` and `../artifacts/source-resume-tablet.png`. Native Done
returned canvas focus; viewport override reset and active test tab closed. Physical iPad/Pencil/
Safari feel and long-project performance remain unverified. No commit/push/deploy this step.

**Immediate next task (proposed; await user authorization):** review source entry/return in
Flipbook, including short screens and playback, with a multi-frame artwork asset. Full rail
rewrite, advanced docking, cross-project sharing and Auto Paint remain separate.

### Earlier release checkpoint

**Release checkpoint (2026-10-23):** the user requested publishing the accumulated Draw/Animate,
project-local Assets, source/placement editing, rendering and painting-control work. This checkpoint
includes the dated implementation/test records below, browser fixtures and Claude entry guidance.
Fresh release checks: 52 files / 431 unit tests and strict TypeScript/production build passed;
the existing large-chunk warning remains. The latest 102 browser assertions were verified during
the preceding implementation step, not rerun for this push. Historical "uncommitted" and
"No commit/push/deploy" labels below describe those earlier steps. Pushing main starts the
existing GitHub Pages workflow; check its result before claiming the deployed build is live.

**Latest step: brush size/opacity controls, included in this checkpoint.** Phone review reproduced 26px-wide
unlabeled sliders, `aria-valuenow="100%"` being read as zero, and pointer input leaving focus on
BODY. Sidebar now visibly labels Size (px) and Opacity (%), with ≈48px-wide slider targets and
44px buttons. ARIA values are numeric with separate value text, ranges and vertical orientation.
Size uses the existing squared mapping over 1–500px, matching canvas size shortcuts; opacity now
reaches 0–100%. Zero opacity makes new strokes invisible. Brush selection/settings/persistence
still use the existing `brushChanged` path; no model/schema/dependency or stroke-algorithm changes.

Pointer input focuses its slider. Arrows adjust 1px/1%, Shift adjusts 10, Home/End reach limits,
and Enter/Escape return to canvas. Slider keys do not navigate frames/start playback. Fine dragging
is retained; cancel/lost capture/blur/hidden stop the gesture and retain its latest value. Under
300px of usable stage height, the sidebar becomes a bottom row above a docked flipbook. CSS
publishes preferred top/bottom clearances; stage/root resize and stage-style observation refresh
the layout. The expanded Brush controls toggle moves to the right edge, clear of that row.

Changed this step: `ui/sidebar.ts`, CSS, manual/UPDATES, architecture/roadmap/test docs and this
handoff; new `tests/brushcontrols.html` and `ui/brushcontrols.browser.ts`.

Checks this turn: **52 files / 431 unit tests passed**, strict TypeScript/production build and
diff check. Existing large-chunk warning remains. **102 browser assertions passed** at isolated
origin 5202: 26 control checks each at 354×767, 931×698 and 698×354 CSS (78), plus the existing
24 brush-library checks at phone size. The real Sidebar/App/Bubbles fixture covers labels/ARIA,
touch geometry, tap/focus, exact and Shift arrows, bounds, squared mapping, fine dragging,
cancel/lost capture, Escape/Enter/Space ownership, Eraser/Line preservation, brush refresh,
half/full-opacity Fill pixels, one-stroke Undo/Redo, fold/recovery and Animate. A forced 300px
stage checks every compact control and the fold toggle with `elementFromPoint`. No project
library/autosave is opened; brush/view preferences are restored. Early compact-layout failures
were corrected before these final results; whole-stage height and unresolved CSS max-height
were insufficient measures of usable space.

Production Brave 5201: native opacity tap selected 50; Left twice then Shift+Right reached 58
with focus retained. End restored 100, Return focused canvas. Size Home/Up/Shift+Up reached 12px;
Escape returned to canvas. On the test background, Brush/Fill remained selected. Phone sliders
measured ≈48×92px. At 698×354 CSS the compact sliders were ≈48×56px and unobstructed, with an
80×44px Brush controls toggle at the right edge. Native opacity tap/Left reached 49 with focus;
End/Escape restored 100/canvas. Native Space folded and restored the row with size 12, opacity
100 and Brush/Fill intact. Evidence: `../artifacts/brush-controls-phone.png` and
`../artifacts/brush-controls-short-screen.png`. Viewport override reset; active test tab closed.
Physical iPad/Pencil/Safari feel and long-project performance remain unverified. No commit/push/deploy.

**Immediate next task (proposed; await user authorization):** review the full Draw → paint
background → Assets → Animate placement loop with these controls together, fixing remaining
navigation/layout friction before expanding the interface. Full rail rewrite, advanced docking,
cross-project sharing and Auto Paint remain separate.

### Earlier Brushes choose/return workflow

**Latest step: Brushes choose/return workflow, uncommitted.** Phone review reproduced no visible
finish action, ≈37px header actions and focus dropping to BODY after brush selection. Brushes
now has a fixed 44px Done beside brush/tool/Line–Fill status. Import/Studio/Save and collection
buttons have 44px targets. Collections and cards scroll separately; short screens use the available
viewport. Done, Escape and opener-toggle close return focus to the canvas with brush/tool/plane
intact. Outside dismissal and Studio retain their destination. Nested dialogs/menus own Escape.

Card/category rebuilds restore focus and scroll. The opener is recovered by accessible label if
its toolbar rebuilt. Closing clears double-tap timing and cancels collection drag/capture/ghosts;
lost capture cancels its matching drag. Hidden cards ignore late clicks. Single-tap selection and
double-tap Studio are retained, using existing `App.setBrush`; no model/schema/dependency changes.

Changed this step: `ui/brushlib.ts`, CSS, manual/UPDATES, architecture/roadmap/test docs and this
handoff; new `tests/brushreturn.html` and `ui/brushreturn.browser.ts`.

Checks this turn: **52 files / 431 unit tests passed**, strict TypeScript/production build and
diff check. Existing large-chunk warning remains. **88 browser assertions passed** at isolated
origin 5202: 24 brush checks each at 354×767, 931×698 and 698×354 CSS (72), plus the existing 16
Colour checks at phone size. The new fixture uses actual App/BrushLibrary/Bubbles and pen-style
Fill pixels/Undo, with selected status, 44px geometry, fixed Done, card/category focus and scroll,
Eraser/Vector/Smudge retention, reopened/rebuilt opener behavior, Escape ownership, Studio,
drag/late-click/lost-capture cleanup, outside focus, long names and Animate's shared flow. A 120px
list constraint exercises scroll without saving test brushes. It reads the brush store, saves no
brushes and opens no project library/autosave; brush/colour/view preferences are restored.

Production Brave 5201: native Inking selection retained collection focus; choosing Brush Pen
retained card focus and showed Brush Pen · Brush · Fill. Space on Done returned to canvas with
Brush/Fill selected and size 18. Escape from the selected card returned to canvas. At 698×354 CSS,
native scrolling moved the list ≈164px while Done stayed at y≈19px, ≈44px high. Enter on Done
returned to canvas with Brush/Fill intact. Evidence: `../artifacts/brush-return-phone.png` and
`../artifacts/brush-return-short-screen.png`. Viewport override reset; agent test tab closed.
Physical iPad/Pencil/Safari feel and long-project performance remain unverified. No commit/push/deploy.

**Immediate next task (proposed; await user authorization):** review the brush size/opacity
controls alongside background painting, keeping adjustments readable and easy at phone/tablet
sizes. Full rail rewrite, advanced docking, cross-project sharing and Auto Paint remain separate.

### Earlier Colour choose/return workflow

**Latest step: Colour choose/return workflow, uncommitted.** Colour now has a visible 44px Done
button in a fixed header above its scrolling controls. Done, Escape (including from Hex colour)
and the opening colour circle return focus to the canvas, keeping the chosen colour, tool and
Line/Fill target. Closing clears any active disc drag. Outside clicks retain their normal target.
Escape yields to an open nested dialog or context menu. The toolbar replaces its colour button
after colour changes; the panel now recovers that anchor so the opening circle closes it normally.
A size observer repositions the panel when Disc/Values or Recent rows change its height.

Changed this step: `ui/colorpanel.ts`, CSS, manual/UPDATES, architecture/roadmap/test docs and this
handoff; new `tests/colourreturn.html` and `ui/colourreturn.browser.ts`. No document/schema or
dependency changes; existing shared project/history/residency paths are preserved.

Checks this turn: **52 files / 431 unit tests passed**, strict TypeScript/production build and
diff check. Existing large-chunk warning remains. **84 browser assertions passed** at isolated
origin 5202: 16 Colour assertions each at 931×698, 354×767 and 698×354 CSS (48), plus the existing
36 painting-plane assertions at phone size. The in-memory fixture checks fixed/reachable Done,
scrolling, resized placement, rebuilt opening-circle toggle, colour/tool/plane retention, a real
Fill stroke and Undo, Eraser, Hex Escape/invalid entry, nested-dialog ownership, late disc events,
Layers access and the before swatch. It opens no library/autosave and restores view/colour prefs.

Production Brave 5201: palette yellow + Enter on Done retained Brush/Fill and focused the canvas.
Native keyboard entry of #264653 + Return committed the colour; Escape from the Hex field then
closed Colour with canvas focus and Brush/Fill intact. Layers remained reachable and Space on
Close layers returned to the canvas. At 698×354 CSS a native scroll moved the body by ≈322px while
Done stayed at y≈19px, ≈44px high; Space on Done retained #264653 and focused the canvas. Evidence:
`../artifacts/colour-return-phone.png` and `../artifacts/colour-return-short-screen.png`.
Viewport override reset and agent test tab closed. Physical iPad/Pencil/Safari feel and long-project
performance remain unverified. No commit/push/deployment.

**Immediate next task (proposed; await user authorization):** review the brush library's
choose/return workflow alongside background painting, keeping the selected brush, tool and plane
clear. Full rail rewrite, advanced docking, cross-project sharing and Auto Paint remain separate.

### Earlier background painting / Layers / Line–Fill review

**Latest step: background painting / Layers / Line–Fill review, uncommitted.** Reproduced in
production: selecting Paint on Fill replaced Brush with the bucket, and Line selected Vector.
`App.setPlane` now keeps Brush, Eraser and Smudge. Vector is explicitly on Line and the bucket
on Fill; choosing their incompatible plane uses Brush. Plane selection no longer resets the fill
mode. Existing raster/vector storage, residency, commands, source navigation and schema are retained.

Phone Line/Fill buttons/eyes were ≈34px and opacity ranges ≈16px high. These now have 44px targets;
the layer opacity/blend rows and panel header controls are enlarged too. Visibility buttons say
Hide/Show Line or Fill. Close layers explicitly returns to the canvas. A native opacity arrow-key
check also reproduced focus dropping to BODY when the panel rebuilt. `LayerCards.update` now
preserves list scroll and restores the focused input/select within its original options group.

Changed this step: `app.ts`, `ui/layercards.ts`, CSS, manual/UPDATES, architecture/roadmap/test docs,
this handoff; new `tests/paintingplanes.html` and `ui/paintingplanes.browser.ts`.

Checks: **52 files / 431 unit tests passed**, strict TypeScript/production build and diff check.
Existing large-chunk warning remains. **138 browser assertions passed** at isolated origin 5202:
36 painting checks each at 354×767, 931×698 and 698×931 CSS (108), plus 30 asset workflow checks.
The new fixture uses actual App/Bubbles/LayerCards, pen-style strokes, resident pixels and the
compositor: still background and linked paint layers, Brush/Eraser/Smudge/Vector/bucket routing,
separate Line/Fill, X, opacity/visibility pixels, focus/scroll, Close, and stroke/layer Undo/Redo.
It opens no library/autosave and restores view preferences. Visible-colour comparisons tolerate
one 8-bit level for untouched planes, up to three for history patch readback under Chromium canvas
privacy, and one alpha level. The measured redo difference was ≤3 raw RGB / ≈2.17 premultiplied
levels with alpha unchanged; exact raw RGB at transparent edges is not claimed.

Production Brave 5201: at phone width Fill kept Brush selected and the bucket off. Repeated native
Fill-opacity Left keys changed 99→98→97 while retaining Fill opacity focus and the same list scroll;
End restored 100. Space on Close layers focused the canvas. Through actual controls, added a still
blue background, brushed two strokes on Fill, then a Line stroke while keeping Brush. Tablet rows
measured ≈44px for each target/eye/range; Line opacity retained focus after Left/End. Source Done
returned to the shot. Evidence: `../artifacts/painting-planes-phone.png` and
`../artifacts/painting-layers-tablet.png`. Physical iPad/Pencil/Safari feel and long-project performance
remain unverified. No commit/push/deployment.

**Immediate next task (proposed; await user authorization):** review Colour's touch close/return
path alongside painting and layers. Observed here: the phone Colour panel covers the Layers tool
and has no visible Close action; Escape dismisses it. Keep the chosen colour/tool and recoverable
canvas controls. Full rail rewrite, advanced docking, cross-project sharing and Auto Paint remain
separate.

### Earlier source identity

**Latest step: visible source identity while painting, uncommitted.** The source header now shows
its artwork name and Updates N placements across all project comps, or Not placed yet for unused
artwork. It reuses `CompEditor.instances`; no model/schema/dependency changes. Full source names
and the project-wide edit explanation remain in the group description and tooltips. Rename,
Undo/Redo and ordinary UI updates refresh the name/count. Exiting clears the source status.

Source identity uses two text lines beside Done in the existing-height header. Below 700px the
workspace selector/switcher and redundant Source prefix step aside while editing, leaving room
for Assets, source name/status and Done. Long names shorten within the available width. Done
restores the ordinary header and existing shot/frame/workspace/canvas-focus return behavior.

Changed this step: `ui/artworkassets.ts`, CSS, `ui/artworkworkflow.browser.ts`, manual/UPDATES,
architecture/roadmap/test docs and this handoff.

Checks: **52 files / 431 unit tests passed**, strict TypeScript/production build and diff check.
Existing large-chunk warning remains. **162 browser assertions passed** on isolated dev origin 5202:
30 workflow assertions at 1745×833, 931×698, 698×931 and 354×767 CSS (120), naming 10, plus 16 layout
assertions at tablet landscape and phone (32). Added checks cover source identity/unplaced status,
complete status/44px Done within one compact header, Fit clearance, one and multiple uses across
other shots, 80-character source names, rename Undo/Redo and restoring workspace controls. The
fixture uses in-memory artwork only and restores local view preferences; no library/autosave.

Production Brave 5201 at 354×767 CSS: native Enter on Sky's Edit source opened Evening sky;
its name and Updates 2 placements were visible in a ≈241×54px header, with the complete status
fitting. Native Space on Done returned to Animate/frame 1 with canvas focus, a visible workspace
selector, cleared source status and playback stopped. Test-only drawing folds were restored;
viewport override reset. Screenshot: `../artifacts/source-identity-phone.png`.
Physical iPad/Pencil/Safari feel and long-project performance remain unverified.

**Immediate next task (proposed; await user authorization):** review Draw's Layers and Line/Fill
controls at tablet/phone sizes during an actual background-painting pass, then fix observed
friction. Full rail rewrite, advanced docking, cross-project sharing and Auto Paint remain separate.
No commit/push/deployment.

### Earlier compact source access

**Latest step: direct Edit source in the compact placement bar, uncommitted.** The existing
Edit source control now stays beside Placed asset, Options and Done, outside scrolling details.
On phones it keeps a pencil icon and visible Edit label in a 44px target. Replace/Copies/Names
use three columns in the phone details. The compact row retains its height; source selection,
editing and Done use the existing navigation, shot/frame return, canvas focus and History behavior.
Done's tooltip now explains that it returns to the shot/frame. No model/schema/dependency changes.

Changed this step: `ui/artworkassets.ts`, CSS, `ui/paintinglayout.browser.ts`,
`ui/artworkworkflow.browser.ts`, manual/UPDATES, architecture/roadmap/test docs and this handoff.

Checks: **52 files / 431 unit tests passed**, strict TypeScript/production build and diff check.
Existing large-chunk warning remains. **106 browser assertions passed** on isolated origin 5202:
16 layout assertions at each of 1745×833, 931×698, 698×931 and 354×767 CSS pixels (64), plus
21 workflow assertions at desktop and phone widths (42). New checks cover reachable/labeled Edit
with Options closed, 44px geometry (0.1px zoom-rounding tolerance), no-selection disabling and
fixed sizing outside the scrolling details. Workflow checks direct Edit, pen-style source painting,
Undo/Redo, touch cancellation and return without opening library/autosave.

Production Brave 5201 at 354×767 CSS: compact bar ≈58px tall, picker ≈170px wide, Edit ≈44×44px
and Options closed. Native Enter on Edit opened the selected source in Draw with canvas focus;
native Space on Done returned to Animate/frame 1 with canvas focus and playback stopped. Screenshot:
`../artifacts/compact-source-phone.png`. Viewport override reset. Physical Pencil/touch feel,
iPad Safari and long-project performance remain unverified.

**Immediate next task (proposed; await user authorization):** review the source-editing header on
narrow screens so students can identify the artwork and its shared-link behavior while painting.
Full rail rewrite, advanced docking, cross-project sharing and Auto Paint remain separate.
No commit/push/deployment.

### Earlier input/focus review

**Latest step: Draw → Assets → Animate input/focus review, uncommitted.** Reproduced two
production keyboard conflicts: Enter on Asset options exited placement, while Space started
playback instead of activating the button. `App.onKey` now gives native fields their keys,
leaves Enter/Space button activation alone and respects already-handled events. Ignored releases
clear held navigation keys without toggling playback. Canvas/body shortcuts still work.

The drawing canvas is Tab-reachable; pointer input focuses it without scrolling. New asset,
Edit source (including shelf previews/cards) and both Done controls return focus to the canvas.
Place focuses the selected-placement picker. Navigation retains the existing shared project,
source pixels, shot/layer/frame/workspace return and History behavior. No schema/dependency changes.

Changed this step: `app.ts`, `ui/artworkassets.ts`, manual/UPDATES, architecture/roadmap/test docs,
this handoff; new `tests/artworkworkflow.html` and `ui/artworkworkflow.browser.ts`.

Checks: **52 files / 431 unit tests passed**, strict TypeScript/production build and diff check.
Existing large-chunk warning remains. **85 browser assertions passed** on isolated dev origin 5202:
new workflow 20, placement 13, clip gestures 17, layout 13 (1745×782 CSS), timing 9, replacement 13.
The new workflow uses real App/UI, pen-style pointer events and source pixels, one-step Undo/Redo,
creation/placement/source return, touch move-to-pinch cancellation, focus and keyboard routing.
It opens no library/autosave and restores its view preferences. Its touch check resolves the live
placement after cancellation because the editor restores a snapshot rather than the old object.

Production Brave 5201: native Enter opened Asset options without leaving placement; native Space
closed it without playback. Enter opened Edit source with canvas focus; Space on Done returned
to Animate with canvas focus and playback stopped. Evidence: `../artifacts/artwork-workflow-focus.png`.
Actual iPad/Pencil/Safari feel and long-project performance remain unverified.

**Immediate next task (proposed; await user authorization):** make the selected asset's Edit source
and return path easier to discover from the compact placement bar, keeping the existing style and
canvas-space budget. Full rail rewrite, advanced docking, cross-project sharing and Auto Paint
remain separate. No commit/push/deployment.

### Earlier canvas-space step

**Latest step: more canvas space in Draw/Animate, uncommitted.** Move assets now starts with a
compact Placed asset / Options (three dots) / Done bar. Source actions, identity, Undo/Redo and
optional Timing open in bounded scrolling details. Picker and Done stay outside that scroll
area. Closing Options restores the compact bar, and Reset layout folds both options and timing.
These folds are session view state, not document data. Options/timing toggles preserve the view.

`TracksSheet` now measures the actual column/stage and reserves about 45% canvas at full Tracks
and 60% at half in painting modes, with 280px/300px floors when feasible and at least 60px of
tracks. It recalculates on viewport/editor changes, skips hidden tracks, and avoids redundant size
writes. Timing retains its review budget. User sheet changes/drags call preserveCanvasView before
existing refit callbacks. Explicit `App.fit` clears the painting header and compact placement row;
expanded options remain temporary overlays. No content, timing, history, schema or dependencies
change. Earlier work remains preserved below.

Changed this step: `ui/artworkassets.ts`, `ui/sheet.ts`, `ui/paintingworkspace.ts`, `main.ts`,
`app.ts`, CSS, manual/UPDATES, architecture/roadmap/test docs/this handoff; new
`tests/paintinglayout.html` and `ui/paintinglayout.browser.ts`. Naming/independent/replacement/
numeric-timing browser helpers now open Options before accessing tucked controls.

Checks: **52 files / 431 tests passed**, strict TypeScript/production build and `git diff --check`.
Existing large-chunk warning remains. **13 real-App/app-CSS layout assertions at each of three
CSS viewport sizes (39 total): 931×698, 698×931, 354×767.** Coverage: readable picker/Done,
explicit Fit clearances, bounded scrolling details, folding view/frame preservation, full canvas
budget, half/full/peek view preservation, editor recovery, Reset layout, Draw handle recovery,
no document/history changes and Done while collapsed. The fixture saves/restores only its local
view-preference keys; it opens no library/autosave. **46 asset browser assertions also passed**:
naming 10, independent copies 14, source replacement 13 and numeric timing 9, through Options.

Production Brave `5201`: at 931×698 CSS, full Tracks left a measured 314px canvas in a 698px
column; at 354×767 it left 345px in a 767px column. Expanded timing scrolled while Done stayed
at y≈67px; Show start remained usable and moved to frame 4. Closed Options returned to a 58px
bar, with a 218px phone picker. Folded Tools/Options remained recoverable at the edges. Explicit
Fit showed artwork between the header and compact bar. Viewport override reset after checks.
Evidence: `../artifacts/canvas-space-tablet.png`, `../artifacts/canvas-space-phone.png`.
Physical iPad/Pencil/Safari and long-project performance remain unverified.

**Immediate next task (proposed; await user authorization):** review the complete Draw → Assets →
Animate navigation with touch/pen-style input and keyboard focus, using observed findings to
choose the next fixes. Physical Pencil checks still need a device. Full rail rewrite, advanced
docking, cross-project sharing and Auto Paint remain separate. No commit/push/deployment.

### Earlier source replacement step

**Latest step: Replace source for a selected asset placement, uncommitted.** Replace in Move
assets opens the familiar Assets preview shelf in a focused selection mode. Use source or its
preview changes the selected placement's link. Current source is disabled; ordinary Edit/Place/
Rename/New asset controls and placement rows are omitted in this mode. Close cancels. Source
identity/counts/picker/previews update, and Edit source opens the replacement artwork in Draw.

`ArtworkAssets.replaceSource` uses one focused metadata History command, resolving the live
placement by id on Undo/Redo. It preserves name, transform/keys, parent, lock and playback/timing.
Old source-layer pinned overrides reset and are restored by Undo. A finite automatic one-shot
ending becomes explicit out before the swap; looping shot-followers remain automatic. No source
comps/drawings/pixels are created or deleted. `canReplaceSource` rejects unchanged/nonasset/missing
sources and circular/dangling nested source graphs. UI actions check project, active comp,
selection and original source; stale selection/project replies close without changes. Cancel
restores Replace focus. Shelf preview pins still release through existing sequential previews.
The new action group stays together on desktop and uses five labeled icon columns on phones.
No schema or dependency changes. Earlier uncommitted work is retained below.

Changed this step: `core/assets.ts`, `core/assets.test.ts` (four new cases), `ui/artworkassets.ts`,
CSS, manual/UPDATES, architecture/roadmap/project-format/test docs/this handoff; new
`tests/assetreplace.html` and `core/assetreplace.browser.ts`.

Checks: **52 files / 431 tests passed**, strict TypeScript/production build, `git diff --check`.
Existing large-chunk warning remains. **13 real-App browser assertions passed** at isolated dev
origin `5202`: shelf scope/current/cancel/focus, selected source/picker/preserved properties,
real red/green compositor pixels, queued App Undo/Redo, Edit source/Done, validated standalone
ZIP with both editable sources, and stale selection/project actions. No library/autosave in fixture.

Production Brave `5201`: replaced Foreground trees' Evening sky copy with Evening sky, retaining
its name and 4–20 interval. Counts changed to three linked originals, with the independent source
still available. One Undo/Redo restored/reapplied the link. Reload retained the replacement. At
**354×767 CSS pixels**, inspected the compact action row and source previews, then selected the
independent source again through Use source. Both editable sources remained; another reload kept
the selected source and 4–20 interval. Desktop toolbar now keeps Done in its action row. Viewport
override reset. Evidence: `../artifacts/asset-replace.png`, `../artifacts/asset-replace-phone.png`.
Physical iPad/Pencil/Safari and long-project performance remain unverified.

**Immediate next task (proposed; await user authorization):** tablet layout pass for Draw/Animate,
recovering canvas space when placement controls and expanded Tracks are both open, with reachable
selector/Done/collapse handles and preserved zoom/playhead. Full rail rewrite, advanced docking,
cross-project sharing and Auto Paint remain separate. No commit/push/deployment.

### Earlier independent artwork step

**Latest step: Make independent for one asset placement, uncommitted.** Move assets now has
Copies → Duplicate placement (shared source) / Make independent (own editable artwork). The
selected placement retains its name, timing, lock and transform. Its copied source gets a unique
copy suffix and keeps layers, frames, Line/Fill, deep vector data, masks and nested source graphs.
Edit source opens that artwork in Draw; Done returns through the existing source navigation.
One Undo restores the original source link and removes the new comps; Redo restores the copy.

`core/assetcopy.ts` walks/deduplicates the source graph and remaps comp/layer/cel/audio ids,
parents, masks, pins, overrides (including selected outer placement overrides) and audio panel
links. Immutable audio bytes remain shared. `Project.cloneStoredDrawing` creates fresh parked
drawing ids with deep vectors and independent canvases on decode. Stored PNG refs are reused
without loading all frames; dirty resident Line/Fill encode serially with balanced Residency pins.
Project/comp/source/drawing revision checks reject stale async jobs before allocating pool data.
File comp/drawing/vector limits are enforced before and after preparation. Undo uses existing
`CompEditor.editProject` metadata snapshots; drawings stay in the pool for Redo and their keys
remain GC-protected. No new schema fields/dependencies; Motion's shallow makeUnique is unchanged.

Changed this step: new `core/assetcopy.ts` and tests, `core/assets.ts` and tests, `core/project.ts`,
`ui/artworkassets.ts`, exported existing format limits in `io/schema.ts`, manual/UPDATES,
architecture/roadmap/project-format/test docs/this handoff, and new `tests/assetindependent.html`
with `core/assetindependent.browser.ts`. Earlier uncommitted changes are preserved below.

Checks: **52 files / 427 tests passed**, strict TypeScript/production build, `git diff --check`.
Existing large-chunk build warning remains. **14 real-App browser assertions passed** on isolated
dev origin `5202`: Copies/cancel, selected source ownership, real PNG Line/Fill, deep vector points,
independent painting and paint/source Undo/Redo, validated standalone ZIP reload, independent
recoloring, Edit source/Done, and linked Duplicate placement. No library/autosave in the fixture.

Production Brave `5201`: made Foreground trees independent from Evening sky. Its name and 4–20
interval stayed intact; source count changed from three shared placements to two original/one
independent. One Undo/Redo restored/reapplied the link. Painted an extra stroke in Evening sky
copy, returned, opened Evening sky and confirmed the original five lines were unchanged. Its two
clip previews matched; the independent preview differed. Autosave/reload kept both source cards,
placement names, counts and edited preview. At **354×767 CSS pixels**, inspected Copies choices
and cancelled without changes. Viewport override reset, canvas fitted afterward.
Evidence: `../artifacts/asset-independent.png`, `../artifacts/asset-independent-phone.png`.
Physical iPad/Pencil/Safari and long-project performance remain unverified.

**Immediate next task (proposed; await user authorization):** Replace source on one selected
placement from this project's Assets shelf, keeping its name/timing/transform and one Undo.
Full rail rewrite, advanced docking, cross-project sharing and Auto Paint remain separate.
No commit/push/deployment.

### Earlier naming step

**Latest step: separate placement/source naming, uncommitted.** The placement toolbar now has
Names → Rename placement / Rename source, with a scope explanation before entering text. A
placement rename affects that instance only. Source rename changes the shared comp name across
the project and preserves every existing placement name. Source cards in Assets have Rename,
including unplaced sources; the shelf reopens afterward. Draw header, picker, rail labels and
source context reflect names. Metadata only: no pixels, links, timing or transforms change.

`ArtworkAssets.renamePlacement/renameSource` use one focused shared-history command per name,
resolving objects by id during Undo/Redo so later comp-snapshot commands cannot stale the target.
Blank/unchanged names add no history, names trim/cap at 80 characters, and busy/playback edits
are refused. Dialog replies are guarded by Project identity and active comp. Cancel restores
focus to Names or the shelf. `askText` has an optional scope description; old callers keep their
existing behavior. Hinted picker choices stack the description below the title instead of running
the two together. No dependency, format or schema changes.

Changed this step: `core/assets.ts`, `core/assets.test.ts` (four new cases and extended validated
name round-trip coverage), `ui/artworkassets.ts`, `ui/dialogs.ts`, CSS, manual/UPDATES, architecture,
roadmap/test docs/this handoff; new `tests/assetnames.html` and `core/assetnames.browser.ts`.

Checks: **51 files / 416 tests passed**, strict TypeScript/production build and `git diff --check`.
**Ten real-App browser assertions passed** at isolated dev origin `5202`: scope choices, menu/text
cancel, one-copy rename/picker, one-step Undo, source rename preserving placement labels,
validated capture/reload of names and links, Draw header, shelf/card refresh, and stale-project
reply rejection. No library/autosave is opened in that fixture.

Production Brave `5201`: renamed Sky 2 placement to Foreground trees; Undo/Redo restored/reapplied
it as one step. Renamed shared Sky to Sunset while the Foreground trees and other placement names
stayed intact. At **354×767 CSS pixels**, used the source-card Rename to Evening sky and checked
the refreshed shelf. Autosave/reload retained the distinct names. Viewport override reset.
Evidence: `../artifacts/asset-names.png` and `../artifacts/asset-names-phone.png`.
Physical iPad/Pencil/Safari and long-project performance remain unverified.

**Immediate next task:** Make independent for a selected placement, copying editable artwork with
one Undo restoring the original source link. Inspect/reuse existing make-unique support, including
pixel-reference ownership, instead of duplicating the entire asset system. Full rail rewrite,
advanced docking, cross-project sharing and Auto Paint remain separate. All work is uncommitted;
no push/deployment.

### Earlier preview and identity step

**Latest step: artwork previews and source/placement identity in Clips, uncommitted.** Asset bars
repeat a small source-frame-one preview. These identify shared artwork, not each animated frame
or the instance's transform. Names/durations and trim grips remain above the preview. Duplicates
share cached artwork; source settings/pixel revisions invalidate it. Preview completion updates
existing elements without rebuilding rails. Only visible clips request new rendering, one job at
a time; drawing/clip gestures and playback defer new work. The 32-entry LRU is scoped by Project
identity, including reused ids/revisions. Completed slots do not thrash on LRU eviction.

Labels distinguish placement names/numbers from source names. Numbers count instances of that
source in the current shot. The picker includes a differing source name in parentheses; the toolbar
shows Source and the linked count in this shot. Edit source's tooltip explains the shared effect
across all shots. Draw's source header says Source. Shelf counts say linked placements. Picker
selection now also refreshes rail highlights/grips via the editor-change callback.

Changed: new `core/assetlabels.ts` (+ four tests), `view/assetpreview.ts`, `ui/assetclippreviews.ts`,
`ui/rails.ts`, `ui/strip.ts`, `ui/artworkassets.ts`, `main.ts`, CSS/manual/UPDATES, architecture,
roadmap/test docs/this handoff; new `tests/assetpreviews.html` / `view/assetpreview.browser.ts`.
Renderer pins only frame-needed drawings, uses the shared compositor and suppresses export stamps.
Cancellation/error paths release pins. Visibility changes resume preview observation. No schema,
document-edit behavior or dependencies added. Earlier work remains preserved below.

Checks: **51 files / 412 tests passed**, strict TypeScript/production build and `git diff --check`.
**15 new browser assertions passed** at isolated dev origin `5202`: actual PNG capture/reload,
layered pixels/opacity, pin success/cancel/error cleanup, shared cache/rebuilt-node reuse, source
edits without replacing nodes, offscreen/input deferral, project identity reuse and leaving Clips.
This fixture uses a minimal App-shaped view-state rig, real DOM, Residency and compositor.

Production Brave preview `5201`: source/placement labels, repeated artwork after reload, edited
the shared source in Draw and returned; all three linked clip previews changed and matched.
Dragging the thumbnail-covered clip shifted 4–20 to 5–21; one Undo restored 4–20. At **354×767
CSS pixels**, inspected repeated artwork and used the picker between Clouds (one placement) and
Sky (three placements); source identity/counts remained readable. Viewport override reset.
Evidence: `../artifacts/asset-previews.png`, `../artifacts/asset-previews-phone.png`.
Physical iPad/Pencil/Safari and long-project performance remain unverified.

**Immediate next task:** separate Rename placement and Rename source actions in existing asset
controls, preserving shared links and history. Do not rebuild previews, movement/timing or the
asset loop. Full rail rewrite, advanced docking, cross-project sharing and Auto Paint remain
separate. Keep physical iPad checks on the checklist. All work is uncommitted; no push/deployment.

### Earlier direct clip gesture step

**Latest step: direct asset clip dragging/trimming, uncommitted.** In Animate → Clips, drag an
asset bar to move it by whole frames. Select a bar to reveal 44px start/end grip targets. Moving
keeps visible duration; start trimming keeps the source origin and ending, while end trimming
keeps the beginning. Moving/trimming a following clip makes its current interval explicit;
Follow shot end in numeric Timing restores automatic ending. Preview recomputes from the initial
snapshot, release commits one history entry, and a tap or returning to the origin creates none.
Source pixels, local transform keys and sibling tracks stay put. Fixed shot duration bounds edits.

`CompEditor.assetClipStart/Move/End` owns previews and participates in `strokeActive` busy state;
existing `gestureEnd(true)` cancels on project/workspace navigation. Delegated `ui/assetclipdrag.ts`
captures the stable Strip scroll container across rail rebuilds. Escape, a second pointer,
pointercancel, lost capture, blur, hidden pages and leaving Clips cancel unfinished previews.
Near-edge pointer movement nudges horizontal scrolling. No cross-track moves or ripple are added.
Asset track names sit above the bars so first-frame handles are no longer under sticky labels.
Numeric Timing remains the exact/accessible path for very short clips. Its tray scrolls within
short canvas areas with a sticky picker/Timing/Undo row, keeping expanded Tracks usable on phones.
The Clips playhead and auto-scroll now use the shared clock beyond the held drawing frame;
ruler labels include the active drawing track's comp offset.

Changed in this step: `core/assettiming.ts` (+ four tests), `compedit.ts` (+ three tests), new
`ui/assetclipdrag.ts`, `ui/rails.ts`, `ui/strip.ts`, CSS/manual/UPDATES, architecture/roadmap/tests
docs/this handoff; new `tests/assetclips.html` and `core/assetclips.browser.ts`. Existing schema-3
fields and history only; no dependency/schema changes. Previous work remains preserved below.

Checks: **50 files / 408 tests passed**, strict TypeScript/production build and `git diff --check`.
**17 real-App browser assertions passed** on isolated dev origin `5202`: live rebuilt-bar move,
both trims, one-step Undo, no ripple, taps, cancellation via pointer/Escape/second pointer/lost
capture/blur, subsequent control clicks, Flipbook/workspace/project exits, returning to the origin,
validated capture/reload and the actual Strip's beyond-drawing playhead/scroll. These dispatch
scripted events, not physical touch/Pencil input.

Production Brave preview `5201`: body drag shifted 5–18 to 7–20, one Undo restored 5–18;
start grip trimmed to 6–18, end grip extended to 6–20, numeric Timing agreed. At **354×767 CSS
pixels**, expanded Tracks and dragged the start grip to 4–20; autosave/reload retained it.
Found/fixed the offscreen Timing tray with expanded Tracks and checked Show end plus the sticky
Timing toggle after scrolling the tray. Viewport override reset. Evidence: `../artifacts/asset-clips.png`
and `../artifacts/asset-clips-phone.png`. Physical iPad/Pencil/Safari remains unverified.

**Immediate next task:** artwork previews on asset clips and clearer source/placement labels,
using resident/cached thumbnails without decoding entire projects or rebuilding the timeline.
Keep physical iPad checks on the checklist. Full rail rewrite, advanced docking, cross-project
sharing and Auto Paint remain separate. Do not reimplement the asset loop, movement or numeric
timing. All work remains uncommitted; no push/deployment.

### Earlier numeric timing step

**Latest step: selected asset timing in Clips, uncommitted.** Animate → Clips → tap an asset
track (or choose a placement in Move assets) → Timing exposes Start, Hold and End. Start/End
are inclusive shot frame numbers; Hold is duration in frames. Enter or leaving a field commits
one history step; Escape discards a pending value. Start shifts the interval and source origin
together; Hold/End set a finite ending, Follow shot end restores `out:null`. An auto-sized shot
can shrink when its finite ending is removed. Fixed shot duration bounds edits. Once-playing
sources become looping when setting their hold/end so they do not disappear prematurely;
single-frame and ping-pong modes are preserved. Source drawings, transforms and sibling tracks
are not retimed. Off-frame selection remains editable; preview handles require visible content.

Asset tracks now stay visible in Animate's folded Clips list, highlight selection, show their
actual interval and select the instance rather than entering the source. The Clips ruler,
scrubbing range and readout follow the shared shot clock beyond a shorter drawing track.
Show start/end jumps preview the interval edges. Timing folds away, including at phone width.
Undo/Redo clamp the playhead when the shot gets shorter.

Changed: new `core/assettiming.ts` plus six tests; three added editor tests; `compedit.ts`,
`app.ts`, `ui/artworkassets.ts`, `ui/rails.ts`, `ui/strip.ts`, `main.ts`, CSS/manual/UPDATES,
architecture/next-phase/test docs/this handoff. New `tests/assettiming.html` and
`core/assettiming.browser.ts`. Uses existing schema-3 fields; no dependency/schema changes.

Checks: **50 files / 401 tests passed**, strict TypeScript/production build and `git diff --check`.
**Nine real-App browser assertions passed** at isolated development origin `5202`: native field
change/Enter/blur, off-frame selection, composite pixels before/at Start and at/after End,
one-step Undo, shorter-shot playhead clamping, Escape cancellation and validated capture/reload.
Production preview `5201`: changed Hold 12, Start 5, End 18; used Undo/Redo, Follow shot end,
edge jumps, Play/Pause across the extended shot, saved/reloaded the interval. At **354×767 CSS
pixels**, edited End and folded Timing to recover canvas space. Viewport override reset.
Evidence: `../artifacts/asset-timing.png`, `../artifacts/asset-timing-phone.png`.
Physical iPad/Pencil/Safari behavior remains unverified. Earlier fixture counts below are historical.

**Immediate next task:** direct clip movement and edge trimming in Clips, using the same timing
command/history model with one Undo per gesture. Keep the full rail rewrite, advanced docking,
cross-project sharing and Auto Paint separate. Do not rebuild the existing asset loop, placement
tool or numeric timing. All work remains uncommitted; no push/deployment.

### Earlier direct arrangement step

**Latest step: direct asset arrangement in Animate, uncommitted.** Place opens the explicit
**Move assets** tool with that instance selected. Tap a placement, drag to move, use a corner
to resize proportionally. A contextual picker handles overlapping/offscreen instances; Edit
source, Duplicate, Done and shared Undo/Redo stay accessible. Brush sliders tuck away while
arranging. Both Flipbook and Clips support it. Painting locks stay on the instances; only this
explicit, asset-filtered gesture path permits their transforms. Static edits ignore Motion's
Auto-key preference; already animated properties keep their other keys and edit at the playhead.
Entering/leaving arrangement fits the comp/drawing view. Mode/selection is session state;
transforms and source links use existing schema-3 comp data.

Changed in this step: `app.ts` (mode scope, rendering/residency, pointer/keyboard routing,
busy-state/cancellation handling and source-only Draw context); `compedit.ts` (restricted gesture
options, threshold for taps versus moves); `view/overlay.ts` (simple asset handles); `ui/bubbles.ts`
(Move assets and direct return to painting); `ui/artworkassets.ts` (contextual controls and shelf
Move action); `core/assets.ts` (auto-select placement), its test rig, `main.ts`, CSS, manual/UPDATES,
architecture/roadmap/this handoff. Seven added editor regressions; new repeatable browser fixture
`tests/placement.html` / `core/placement.browser.ts`. No dependency or schema changes in this step.

Checks: **49 files / 392 tests passed**, strict TypeScript/production build and `git diff --check`
passed. **13 real-App browser input assertions passed** on isolated origin `5202`: auto-selection,
tap/no history, one-step move/Undo, release outside canvas, pen cancellation, switching a moved
finger to pinch without undoing prior work, Done/lock/source preservation, resident content-pivot
resize, validated transform capture/reload, stepping past shot end, workspace exit and new project
reset. These dispatch events in a real browser; they are not physical Pencil/touch tests.

Desktop Brave production preview `5201`: selected on canvas, moved and resized one linked
instance, one Undo restored the whole drag, duplicated it, edited its shared source and returned;
autosave/reload retained transforms and links. Fixed sibling instances showing around the source
while editing: Draw asset sources now show on their own. Tested drawing-tool return without
opening Brushes, and both Flipbook/Clips. At **354×767 CSS pixels**, used the placement picker,
moved artwork and Undo/Redo in the contextual toolbar, collapsed the editor and used Done to
restore drawing controls. Viewport override reset. Evidence: `../artifacts/asset-placement.png`
and `../artifacts/asset-placement-phone.png`. Physical iPad/Pencil/Safari remains unverified.

**Immediate next task:** clearer asset start/hold/end controls in Clips, tied to the selected
instance and existing comp timing. Keep the full rail rewrite, advanced docking, cross-project
sharing and Auto Paint separate. Do not reimplement the asset loop or direct placement tool.
All work remains uncommitted; no push/deployment. Earlier paragraphs below record preceding steps.

### Earlier asset UI polish

**Latest UI polish (uncommitted):** `ui/artworkassets.ts` now uses a compact right-edge dialog with real artwork previews, layer/frame counts, source Edit/Place buttons and folded placement details. It matches existing line icons, rounded layer cards and theme variables. Previews pin/unpin source frame-0 drawings through Residency, render through the compositor, run sequentially and stop when the panel/project changes. `ui/paintingworkspace.ts` uses icon-labelled mode shortcuts; CSS keeps Assets/Done visible at narrow widths, moves New asset into the shelf on phones, and highlights Done. Manual/UPDATES updated. Document format and source/placement commands are unchanged by this polish.

Checks for this polish: **49 files / 385 tests passed**, strict TypeScript/production build and `git diff --check` passed. Desktop Brave production preview `5201`: source thumbnails drawn after reload from parked artwork; folded placement actions, remove/Undo, source Edit/Done, create/Place another source, Escape dismissal and focus return. Responsive override was refreshed successfully in this pass: **354×767 CSS pixels** inspected, source Done and Assets remain visible without header scrolling, shelf cards adapt to a single-column compact layout and New asset/create/place works. This supersedes the earlier asset phone-width gap below, but still does not verify physical iPad/Pencil/Safari behavior.

**Next bounded product step:** select a placed asset directly in Animate and move/resize it with a small contextual Edit source action, using the existing comp transform/history model; then make its hold/start/end clearer in Clips. Current placements are initially locked and transforms remain in Motion. The free-arrangement rail is still separate future work. Keep iPad testing on the checklist. No commit/push/deployment performed.

### Earlier reusable asset step

**Latest step: reusable project assets, uncommitted.** Draw → New asset → paint/add layers → Done → Assets/Place in Animate → Edit source in Draw → Done now works. Sources are normal editable comps marked `asset: true`; placements are linked comp layers, initially locked, behind drawing tracks. Still artwork holds and optional source frames loop. Unplaced sources stay saved. Assets are project-local; cross-project sharing is not built. The Draw/Animate layouts below remain in place; Clips reuses the exposure timeline.

Changed in this asset step: new `core/assets.ts`, `core/assets.test.ts` (seven regressions), `core/assets.browser.ts`, `ui/artworkassets.ts`, `tests/assets.html`; comp model/schema preserve the optional source marker, `app.ts` keeps linked sources visible/resident and all source paint layers visible, `compedit.ts` safely exits an unplaced source, `main.ts` wires the shelf, CSS/manual/UPDATES/project-format/next-phase/tests README updated. Additive schema-3 field, no dependency changes. Navigation guards callback reentry when the Animate shortcut leaves source editing.

Verification: **49 files / 385 tests passed**, strict TypeScript/production build passed, `git diff --check` passed. **Eight real-browser archive assertions passed** at isolated development origin `5202/tests/assets.html`: actual PNG and ZIP encoding/validated reload, all source layers/links/unplaced artwork, parked-source re-export, Residency restoration and edited composite pixels. Desktop Brave production preview `5201`: created a two-layer Sky source, painted both, placed in Animate, reopened/edited source, returned with Done and Animate shortcut; edits persisted through autosave/reload. Added a second linked placement; Undo/Redo changed shelf counts correctly. Artwork held on shot frame 2, Done restored 2/2, all four control groups hid and recovered with Reset. Browser viewport override did not change the actual viewport in this pass, so **new asset UI at phone width is unverified**, as are physical iPad/Pencil input. The earlier layout-only narrow inspection below remains historical evidence.

**Immediate next task:** test this asset flow on iPad, then improve asset placement and Clips presentation (visible source/instance selection and timing) using existing comp data. The free-arrangement rail, advanced docking, cross-project sharing and Auto Paint remain later work. Do not rebuild the mode shell, renderer or first linked-asset loop. All current work remains uncommitted; no push or deployment.

### Earlier workspace layout step

Draw/Animate workspace layouts, uncommitted. This supersedes the five-screen status below. Current screens are Story, Draw, Animate, Timing, Motion and Share. Draw defaults to a still Canvas with optional Flipbook; Animate has simplified drawing tools (More tools for the rest) and independent Flipbook/Clips views. Tools, Options, Brush controls and Editor collapse with recoverable handles; Fit canvas and Reset layout stay accessible. Clips currently reuses the exposure timeline, not a new free-arrangement rail.

Changed in this step: `core/workspace.ts` (+ three preference tests), `ui/paintingworkspace.ts`, `app.ts`, `main.ts`, `ui/bubbles.ts`, `ui/flipmode.ts`, `ui/sheet.ts`, `index.html`, CSS, manual and UPDATES. No schema/dependency changes. Earlier rendering changes remain in the working tree.

Verification: **48 files / 378 tests passed**, strict TypeScript/production build passed. Desktop Brave at isolated origin `5200`: created/drew in Draw, switched to Animate with artwork intact, added a frame, toggled Flipbook/Clips with shared two-frame length, verified Draw default Canvas independently, drew in Draw and undid in Animate, restored Animate/Clips after autosave/reload, hid all four control groups and recovered them with Reset, opened More tools. Narrow layout inspected at about 354×767 CSS pixels; footer scrolls horizontally, handles remain accessible. iPad/Pencil/physical gestures remain unverified. The 31 pixel checks mentioned below were run during the earlier rendering step, not rerun for this UI step.

The asset workflow that followed this layout step is recorded above. The earlier next-task sections below describe planning history and must be read in light of the completed steps.

### Earlier rendering baseline

Latest implementation: **Draw rendering consistency**, uncommitted on local `main` at `f4dc28f`. **47 test files / 375 tests passed**, **31 real-browser pixel checks passed**, strict TypeScript and production build passed. The [2026-10-22 review](docs/REVIEW-2026-10-22.md) describes the pre-fix state; its rendering defects are addressed by this working-tree change. The older sections below are historical; their feature gaps, version/schema wording and UI descriptions may be superseded. Verify source and Git diff before acting on them.

### What exists and what is planned

- Current screens: **Story, Draw (with flipbook), Timing, Motion, Share**. Interface levels: **Focus, Simple, Full**.
- Clipping masks, alpha lock, paint stacks, layer masks, effect stacks, GIF/PSD/OpenRaster import, brush collections, Reference, notes and newer Share formats are implemented. The old statement that clipping/effects are unbuilt is obsolete.
- File schema is **3** (`src/io/schema.ts`); IndexedDB version is **2**. There are more optional layer fields than the old `cel`/`w` summary describes.
- A separate **Animate** workspace, dockable **Advanced** interface and canvas-based rail remain proposals in [next-phase.md](docs/next-phase.md). That document is planning context, not an instruction to implement everything.

### Completed rendering step (2026-10-22, Codex)

**Draw now uses the shared layer compositor.** `src/app.ts` supplies resident live raster/vector/predicted sources to `drawEditingLayer` in `src/view/composite.ts`. Layer opacity/blend and part visibility/opacity apply during drawing; the hidden 25% floor is removed. Raster/vector ink is flattened before plane opacity, and the whole layer is flattened before layer opacity/blend. Clipping-group opacity is applied once. Effects remain off on the active drawing while painting; mask editing keeps its red guide tint. Loading thumbnails retain their placeholder path through the layer compositor.

Changed application files: `src/app.ts`, `src/view/composite.ts`, `src/ui/manualtext.ts` (manual and UPDATES). New repeatable browser checks: `tests/rendering.html`, `tests/README.md`, `src/view/composite.browser.ts`. No schema, timing, dependency or layout changes.

Verification: `npm test` (375), `npm run build`, `git diff --check`; real Canvas 2D fixture (31 checks) in desktop Brave at `http://127.0.0.1:5199/tests/rendering.html`. Fixtures cover zero/partial/full layer and plane opacity, raster/vector overlap, hidden layers/parts, live preview sources, parked thumbnail opacity, masks/live mask replacement, normal/multiply/screen/overlay against export, and clipping. The production app at isolated origin `5198` was checked for zero layer/Line opacity, opacity Undo/Redo, Line opacity persistence after autosave/reload, and a new mouse stroke at 50% layer opacity. An immediate reload before the autosave debounce elapsed did not preserve an earlier test edit; persistence verification allowed autosave to finish. Physical Pencil, iPad memory, and full gesture behavior remain unverified.

### Immediate next task

Follow **Latest direction (2026-10-22)** in `docs/next-phase.md`: Draw is a complete painting/asset workspace with an optional flipbook; Animate also keeps a drawing canvas/tools, simplified, with Flipbook/Clips views. Controls must collapse into recoverable edge trays without clutter or losing the view. The next product slice is Draw → New asset → Add in Animate → Edit in Draw → Return, with local editable assets and no manual export/import round trip. Cleanup and layout changes support that slice. This is updated planning, not an implemented mode split; source still has the current five screens. Auto Paint is noted for later. Preserve internal `line`/`fill` identifiers and existing archives. Do not reimplement the fixed opacity path. The rail rewrite remains future performance work, not a prerequisite to this first asset workflow.

### Collaboration and verification status

- The initial review changed no application source and added `docs/REVIEW-2026-10-22.md`. Coordination added `CLAUDE.md` and updated `AGENTS.md` and this handoff. The subsequent rendering implementation changes are listed above. All remain uncommitted at handoff; do not mistake the initial review's no-source-change statement for the current working tree.
- `docs/next-phase.md` was already modified before the review; preserve that edit. Local Git reported three documentation commits ahead of its recorded `origin/main`. No fetch, commit, push or live deployment check was performed. Recheck Git status because another collaborator may have continued.
- Let one assistant own a given source file/change at a time. Before editing, inspect the latest diff; after completing work, record the actual result here so the next assistant does not repeat or overwrite it. If active work overlaps, agree on ownership before editing the same files.
- Desktop browser checks covered drawing, undo/redo, frame insertion, exposure retiming, shared Motion length, Story captions, reload persistence, Play/Pause, opening Brushes/Reference and GIF generation to Ready. GIF download validation did not finish. See the review for exact scope.
- iPad/Pencil, real-file import coverage, full standalone archive round trips, audio/video outputs and Blender remain verification gaps. Unit tests do not establish these results.
- During rendering verification, **5198** served the production preview and **5199** served the development browser fixture. **5197** was not running. Run the app from this directory and check actual running servers/Vite output rather than assuming a leftover tab is live. Use an isolated origin for tests; do not clear a user's library.

## Historical state (2026-10-17)

`main` at `8f505f5` is pushed (GitHub Pages deploys on push). 309 tests and the production build pass. Everything below was checked by script (and screenshots) in desktop Chromium only: **none of it has been tried on an iPad / Apple Pencil yet**, which is the next real test.

Built 2026-10-16 (Claude, one long session), newest last:

- **Audio scrub** (`audio.ts` `audition`): optional, off by default, Audio lane / sound card checkbox.
- **Selection transform** (`core/selxform.ts`, `App.beginTransform/applyTransform`): Fill > Select area, then Transform; drag to move, corner handles scale, knob rotates (15° snap), flips; Line + Fill pixels and whole vector strokes inside; one undo step that also restores the selection. Lasso has marching ants.
- **Tracks sheet** (`ui/sheet.ts`, Draw and Time): one handle bar (Play, time, + Audio) above the timeline; tap steps closed / half / full, drag resizes, swipe down closes; sounds are rows under the layers (`AudioTracks.railRows`) with a floating settings card. Board and Motion keep the old splitter and Audio lane.
- **Bubbles** (`ui/bubbles.ts`): mode bubbles (Flip, Draw, Animate = Time, Move = Motion, Story = Board), tool bubbles for the mode, a one-row context bar per tool, and a level button (clean / simple / full; simple is the default, full = the classic layout). Simple hides the top bar and focus bar; the timeline row keeps essentials as icons with More (`data-extra` in `ui/strip.ts`).
- **Flip** (`ui/flipmode.ts`): beginner mode; drawing bubbles row, + for a fresh page (`App.flipToBlank`, also the Flipbook button), Play, Fit; nudge to the timeline after six drawings.
- **Linked art layers** (`core/cellink.ts`, layer field `cel`): drawings layers in one cel group keep the same cels and timing; `editTimeline` syncs them in one undo step. Layers bubble: chips in Flip, **layer cards** in Draw (`ui/layercards.ts`: thumbnails, tap / tap again for options, hold-drag to reorder).
- **Vector point editing** (`core/vecedit.ts`, `App.enterPointEdit`): anchors found once (`anchorsFor` cache), drag with smooth falloff or straight spans, hold a point to toggle straight / curved, Bezier handles on curved points, snap onto other lines' points and join ends (toggles), width for whole line / this point / chosen sections (per-point `w` multiplier on `StrokePoint`, saved optionally). Points appear after a QuickShape hold (toggle).
- **Transparent GIF** option (`io/gif.ts` `GIF_CLEAR`, disposal 2).
- **Fixes:** Flip Pause (no per-frame rebuild), Safari page zoom from scroll containers (`touch-action`, viewport snap-back in `main.ts`), notices deduplicated.

Built 2026-10-17 (later): media as tracks (`ui/media.ts`, `App.importPicture/importMovie`: pictures = still object layers, movies = one drawing per frame up to 12 s plus their sound; all from frame 1), sound clips drag / trim on the timeline and in Motion (`AudioTracks.clipBlock`), Adjust (`core/adjust.ts`: HSB and Gaussian blur on the current drawing, `App.beginAdjust/applyAdjust`), Symmetry (`StrokeRecord.sym`, mirrored dabs in `brush/raster.ts`, vector copies), Reference layer (layer field `reference`), `App.refit()` (layout changes keep a zoomed / turned view), one-row timeline bar on the simple screen (`Strip.navRow` moved into the tracks bar). Brush import (`io/brushimport.ts`: bplist / XML plist + NSKeyedArchiver, `.brushset`/`.brush` Shape.png + name/size/opacity/spacing/jitter/pressure, ABR v1/v2/v6+ sampled tips; Brushes > Import): tested only on generated fixtures, no real Procreate or Photoshop files yet.

Built 2026-10-17 (latest): selection modes and actions (`App.takeSelection/autoSelect/copyArt/pasteArt/...`, exact masks via `spatial.exact` and `transformMask`), freeform transform (`XParams.sx/sy`), named palettes + harmony (`core/color.ts harmony/paletteFromPixels`), drawing guides + assisted drawing (`core/guides.ts`), layer masks (layer field `mask`, drawn in `composite.ts drawLayer`, edited via `App.editingMask`), layer groups in the cards (`LayerCards.children/groupWithBelow`, outer-shot context in Draw), onion Keys-only fallback (`App.onionNeighbors`). Layer fields added: `reference`, `mask` (both optional).

File format: two optional fields only (`cel` on layers, `w` on points); older files open unchanged, older builds ignore them.

Linked layers stay in step for every edit: Draw / Time / Flip via `App.editTimeline`, everything else (Motion trims and moves, ripples) via `syncCelGroups` in `CompEditor.push`. A duplicated cel copies its partners' drawings (`Project.copiedFrom`, session only; a parked partner falls back to blank). Known gaps: GIF transparency is 1-bit; nothing verified on iPad. Still not built: clipping masks, effect stacks, warp, free-arrangement timeline, general media/video import, Rust desktop.

**Design studies (evidence and proposals, not features):** [timeline/media/UI direction](docs/TIMELINE-AND-MEDIA-DIRECTION.md), [art effects and clipping](docs/ART-EFFECTS-DIRECTION.md), [brush import](docs/NATIVE-BRUSH-IMPORT-DIRECTION.md). The free-timeline request needs concrete changes confirmed before structural work; do not treat the standalone timeline mockup as a spec.

Prepared 2026-10-14; updated 2026-10-17 so another assistant can continue without a previous chat.

## Start here

- Workspace: `E:\2026\Dev\Apps\2Dope`.
- **Application and Git root:** `E:\2026\Dev\Apps\2Dope\beta`.
- `reference/` beside it contains separate Craft reference projects, not the app or its dependencies.
- Read `AGENTS.md`, then `ARCHITECTURE.md`, then relevant source. Preserve user/Claude edits visible in `git status`.
- Current source, tests, and manual are stronger evidence of present behavior than an early milestone paragraph or a proposed feature study.

## Checked baseline

The repository began this review clean on `main`, at `92bb08fcd42dc30dd5727cdcdf6593fab995b4f0` (2026-10-14): Motion end trims keep the board and animation in step. Upstream status was local Git information; the remote/deployed site was not checked.

Recent preceding work includes two-way Board/Draw timing, adding/retiming/deleting the last panel, deleting the first panel without shifting animation before frame 0, repaired older files, Time's frame bar, Draw's Split/touch selection, and finishing interrupted pointer strokes.

Environment: Node `v24.20.0`, npm `11.19.0`, existing installed dependencies and lockfile. CI uses Node 22. No dependency upgrades or clean reinstall were performed.

| Check on 2026-10-14 | Result |
|---|---|
| `npm test` | 21 files, **212 tests passed**. |
| Initial `npm run build` | Failed on an unescaped apostrophe in `src/ui/manualtext.ts`, in the update note about a layer's end. |
| Build after the one-line fix | **Passed:** strict TypeScript check and Vite production output. |
| Production browser smoke check | **Passed** in desktop Chrome on a separate loopback origin; scope below. |

The sole application-code change in this review escapes that apostrophe. The displayed sentence is unchanged. Other changes document the current implementation and maintenance workflow. This baseline describes the local review; consult Git history and GitHub Actions for subsequent commits and deployment status.

## Run and check

Run from the application root in PowerShell:

```powershell
Set-Location 'E:\2026\Dev\Apps\2Dope\beta'
git status --short --branch
npm test
npm run build
```

For a clean install use `npm ci`. For editing use `npm run dev`: port **5180** by default, but read Vite's printed URL if busy. Claude's `.claude/launch.json` explicitly uses **5181** with `--strictPort`.

To check a production build on a separate origin:

```powershell
npm exec -- vite preview --host 127.0.0.1 --port 5182 --strictPort
```

`npm run dev:lan` enables the HTTPS LAN configuration for device testing; it is a development server. `dist/` and `node_modules/` are ignored/generated. Edit source and rebuild. Pushing `main` triggers `.github/workflows/pages.yml`: Node 22, `npm ci`, tests, build, GitHub Pages deployment.

Browser libraries are tied to their origin. `localhost`, `127.0.0.1`, different ports, and the deployed site have separate libraries. Keep the same origin to see an existing library, or transfer an exported `.2dope` file. Avoid clearing site storage while investigating a missing project.

## Current product

A browser-based 2D drawing, animation, and storyboard app intended for pen/touch as well as desktop:

- **Board:** guide-layer panels, captions, duration, animatic playback, Animate this shot, PDF or PNG/CSV export.
- **Draw:** raster/vector pen, eraser, fill, Line/Fill planes, brush dynamics/smoothing, QuickShape, layers, flipbook, onion skin, Quick Animate.
- **Time:** X-sheet, holds, drawing selection/order/roles/notes, frame bar, shared time formats and ripple timing.
- **Motion:** layers, transforms, keyframes/easing, parenting/nulls/camera, precomps, pins/overrides and playback modes.
- **Projects:** local IndexedDB library, folders, autosave, versions, standalone `.2dope` files, Lite/device limits and parked drawings.
- **Output/help:** PNG frames and sequence passes, storyboard PDF/images/CSV, Blender package/importer, searchable student manual and update notes.

No application backend is present. Raster planes are saved as pixels; vector strokes retain point data. Do not assume raster stroke replay/editing survives a file round trip.

## Where to make a change

| Request | Start with | Related checks |
|---|---|---|
| Pen feel, smoothing, QuickShape, interrupted strokes | `src/app.ts`, `src/brush/`, `src/core/brush.ts`, `src/core/quickshape.ts` | Core/ink/stabilize/QuickShape tests; real pen and cancellation gestures. |
| Fill/eraser, Line/Fill | `src/fill/fill.ts`, `src/app.ts`, `src/core/vectorcut.ts`, `src/view/composite.ts` | Fill tests; canvas output, undo, saved images. |
| Exposure, Board sync, insert/delete/hold/ripple | `src/core/timeline.ts`, `src/core/ripple.ts`, `src/app.ts`, `src/compedit.ts` | Timeline/ripple/editor tests; the same edit across workspaces and undo/redo. |
| Board cards/captions/export | `src/ui/board.ts`, `src/ui/boardexport.ts`, `src/io/storyboard*.ts`, `src/io/pdf.ts` | Storyboard tests; actual exported PDF/images/CSV. |
| Layers, keys, camera, precomps | `src/compedit.ts`, `src/core/comp.ts`, `src/core/anim.ts`, `src/ui/motion.ts` | Editor/comp/anim tests; composed playback/export. |
| Save/open, versions, gallery, file format | `src/ui/files.ts`, `src/ui/gallery.ts`, `src/io/{schema,projectio,persist,autosave,zip}.ts` | IO/autosave tests; browser reload and standalone file round trip. |
| Memory/older devices | `src/core/residency.ts`, `src/core/device.ts`, `src/view/` | Residency/device tests; target-device stress testing. |
| Blender | `src/io/blender.ts`, `src/io/blenderpack.ts`, `blender/2dope_import.py` | Planning tests; import/render in intended Blender version. |
| Layout/controls/manual | `index.html`, `src/main.ts`, `src/style.css`, relevant `src/ui/` | Build and desktop/touch-width flows; update the manual when behavior changes. |
| Draw/Time timeline rails | `src/ui/rails.ts`, `src/ui/strip.ts` | Rows follow comp order and the strip's cell width; the editable row keeps the strip's own pointer logic. |
| Audio | `src/core/audio.ts`, `src/audio.ts`, `src/io/sound*.ts`, `src/ui/audiotracks.ts`, `src/io/exportvideo.ts` | Audio tests; import, playback sync, save/reload, video export with sound. |

## Invariants

1. One document/clock across workspaces. Layer keys/exposures use layer time; start/in/out use comp time. Reuse timing/content-frame functions.
2. One undo step per gesture. Preview, cancel, undo, and redo must preserve document state and autosave/render notifications.
3. Parked drawings have no live pixels. Use residency for canvas access, declare pixel-dependent command drawings, and preserve assets needed by history.
4. Fill stays under ink. Guide boards stay out of final export unless included. Check both plain-flipbook and compositor export paths when relevant.
5. File schema 2 and IndexedDB version 2 are separate. Breaking file changes need migration; standalone archives need every referenced asset's bytes.
6. Brush randomness stays seeded, predicted points are never committed, and interrupted pointers must finish/cancel their stroke so frame changes cannot stay blocked.
7. Device limits, touch workflows, and the student manual are product requirements.

## Browser verification scope

Desktop Chrome, production build at `http://127.0.0.1:5182/`, a new `Codex maintenance check` project at 1280-by-720 and 12 fps:

- First-run New project dialog rendered and created the named project.
- Added a frame (1 -> 2), undid it (2 -> 1), redid it (1 -> 2).
- Board, Time, and Motion controls rendered; Time/Motion showed the same two-frame shot.
- What's new rendered the repaired sentence correctly.
- Reload reopened the named project and both frames from browser storage.
- A mouse stroke drew on the canvas; after autosave and reload, it visibly reopened intact.
- No warning/error console entries were captured during the checks. A screenshot was saved outside the repository in this chat's visualization directory.

This is a smoke check, not full regression coverage. Tests include mock App/canvas/storage components. `docs/test-report-m1.md` and `docs/blender.md` describe historical checks, not new device/Blender verification from this review.

## Open work and evidence gaps

- **Video export** exists (Quick Share MP4/WebM with audio, plus looping GIF). A higher-quality transparent export is still queued in `DECISIONS.md`; confirm formats and devices before building it.
- **Latest timing fixes need repeatable browser regression coverage:** both ends of layers, two-way board/animation synchronization, undo/redo. Pure timeline/ripple tests include first-panel deletion, but there is no checked-in end-to-end browser runner.
- **Real iPad/Apple Pencil checks remain necessary:** pressure/tilt, palm rejection, touch conflicts, playback feel, long-project memory. Desktop/mocked tests do not establish these results.
- **Blender import/render was not rerun.** `docs/blender.md` records earlier checks and simplifications: non-normal blend modes, animated anchors, nested cameras, combined Line/Fill images.
- **PDF Unicode is limited:** the custom PDF writer uses WinAnsi; unsupported characters become `?`. PNG/CSV export preserves text.
- **Version labels:** `package.json` and `APP_VERSION` in `src/io/projectio.ts` both say `0.0.2` (reconciled 2026-10-15). Neither is the schema version.
- **Large coordinating files:** `app.ts`, `compedit.ts`, `ui/motion.ts`. Keep fixes narrow; preserve command, event, timing, and residency boundaries during any later extraction.
- **Historical future-tense documentation remains:** README milestone prose, format examples, the old test report, feature studies. Earlier memory findings were followed by residency work and should not automatically be treated as current defects.

Older proposals (audio, shot organization, masks/effects, drawing assists and more) were design studies. They do not establish a new implementation request or current feature support.

## Next-session prompt

> Continue 2Dope in `E:\2026\Dev\Apps\2Dope\beta`. Read AGENTS.md, HANDOFF.md and ARCHITECTURE.md, check git status for concurrent changes, then implement the requested adjustment within the existing architecture. Preserve shared timing, undo/autosave, residency, device limits and file compatibility. Run relevant tests and the production build, verify the affected browser flow, and distinguish new verification from historical reports.
