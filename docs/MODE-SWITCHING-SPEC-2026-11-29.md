# Mode switching: the contract

2026-11-29 · What changing mode should do in 2Dope, in order. Built from the mode-switching study
kept outside this repository with the research notes (shipped-package evidence, class and method
names, and the reasoning live there). This file is the implementation contract: no other-app names,
no evidence tables, just the rules, the files and the checks.

Read with [UI-EXPERIENCE-REVIEW-2026-11-29.md](UI-EXPERIENCE-REVIEW-2026-11-29.md) (layout and
hierarchy) and the mode row's current code (`core/modes.ts`, `ui/modebar.ts`).

## Why this exists

Changing mode is the app's most frequent "where did my tools go?" moment. Today it is a page swap:
`App.setWorkspace` settles edits, then `main.ts` swaps `body.ws-*` and each module updates; the bar,
panels, strip and canvas cut instantly, and one saved viewport is shared by every mode. The contract
below turns the same event into a short, ordered transaction.

## Today, precisely

- `App.setWorkspace` (`src/app.ts:316`) commits a gradient edit and settles a transform, an
  adjustment and point editing, one undo step each; clears the painting frame, lasso draft,
  anchor/path editing, parallax compare and gestures; pauses playback; ends any gesture.
- It saves the canvas viewport **only when entering Motion** (`paintingView`, one slot keyed by
  project and comp) and restores it when coming back, otherwise calls `fit()`. Story → Motion →
  Draw therefore restores the story viewport into Draw.
- `main.ts` `applyWorkspace` swaps `body.ws-*`, the mode buttons' `aria-pressed` and the visible tool
  groups; many modules chain onto `onWorkspaceChange`.
- `core/modes.ts` is the single mode list (label, help, short, icon); `ui/modebar.ts` renders it in
  the top bar, the menu and the bubbles.
- Auto-hide treats "another workspace" as busy, so switching reveals the chrome.
- Nothing announces the mode; no switch is animated; no generation counter guards late work.

## The contract

**R1 — One slot, morphed.** Opening a mode swaps its controls inside one bar container. Animate
`opacity` plus a 4 px `translateY` (160 ms). Never rebuild the bar per mode. Undo/Redo, Menu and the
interface-level control stay reachable in every mode; they live in the rail and the menu today, and
must not move into a per-mode bar.

**R2 — The bar owns its geometry.** `--bar-h` and `--dock-top` come from the measured bar height and
are re-solved by a resize observer. A mode whose controls are shorter or taller must not move the
canvas by rebuilding layout from scratch.

**R3 — Finish before leaving, and say so.** One `finishModes(): boolean` settles gradient, transform,
adjustment, point edit, effects edit, caption/text editing and animation-assist state. If it returns
false, stay in the old mode and explain in a notice. On success, show one toast — "Switched to
Motion" with an **Undo** action that runs the same Undo the edit registered. Never a silent commit.

**R4 — Panels move by an extent; the stage steps back.** `--panel-extent` is measured from the panel
and `--stage-dim` is 0.92. Opening Effects, Inspector or Parallax animates the panel by that width
and dims the canvas (120 ms); the canvas inset reads the same variable. Closing reverses both.

**R5 — One record per mode, not one shared slot.** Replace `paintingView` with a validated record:

```ts
{ project, comp, mode, view: {x, y, zoom, rot, flipped}, fitSig, tool, plane, panel, scroll }
```

Restore when project and comp match; otherwise fit to that mode's target — Draw → the page,
Animate/Clips → frame plus strip, Motion → the comp, Story → the board. This fixes the
Story → Motion → Draw leak and makes Draw → Timing → Draw keep its zoom.

**R6 — Sub-modes in one fixed slot.** One row directly under the mode bar holds the active
sub-mode's chips (Select: Freehand, Rectangle, Ellipse, Automatic, Colour; Transform: Uniform,
Freeform, Distort, Warp; Motion: Layers, Keys). Same position and height in every mode; changing a
sub-mode cross-fades the chips in 100 ms without moving the row.

**R7 — Announce and focus.** A small status chip in the stage corner ("Motion · Sky 2 · 3 keys") and
an `aria-live="polite"` sentence on change. Focus goes to the mode's primary target: canvas (Draw,
Animate), layer list (Motion), board list (Story). Keyboard: Alt+1…5 for the five modes, Alt+←/→ to
cycle, Escape leaves a sub-mode first and the mode second. (`1`–`5` stay zoom.)

**R8 — One generation counter and a fence.** `modeGeneration++` on every switch; late async work
(panel loads, previews, asset thumbnails) checks it before applying. `gestureEnd(true)` already
fences input; wrap the whole switch in `beginModeChange()` / `endModeChange()` so render and input
see one transaction.

**R9 — Block the impossible, not the inconvenient.** Mode buttons are disabled only while an
export/import modal owns the app or a destructive dialog is open. Playback pauses and then switches.
A student is never trapped: Escape and the mode row always work.

## Timing

| Element | Duration | Easing |
|---|---|---|
| Bar group swap | 160 ms | ease-out |
| Panel in/out + stage dim | 120 ms | ease-out |
| Strip height / zoom re-frame | 180 ms | ease-in-out |
| Header icon stagger | 40 ms per icon, max 5 | linear |

Under `prefers-reduced-motion: reduce` every value becomes 0 and the switch is instant. The sheet
already honours reduced motion in eight places; the new tokens must too.

## Files

| Concern | File |
|---|---|
| Transaction, finish, generation | `src/app.ts` (`setWorkspace`, new `finishModes`, `beginModeChange`) |
| Per-mode record | new `src/core/modestate.ts` (validated, read like other device preferences) |
| Bar swap | `src/main.ts` (`applyWorkspace`), `src/ui/modebar.ts` |
| Panels and dim | `src/ui/inspector.ts`, `effectspanel.ts`, `parallax.ts`, `src/style.css` |
| Strip re-frame | `src/ui/strip.ts`, `motion.ts`, `board.ts` |
| Announce and focus | `src/main.ts` (live region, focus targets) |
| Sub-mode slot | `src/ui/bubbles.ts` |
| Motion preference | `src/style.css` tokens |

## Acceptance

1. Draw → Motion → Draw restores viewport, tool, plane and panel state with no `fit()` jump.
2. Story → Motion → Draw restores **Draw's** viewport (today it restores Story's).
3. A switch during playback pauses, then switches, with exactly one notice.
4. Two switches within 300 ms end in the second mode; no panel from the first opens late.
5. Opening Effects animates the panel by its real width and dims the canvas; closing restores both.
6. With reduced motion on, all four transitions are instant and nothing is lost.
7. A screen reader announces the mode; focus lands on the layer list in Motion and the canvas in
   Draw; Escape returns to the canvas.
8. `npm test` and `npm run build` pass; new `tests/modeswitch.html` covers 1–6 in a real browser.

## Limits

Nothing here was measured against a device. Timings and the dim value are proposals to tune by eye
at 390×844, 834×1194 and 1194×834. The record in R5 is device-only: it must not enter the project
file, History or a student profile, and switching project or comp must discard it rather than
restore across projects.
