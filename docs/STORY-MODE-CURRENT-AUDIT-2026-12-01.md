# Current Story mode source audit — 2026-12-01

Read-only analysis of the current working tree for the Storyboard Pro 24 study. Application source was not changed or executed; tests were not rerun. Concurrent local source edits exist. Line references below describe the inspected tree and may drift. This is a source audit, not evidence of Storyboard Pro behavior or an approved implementation plan.

## Existing capabilities

| Capability | Source |
| --- | --- |
| Grid, Panels, Timeline and Both views; shared canvas and clock | `src/ui/board.ts:89`, `src/ui/board.ts:23` |
| Number-sorted images and PDF pages become panels | `src/app.ts:4943` (`importPanels`) |
| Plain-text/Fountain script to action/dialogue panels, guessed timing, 300-panel limit | `src/core/script.ts:22`, `src/core/script.ts:54` (`parseScript`) |
| Dialogue speakers, weighted automatic subtitle timing, SRT/VTT | `src/core/dialogue.ts:66` (`splitPanel`), `src/core/dialogue.ts:91` (`boardCues`), `src/core/dialogue.ts:132` (`toSrt`) |
| Scene grouping/folding; shot and camera caption stickers | `src/ui/boardgrid.ts:179`, `src/core/scenes.ts:1`, `src/ui/board.ts:581` |
| Timeline panel retiming/reorder, audio waveforms and clip movement | `src/ui/boardtimeline.ts:19`, `src/ui/boardtimeline.ts:210` |
| Fullscreen pitch/playback with swipe and keyboard navigation | `src/ui/present.ts:6` (`StoryPresent`) |
| Board-to-animation handoff on the shared clock | `src/app.ts:5016` (`animateShot`) |
| Letter/A4 storyboard PDF, 2/4/6 panels per page; panel PNG ZIP, CSV and SRT; board/shot picture choice | `src/io/storyboard.ts:27`, `src/io/storyboardexport.ts:69`, `src/io/storyboardexport.ts:159` |

## Expansion seams

1. **Stable identity and hierarchy.** A panel is currently an exposure containing a drawing ID, hold and caption strings (`src/core/timeline.ts:6`). There is no separate panel ID in that interface. Scene/shot labels are parsed from `Sc N · Sh N` text (`src/core/scenes.ts:67`), and New scene renumbers captions (`src/app.ts:4935`). Structured panel/shot/scene metadata would support locked numbering, scene operations, review notes, revisions and reliable interchange. Preserve captions as user-facing text and retain the existing clock.
2. **Distinguish shot from panel.** Renumbering advances Sh per panel (`src/core/scenes.ts:101`), while Animate this shot maps the whole board to animation exposures (`src/app.ts:5036`). A shot owning multiple panels would enable shot-level timing, movement and export.
3. **Animated framing.** Story camera stickers are text tokens (`src/core/scenes.ts:40`, `src/core/scenes.ts:52`). The existing Motion camera model already supplies zoom, position, rotation and camera transforms (`src/core/comp.ts:246`, `src/core/comp.ts:634`, `src/core/comp.ts:652`). A Story framing UI should reuse it, with explicit panel-versus-shot span semantics.
4. **Dialogue and audio precision.** Subtitle lines currently divide panel time by text weight (`src/core/dialogue.ts:66`). Audio links use layer + drawing + occurrence + offset (`src/core/audio.ts:25`), not a stable panel ID. Editable cue ranges and improved sound editing should reuse the shared clock and gain a deliberate identity migration.
5. **Review and delivery.** Production notes are one caption string (`src/core/timeline.ts:8`). Structured status, authored comments and revision identities were not found in the inspected Story model/UI. PDF captions are constrained to the panel cell and can truncate (`src/io/storyboardexport.ts:118`). Useful additions include overflow pages, shot/scene/range export, locked numbers and a portable manifest.

## Existing semantics to decide before expansion

- Duplicate panels invokes the generic drawing duplicate (`src/ui/board.ts:125`, `src/app.ts:5661`). `duplicateBlock` strips dialogue/action/slug/note but retains shot/camera (`src/core/timeline.ts:38`, `src/core/timeline.ts:275`). A full story-panel duplicate and a next-pose operation need distinct policies.
- Ordinary clipboard copying stores only drawing and hold (`src/app.ts:5712`), so it does not transfer full story metadata.
- Scene folding is session-only (`src/ui/boardgrid.ts:31`); workspace view/zoom/dock choices are device preferences, not story document data.

