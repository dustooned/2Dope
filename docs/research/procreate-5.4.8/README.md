# Procreate 5.4.8: the controls a student actually touches

2026-11-29 · REA static inspection of a local Procreate `.ipa`. Reference only. The earlier
[Procreate 5.4.9 pass](../procreate-5.4.9/README.md) read selection and transform; this pass reads
the **control vocabulary**: switches, preferences, gesture settings and the toolbar that owns a
tool. Companion: [Dreams 2.0.4](../procreate-dreams-2.0.4/README.md) and the
[2Dope handoff](../../CLAUDE-UI-TOGGLES-HANDOFF.md).

## What was inspected

| Item | Value |
|---|---|
| Source | `E:\2026\Dev\Apps\Procreate_5.4.8_16.3_LeTi.ipa` |
| IPA SHA-256 | `fb7dfa185a7e743c84cc2eb7d146b8779741854a9d35d96705a4453cda9dd080` |
| Inventory | 2,559 occurrences / 2,274 files / 2,430 nodes |
| Bundle | `au.com.savageinteractive.procreate`, **5.4.8 (57066)**, iOS 16.3 minimum, iPad only |
| Executable | 19,145,888 bytes, SHA-256 `74a4e8aa…6d5ff1` |
| Info.plist | 23,578 bytes, SHA-256 `2a3fe02c…68476dd4` |
| UI resources | 113 `.nib`, 18 `.storyboardc`, 17 `Assets.car`, 1,922 English UI strings |
| Binary metadata | 1,732 Objective-C classes (26,712 method names), 66 Swift modules, 13,758 reflection strings |

Names and compiled resources only; no method bodies (no Mach-O provider on this host) and no
runtime.

## The switch is a first-class component

`ProControls.ProToggle` is a real control (8 Objective-C methods, including `valueChanged`), and the
surrounding plumbing is a labelled row rather than a bare checkbox:

| Reflection string | What it implies |
|---|---|
| `switchesStack`, `switchStackSpacing`, `switchesStack` | a vertical stack of switch rows, not a grid of checkboxes |
| `switchLabel`, `switchHeight`, `toggleLabelWidth` | label + control with a fixed row height and a shared label column, so rows align |
| `isToggle`, `toggleSwitch`, `toggle`, `toggles` | one control type reused everywhere |
| `switchBackingView`, `switchColor(s)` | the control draws its own track |

That component is then used for every boolean in the app. The recorded `toggle…` actions split
cleanly into three kinds:

- **On a thing** (layer or document state): `toggleVisibility`, `toggleAlphaLock`, `toggleClipping`,
  `toggleMask`, `toggleMaterialMask`, `toggleOpacityFilter`, `toggleAnimationBackground`,
  `toggleAnimationForeground`, `toggleReference`, `togglePaintThrough`, `toggleProjector`.
- **On a helper** (a drawing aid): `toggleAssistedDrawing`, `toggleDrawingGuide`,
  `toggleDrawingGuides`, `togglePageAssist`, `toggleOnionSkinVisibility`, `toggleThreeDMode`.
- **On the app** (preferences): `toggleRightInterface`, `toggleDarkInterface`, `toggleLightInterface`,
  `toggleQuickMenu`, `toggleTimelapseRecording`, `toggleBrushOpacity`, `toggleDynamicBrushScaling`.

## Every toggle says what it did

The string table carries the state message for the same action, worded as a sentence:

| State message | Comment recorded with it |
|---|---|
| `Single touch canvas move on` / `off` | *"Message displayed when the toggle for one-finger canvas translate is on/off"* |
| `Single touch canvas zoom on` / `off` | the same for one-finger zoom |
| `Drawing Assist on` / `Drawing Assist off` | notification for turning the assist on/off |
| `Rotational symmetry deactivated` / (`…activated`) | notification for the symmetry switch |
| `Alpha Locked layer selected` | *"Current state is ON. Note for translation team: checkmark character must remain"* |
| `Snap %iº move` | *"Message when Magnetics guide is changed to a particular angle"* |

The accessibility labels carry the state too (`… Current state is OFF`, `Toggle this layer as an
animation background. (There can be multiple.)`). Read as a design: **the state is announced in
three places — the control, a toast, and the screen reader — and the wording is a short sentence,
not "On/Off".**

## Preferences are short, grouped and mostly about delays

The string table names the settings that live in the wrench's Preferences pane, and most of them
are a switch plus a delay:

