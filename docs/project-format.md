# The .2dope project format (schemas 3–20)

## Camera box (schema 22, 2026-12-11)

A camera layer may carry `"win": { "w": 1920, "h": 1080 }`: its window in comp pixels (integers 1–8192)
and the size final renders deliver. Absent means the page; files without a box are unchanged and keep
their older minimum reader. Only files that use a box are written with schema 22 (older builds would
drop the window and export the whole page). `win` on any other layer kind is refused.

- The camera maps comp space to its window as `T(win/2) · S(zoom/100) · R(−world rotation) · T(−position)`,
  then that window is fitted uniformly (letterboxed, never stretched) into the frame being drawn: the page in the
  editor, the delivery size in exports. Without a box `win` is the page, which is the formula below.
- Delivery size: the window of the topmost visible camera with a box, else the page. Video presets, PNG
  sequences, Picture, GIF and APNG size from it; an explicit output size still wins. A camera whose window
  has another shape is fitted into the delivery.
- The window is static in this version (no keys). Blender manifests put a box's window in the camera's `size`.

## Optional character proportion guides (2026-12-11)

ProjectFile.characterGuides is optional version-1 metadata: six bounded proportion
values, view/display choices, grid/opacity and up to 16 distinct named profiles.
Optional canvas `{width,height,scale,x,y}` preserves alignment through resized
copies. The field is snapshotted at capture time and sanitized on read; unsupported
versions are ignored. This additive metadata does not raise the schema minimum.
Older readers may drop it on resave. It contains no artwork pixels or export flag.
Only App's screen-overlay painter reads it; compositors/exporters never paint it.
Visibility and open controls are session view state, not stored document changes.

## Assignment (optional metadata, 2026-12-11)

`assignment` is optional version-1 metadata: `id` (1–64 of `[A-Za-z0-9_-]`), `title`
(1–80 chars, required), `brief` (≤1200), `firstAction` (≤140), `checklist` (≤12 items of
`{id, text ≤140, done}`, unique ids, empty text dropped), `started` (the first-open
card was dismissed) and optional `handIn` `{outputs, name}`: outputs are a non-empty subset
of video/poster/gif/project kept in that order; `name` (≤80) is a file-name pattern using
`{student}`, `{class}`, `{title}`, `{project}` and `{date}` (default `{student}-{title}`).
The student's name and class are not stored in the project; they stay on the device. Invalid or unknown versions are ignored. Ticks and `started` are
metadata outside artwork History and do not raise the schema minimum; older readers
may drop the field on resave. A ticked item makes an otherwise blank project count as
content. It never restricts tools or exports.

## Project interface (optional metadata, 2026-12-11)

`projectInterface` is a validated version-1 snapshot: `level` (clean/studio/simple/full),
student `ui` visibility, `workspaces` layouts, and four `bubbles` corner assignments.
`classic` stores `edge` (left/right), `width` (240–440 px, finite and rounded),
and `tab` (layers/brush/xsheet); missing or invalid settings use right/300/layers.
This is UI metadata only; it does not move or retime artwork.
Studio is an additive level; older readers may fall back to Simple.
Unknown versions are ignored; known fields are bounded through existing preference
readers. It travels in library saves and standalone .2dope archives, independently
of artwork History. It never carries pen, accessibility, hardware or device limits.
Missing metadata restores the browser profile when switching from a scoped project.
Older readers may omit the metadata on resave. No minimum schema bump is needed.
The optional browser key `2dope.project-ui.default` seeds new custom project setups;
removing that default restores template UI selection. Existing projects are unaffected.

## Optional watercolor brush settings (2026-12-11)

Raster stroke brush bags may contain `wetLive` (boolean), `wetWater` and `wetLoad`
(finite 0..1), alongside existing `wetPull` (Mixing). Only `wetLive === true`
enables carried pigment. Missing preserves legacy strokes; no migration enables it.
Optional numeric settings are clamped on read, invalid values discarded. Settings
survive native project and personal brush JSON saves. This follows the additive
field policy without a schema bump; older readers may ignore the new rendering
settings and produce the old wet-pull appearance. No wet state/cache is serialized.

## Saved animation ranges (optional metadata)

`CompFile.animationRanges` stores up to 64 `{id,name,start,end,loop}` entries.
IDs and normalized, case-insensitive names are unique within one composition; names are
1–60 characters. Start is zero-based, end-exclusive, with `0 <= start < end <= 1000000`.
Ranges keep fixed frame positions through timeline edits; out-of-duration metadata is
retained so the user can repair it, and export validation refuses it. This additive
metadata does not raise the archive version; older readers may drop it on resave.

## Story panels and shots (schema 20, 2026-12-02)

Board guide exposures have a stable `panelId` (allowed ID characters, at most 64 characters),
independent of drawing IDs and displayed panel numbers. Optional `shotId` and `shotName`
(trimmed, at most 60 characters) group consecutive panels. Captions remain separate: existing
`shot` text and scene headings are preserved. Group timing is derived from exposure lengths.
Panel IDs are unique within their layer; external references use layer ID plus panel ID.

New, duplicate, repeated, split and pasted panels receive distinct IDs. Full Story duplicates
copy all captions and clone artwork; Next pose copies artwork and duration with empty captions.
Copies remap shot IDs together. Reorders preserve IDs; a separated shot fragment becomes its own
shot. Distinct panels never normalize together solely because they share a drawing. Ungrouping
removes group membership and preserves panel identities, captions and timing.

