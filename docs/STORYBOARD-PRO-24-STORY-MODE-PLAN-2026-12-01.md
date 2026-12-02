# Storyboard Pro 24 study and 2Dope Story expansion plan

Study date: 2026-12-01. **Research and proposals only; no application implementation, commit, push or deployment.** Existing concurrent application changes were preserved.

## Main finding

The most valuable expansion is a reliable editorial document model: panels with stable identity, several panels per shot, meaningful group operations, and explicit rules for what follows a timing edit. Build camera framing, review and interchange on that foundation. 2Dope already has much of the basic board workflow; adding more controls without settling identity would make documents harder to maintain.

Keep the direct drawing experience and shared Draw/Animate/Timing/Motion clock. Story should offer a simple board by default, with shot organization and editorial controls revealed when needed.

## Evidence and scope

Installed target: `C:\Program Files (x86)\Toon Boom Animation\Toon Boom Storyboard Pro 24`, **24.0.1 build 23015**, built 2024-07-17. Version corroborated by the installed version file and an application-generated project.

Evidence classes used here:

- **REA static:** installation inventory, PE resources/imports and SboardCore exports. These establish shipped artifacts and declarations, not execution or private algorithm behavior.
- **Windows runtime observation:** a new isolated project, panel/scene creation, duration change with Undo/Redo, live camera menu, Pitch workspace, Smart Add dialog and project saving. UI text observations were retained separately from REA Evidence.
- **Generated artifact:** XML parsed from the saved scratch project. This is one controlled specimen, not a complete format specification or a round-trip importer implementation.
- **Shipped text:** installed menus, Qt UI forms, Storyboard-specific scripts, API documentation and print profiles. Presence does not establish that every feature is enabled or functional.
- **2Dope source:** inspected current working tree, with substantial concurrent changes. No 2Dope runtime tests were rerun for this documentation task.

Supporting ledgers:

- [Installed resource evidence](STORYBOARD-PRO-24-RESOURCE-NOTES-2026-12-01.md): exact installed paths/line references, scripts, print and review details.
- [Current 2Dope Story audit](STORY-MODE-CURRENT-AUDIT-2026-12-01.md): feature map, exact source locations and mutation edge cases.
- Local ignored evidence directory: `E:\2026\Dev\Apps\2Dope\beta\.rea-work\storyboard-pro-24`.

### Native-analysis boundary

REA reported Ghidra unavailable because it requires a 64-bit full JDK 25 or newer. The inspected Microsoft JDK is 21; Java 8 is also installed. Hopper is unsupported on this Windows host; IDA and Kuna are not configured. No software was installed and no REA configuration was changed. Native function bodies, call graphs and retiming algorithms were **not decompiled**. Do not describe this study as a complete native implementation reconstruction.

## What was observed live

An isolated project named `2Dope-REA-2026-12-01` was created under the evidence directory at 1920×1080, 24 FPS. Existing user projects were not opened.

| Probe | Result | Boundary |
| --- | --- | --- |
| Initial project | Scene 1, panel 1; one-second panel | Blank artwork only |
| New Panel | Scene 1, panel 2; total two seconds | New-panel content inheritance was not pixel-tested |
| New Scene | Scene 2, panel 1; total three seconds | Confirms visible grouping and numbering reset |
| Duration field | `0:00:02.00` committed as 48 frames; total four seconds | Verified by field, frame count, timeline and saved file |
| Undo/Redo duration | One Undo returned to 24 frames; Redo returned to 48 | No sound/camera attachment involved |
| Camera sync submenu | None / Relative to Panels / Relative to Scene; Panels checked | Choices observed; key movement under retiming not executed |
| Pitch workspace | Scene/panel navigation, playback, audio/camera controls, comments, brush and eraser controls | No voice recorded, no review drawing made |
| Smart Add Panel | A/BG layer list and Add default layer if missing | Dialog canceled; selective duplication not executed |
| Save | XML `.sboard` and companion files produced | Reopening and external import not tested |