## Panel identity migration: mutation edge cases

Adding `panelId` alone is insufficient. Generic exposure operations currently assume drawings and holds, so identity policies must cover every mutation:

| Operation | Current behavior | Required policy for stable panel IDs |
| --- | --- | --- |
| Reorder | `moveBlock` carries exposure objects intact (`src/core/timeline.ts:283`) | Preserve IDs; distinguish moving a panel from moving its shot/scene. |
| Duplicate | `duplicateBlock` spreads selected exposures after stripping selected captions (`src/core/timeline.ts:272`) | Mint new IDs; do not inherit IDs by object spread. Define which text, review state and audio to copy. |
| Repeat | `repeatCycle` clones complete exposures and reuses drawings (`src/core/timeline.ts:443`) | Mint IDs for each new story panel occurrence, or explicitly classify repeats as exposure timing within one panel. |
| Split hold | App keeps original metadata on left and creates fresh drawing/hold only on right (`src/app.ts:5487`) | Preserve left ID, mint right ID; define dialogue/cue/camera distribution and sound attachment. |
| Replace drawing inside a hold | `exposeAt` splits or replaces drawing and normalizes neighbors (`src/core/timeline.ts:366`) | Replacing artwork must not silently replace panel identity; decide whether an exposure split creates a panel. |
| Merge | `normalize` merges adjacent equal drawing IDs, keeps first metadata and fills empty captions from second (`src/core/timeline.ts:343`) | Prevent merge across distinct story panel IDs, even for shared artwork, or perform explicit metadata/link reconciliation. |
| Insert/import/paste | `insertAt` spreads incoming items (`src/core/timeline.ts:260`); foreign paste reconstructs drawing/length (`src/app.ts:5792`) | Explicit preserve-versus-remint rules; cross-project IDs require remapping, including linked references. |
| Retiming/ripple | `rippleExposures` clones holds, removes zero-length entries; all-removed fallback keeps the last exposure for one frame (`src/core/ripple.ts:40`) | Keep retained IDs; define deletion/tombstones and attachment behavior. The fallback must not resurrect a deleted panel unexpectedly. |
| Roll/trim | `trimStart` transfers duration between neighboring exposures (`src/core/timeline.ts:476`) | Preserve IDs; clamp/reflow panel-relative cues and framing keys by an explicit rule. |

`editPoint` detects net length change using drawing and length, returning null when total duration is unchanged (`src/core/ripple.ts:141`). Therefore reordering same-duration panels does not describe a move to the ripple engine. Stable panel-linked sound can follow identity, but shot-wide camera keys, markers and other absolute-time content need explicit move semantics rather than inferring them from net duration. This is an architectural limitation to investigate, not a newly verified runtime defect.

Current sound links resolve drawing occurrence by scanning exposure order (`src/core/audio.ts:34`). Repeating the same drawing before an existing linked occurrence can change what that occurrence means. A migration should resolve the legacy link against the pre-migration order once, then store a stable ID; retain legacy reading support, and keep migration deterministic across autosave, archive and restore-point loading.

## Implementation constraints and verification

- Reuse the shared project, comp clock and drawing pool. Do not create a separate Story timing engine.
- `App.editTimeline` captures exposures, ripple layers, cel partners, markers, selection and frame, and notifies document changes on do/undo (`src/app.ts:5383`). New metadata and attachments must participate in the same transaction.
- Schema `ExposureFile` is at `src/io/schema.ts:51`; `exposureList` rebuilds a validated object and drops unknown fields (`src/io/schema.ts:466`). New IDs require validation and explicit persistence, not just a TypeScript field. Model/file conversion spreads exposures (`src/io/schema.ts:943`, `src/io/schema.ts:1038`).
- Allocate IDs before committing a command, then retain them across redo; undo must restore identities and attachments exactly. Cover duplicate, repeat, split/merge, delete/undo, cross-project paste and old-file migration.
- Drawing IDs are asset identity. Keep that separate from story panel identity, and preserve cel partner mapping (`src/app.ts:5400`).
- Pin drawings through Residency before pixel access (`src/io/storyboardexport.ts:44`); preserve Line/Fill separation, asset retention for Undo, guide exclusion, Lite limits and touch workflows.
- Browser-test on an isolated origin; never clear the user's project storage. Current checks here are source inspection only.
