# 2Dope: the overall UI experience

2026-11-29 · Review of the built app as a student meets it. Complements
[CLAUDE-UI-TOGGLES-HANDOFF.md](CLAUDE-UI-TOGGLES-HANDOFF.md), which covers modes, switches,
settings and Ask; this note is about the whole surface: what is strong, what fights the student,
and what to fix first.

## What I looked at

- The built app (`beta/dist`, today's build) served on `127.0.0.1` and loaded in headless Chromium
  at 1194×834. Two states captured this session: **first run** (welcome over the Draw workspace)
  and **New project** (after choosing "A blank project").
- Six real captures in `artifacts/`: `painting-layers-tablet` (931×698), `asset-clips` (1745×783),
  `brush-controls-phone` (354×767), `ui-icons-effects` (898×910), `quickmenu-customized`,
  `asset-names-phone`.
- The shell and panels in source: `index.html`, `src/main.ts`, `src/ui/bubbles.ts`,
  `src/ui/settings.ts`, `src/style.css` (rules only), plus the reference notes for Dreams 2.0.4,
  Procreate 5.4.8 and EffectCraft.

The two live captures are not in the repo: this session could not write inside the workspace
(the shell is write-denied). Once that is fixed they should be added to `artifacts/` as
`ui-firstrun-2026-11-29.png` and `ui-newproject-2026-11-29.png`.

**Method limits:** desktop Chromium only, dark theme only, no touch camera, no iPad Safari, no
timing measurements. The historical captures are from 2026-10-22/23 and may predate today's CSS;
treat their layout evidence as indicative, not current pixel truth.

## The verdict in one line

2Dope already looks like a designed product and its *content* is unusually thoughtful; the
experience problem is not taste, it is **priority** — too much of the interface competes with the
canvas, and the same idea is named in more than one way.

## What genuinely works

1. **Onboarding is a product, not a door.** "Welcome to 2Dope" explains the five modes in one line,
   teaches Draw / Gestures / Keyframes / Share in five short rows, offers Simple or Full, then
   three starts ("A blank project", "Sample: Bouncing ball", "Sample: Sliding title"). A student who
   reads nothing still lands on a pink primary card that says what happens next.
2. **The New project dialog is excellent.** Name, Shape (16:9, 21:9, 9:16, 1:1, 4:3, This screen,
   Custom), Quality (720p/1080p/1440p), Speed (12 frame-by-frame, 15 anime, 24 cinema, 25 PAL,
   30 TV, 50 PAL, 60 smooth) with a typed fps box, Length (Open, 1/2/5/10 s, Custom) **and a plain
   sentence under each choice** ("Starts as one blank frame. Keep drawing: the Flipbook adds a page
   after the last one…"), plus a summary line "1920×1080 · 12 fps · open length · about 7.9 MB of
   memory per drawing plane while it is on screen". This is the best screen in the app.
3. **A coherent visual language.** Dark plum ground, one pink accent, pill chips, rounded cards,
   bubble tool rows, switch-shaped toggles in the Layers popover (Alpha Lock, Clipping mask). It is
   more internally consistent than either reference app.
4. **Contextual panels.** Effects is titled "Effects · Drawing" with Simple | Advanced, an inline
   switch per effect, a drag handle, and a grid of + tiles (Line boil, Ripple, Film grain, Texture,
   Retro pixels). Layers shows the shot breadcrumb, the Line/Fill split with its own eyes and
   sliders, and a real instruction line. This is the right idea.
5. **Microcopy with a human voice.** "Swipe a layer right to select more (then group or merge); left
   for quick actions; hold to drag." "Top runs first. Drag ≡ to reorder, swipe left for more."
   "New to 2Dope? The manual explains everything." Few apps write like this.

## What hurts, in order of how much it costs a student

### 1. The canvas loses to the chrome

On a 354×767 phone, four stacked rows (menu/project row, two bubble rows, the Brushes/Line/Fill
row) take about 300 px before the page starts; the page itself renders about 240 px wide.
In the wide Animate/Clips capture the stage is a **~140 px sliver at the top of a 783 px window**,
while the timeline fills the rest. In Motion at 898×910 the page is fine — until the Effects panel
opens over its right third.

The app can already resize (splitter, `--track-h`, per-mode layout), but **nothing enforces a floor
for the canvas**. The student's first question in every mode is "where do I draw?"; the layout
should answer it before anything else.

*Fix direction:* a minimum stage share per mode (Draw ≥ 50%, Animate/Timing ≥ 35%, Motion ≥ 30% of
the window height, panels excluded), auto-collapse the timeline when the floor is hit, and one
visible "focus the canvas" toggle per mode. The existing Focus level is the right mechanism; it is
not applied automatically when space runs out.

### 2. One idea, several names

A student sees "Animate" in the mode row, "Draw" as a tab next to it, "Flipbook | Clips" under the
canvas, "Canvas | Flipbook" in the bottom-left, and "Editor / Fit canvas / Reset layout" to the
right of those. The mode row, the in-mode view and the drawing surface are three different axes
with near-synonyms. Dreams 2.0.4 answers this with five named modes and nothing else at the top
level; Procreate answers it with one wrench.

*Fix direction:* one top-level axis (the five modes), one in-mode segmented control (**Canvas |
Clips** in Animate, **Timeline | X-sheet** in Timing, **Layers | Keys** in Motion), and no third
row of navigation. Kill the duplicate "Canvas | Flipbook" bar at the bottom left; keep Fit and
Reset as small icons in the stage corner.

### 3. Pink is doing four jobs

The accent is the active tool, the primary action (Create, Done, Move from start), the playhead,
every slider fill, every switch, the selected clip, the active mode, and the menu's notification
dot. When everything is pink, the one thing the student should press is not the pinkest thing.

*Fix direction:* three roles, three treatments. **Action** = filled pink (Create, Done, Export).
**State** = tinted outline or dot (active tool, mode, switch). **Data** = neutral (playhead, sliders,
selected clip gets a lighter neutral fill plus a pink edge). This is a CSS-variable change
(`--accent`, `--accent-soft`, `--accent-line`), not a redesign.

### 4. Panels whisper

Layer instructions, breadcrumbs, hints and the New project summary all sit at 11–12 px in grey on
a dark ground. At arm's length on an iPad — the actual classroom device — that is below comfortable
reading. The layers popover in particular packs three levels of small text above the controls.

*Fix direction:* UI text floor of 13 px (hints 12 px at ≥4.5:1), 1.45 line-height, and one
"important" line per panel at 14 px. Enforce with a `--text-xs` token rather than per-rule fonts.

### 5. Rows that end in the middle of a word

The phone capture ends with "Reset la…" and a segmented chip cut off at the right edge; the tablet
capture shows "…et layout"; the project chip reads "Background pain…". The rows do scroll, but
nothing says so.

*Fix direction:* scroll affordance (edge fade or chevron) on every horizontally scrollable row,
`min-width: 0` + `text-overflow` for labels, and never truncate an action's label — shorten to an
icon with a tooltip and a first-use label instead.

### 6. The menu is a wall

The menu is six sections of a four-column grid — around thirty buttons — where "New project",
"Import" and "Export" sit beside "What's new" and "Offline". Dreams 2.0.4 turns the same problem
into named popovers ("Stage nudge", "Content duration", "Horizontal zoom"); Procreate uses one
wrench with a short list.

*Fix direction:* keep a menu, but make the first block three big actions (New project · Open ·
Export), then grouped popovers for the rest (Project, Make, View, Help), each one line of choices.
Everything stays reachable; nothing is added or removed.

### 7. State is silent

Ripple, Onion skin, Auto-key, Alpha Lock and Clipping change the app's behaviour, and most of them
announce nothing. A student toggles Ripple, sees no visible change, and concludes it is broken. The
Layers popover's switch colour is the only feedback.

*Fix direction:* the state sentence from the Procreate pass — one toast per toggle ("Ripple on",
"Onion skin on", "Finger paints on") — plus a persistent one-line status strip in the stage corner
naming the non-default states that are on (Ripple · Onion · Auto-key). Both are `onNotice` calls and
a small component; neither touches the document.

### 8. Empty stages look unfinished

Before a project exists, the stage behind the welcome dialog is blank grey with a floating left
rail; the rail's Size/Opacity sliders have nothing to act on. The first impression is "a tool with
no paper".

*Fix direction:* draw a page-shaped placeholder (a sheet with a soft shadow and "Your page goes
here" once, not nagging) behind the welcome; disable or dim the brush rail until a layer exists.

## Smaller things worth a line each

- The left rail's vertical "Size" / "Opacity" labels are hard to scan; put the number horizontally
  under each slider and the word in the tooltip.
- "Tools" and "Options" chips float over the canvas edge and read like tabs; they are popovers.
  Give them a chevron.
- The unexplained circle at the top right (interface level, ◐) is the single most important
  discovery control in the app and has no label. It deserves a first-run tip and `aria-label`
  "Interface level: Simple / Full".
- The Clips track headers are overlapped by their clip bars (see `artifacts/asset-clips`), and the
  frame thumbnails are ~30×20 — unreadable at a glance.
- The Effects panel hint "Top runs first" is good; the same "what this does to my drawing" sentence
  is missing from most effects.
- The first-run dialog is five two-line tips; three would be read, five are skimmed. Move Gestures
  and Keyframes into a "Try this first" card on the canvas after creation.

## Priority backlog (this is the order I would ship)

| # | Item | Why first | Acceptance |
|---|---|---|---|
| P0-1 | Canvas floor per mode + auto-collapse + "focus canvas" | Every mode's first question | At 354×767, 834×1194, 1194×834: stage ≥ the floor; timeline collapses before the stage drops below it; one tap restores |
| P0-2 | Accent roles (action / state / data) | One afternoon, changes how the whole app reads | No two different roles share the same treatment; primary action unique on every screen |
| P0-3 | Navigation dedupe: one mode row, one in-mode switch | Removes the "where am I?" tax | No screen shows three navigation rows; every mode has exactly one in-mode control |
| P1-4 | Text floor + contrast token pass | Readability on iPad | No UI text below 12 px; hints ≥ 4.5:1; verified at 100% zoom |
| P1-5 | Overflow discipline | Stops the "cut-off word" impression | No clipped action labels; fades/chevrons on all scroll rows; phone audit |
| P1-6 | Menu restructure (3 big + 4 popovers) | Discoverability of New/Open/Export | Every current menu item still present; first block ≤ 3 buttons; keyboard reachable |
| P1-7 | State sentences + on-states strip | Fixes "it does nothing" | Every behaviour toggle announces; strip lists non-defaults; screen reader reads both |
| P2-8 | Stage placeholder + disabled rail before a project | First impression | Placeholder shows once; rail disabled until a layer exists |
| P2-9 | Left rail labels, Tools/Options chevrons, ◐ label | Small, high visibility | Reviewed by eye at 3 sizes |

Items P0-1 to P0-3 are the ones I would not start the toggles work without: they change the same
DOM and CSS, and doing them after Phase 1 of the other brief would mean touching the shell twice.

## How this relates to the implementation brief

[CLAUDE-UI-TOGGLES-HANDOFF](CLAUDE-UI-TOGGLES-HANDOFF.md) is the *controls* pass: mode switcher,
per-mode bars, one switch component, paged settings, auto-hide, Ask targeting. This note is the
*layout and hierarchy* pass. They overlap in three places — the mode bar (P0-3), the state toasts
(P1-7) and the settings text sizes (P1-4) — so the practical order is:

1. P0-1, P0-2, P0-3 (layout, colour roles, navigation) — no new features, CSS + shell only.
2. Then the toggles brief, Phase 1 and 2, on top of the settled shell.
3. Then P1-4…P1-7 alongside the settings rework (they share the same tokens and rows).

## Limits

No real iPad, no touch, no light theme, no performance numbers, no screen-reader run. The
historical captures may not match today's CSS. Nothing was changed; this is a review and a backlog,
not a proof that the fixes are small.