Audio links retain the legacy `layer`, `drawing`, `occurrence` and `offset` and add optional
`panelId`. When present it is authoritative: missing panels silence their linked clip, without
falling back to another occurrence. Old boards receive deterministic `legacy-N` IDs on model
load, avoiding existing IDs; old occurrence links resolve against that original order once.
New commands use fresh UUID-based IDs allocated before History commit and retained on Redo.
Cut/paste within the original board preserves the cut IDs when absent; copies and foreign pastes
mint new IDs. Audio clips themselves are not duplicated with copied panels.

Archives containing these identities require reader 20 so older builds refuse rather than
silently losing groups and links. Plain projects without story identities keep their previous
minimum schema. Library saves, restore snapshots and standalone archives use the same model.
Collapse/selection/view state stays outside the document. No second timeline or renderer exists.

## Retro pixels palettes and motion (additive, 2026-12-01)

A `dither` effect can use `palette: "custom"` and `customColors`, an array of 1–60
six-digit `#rrggbb` strings. The reader validates the complete array, normalizes
case and removes duplicates. Invalid custom data falls back to the built-in
palette default; the portable preset reader rejects invalid data. Built-in
palette choices may retain a custom snapshot for later reuse. Device library IDs
are never saved in an effect, so a project or preset remains self-contained.

New optional `params`:

- `threshold`: −100…100, default 0; brightness bias at 2.55 levels per unit.
- `patternStrength`: 0…100, default 100; scales ordered offsets or diffused error.
- `patternScale`: 1…8, default 1; rounded to whole pixel cells when rendered.
- `motion`: `static` (default) or `pulse`.
- `motionAmount`: 0…100, default 20; pulse amplitude at 2.55 levels per unit.
- `cycle`: integer 1…36000, default 24; period in layer timeline ticks.

The pulse is a sine brightness bias with phase zero at layer tick zero. Static
has no frame dependency; enabled pulses enter the frame-content/effect cache
signature even on held drawings. Existing numeric effect keys evaluate threshold,
pattern strength/scale and pulse strength before rendering. The cycle is a fixed
integer setting, not a keyed speed accumulator. Ranges starting mid-cycle retain
source-frame phase; full cycles have no duplicate endpoint.

`method` additionally accepts `woodcut` and `crosshatch`, original ranked ordered
matrices (32×16 wavy ridges / 8×8 intersecting diagonals). Page anchoring and pattern
scale apply in absolute layer-page cells. These are raster shading patterns, not
contour tracers or vector exports. Missing new settings preserve previous pixels.

These are additive optional settings, with no project schema bump. Older readers
can discard custom colors/motion/controls or substitute a known palette/method.
Portable preset readers reject unknown fields/settings rather than interpreting
them partially. Existing presets and effects remain unchanged until edited.

## Starting category (additive, 2026-12-01)

The optional top-level `purpose` is `draw`, `game`, `animation`, `learn`, `motion`, `comic` or `board`. Readers that predate `learn` drop it (the field is optional), so a Learn Animation project opens everywhere.
It only suggests export destinations and formats. It never changes rendering, restricts tools
or changes the minimum reader schema. Unknown values are ignored. Capture snapshots it before
asynchronous encoding; library saves, versions and standalone archives keep it. Older builds
may omit it when saving. Preset names and saved custom setups are device preferences, not artwork.
Canvas background remains the existing per-comp `background`; timing uses ordinary exposures.

## Shape masks (schema 19)

A drawings or comp layer may have `shapeMasks`: an array of at most 8 masks, applied top to
bottom. Each mask is
`{ id, name, mode, inverted, visible, path, feather, expansion, opacity }`:

- `mode`: `add`, `subtract` or `intersect`. The first visible mask in `add` mode starts from
  nothing; in `subtract` or `intersect` mode it starts from the whole page.
- `path`: `{ value, keys }`. An outline is `{ points: [[x, y]…], inH: [[dx, dy]…], outH: [[dx, dy]…] }`,
  3–256 points, closed, in the layer's own page pixels; handles are relative to their point
  (both zero = a corner). Keys are `{ f, v, in, out }` like other keys (layer frames, sides
  `linear` / `bezier` / `hold`), and every key has the same number of points as `value`.
- `feather` (0–500 px, centred on the edge), `expansion` (−1000–1000 px) and `opacity` (0–100)
  are ordinary keyed numbers (`{ value, keys }`).

The masks cut the layer's flattened picture after its paint, Layer mask and effects, and before
its opacity, blend mode and clipping group. A file needs reader 19 only when a layer has shape
masks; files without them are still written as the lowest schema their contents need. Older
readers refuse a 19 file with the "made by a newer version" message rather than dropping masks.
Blender export renders masked layers into their pictures.

## Paper and print finishes (schema 13)

Texture effects store one of `newsprint`, `cold-press`, `recycled-kraft`, `gesso`, `riso-paper`,
or `riso-dry`
in `style` when a paper or print finish is selected. These static seeded finishes generate their
grain from the existing seed and scale and require no bitmap assets. Projects and artwork
containing these styles in a layer's live effects or applied style snapshot require reader 13.
Older Texture styles keep their existing minimum.

## Timecode (schema 12)

A capture requires reader 12 when its saved comp graph contains the `timecode` effect,
including in an applied style snapshot.

