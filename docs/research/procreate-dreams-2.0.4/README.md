# Procreate Dreams 2.0.4: what the shipped package shows about the UI

2026-11-29 · REA static inspection of a local Dreams `.ipa`. Reference only; nothing is copied into
2Dope. This pass is about **navigation and controls** (modes, toolbars, toggles), not the drawing
engine. Companion: [Procreate 5.4.8](../procreate-5.4.8/README.md) and
[EffectCraft UI patterns](../effectcraft-ui-patterns/README.md); the plan that uses them is
[CLAUDE-UI-TOGGLES-HANDOFF.md](../../CLAUDE-UI-TOGGLES-HANDOFF.md).

## What was inspected

| Item | Value |
|---|---|
| Source | `E:\2026\Dev\Apps\Procreate Dreams_2.0.4_16.3_LeTi.ipa` |
| IPA SHA-256 | `b4a02b707392f5216d14cc8d34b3dada0b5e70f9cecedba588f984f19ec8422f` |
| Inventory | 2,313 occurrences / 2,138 files / 2,270 nodes |
| Bundle | `au.com.savageinteractive.Dreams`, **2.0.4 (22065)**, iOS 16.3 minimum, iPad only |
| Executable | `Dreams`, 23,304,976 bytes, SHA-256 `1f6a418f…388b266c` (80 load commands, `cryptid 0`) |
| Info.plist | 18,653 bytes, SHA-256 `b74d57d1…45c5ab` |
| UI files present | 44 compiled nibs, 42 storyboard entries, 21 `Assets.car`, 175 `.strings` |
| Selected UI extraction | 79 files, SHA-256 set `4b8ac6d5…90ed7f` |
| Interface Builder decode | 44 documents, 1,893 nodes, 1,249 edges (401 outlets, 213 target-actions, 111 controls) |
| Binary metadata | 1,754 Objective-C classes (14,269 method names read), 116 Swift modules, 16,823 Swift reflection strings, 20,002 cstrings |

No method bodies were read: on this Windows host Ghidra admits PE only and no Mach-O provider is
configured, so the binary yields names, selectors and compiled resources, not decompilation. The
app was not launched.

## What changed since 1.0.11

| | 1.0.11 (2026-10-26 pass) | 2.0.4 |
|---|---|---|
| Members | 1,528 | 2,138 files |
| Executable | 16,239,968 bytes | 23,304,976 bytes |
| Objective-C classes | 1,243 | 1,754 |
| Swift modules | 70 | 116 |
| Nibs | 41 | 44 |
| Sample projects | `Into The Future`, `The Breach`, `Spark` | `Sci-fi Surfer` (275 MB), `Luna Lightbringer` (254 MB), `Bounce` (205 MB) |
| Document types | `.dream`/`.drm`, `.alpine` | the same **plus Procreate Brush, Brush Set and Brush Library** |
| Modes named in UI resources | Perform and Keyframe only (handbook + strings) | **Compose, Drawing, Edit, Keyframe, Perform** |

The document-type change is a product statement in itself: Dreams 2.0 opens Procreate brush
packages, so a student's brush library crosses between the apps. Onboarding still ships five
videos — `welcome`, `draw`, `gestures`, `keyframe`, `perform`.

## The mode model

The five modes are named in the *asset catalogue* of the bottom toolbar, which is as close to a
shipped label list as this package gets:

```
BottomToolbar/Modes/Compose
BottomToolbar/Modes/Drawing
BottomToolbar/Modes/Edit
BottomToolbar/Modes/Keyframe
BottomToolbar/Modes/Perform
```

The binary keeps a vocabulary that says modes are first-class, stacked and transacted rather than
a single enum in a view controller:

| Reflection string | Read as |
|---|---|
| `modeCompose`, `modeKeyframe`, `modePerform` | the three named operations modes (Drawing/Edit are reached through the same machinery) |
| `setModeCompose`, `setModeKeyframe`, `setModePerform` | one setter per mode |
| `modeSelect`, `nextMode`, `modeMenu`, `modeButton`, `modeStatus`, `modeKind` | a selector, a cycle order and a status readout |
| `modeStack`, `finishAllModes`, `modeIsAttemptingToComplete` | modes stack, and a mode can finish asynchronously |
| `modeTransactionOverrides`, `modeSnapshotOverrides`, `modeRestoreState`, `modeGeneration` | mode changes participate in state transactions and can be superseded |
| `microMode`/`subMode`/`uiSubMode` (nearby strings) | a second level inside a mode |

The user-facing half is trivially clear: key commands **"Enter Compose mode"**, **"Enter Keyframe
mode"**, **"Enter Perform mode"** (`en.lproj/Localizable.strings`). The class table adds one
*Interactor* per mode — `ComposeModeInteractor`, `SelectionsModeInteractor`,
`AdjustmentsModeInteractor`, `TransformModeInteractor`, `TextEditModeInteractor`,
`PaintModeInteractor`, `FullscreenPlaybackModeInteractor`, `ContentCropAndResizeModeInteractor`,
`DestructiveTransformModeInteractor`, plus `GenericStageModeInteractor` and `EmptyViewerMode`.
Read as a design: **a mode is an object with start/tick/finish and its own overrides**, the stage
and viewer treat "no mode" as a mode (`EmptyViewerMode`), and each editing tool is an interactor
rather than a flag on a controller.

*Inference, not observation:* that the bottom toolbar is the primary switcher, and that
Drawing/Edit are the paint and content-edit halves of the old single drawing mode. The assets and
key commands support it; no frame was captured.

## The toolbar family

2.0.4 ships several distinct toolbars and popovers where 1.0.11 effectively had one. The asset
names are literal, and the class table confirms each owner:

| Surface | Evidence | Shape |
|---|---|---|
| **Top toolbar** | `TopToolbar/*` assets, `TopToolbar`, `TheatreTopToolbar`, `_TtC8ViewerUI*` toolbar view models | A thin bar whose buttons open **action popovers**, one concern each: `Draw`, `Content duration`, `Move content`, `Stage nudge`, `Horizontal zoom`, `Vertical zoom`, `Movie Settings`, `Show Add menu`, `Show options menu`, `Exit` |
| **Mode bar** | `BottomToolbar/Modes/*`, `BottomToolbarController`, `BottomToolbarAnchoredView`, `BottomToolbarPopover` | The five modes, plus `BottomToolbar/Buttons/Ellipsis` for overflow, and context tool sets: `BottomToolbar/Select/*` (Add, Automatic, Bucket, Clear, CopyPaste, Ellipse, Feather, Freeform, Invert, Rectangle, SaveLoad, Subtract), `BottomToolbar/Transform/*` (Freeform, Uniform, Distort, Warp, AdvancedMesh, Rotate, Scale, H/V Flip, Snap, Interpolation, Bicubic/Bilinear/Nearest, Reset) |
| **Painting toolbar** | `PaintingToolbar/*` assets, `PaintingToolbar` class | Draw-mode row: Adjust, Back, Selections, Settings, Transform, colour, eraser, finger smudge, layers, paintbrush |
| **Side toolbar** | `SideToolbar/*`, `SideToolbar` class | Two entries only: **Keyframe** and **Magic Move** |
| **Performing toolbar** | `TopToolbar/PerformingToolbar`, `PerformingActivityIndicator`, `CountdownView`; strings `Ready`, `Action`, `Action!` | A transport-with-state: "Ready" before recording, a countdown, "Action!" while recording |
| **Floating toolbar** | `FloatingToolbar/*` assets (Copy, CopyAll, Cut, CutPaste, Duplicate, Paste) | Context bar over a selection |
| **Crop & resize** | `CropResizeToolbar/*` (Done, Eye, Eye.Crossed, Link), `ContentCropAndResize*` | A modal toolbar with confirm/cancel |
| **Stage HUD** | `Stage/AnchorPoint`, `Stage/Undo`, `Stage/Redo`, `Stage/NodeShadow`, `StageHUD`, `StageHudRenderable` | On-canvas overlay, not a bar |
| **Gesture helper** | string "Gesture Helper" (comment: *a small toolbar - an assistance tool for multitouch gestures*) | A teaching overlay |
| **Rolodex** | `FloatingWindowsRolodexController`, `FloatingWindowsRolodexBackground`, `RolodexUIImages` (229 KB of icons), methods `handleTap:`, `handlePan:` | A pan/tap card stack of floating windows |