The original layout was a 3D-oriented workspace. Pitch was exited; the scratch project remains saved and open. The layout after returning has the Panel inspector visible. UI automation also changes recent-project/location preferences as a normal consequence of opening the specimen.

### Generated project structure

The saved XML contains six scene records: one Top, two internal `shot` records and three internal `panel` records. IDs differ from labels. The UI calls the shot grouping **Scene**; do not translate every internal term directly into 2Dope's existing scene semantics.

```text
Top: 96 frames
├─ shot 1 (visible Scene 1): 48 frames
│  ├─ panel: 24 frames
│  └─ panel: 24 frames
└─ shot 2 (visible Scene 2): 48 frames
   └─ panel: 48 frames
```

In this file, parent exposure sequences reference child IDs with local frame intervals. Panel metadata contains separate info fields and tracking records; project metadata contains field descriptors and numbering rules. This corroborates the model separation found in API documentation and native import/export names. It does not prove all files or feature combinations use only this layout.

Specimen: `.rea-work/storyboard-pro-24/2Dope-REA-2026-12-01/2Dope-REA-2026-12-01.sboard`. See adjacent `specimen-summary.json` and `source-manifest.json` for reproducible identities and selected source hashes.

### REA evidence ledger

Full canonical bundle: `.rea-work/storyboard-pro-24/rea-evidence.json` (10 records). Use the full IDs below for subsequent REA analysis; shortened display names are not retained-evidence references.

| Operation | Evidence ID | Observed scope |
| --- | --- | --- |
| Desktop inventory, parent | `ev_6d940cd791570492003b759517ec92ba49bbf0980c229025e302455270a48a14` | 5,098 entries; metadata/read-range directory identity, not whole-directory content hashing |
| EXE PE resources | `ev_fa2a49bb594560771e1f355563fd8c67e6557aabd2f85bdce0901e4731787812` | PE x64; executable SHA-256 `22440d133840678b93a8f8a277908d4416574a1d80f8351d3c1c1c953b35e6f7` |
| EXE PE imports | `ev_519dbbf25520765b7f5aa4460a84bf5b8ca3c3501d93c993dcaaca21aac857c7` | Complete declared inventory: 76 DLLs, 16,691 imports, no delay imports |
| SboardCore exports, parent | `ev_7b71ece15c49ab6ff25af8266cd65b21c828653954b91a90b1200c9ae787272d` | 2,284 declared exports; DLL SHA-256 `47ac3149624934124fedb1fb28b96dd4a29bae05ca3ce49b57ea76e326266c13` |
| Focused SboardCore export page | `ev_2d91233362a29d8705086c9d5a4c772558b7229a878cba16d793ee9ba3c32be9` | 40 matches within selected prefixes; not an exhaustive semantic search |

Native names include separate panel and shot lookup by ID, panel-in-shot lookup, linked audio/video clip access, panel tracking and tracking notes/dates. The executable imports 1,137 functions from SboardCore. These corroborate separate responsibilities; they do not reveal function bodies or establish which code ran. REA does not support the generated XML as an `inspect_artifact` binary target; its semantic inspection used PowerShell's XML parser instead.

## Gap map and proposed behavior