## Movie tracks (schema 11)

`project.json` can contain a `videos` map keyed by movie asset ID. Each record stores `name`, `path`,
`duration` in seconds, `width`, `height`, and source `fps`. The original movie bytes live at
`assets/<hash>.<ext>` (`mp4`, `m4v`, `mov`, or `webm`). A drawings layer can carry a `video` object
with `v: 1`, `asset` (movie ID), `offset` (source seconds at layer frame zero), `sound` (a project
sound ID or `null`), `volume` (0–2), and `muted` (boolean). A standalone archive includes the movie
bytes and the referenced sound asset, even if that sound is used only by the movie layer.

The drawings layer retains an exposure and drawing so paint can sit over the decoded movie.
Layer timing and playback determine the source frame. Movie picture and sound follow layer edits
together. A saved comp graph with a movie layer requires reader 11. Older supported files migrate
to runtime schema 11 when loaded, and captures without movies keep the minimum their features require.

## Comic captions and effects (schema 10)

A drawings layer can carry a versioned `caption` object for editable text, lettering, balloon
geometry, tails, and animation. The drawing can still hold artwork. Layer effects `fill`, `outline`,
`blinds`, `kaleido`, and `soundwave` also require schema 10, including when an effect occurs in
the layer's applied style snapshot. A capture uses schema 10 when one of these features is present
and the graph contains no movie layers.

## Even speed and Orient along path (2026-11-08)

Schema 9 adds two optional flags. A 2D property file may carry `even: true`. The value then travels
the whole spatial path from its first key to its last at a steady speed, eased only by the first key's
`out` and the last key's `in` side. The keys in between shape the path but do not set its timing. A
layer's `transform` may carry `orient: true`. The layer then also rotates by the direction of travel of
its position (`atan2` of the path tangent, in degrees, 0 = facing right), added to its rotation value.
Writers require reader 9 only when a saved comp uses either flag; other captures keep their earlier
minimum. `even` on a 1D property is rejected. Blender export bakes even-speed positions and oriented
rotation to per-frame keys.

## Vector poses and temporal effects

Schema 8 adds the opt-in `tweenVectors:true` flag on an artwork drawing layer and the
`echo` and `motionblur` effect types on artwork and clip instances. The project and artwork
archive writers require reader 8 when these features occur in the saved comp graph, including
temporal effects in a layer’s applied style snapshot. Other files retain their existing minimum.

Vector poses are ordinary drawings and exposures. Duplication keeps the stroke IDs that match
the same path between poses. Intermediate frames interpolate compatible vector geometry over
the previous pose’s hold. Raster planes and unmatched paths hold. No generated pose is stored.
Frame dependencies include both source drawings on an intermediate frame.

Echo uses earlier integer frames in the parent composition and renders oldest first. The
motion blur shutter samples the current artwork at subframe positions, rotations and scales.
Both reuse the layer effect settings schema and apply to the whole layer after its spatial
effects. Frame dependencies include the earlier Echo artwork and the sampled transforms.
Historical Echo samples render a nested clip’s spatial effects without starting a second
temporal history. That bounds work across nested clips.

## Explicit anchor choice (2026-11-05)

Layers may store `anchorFixed:true` after an explicit anchor edit. Only a boolean is accepted;
false/absent retains the existing automatic first-transform centering behavior. Current readers
preserve true through projects and portable artwork. It is interaction metadata: Anchor and the
compensating Position use the existing transform properties/keys. It does not change rendering
or raise the minimum project schema; older readers may omit the explicit-choice preference.
Anchor movement keeps the current frame's layer matrix in place. Animated properties follow
normal Auto-key rules; this is not an all-frame compensation bake.


## Spatial key handles and selection groups (2026-11-04)

Vector-valued keys may carry `spatial:{in:[x,y],out:[x,y]}` offsets relative to their key value.
The shared timing curve supplies cubic path progress. An absent side uses the straight segment's
one-third offset. Hold timing still holds. Reverse swaps incoming/outgoing offsets without
negating them. Schema 7 validates both finite two-component offsets; scalar spatial handles and
unknown handle fields are refused. Captures with spatial handles anywhere in the comp graph
(including pins/overrides/effect snapshots) require reader 7. Earlier readers refuse those files;
ordinary captures retain minimum 3/4/5/6. Loading migrates any supported file to runtime schema 8.
Project/asset archives retain the geometry. Curved motion presets use portable version 2;
position handle offsets normalize by source width/height and adapt to the target canvas.
Straight presets remain version 1; the device database version and independent snapshot behavior
are unchanged. Blender handoff bakes spatial vector channels at every integer composition frame,
with layer offsets applied. It does not claim identical subframe interpolation in Blender.

`VectorShape.group?:string` is optional selection metadata (1–80 alphanumeric/underscore/hyphen
characters). It does not change paint, matrices or stacking order and does not raise the minimum
reader version. SVG export writes `data-2dope-group`; import namespaces each document's groups
and assigns flat groups to imported `<g>` paths. Nested groups flatten to their nearest selection
group. The editor normalizes relative/shorthand path commands only when a node changes; cubic,
quadratic and elliptical arc commands retain their geometry. It rebuilds conservative painted
bounds from native SVG measurements and the shape matrix on Apply. No source markup is mounted.


## Editable title snapshots and portable presets (2026-11-03)