- `Auto-hide Interface` with `Automatic` (*"Label for auto-hide interface slider in action
  preferences"*), commented as *"Automatically hide the toolbars (go into Full Screen mode) while
  painting, after a certain delay"*.
- `QuickShape` with `Customize QuickShape` and `QuickShape off` (*"Label for QuickShape delay
  slider"*).
- `Selection Threshold` (*"Label for selection mask visibility slider"*), `Rapid undo delay`,
  eyedropper delay (`F`), `Magnetics`, `Right-hand interface`, `Barrel roll` and
  `Barrel roll sensitivity`.
- `Preferences` / `Prefs` — the tab is described as *"the functionality to toggle document wide
  controls and adjust settings of the app"*.

So the preference surface is: **behaviour switches, each with a visible consequence and, where it
matters, a delay slider that says "Automatic"**. There is no deep tree.

## Gesture controls are a documented list, not folklore

A whole `GestureControls` module owns this screen: `GestureControlsViewController`,
`GestureControlsPurposeCell`, `GestureControlsSettingCell`, `GestureControlsDelaySettingCell`,
`GestureControlsResetCell`, `GestureControlsAtom` and a `GestureMigrator`. The rows are generated
from the same strings the tooltips use, e.g.:

- `Tapping with four fingers will toggle Full Screen`
- `Swiping down with three fingers will toggle Full Screen`
- `A finger touch will invoke QuickMenu`, `Holding a finger on the canvas will invoke QuickMenu`
- `A finger touch while holding ⎇ will invoke QuickMenu`
- `Double-tap on compatible Apple Pencil will toggle Drawing Assist on the current layer`
- `Squeeze on compatible Apple Pencil will invoke QuickMenu` (Pencil Pro)
- `A finger touch will make a shape from your last stroke`
- `A finger while ⎇ is held will always erase` / `… clone` / `… smudge`

Three properties are worth copying: every gesture has a **purpose** (one sentence), some have a
**setting** (on/off) and a **delay**, and a **reset** row restores the defaults. The list is the
manual, and the manual is the list.

## A tool owns its own toolbar

Procreate does not put every control in one persistent bar. The class table shows a floating or
shifting toolbar per tool, created when the tool is entered:
`FloatingCurvesToolbar`, `FloatingLiquifyToolbar`, `FloatingNoiseToolbar`, `FloatingHalftoneToolbar`,
`FloatingTransformToolbar`, `FloatingSelectionToolbar`, `FloatingDrawingGuideToolbar`,
`FloatingGradientToolbar`, `FloatingRecolorToolbar`, `FloatingFilterToolbar`, `FloatingHSBToolbar`,
`FloatingGlowToolbar`, `FloatingGlitchToolbar`, `FloatingChromaticAberrationToolbar`,
`FloatingColorBalanceToolbar`, `FloatingAnimationToolbar`, `FloatingTransform3DToolbar`, plus
`Shifting…Toolbar` variants that push the existing bar aside. `LiquifyToolbarModeSelectionPopover`
and `TransformToolbarSnappingSettingsCardover` are the small settings surfaces inside them.

This is the same conclusion the Dreams pass reached from a different direction: **the mode or tool
chooses the bar.** Procreate's extra trick is that the bar can *float over the canvas* near the
selection instead of docking.

## Assist modes are visible, named states

`Drawing Assist`, `Animation Assist` and `Page Assist` each have an on/off pair of strings, an
accessibility state, and undo messages (`hide Page Assist`, `show Animation Assist`). A layer
carries an annotation (`Assisted drawing`, `Assisted Reference`, `Animation Background`). The
student never has to remember which help is on: it is written on the layer.

## What this establishes, and what it does not

- **Observed:** identity and digests; the counts above; `ProToggle` and the switch-row vocabulary;
  the `GestureControls` module and its row cells; the preference labels and delay-slider comments;
  the per-tool floating/shifting toolbar class names; the assist-mode labels.
- **Inferred:** that `switchesStack` is the Preferences row layout; that "Automatic" is a delay
  option for auto-hide; that floating toolbars appear on tool entry. These follow from names and
  comment text, not from bodies or a capture.
- **Not established:** any method body, layout geometry, animation, or the actual appearance of
  `ProToggle`; whether every toolbar is reachable in this build; exact string-to-key pairing in a
  few entries (the local parser attaches translator comments heuristically, so a comment can sit
  one entry early); the 113 nibs were counted, not decoded, in this pass.

## Evidence

| Evidence | Covers |
|---|---|
| `ev_2ba3eefa40b11487c97947fe2f05662aea0956ab12d9b8651cfe4687852ee614` | IPA inventory (2,559 occurrences) |
| `ev_7793d3ab656b164a0c4937e518e6d0b1b6cc3c9d6b60db2321a8e5fb997f395e` | inventory rows |
| `ev_3a99d0eed3c04ea8921ac11ddebb340b87ea28aa5520641d33630b572cb675c8` | inventory summary |
| local parser (not REA Evidence) | Mach-O class/method table, Swift reflection strings, `en.lproj/Localizable.strings`, plists — read from the IPA members without extraction |

## Reproduce

1. `open_binary` the `.ipa` → `inspect_artifact` (`detail: summary`).
2. Read `Payload/Procreate.app/Info.plist`, the `Procreate` executable and
   `en.lproj/Localizable.strings` straight out of the archive with Python's `zipfile`; parse the
   Mach-O with the class/reflection reader described in the Dreams note.
3. Search reflection strings for `toggle`, `switch`, `mode`, `hud`, `toolbar`; search the string
   table for `switch`, `toggle`, `preference`, `gesture`, `Tooltip for a gesture`.
4. To decode the nibs, follow the
   [5.4.9 note](../procreate-5.4.9/README.md#reproduce): extract, `open_bundle_resources`,
   `decode_interface_builder`, and copy outliers into a subset bundle for the 64-document cap.

## For 2Dope

1. **One switch component, used everywhere.** Label column, 44 px row, state in the control and in
   a toast. 2Dope currently uses bare checkboxes in Settings and `aria-pressed` buttons elsewhere.
2. **State sentences, not "On/Off".** "Finger paints on", "Ripple on", "Auto-hide after 2 s" beats a
   silent checkbox, and is one `onNotice` call.
3. **A Gestures page that is the manual.** Purpose sentence, optional delay, reset — 2Dope already
   has `core/gestures.ts` with generated sentences; the missing half is the settings surface.
4. **Let the tool own its bar.** Transform, Select, Adjust and Vector each already have context
   rows in 2Dope; the win is to make them replace the main row rather than stack beside it.
5. **Assist states belong on the layer card.** "Drawing assist: on" is visible; a buried switch is
   the reason students think it is broken.