| Area | 2Dope today | Proposed expansion | Priority |
| --- | --- | --- | --- |
| Identity | Drawing exposure doubles as panel; no independent panel ID | Stable panel IDs, separate drawing asset IDs and displayed numbering | Foundation |
| Organization | Caption-parsed scene groups; Sh advances per panel | Several panels per shot; group select, move, duplicate, duration totals and scoped handoff | High |
| Panel creation | Drawing duplicate drops several caption fields; clipboard stores drawing/hold | Distinguish New pose, Duplicate full panel and New blank; explicit text/background retention | High |
| Framing | Shot/camera stickers are text; Motion has actual camera model | Start/end framing, pan/zoom preview, panel/shot anchors through existing camera renderer | High |
| Timing | Shared-clock hold edits, ripple, audio links by drawing occurrence | Exact-total proportional retime, shot lock, stable panel links and explicit attachment policies | High |
| Writing | Script parsing and structured caption slots already exist | Preview script mapping/grouping, search/filter, manual cue timing and predictable text copy | Medium |
| Pitch/review | Fullscreen presentation and notes already exist | Separate review overlay/comments, changed-since-baseline and review-only export | Medium |
| Delivery | PDF 2/4/6-up, images+CSV+subtitles | Overflow continuation, range/shot export, output preview and stable-ID manifest | High for text overflow |
| Interchange | Existing animation/video/Blender paths | Editor-friendly reference movie + manifest first; native editorial adapters later | Later |

### Product and model decisions

1. Preserve the default flat-board flow. A user can draw, type and play without creating a hierarchy manually. Default membership can be inferred initially, but persisted identities must be explicit once created.
2. Use **scene** for narrative grouping and **shot** for continuous camera intent, with panels as poses/beats. Sequence can be an optional later grouping. Storyboard Pro's visible Scene/internal shot terminology is evidence to understand, not a naming requirement.
3. Keep exposure lengths as the authoritative timing source. Compute shot/scene bounds and totals from ordered panel membership; do not persist a second editable set of absolute durations.
4. Keep labels independent of IDs. Moving or renumbering a shot must not break comments, camera keys, audio or exported references. Locked labels can allow suffix insertion without ID changes.
5. Do not silently turn camera text into animation. Offer explicit Add framing / Preview move, retaining written direction. Reuse `CameraLayer`, `cameraPose` and shared composition rendering.
6. Review annotations are separate from drawing Line/Fill and excluded from finished rendering by default. Voice notes are a later opt-in action, not a prerequisite for review.

### Identity and attachment contract

The precise storage shape requires a format-design pass. A plausible direction is optional panel identity on board exposures plus comp-owned story metadata for groups and attachments. Determine whether every exposure split is a story-panel split before choosing that representation; replacing artwork inside a hold must not accidentally create a new editorial identity.

| Edit | Required outcome |
| --- | --- |
| Move or renumber | IDs survive; panel/shot-bound attachments travel with their owners |
| Duplicate full panel | New IDs; copied art/text according to explicit policy; review state starts deliberately |
| New pose | New ID; optional retained background/reference art; no accidental dialogue inheritance |
| Split | Left ID retained, new right ID; cue/key/clip distribution uses an explicit boundary rule |
| Merge | Explicit reconciliation; generic same-drawing normalization must not erase distinct panels |
| Delete/Undo/Redo | Restore identities and attachments exactly; no orphan links or regenerated redo IDs |
| Foreign paste | Remap IDs and internal references; preserve drawing sharing separately |
| Legacy load | Deterministic migration; resolve drawing-occurrence audio links against the original order once |

Distinguish attachment **owner** (absolute clock / panel / shot) from retime **behavior** (hold local offset / scale within new bounds / clamp or refuse). An absolute-time music bed and a line of dialogue should not need the same policy. Reordering panels with unchanged total duration is still a semantic move; current net-duration ripple detection cannot represent that move by itself.

Use one History transaction for a completed editorial operation, including metadata, sound, markers and camera changes. Capture IDs before commit and retain them across redo. Preserve Residency, Lite memory limits, standalone archive assets and existing `.2dope` compatibility requirements.

## Recommended implementation slices

These are proposals, not approval to implement. Each slice should be reviewable on its own.

### 0. Correct panel-copy semantics

Add clear New pose / Duplicate full panel behavior and a Story-aware clipboard. Keep current Draw duplication semantics intact. This addresses a current expectation mismatch without waiting for every production feature.

Acceptance: dialogue/action/slug/note/shot/camera copy exactly when requested; New pose uses a documented retention rule; Undo restores the original board; repeated shared drawings do not lose metadata through normalization. If those guarantees require identity first, fold this slice into slice 1.