`DrawingsLayer.title` is version 1 metadata: `{v:1,text,font:'system-ui',size,weight,align,fill,
stroke,strokeWidth}`. Text has 1–280 Unicode code points and at most four lines; size 8–512 px,
weight 400/700, alignment left/center/right, six-digit hex fill and optional stroke, width 0–16.
Unknown fields/versions, blank text and invalid appearance are refused. A title is an independent
still drawings layer with one exposure; guides, linked cels and adjustment layers cannot carry it.
Its ordinary transparent Fill PNG is authoritative during playback/reopen/export. Load never
re-rasterizes text. An explicit edit allocates a new drawing; Undo retains the exact old pixels.
Conversion removes metadata only. Normal transforms, masks, blending and effects use existing
rendering paths; Blender gets an image and a title-specific Check note. Title captures require
schema 6, including titles nested in reusable sources. Ordinary captures still use 3/4/5.

Presets do not add project fields or change project schemas. `2dope-presets` is a separate
IndexedDB version-1 store with at most 40 records per kind. Portable JSON uses
`{format:'2dope-preset',version:1,id,name,kind,...}` and is capped at 1 MiB. Effects embed 1–16
validated concrete effect records without keyframes. Motion stores FPS, frame duration, camera
compatibility and animated transform/zoom properties with existing key/Side data. Position deltas
are normalized by source comp size, scale/rotation/zoom are deltas and opacity is absolute.
Applying bakes ordinary project props/effects with fresh effect identities, independent of later
library edits. Whole-record preflight refuses unknown fields/types/settings. There are no URLs,
images, expressions or project-to-library links in the portable preset format.

## Applied look snapshots, camera moves and bundles (2026-11-03)

Layers may additionally store `styleOrigin:{v:1,name,effects}` after applying an Effects preset.
This is the complete concrete stack immediately after Apply, including previous effects and
animation retained by Append. Reset uses this embedded snapshot with fresh effect ids and one
History command; it never re-reads the device library. The optional metadata round-trips on
normal layers, adjustments, groups, assets and titles. Unsupported origin versions/effect types
are refused. It does not change rendered appearance or raise the minimum schema: older readers
keep ordinary `effects` and may omit this optional Reset facility. Editable title files still
require 6; all other minimum-version rules remain 3/4/5.

Camera Move stores ordinary existing position/zoom props and Side easing on a normal camera.
There are no camera-generator fields or live dependencies. Keys use layer time, the selected
inclusive range is converted from the UI’s one-based shot frames, and new-camera creation plus
keys is one command. Other channels and keys outside the affected interval are preserved.

Hand-in bundles are STORE ZIPs with any selected combination of `*-video.mp4`, `*-poster.png`,
`*-gif.gif`, and `*-project.2dope`, plus `manifest.json`. The manifest is
`{format:'2dope-hand-in',version:1,...}` with `complete`, filenames and missing steps. Media
bundles include the one-based inclusive range and FPS/duration. Output-specific metadata (poster
frame, video dimensions, GIF excerpt range/duration/dimensions/loop/audio flag) follows the
selection. Partial saves have `complete:false`, list the missing selected steps, and include
`incomplete` in the ZIP filename. The editable project is a standalone archive with all referenced assets;
its original main-comp identity is retained even when an asset is the chosen export shot.
When the project has an assignment, the file prefix comes from its hand-in name pattern and an
`assignment` object `{id,title,done,total,open}` records checklist progress (open = unticked step
texts). Unticked steps never block a bundle.

One immutable archive capture supplies every member. Video timestamps start at zero while its
picture and sound use the selected absolute comp range; GIF samples the same original clock.
Poster removes composition background colours but retains artwork/alpha, masks and effects.
Output limits are 64 MiB Lite / 256 MiB normal or a smaller allowance from the device’s remaining
render budget. The estimate includes owner canvases, snapshot assets, decoded audio, padded nested
scratch surfaces and four copies of staged output for Blob/byte/ZIP allocations. Frame pins have
a separate remaining allowance and immutable snapshot pixels are released after each frame.
Effect caching is temporarily disabled for each serial writer and its prior budget restored.
These checks are conservative estimates, not a guarantee of available hardware RAM. Large jobs
are refused with recovery choices; there is no automatic quality downgrade or persistent output
cache. None of these exports modify project history, active timeline, playhead or autosaved art.

## Device library metadata (2026-11-03)

My Assets cards may add `kind` (`drawing`, `vector`, `clip`), `collection` (a bounded name) and
`updated` (timestamp). These are optional IndexedDB card metadata in the existing `2dope-artwork`
database; there is no database-version change, project schema change or new archive requirement.
Older cards remain readable: multi-frame sources default to clip and unclassified stills to
drawing until saved again. Collections are device-library organization, not document folders in
portable artwork packages. Explicit replacement atomically updates the card and archive only if
the chosen card still exists, preserving its id, saved name, original date and collection. Project
copies remain independent. Project gallery pictures reuse the existing `ProjectMeta.thumb` field;
view-only thumbnail writes do not change head JSON, modified dates or restore points.

## Imported vector objects (2026-11-03)

The reader accepts schemas 1–6 and normalizes loaded metadata to 6. New captures still write the
minimum required reader: 3 for ordinary drawings, 4 for vector appearances/controls/clips, and 5
when a vector contains `shape`, or 6 when any layer contains editable `title` metadata. Artwork packages retain the same minimum-version rule.