Two structural ideas are worth naming because they are cheap to copy and expensive to retrofit:

1. **A toolbar per job, not per screen.** The five modes differ less in what is drawn than in which
   bar appears. The top bar never tries to hold everything.
2. **Popovers as commands.** "Stage nudge", "Horizontal zoom" and "Content duration" are not
   sliders in a panel; they are named buttons that open a small set of actions. This is how 2.0.4
   keeps a 119-module app down to one line of chrome.

## Toggles the UI exposes

Swift reflection strings list the boolean actions, and the string table lists the labels. Grouped
by what a student would say:

| Group | Recorded names |
|---|---|
| Layer state | `toggleVisibility`, `toggleContentVisibility`, `toggleLocked`, `toggleAlphaLock`, `toggleClipping`, `toggleMask`, `toggleMaterialMask`, `toggleOpacityFilter`, `toggleOpacityMaterialFilter`, `toggleCollapsed` |
| Animation helpers | `toggleAnimationBackground`, `toggleAnimationForeground`, `onionSkinToggles`, `undoButtonsToggle`, `undoGesturesToggle` |
| Drawing / input | `pencilInteractionSwitchErase`, `switchEraser`, `toggleSampler`, `toggleDrawingGuideAssist` |
| Interface | `toggleFullscreen`, `toggleFullscreenHud` |
| Effect editors | `styleToggles`, `noiseAdvancedToggles`, plus the generic `isToggle` / `toggleSwitch` / `toggleAction` control plumbing |

