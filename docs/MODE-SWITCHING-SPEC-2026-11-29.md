# Mode switching: the contract

2026-11-29 · What changing mode should do in 2Dope, in order. Built from the mode-switching study
kept outside this repository with the research notes; corrected the same day against the fit check
recorded in `HANDOFF.md` (Effects is a floating card, Inspector/Parallax are columns that resize the
stage, Draw/Animate/Timing share one view, `1`–`4` are holds and Alt+←/→ moves frames, `setWorkspace`
is called by more than the mode row, there is no animation-assist state).

Read with [DRAW-ENTRY-MOTION-2026-11-29.md](DRAW-ENTRY-MOTION-2026-11-29.md) (what moves and when)
and [UI-EXPERIENCE-REVIEW-2026-11-29.md](archive/UI-EXPERIENCE-REVIEW-2026-11-29.md) (layout).

## Why this exists

Changing mode is the app's most frequent "where did my tools go?" moment. Today it is a page swap:
`App.setWorkspace` settles edits, then `main.ts` swaps `body.ws-*` and each module updates; the bar,
panels, strip and canvas cut instantly, and one saved viewport is shared by every mode.

## Today, precisely

- `App.setWorkspace` (`src/app.ts:316`) commits a gradient edit and settles a transform, an
  adjustment and point editing, one undo step each; clears the painting frame, lasso draft,
  anchor/path editing, parallax compare and gestures; pauses playback; ends any gesture.
- It saves the canvas viewport **only when entering Motion** (`paintingView`, one slot keyed by
  project and comp) and restores it when coming back, otherwise calls `fit()`. Story → Motion →
  Draw therefore restores the story viewport into Draw.
- Draw, Animate and Timing share one view and one tool; Motion has its own framing. A "record per
  mode" would make the three drawing modes diverge where they are deliberately one.
- `main.ts` `applyWorkspace` swaps `body.ws-*`, the mode buttons' `aria-pressed` and the visible tool
  groups; many modules chain onto `onWorkspaceChange`. `setWorkspace` is also called by the asset
  shelf, Share, the Inspector, symbols and the flipbook.
- `core/modes.ts` is the single mode list; `ui/modebar.ts` renders it in the top bar, the menu and
  the bubbles. Auto-hide treats "another workspace" as busy.
- Nothing announces the mode; no switch is animated; no generation counter guards late work.

## The contract

**R1 — One slot, morphed.** Opening a mode swaps its controls inside one bar container, animating
`opacity` and a 4 px `translateY` (160 ms). Never rebuild the bar per mode. Undo/Redo, Menu and the
interface-level control stay reachable in every mode; they live in the rail and the menu today, and
must not move into a per-mode bar.

**R2 — The bar owns its geometry.** `--bar-h` and `--dock-top` come from the measured bar height and
are re-solved by a resize observer, so a shorter or taller bar does not move the canvas by accident.

**R3 — Finish before leaving, and say so — on a user switch.** One `finishModes(): boolean` settles
gradient, transform, adjustment, point edit, effects edit and caption/text editing. It does **not**
look for animation assist: `assist` is the drawing-guide setting, not a mode. If it returns false,
stay in the old mode and explain. On success show one notice — "Switched to Motion" with an **Undo**
action for the edit the switch just committed. A switch can register several undo steps; the notice
offers the newest one, and Undo still works after it expires.
`setWorkspace(w, { user })`: notices, the announcement and the focus move happen only when `user` is
true, so a programmatic switch from Share, the asset shelf, the Inspector, a symbol or the flipbook
does not announce itself or steal focus.

**R4 — Panels move; the canvas does not change size under them.** Two different panels, two rules:

- **Effects** is a floating card (a bottom sheet on small screens). It fades and rises 8 px where it
  sits (160 ms). It never changes the stage size and the artwork is **never dimmed** — the card is
  opened to judge the picture.
- **Inspector and Parallax** are 300 px columns that resize the stage through a `ResizeObserver`.
  They slide in and out with `transform: translateX` (160 ms) *over* the canvas; the stage's size
  changes once, at the end of the slide, not every frame. Their width is never tweened.

There is no `--stage-dim`. If chrome needs separation, dim the chrome, never the artwork.

**R5 — Two view records, in memory.** Replace the single `paintingView` with two framing records:
the shared drawing view (Draw, Animate, Timing) and the Motion/comp view.