`StrokeRecord.shape` holds `{path, matrix, fill, stroke, width, rule, cap, join, miter}`. `path` is
SVG path geometry (curves remain curves), `matrix` is a finite invertible six-number affine
transform, fill/stroke are null or six/eight-digit hexadecimal colours, and paint attributes match
Canvas fill/stroke semantics. The record's brush opacity fades the object. Its sampled `points`
are conservative transformed bounds for whole-object selection, not editable brush anchors.
Selection transforms compose the shape matrix; persistent selection clips restrict the rendered
object. Path editing/restyling and brush vector erasing deliberately exclude these objects.
Rasterize imported vectors flattens the Ink vector stack in one undoable pixel command.

Validation bounds each path string to 1,000,000 characters, checks paint and coordinate/matrix
limits, and counts two bytes per path character in the existing 64 MiB vector-resource budget.
Import additionally caps input at 8 MB, 2,000 painted paths and bounded group/reference recursion.
Paths are rendered synchronously through cached Path2D objects; no source HTML, scripts, external
images, stylesheet or network resource is inserted into the app. Basic shapes, transforms, solid
paints, local references and inherited/inline paint styles are supported. Unsupported SVG text,
gradients, masks, clipping, dashed strokes and special appearances are refused with a conversion
message instead of silently discarded. EPS uses a bounded data parser for path/colour/transform
operators, not a PostScript runtime. CMYK colours are approximated as RGB for screen artwork.

Layers of kind `comp` may carry the existing effects stack. Their numeric settings use the same
layer-time key schema as drawing effects, and frame-content keys include the instance's own effects
so rendered-frame deduplication cannot freeze an animated group effect. Groups and adjustment
layers process one flattened input: effect targets are treated as Composite at render time.
Partial-opacity adjustments interpolate premultiplied original/processed pixels, including alpha.
These effect changes add no fields to the existing layer format.

## Editable vector appearances (2026-10-30)

The appearance feature introduced a reader accepting schemas 1–4 (now superseded above). Captures containing
only the earlier sampled outlines continue to write schema 3; any `style`, authored `controls`,
or persistent `clips` requires schema 4 so older readers refuse rather than discard appearance.
Older geometry is never refitted. The versionless outline renderer remains unchanged.

Each vector can carry `style: { v: 1, mode: "ink" | "flat" | "stamp", tip: "dry" | "pencil" |
"dot" | "dash" | "custom", step, matrix? }`. `step` is captured distance spacing in the material
domain. Custom tips additionally contain `mask: { width, height, alpha }`: at most 128 × 128 alpha
pixels, two hexadecimal characters per pixel. These are inline immutable snapshots, not links to
device brushes or external image URLs. No asynchronous tip decode is needed when opening,
rendering, exporting or undoing. Inline masks favor a simple self-contained format over deduplication;
repeated custom tips can increase project JSON size.

Styled points retain calibrated pressure, tilt, time and local `w`, plus `u` (ordered absolute
material distance) and `speed` (normalized, captured once after correction). Cuts interpolate these
channels. Stamps use `seed` and the absolute grid index `u / step`, retaining phase and random
identity on fragments. Point edits keep `u` and recorded speed, stretching the material domain over
the new path; explicit restyle resets distance on that path and preserves speed. Width edits do not
re-space existing marks. The initial spacing expands for extremely long paths to stay within
12,000 marks. Styled lines allow up to 20,000 input samples; legacy limits remain unchanged.

`controls: { anchors: number[], modes: { [pointIndex]: "curve" | "straight" }, handles:
{ [pointIndex]: { inx, iny, outx, outy } } }` records authored editing state. Handles are offsets in
document coordinates. Newly styled paths and point edits persist it; width/corner/handle/point
undo restores the corresponding state. Legacy cuts discard stale control indices while retaining
sampled channels; eraser fragments initialize their controls when edited again.

`clips` is an intersected list of at most 16 immutable pixel restrictions. Each is `{ runs, matrix }`:
`runs` contains ordered triples `[rowY, startX, exclusiveEndX, ...]`, at most 65,536 spans, with an
invertible six-value affine matrix. Clips restrict visible paint, not only path centres, survive
later edits and travel with transforms. Inside/outside restrictions preserve both appearances when
restyling through a canvas selection. Styled clipping retains the sampled path under a clip rather
than approximating a textured mark by cutting only its centreline.

Full-mark transforms compose `style.matrix`, move path points and handle offsets, and transform
the clips. The renderer evaluates the original nib in its canonical coordinates and applies the
affine matrix, preserving rotation, reflection, nonuniform scale and material identity. Legacy
outlines keep their existing scalar width rule. Multi-style joins are deferred; snapping remains.

Validation refuses unsupported renderer versions, invalid or invisible tips, unordered/missing
channels, singular transforms, malformed controls/clips and work limits. The estimated project
budget for inline tip hex, clip numbers and authored controls is 64 MiB; new strokes and restyle
check it before changing the drawing. Undo keeps immutable assets reachable with its records.
The renderer shares one scratch coverage surface (about one million pixels, maximum side 2048)
and an LRU of 16 decoded tips. Large marks or high zoom may soften at that bounded resolution.