### 1. Stable story identity and migration

Design the format contract, then add validated IDs and metadata round trips. Cover all mutations in the supporting source audit, including repeatCycle, exposeAt, normalize, ripple fallback, foreign paste and snapshots. Preserve the current UI where possible.

Acceptance: old project → load/save/archive/restore retains text/timing/art; duplicate/repeat mint unique IDs; reorder preserves them; split/merge policies are explicit; delete/undo/redo and audio migration are deterministic. No orphaned IDs or silent loss in schema validation.

### 2. Real shot organization and scoped animation handoff

Several panels can belong to one shot. Add selection-wide Group into shot, split/join shot, collapse, totals, whole-shot move and optional numbering lock. Make Animate this shot operate on the selected shot; provide a clearly named whole-board handoff separately.

Acceptance: moving a three-panel shot moves exactly those panels and attachments; durations sum correctly; locked names survive insertion; keyboard and touch selection work; all operations are one Undo step.

### 3. Useful camera framing

Expose start/end boxes and a simple pan/zoom preview in Story, backed by the existing Motion camera model. Begin with linear/hold timing and explicit panel/shot scope; retain advanced curve editing in Motion.

Acceptance: preview and movie use the same framing at beginning/middle/end; shot framing spans multiple panels; retime, reorder, Undo and export remain consistent; guides stay out of output unless requested. Include portrait, extreme zoom and nested composition cases.

### 4. Editorial timing and sound

Add exact-total retiming with a one-frame minimum, stable tie-breaking and a refusal when the requested total cannot fit all panels. Add owner-aware clip following, clear track locks and manually editable dialogue cues. Keep proportional scaling separate from adding/removing time at the playhead.

Acceptance: durations always sum to the requested integer total; rounding is deterministic; music can stay absolute while panel dialogue travels; equal-total reorder moves linked content; cue boundaries survive trim/split/delete/undo. Define inclusive UI endpoints versus internal intervals once.

### 5. Review and delivery

Add a Review layer to Present: comments/status, simple pen annotations, changed-since-baseline filter and selected/changed-panel delivery. Start with local single-user review. Improve PDF caption overflow, subset/range selection and preview before adding many templates.

Acceptance: long dialogue is fully available in output, continuation is readable, subset labels remain traceable, review marks are excluded by default, and completed output matches preview. For shared review, define author identity, merge/conflict and storage behavior separately.

### 6. Interchange after identities are dependable

First produce a reference movie, panel images, complete text/cue data and versioned JSON/CSV manifest with stable IDs, FPS, ranges and asset references. Then select one editorial target and verify a real import. Do not advertise native SBP/AAF/XML conformation until round-trip behavior is tested. A `.sboard` reader would need much more than this blank specimen, including palettes/art, transformations, transitions, fonts, cameras and version variants.

## What to defer

Full 3D stage construction, node graphs, studio-server collaboration, broad scripting APIs and a large print-template designer are low-value first steps for 2Dope's current scope. Existing parallax, Motion and export systems supply more immediate reuse. Actual priority can change if a concrete classroom or production workflow requires these features.

## Verification and remaining questions

Completed: installed-resource study; actual native declaration inventories; current Story source audit; controlled three-panel runtime specimen with frame-duration Undo/Redo; saved XML inspection; documentation whitespace checks.

Still unresolved: native camera/clip retiming algorithms; live audio-follow behavior; duplicate-content policy with nonblank art; camera interpolation pixels; print/export output; multi-project conformation; reopened specimen stability; large-project performance; physical Pencil/touch and iPad Safari behavior. Ghidra body analysis requires a supported JDK/provider setup before proceeding. These gaps do not prevent the proposed identity and hierarchy design, but they prevent claims of complete behavioral equivalence.

Next concrete implementation target: slices 0–1 as a combined **panel identity and copy contract** design/implementation, followed by real shot grouping. That supplies dependable references for the more visible camera and review features.
