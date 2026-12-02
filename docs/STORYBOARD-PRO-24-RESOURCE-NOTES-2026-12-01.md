# Storyboard Pro 24: installed resource findings

Read-only study of the installed application on 2026-12-01. No Storyboard Pro project was opened, modified or executed for this resource pass. These are shipped declarations, documentation and script-source observations; they do not prove live behavior or availability under the current license. No proprietary implementation has been copied into 2Dope.

Installation root: `C:\Program Files (x86)\Toon Boom Animation\Toon Boom Storyboard Pro 24` (abbreviated **SB** below). `SB/etc/version_storyboardPro.txt:1-2` identifies **24.0.1 build 23015, 2024-07-17**.

## Findings and implications

| Shipped evidence | What it establishes | Possible 2Dope direction |
| --- | --- | --- |
| `SB/resources/sb_menus.xml:243-280` | Panel, shot and sequence creation; grouping selection into a shot/sequence; duration/name locks; panel split and trim to playhead; add/remove frame; sequence split/join. | Treat story structure as explicit document data, with commands that preserve IDs and move whole groups. Keep displayed numbering independent of identity. |
| `SB/help/storyboard/classStoryboardManager.html:109-218` | API distinguishes IDs from names, traverses sequence → scene/shot → panel, represents panel durations in integer frames, and provides panel color. | Additive hierarchy with stable IDs; calculate cumulative timing from one authoritative clock. |
| `SB/help/storyboard/classStoryboardManager.html:275-284` | API exposes arbitrary panel metadata access. | Keep review status, notes and user labels separate from artwork and timing. |
| `SB/resources/sb_menus.xml:288-318` | Track locking/synchronization, markers with independent ripple toggle, snapshots, retime panels and transitions. | Define retiming policies before exposing more drag handles: what follows panels, what stays at absolute time, what is locked. |
| `SB/resources/sb_menus.xml:417-448` | Camera copy/paste and start/current/end keys; explicit camera synchronization modes of none, panel and shot. | Panel-relative and shot-relative anchors are more useful than one global ripple switch. Shared Motion camera model should supply Story previews. |
| `SB/resources/sb_menus.xml:452-471` | Clip split, gain, speed/duration and link-clips-to-panel actions. | Audio belongs in the same editorial model as panels, including optional panel anchors and explicit unlinking. |
| `SB/resources/scripts/sboard/TB_SoundReport.js:21-45` | Script traverses multiple audio tracks and clips with filenames, display names and inclusive start/stop frames. | Dialogue/music/effects lanes should share a consistent interval convention, converted at the UI boundary. |
| `SB/resources/sb_menus.xml:474-490` | Named storyboard/panel caption fields, sketches, formatting, layout defaults and text search. | Dialogue, action and production notes should be searchable structured fields, separate from rendered caption artwork. |
| `SB/resources/forms/SBUI_ImportFinalDraftDlg.ui:61-159` | Script import mapping includes combining successive elements, element numbering, character tagging and destination caption fields. | A script-to-board preview should expose mapping and grouping before committing an undoable import. |
| `SB/resources/forms/SBUI_SmartAddPanelDlg.ui:20-43` | Smart Add selects the layers whose content is duplicated and offers missing default layers. | New panel from current should explicitly choose blank, duplicate all or retain selected background/reference layers. |
| `SB/resources/layouts/sboardPro/Pitch Mode:3-21`; `SB/resources/forms/SBV_PitchModeControlPanel.ui:83-452,628-791` | Pitch layout combines thumbnails, panel and stage with playback; UI declares shot/panel navigation, camera autoplay, voice annotation, brush, eraser and layer erase. | Pitch can support guided review and isolated annotations, as well as fullscreen playback. Keep notes out of final renders by default. |
| `SB/resources/sb_menus.xml:330-333`; `SB/resources/sb_prefs.xml:2367-2370` | Change tracking, date search and validation; preference can exclude caption modifications from automatic tracking. | A small review model needs an explicit definition of changed: artwork, timing, dialogue and review notes need independent handling. |
| `SB/resources/scripts/sboard/TB_ExportXML.js:100-124` | Export can scope all, selected or tracked panels. | Review exports can focus on changed panels without duplicating the project. |
| `SB/resources/pdf/pdfprofiles.xml:6,203,400,597,794,991,1188,1385,1582` | Nine print profiles include horizontal/vertical, full page and several overview formats. | Start with a few task-specific presets: pitch, classroom review and production sheet. |
| `SB/resources/pdf/pdfprofiles.xml:51-53,101-114,130-150`; `SB/resources/forms/SBV_PanelPdfOptionsView.ui:98-162,327-547` | Profile declares group page breaks, camera fitting, transitions, revision notes and caption distribution; per-panel options include full page/new page/exclusion, preview and restore from profile. | Print export should be a previewable layout job with sensible defaults and small per-panel overrides. |
| `SB/resources/forms/SBUI_ImportConformationDlg.ui:43-109` | Animatic import declares separate processing of panels, PSD layers, audio, video, markers and captions. | Round-trip editorial interchange requires stable IDs and selective merge, beyond simply importing media. Defer until hierarchy/timing identity is solid. |

## A useful limitation in the shipped example

`SB/resources/scripts/sboard/TB_SetProportionalLengths.js:23-65` obtains selected panel durations, computes a scale factor, rounds each result independently, and groups the changes in one undo operation. This is script-source behavior only; it does not establish how the native **Retime Panels** action works.

Independent rounding cannot guarantee the requested total: three panels of one frame scaled to four total frames each round back to one. A 2Dope proportional retime should preserve an exact integer total, respect a one-frame minimum, distribute remainders deterministically and define how tied remainders are resolved. Selection-wide timing should commit as one history command.

## Shortcuts as workflow evidence

`SB/resources/sb_shortcuts.xml:461-466,513,520-521` declares previous/next panel as A/F, new panel as P and frame trim/extend as minus/plus. These are shipped defaults, not verified active mappings. The useful product lesson is to make repeated panel creation, navigation and timing adjustment direct and discoverable; adopting the exact keys could conflict with 2Dope drawing tools.

## Coverage limits

- Menu conditions include edition, feature and compatibility flags. Presence in XML does not establish that an action is enabled in the installed license.
- The `resources/scripts/` root contains legacy Harmony examples as well as Storyboard-specific scripts. Findings above rely on the `sboard/` subtree; Harmony-oriented layout scripts were excluded.
- The local scripting documentation describes public interfaces, not private persistence format or native algorithm implementation.
- No native decompilation, live undo/redo, audio synchronization, export output or physical tablet interaction was validated in this pass.