Brush recipes use optional `BrushSettings.vectorStyle` in the existing device library. Stroke
creation snapshots it into `style` and strips unused raster images and the working recipe from
the stored brush. Selecting a recipe affects future strokes. Explicit restyle uses a detached
preview and commits one History step; cancellation never mutates the shared project.
Keeping weight during restyle accounts for any old full-mark matrix: uniform scaling is preserved
exactly; a nonuniform transform uses the square root of its absolute determinant (area-equivalent
weight). A newly chosen nib cannot preserve all directional widths of the old stretched mark.

Committed immutable marks have an LRU coverage cache capped at 16 records and 2,097,152 pixels
(8 MiB RGBA), in addition to the shared scratch surface. Pointer previews do not enter it; edits
replace records and therefore invalidate cached coverage, and loading a project clears it.
An exact visible-alpha check before committing styled strokes uses 512 × 512 readback tiles and
stops at the first painted pixel. A stroke hidden entirely by its selection adds no record/history.

Brush working memory, Favorites and Recent use device-only `2dope.brushes.preferences`
(version 1: bounded name/size/opacity entries, favorite names, five recent names). No brush image
bytes are duplicated there. The current brush and saved personal brush definitions retain their
existing stores. These preferences are outside project files, My Assets, student profiles and
document Undo; no project or brush format migration is needed.

Student profiles are device preferences, not project fields. `2dope.student.profiles` stores a
version-1 list of named settings snapshots plus the last applied profile id; `2dope.student.ui`
stores current tool/control visibility, and `2dope.student.fingerPaint` stores finger drawing.
Profiles include current interface level, QuickMenu, range gesture, QuickShape and Ink & Paint
switches via their existing preference keys. They are not serialized into `.2dope` or My Assets
archives, do not rename/modify artwork and do not require a project schema migration.

Comps may contain `playbackRange: { start: 4, end: 8 }`: zero-based inclusive start and
exclusive end, so the UI shows frames 5–8. Omission means whole-animation preview. Edges are
integers, `0 <= start < end <= 1000000`; malformed supplied intervals are rejected. Valid saved
edges may exceed a shortened comp's current length: preview clamps at runtime without changing
the saved values. The optional field is additive under schema 3, round-trips through archives,
autosave and My Assets, and affects only live preview, never comp duration, nested placement
timing, frame-image rendering or export ranges. Each comp has an independent interval.
The optional ruler gesture is a device preference (`2dope.playback.rangeGesture`, boolean,
default false). It is not written into the project; completed gestures set the same comp interval.

Ink & Paint uses the same existing Line PNG, Fill PNG and vector records. Its combined Undo
is runtime command state; the resulting artwork autosaves and archives normally, including in
My Assets. The opt-in mode and separate ink colour are device preferences (`2dope.inkpaint`),
not fields in project.json. Opening an older file requires no migration.

A `.2dope` file is a ZIP archive:

```
project.json            the project (plain JSON, see below)
assets/<hash>.png       one PNG per non-empty pixel plane (transparent RGBA)
assets/<hash>.wav       normalized PCM audio assets
```

- Assets are **content-addressed**: the file name is a hash of the bytes, so identical drawings share one file
  and an asset never changes once written.
- `project.json` is readable and diffable on its own ("Export JSON only" in the Versions dialog writes it without images).
- Anyone can read it with any zip tool and a JSON parser. Entries are stored (not compressed) because PNG is already compressed.
  Archives written by other tools (deflate) also open.

## project.json