User-facing switch labels in `Localizable.strings` (4,785 lines, alphabetical, with translator
comments) include **"Multi-select with finger"** (*"a toggle switch that allows the user to select
multiple items using a finger instead of requiring an Apple Pencil"*), **"Custom palette"** and
**"Dithering"** and **"Transparent background"** (GIF export switches), **"Primary" / "Secondary"**
(dual-brush toggles), **"Snapping on"**, and the interface pair **"Show while hovering"** /
**"Show while painting"**.

The `Settings.bundle` is small and honest: two real switches plus a licences page.

| Title | Key | Default |
|---|---|---|
| Feedback Sounds | `AccessibilityDefaultsSoundActive` | false |
| Loop screen | `AccessibilityLoopToScreen` | true |

`ApplicationDefaults.plist` is an empty dictionary (181 bytes), so 2.0.4 does not ship a defaults
manifest; anything not in the settings bundle is in-app preference storage this pass did not read.

## Vocabulary worth reusing verbatim

These strings are short, concrete and free of product jargon; they are examples of the house tone
rather than a list to copy wholesale:

- `Stage nudge`, `Content duration`, `Move content`, `Horizontal zoom`.
- `Hide Backstage` / `Show Backstage`, `Show while hovering`, `Show while painting`.
- `Enter Compose mode`, `Enter Keyframe mode`, `Enter Perform mode`.
- `Gesture Helper`.
- `Auditorium`, `Beach` (both commented *Environment mode*).

"Backstage" and the environment modes describe stage/theatre presentation features this pass did
not follow further; treat them as names only.

## What this establishes, and what it does not

- **Observed:** package identity and digests; counts above; the mode names in toolbar assets and
  key-command strings; the toolbar/popover surface named by assets and classes; the toggle
  vocabulary; the settings bundle rows; 44 Interface Builder documents decoded to 1,893 objects.
- **Inferred:** that modes are interactors with start/tick/finish and stacked overrides; that the
  bottom bar is the primary switcher; that Drawing and Edit split paint from content editing; that
  "Magic Move" is an inbetweening control (the name and its side-toolbar placement only).
- **Not established:** any method body or call path; runtime behaviour, hit targets, animation or
  gesture recognition; asset catalog image names (this host has no `assetutil`, so `.car` names
  above come from a byte scan of the catalog and are candidates, not parsed renditions); the
  meaning of `Deck`, `Soup`, `Leviathan`; whether the iOS build runs the Compose mode behind a
  flag (`FeatureFlags` module exists, contents unread). Non-`@objc` Swift members are absent from
  the class table: 1,045 of 1,754 classes carried readable methods, the rest are name-only.

## Evidence

| Evidence | Covers |
|---|---|
| `ev_9f97dc76e272d45a1448f8c5b6972b4864095f3e5094ba261015f9f2d112e862` | IPA inventory (2,313 occurrences) |
| `ev_b46a908083331e20c2dc92f63f9084d8017c56d72ae359c21ecda31c97dd4a41` | inventory rows used for selection |
| `ev_e6a105eb32366364608eca15ea27e608f5c65959abee969524f751e4022be839` | extraction of the 79 UI files (nibs, catalogs, plists, strings, executable) |
| `ev_117ff21b095b1ccb45510bebc0622d60e779befac681258e850fa525c9f01d70` | Interface Builder decode of the bundle |
| `ev_e28eb32d661a456cab5b76efbab73bc38556bade5d9273dba39188d0a8463ee0` | its summary (44 documents, 111 controls, 401 outlets) |
| `ev_5017156ce8b928d3a7d04ac8f670ca603d2c47b4e423e9a087a5f59cc0fdb006` | first inventory summary |
| local parsers (not REA Evidence) | load commands, class/method tables, Swift reflection strings, string-table and plist reads |

## Reproduce

1. `open_binary` the `.ipa` → `inspect_artifact` (`detail: summary`) for identity and counts.
2. `extract_artifact` with occurrence ids for `*.nib`, `*.storyboardc/*`, `*.car`, `ApplicationDefaults.plist`,
   `Settings.bundle/Root.plist`, `en.lproj/Localizable.strings` and the `Dreams` executable.
3. `open_bundle_resources` the extracted `Dreams.app` → `decode_interface_builder` (`detail: summary`).
4. Python (standard library): read `Info.plist`, the Mach-O load commands, `__objc_classlist`
   (methods are 12- or 24-byte relative lists behind `class_ro_t + 32`), `__swift5_reflstr` and
   `__cstring`. Read the string tables as UTF-8 and the plists with `plistlib`.
5. Asset names: byte-scan each `Assets.car` for NUL-separated printable runs. Without `assetutil`
   these are candidate names, not parsed renditions.

## For 2Dope

What the package argues for, in the order it matters for students:

1. **Name the modes and make the switcher the biggest thing on screen.** 2.0.4 spends five icons
   and a key command per mode; 2Dope currently has two switchers for the same five workspaces
   (top bar `.seg.ws` and the Bubbles mode row) and neither explains itself.
2. **One bar per job.** The top bar should show the controls for the current mode only; the
   drawing tool set should not be visible in Story, Motion or a selection.
3. **Popovers instead of a menu grid.** "Stage nudge / Content duration / Horizontal zoom" is the
   pattern that keeps commands named and out of the way; 2Dope's menu is a 30-button grid.
4. **Toggles are row-shaped and stateful.** Layer state, animation helpers and input switches are
   all `toggleX` actions with names; the UI is a stack of labelled switches, and the settings
   bundle is 12 lines long because everything else lives where it is used.
5. **Some chrome should hide itself.** "Show while painting / while hovering" and the
   fullscreen HUD are product features, not polish.