```ts
{ projectIdentity, comp, view: {x, y, zoom, rot, flipped}, fitSig }
```

`Project` has no id and comp ids repeat across projects, so this stays an `App` field: it is
discarded when the project or comp changes and it is **not** written to `localStorage`. Restore when
the comp matches; otherwise fit to the destination (drawing → the page, Motion → the comp). This
fixes Story → Motion → Draw restoring the story viewport into Draw, and keeps Draw → Timing → Draw
at its zoom. Tool, plane and open panel stay shared across the three drawing modes as they are
today.

**R6 — Sub-modes in one fixed slot.** One row directly under the mode bar holds the active
sub-mode's chips (Select: Freehand, Rectangle, Ellipse, Automatic, Colour; Transform: Uniform,
Freeform, Distort, Warp; Motion: Layers, Keys). Same position and height in every mode; changing a
sub-mode cross-fades the chips in 100 ms without moving the row.

**R7 — Announce and focus, on a user switch.** A small status chip in the stage corner ("Motion ·
Sky 2 · 3 keys") and an `aria-live="polite"` sentence on a user switch. Focus goes to the mode's
primary target: canvas (Draw, Animate, Timing), layer list (Motion), board list (Story). No new
keyboard shortcuts in this pass: `1`–`4` already set the hold and their handlers ignore Alt, and
Alt+←/→ already moves selected frames. Escape closes a panel or a sub-mode; it does not change mode,
because there is no defined "mode to leave to".

**R8 — One generation counter and a fence.** `modeGeneration++` on every switch; late async work
(panel loads, previews, asset thumbnails) checks it before applying. `gestureEnd(true)` already
fences input; wrap the whole switch in `beginModeChange()` / `endModeChange()` so render and input
see one transaction.

**R9 — Block the impossible, not the inconvenient.** Mode buttons are disabled only while an
export/import modal owns the app or a destructive dialog is open. Playback pauses and then switches.
The mode row always works.

## Timing

| Element | Duration | Note |
|---|---|---|
| Bar group swap | 160 ms | opacity + 4 px translate |
| Inspector/Parallax slide | 160 ms | transform only; the stage resizes once at the end |
| Effects card | 160 ms | fade + 8 px rise; no stage change, no dim |
| View framing tween | 180 ms | only Motion ↔ a drawing mode |
| Strip height | — | one class change; the content fades (no height tween) |
| Tool stagger | 25 ms each | cap 8 |

Under `prefers-reduced-motion: reduce` every duration becomes 0 and the switch is instant.

## Files

| Concern | File |
|---|---|
| Transaction, finish, generation, two view records | `src/app.ts` (`setWorkspace`, `finishModes`, `beginModeChange`) |
| Bar swap | `src/main.ts` (`applyWorkspace`), `src/ui/modebar.ts` |
| Inspector/Parallax slide | `src/ui/inspector.ts`, `src/ui/parallax.ts`, `src/style.css` |
| Effects card | `src/ui/effectspanel.ts`, `src/style.css` |
| Strip height / view | `src/ui/strip.ts`, `src/ui/motion.ts`, `src/ui/board.ts`, `src/app.ts` |
| Announce and focus | `src/main.ts` (live region, focus targets, `user` flag) |
| Sub-mode slot | `src/ui/bubbles.ts` |
| Motion preference | `src/style.css` tokens |

## Acceptance

1. Draw → Motion → Draw restores its viewport and does not `fit()` on return.
2. Story → Motion → Draw restores **Draw's** viewport (today it restores Story's).
3. A user switch during playback pauses, then switches, with exactly one notice.
4. A programmatic switch (Share, asset shelf, Inspector, symbol, flipbook) announces nothing and
   moves no focus.
5. Two switches within 300 ms end in the second mode; no panel from the first opens late.
6. Inspector/Parallax slide without the canvas resizing during the slide; the artwork is never
   dimmed; Effects opens and closes without changing the stage size.
7. With reduced motion on, every step is instant and nothing is lost.
8. A screen reader announces a user switch; focus lands on the layer list in Motion and the canvas in
   Draw; Escape closes the panel and leaves focus on the canvas.
9. `npm test` and `npm run build` pass; new `tests/modeswitch.html` covers 1–7 in a real browser.

## Limits

Nothing here was measured on a device. The two view records are in memory only, so a reload starts
fresh (that is deliberate: no project id). Durations are proposals to tune at 390×844, 834×1194 and
1194×834.