```jsonc
{
  "format": "2dope",
  "schema": 3,                       // schema 1/2 files are upgraded on open
  "savedBy": "2Dope 0.0.2",
  "name": "Bounce",
  "created": "2026-10-10T09:00:00.000Z",
  "modified": "2026-10-10T09:41:12.000Z",
  "canvas": { "width": 1920, "height": 1080 },   // the page size of every drawing
  "fps": 12,                         // the main comp's fps, repeated for simple readers
  "main": "c1",                      // the comp that is "the shot"
  "folders": { "f1": { "name": "Characters", "parent": null } },   // project bin
  "comps": {
    "c1": {
      "name": "Shot", "width": 1920, "height": 1080, "fps": 12,
      "duration": null,              // frames, or null = as long as its content
      "background": null,            // "#rrggbb" or null (transparent)
      "folder": null,
      "layers": [                    // top of the stack first
        {
          "id": "cam", "name": "Camera", "kind": "camera",
          "start": 0, "in": 0, "out": null, "parent": null,
          "visible": true, "locked": false, "label": 0, "blend": "normal",
          "transform": { /* as below; the camera uses position (what it looks at) and rotation */ },
          "zoom": { "value": 100 }   // 100 = the comp as is, 200 = twice as close
        },
        {
          "id": "L1", "name": "Ball", "kind": "drawings",
          "start": 0,                // comp frame where the layer's frame 0 is (keys and exposures are in layer time)
          "in": 0, "out": null,      // visible comp frames [in, out); out null = until its content ends
          "parent": null,            // another layer's id: this one moves with it
          "visible": true, "locked": false, "label": 0,
          "blend": "normal",         // normal | multiply | screen | overlay | darken | lighten | add
          "transform": {
            "anchor":   { "value": [960, 540] },          // in the layer's own pixels
            "position": { "value": [960, 540], "keys": [   // where the anchor sits in the comp
              { "f": 0,  "v": [960, 540],  "in": { "interp": "linear" }, "out": { "interp": "bezier", "slope": 0, "influence": 0.333 } },
              { "f": 12, "v": [1400, 540], "in": { "interp": "linear" }, "out": { "interp": "linear" } }
            ] },
            "scale":    { "value": [100, 100] },          // percent
            "rotation": { "value": 0 },                    // degrees, clockwise
            "opacity":  { "value": 100 }                   // percent
          },
          "exposures": [ { "drawing": "d1", "length": 2, "note": "walks in" }, { "drawing": "d2", "length": 1 } ],
          // optional exposure captions (storyboard panels): "shot", "camera", "dialogue", "action",
          // "slug", "note". "dialogue" holds one subtitle per line, "Speaker: words" when someone is
          // named (core/dialogue.ts); free text from older files reads as lines without a speaker.
          // The animatic shares a panel's frames between its lines by length; nothing extra is stored.
          // optional, drawings and comp layers: "play" once | loop | pingpong | single (default once),
          // "speed" (default 1), "single" (the held frame, 0-based), "timeRemap" (keys: which content
          // frame to show, 0-based; hold keys = swaps; overrides play and speed)
          "play": "loop",
          // optional, drawings layers: Line / Fill part settings that differ from the defaults
          // (visible true, opacity 100, own colours, offset [0, 0]); keys in layer time
          "parts": { "line": { "tint": "#203040" }, "fill": { "opacity": { "value": 60 }, "offset": { "value": [4, 0] } } }
        },
        {
          "id": "P", "name": "Walk cycle", "kind": "comp", "comp": "c2", "play": "loop",
          "overrides": { "L1:rotation": { "value": 30 } },   // this instance's values for the comp's pinned properties
          "start": 0, "in": 0, "out": null, "parent": null, "visible": true, "locked": false, "label": 0, "blend": "normal",
          "transform": { /* ... */ }
        }
      ]
    },
    "c2": { "name": "Walk cycle", "width": 1920, "height": 1080, "fps": 12, "duration": 8, "background": null, "folder": "f1", "layers": [ /* ... */ ],
            "pins": [ { "layer": "L1", "prop": "rotation" } ] }   // properties shown on every instance
  },
  "drawings": {
    "d1": {
      "num": 1,                      // the cel number shown in the UI
      "line": "assets/2eid…-3fq8.png",   // Line plane (on top), or null if empty
      "fill": "assets/18hm…-znj.png",    // Fill plane (always under the line), or null
      "role": "key",                  // optional: "key" | "breakdown" | "inbetween" (unknown values are ignored)
      "vectors": [ /* StrokeRecord: tool, brush settings, color, seed, points {x,y,pressure,tiltX,tiltY,t} */ ]
    }
  }
}
```

Display order of a drawing: fill, then line, then vector strokes.

### Reusable artwork sources (2026-10-22)

An optional `asset: true` on a comp marks editable artwork for the project-local Assets shelf.
Its layers, drawings and optional frames use the existing comp representation. Placements are
ordinary `kind: "comp"` layers referencing that comp ID, with `play: "loop"` and `locked: true`
initially. All comps' referenced drawings are saved, including sources with no placements.
The marker is additive in schema 3; missing/unknown values mean an ordinary comp. Older builds
can read the underlying comps and placements but may discard the shelf marker when resaving.
Source editing location and return navigation are session state, not file fields. Opening a
project starts in its main shot. There is no external file path or live cross-project asset link.

### My Assets snapshots (2026-10-23)

My Assets stores standalone schema-3 `.2dope` archives in a separate IndexedDB database,
`2dope-artwork` version 1. `cards` holds thumbnail/size/layer/frame metadata; `packages` holds
archive bytes by card ID. Both are written atomically. Project garbage collection does not touch
these archives. There is no external path, new project schema field or live link between projects.

Library search reads card names only. Rename updates the card in one transaction; the frozen
archive bytes stay unchanged. `libraryArtwork` applies the current card name to the archive's
project/root comp when adding a copy, opening a project or writing a portable download. This
keeps shared files and future copies consistent with the shelf without rewriting large packages
for a name edit. Removal reads and deletes the card/package records atomically. The UI retains
one complete removed entry in memory for Undo until the next successful removal or page reload;
restore writes both records atomically, retaining the entry for retry if storage fails. These
library operations do not enter the project's drawing History or alter placed artwork.

Each archive is rooted at its artwork comp (`main`, with `asset: true`) and contains only its
reachable source graph, drawings/masks and audio assets. Folder links are cleared. Capture uses
the normal synchronous project snapshot and complete archive asset collection; missing images
or sounds refuse the save. A main comp marked as artwork opens as an ordinary editable project,
rather than a source session waiting for Done. It can be saved back as a new library snapshot.

Add copy requires the current project's drawing canvas dimensions to match. It remaps comp,
layer, drawing, cel, sound and audio-clip IDs, internal parents/pins/overrides and audio panel links.
PNG and sound bytes travel with the copy, without relying on the original project's asset pool.
Only the imported root appears as a source in that project's Assets shelf. One History command
adds/removes the copied comp graph; drawing/audio pool objects survive Undo for Redo, like other
project commands. Open as project offers native-size editing for different canvas dimensions.

Make independent gives one placement a copied comp graph and fresh drawing IDs. Line/Fill PNG
assets may share content-addressed keys while unchanged; each drawing decodes into its own
canvases and stores changed bytes under new keys. Vectors, masks and editing metadata are copied,
and nested source/pin/parent/cel/audio-panel references remap to the copied graph. Audio bytes stay
immutable shared assets. Placement name, timing and transforms remain unchanged. This uses the
same schema 3 fields and standalone archive capture; no external dependency or new field is added.

Replace source changes one placement's comp ID and clears its old source-layer overrides. Name,
transform, parent, playback settings and start/in stay. Explicit out stays; a finite automatic
one-shot ending is materialized into out before swapping sources so duration/fps changes do not
retime the placement. Looping shot-followers keep null out. Source comps and drawings are retained.
Undo restores the previous link, overrides and out through existing history; no new file fields.

### How a frame is built

- A layer's matrix is `T(position) · R(rotation) · S(scale/100) · T(−anchor)`, multiplied by its parents' matrices
  (opacity is not inherited). Keys are in layer time: comp frame − `start`.
- **Keyframes**: between two keys the value moves along one progress curve. Each side of a key is `linear`, `hold`
  or `bezier` with a normalised `slope` (0 = eased to a stop, 1 = linear speed) and `influence` (0.01–1, how far the
  handle reaches into the segment). Blender handles: right handle of key A = (f + influence·Δf, v + slope·influence·Δv),
  left handle of key B = (f − influence·Δf, v − slope·influence·Δv).
- **Camera**: the topmost visible camera frames the comp. It maps comp space to the frame as
  `T(comp centre) · S(zoom/100) · R(−rotation) · T(−position)`: a centred camera at 100 % changes nothing.
  A camera box (schema 22) uses its window's centre instead and is then fitted into the frame; see Camera box.
- **Precomps and drawings layers** show content frame `floor((comp frame − start) × speed × content fps ÷ comp fps)`,
  wrapped by `play` (loop: modulo; pingpong: bounce; once: ends, or holds the last frame when `out` is later;
  single: the `single` frame). `timeRemap` keys, when present, give the frame directly (rounded, clamped).
  Early schema-2 files wrote `"loop": true`; it reads as `"play": "loop"`.
  A comp may not contain itself (refused on open).
- Layers draw bottom to top with their blend mode; a layer with opacity or a blend mode is flattened first.
- A drawings layer's **parts** draw fill first, then line (line plane + vector strokes), each shifted by its offset,
  at its opacity, and with `tint` every painted pixel takes that colour (its alpha kept). A hidden part is not drawn.

## Rules

- **Additive changes** (new optional fields) keep `schema` unchanged; readers ignore fields they do not know.
- **Breaking changes** bump `schema` and add a step to `migrate()` (`src/io/schema.ts`). Older files are upgraded on open;
  the app keeps what you had as a restore point first.
- **Newer files are refused** with a clear message instead of being half-read.
- The reader is defensive (files get shared between students): sizes are capped, asset paths must look like
  `assets/<name>.png`, archive entry names that could escape the folder are rejected, checksums are verified,
  and a project whose references do not resolve is refused.
- Coordinates and pressures come from input devices as-is today; quantizing them for tidier diffs is planned.
- The flipbook strip and X-sheet edit one drawings layer at a time; the layers view (next) edits the rest.

## Local storage (not part of the file)

The project library lives in the browser's IndexedDB (`2dope` database, version 2):

| Store | Holds |
|---|---|
| `projects` | one card per project: name, folder, dates, frame/drawing counts, size, fps, a small PNG thumbnail |
| `heads` | the latest autosaved `project.json` of each project (read only when it is opened) |
| `versions` | restore points, each tagged with its `project` (indexed) |
| `refs` | the asset paths each head (`h:<id>`) and version (`v:<id>`) uses |
| `assets` | PNG bytes by content hash, shared by every project and version |
| `folders` | gallery folders |
| `meta` | small settings (`lastProject`) |

A save writes its new assets, card, head and refs in one transaction. Assets no head, version or
drawing in memory refers to are cleaned up about once a minute. A database from before the library
(version 1: one `meta/autosave` plus versions) is turned into the first project on open.

### Memory: parked drawings

Only the drawings in use keep live canvases (current, onion neighbours, playback look-ahead, and the
most recent ones within a budget: about 200 MB on iPad, 900 MB on desktop). The others are
**parked**: canvases shrink to 0×0 and the pixels stay as stored assets (or PNG bytes until the next
autosave). Opening a project decodes nothing up front; drawings come back as they are shown.
See `src/core/residency.ts`.

## Audio fields (schema 3)

Project-level `sounds` maps each sound ID to `{ name, path, duration }`: the path is a validated
`assets/<hash>.wav` entry and duration is in seconds (up to 120). Each comp can contain an `audio`
array with clip records `{ id, asset, name, start, trimIn, trimOut, gain, muted, link }`.
`start` is a zero-based comp frame; source trims are seconds and gain is a linear 0–2 multiplier.
A null link keeps the clip fixed. A panel link is `{ layer, drawing, occurrence, offset }`, with
its offset measured in comp frames relative to the linked panel. A removed panel silences the
linked clip until the panel returns or the clip is unlinked.

Audio assets participate in library/version references and garbage collection just like PNGs.
Standalone archive capture must include every referenced WAV. Schema 1/2 files migrate to 3;
older app versions refuse schema 3, protecting audio from being silently stripped on a save.
Waveform caches and clip-settings disclosure state are UI/runtime data and are not stored here.
