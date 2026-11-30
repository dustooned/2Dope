# UI and toggles: the next pass (brief for Claude)

2026-11-29 · Written for the next implementation session. Researched against the shipped Procreate
Dreams 2.0.4 and Procreate 5.4.8 packages and the local EffectCraft source; those notes are the
evidence, this file is the plan.

Read first: [AGENTS.md](../AGENTS.md), the current section of [HANDOFF.md](../HANDOFF.md),
[ARCHITECTURE.md](../ARCHITECTURE.md), the
[UI experience review](UI-EXPERIENCE-REVIEW-2026-11-29.md) (layout and hierarchy: canvas floor,
accent roles, navigation dedupe — do P0-1…P0-3 before Phase 1 here), and the three notes this
draws on:

- [Procreate Dreams 2.0.4](../docs/research/procreate-dreams-2.0.4/README.md) — five named modes,
  one bar per job, popover commands, toggle vocabulary.
- [Procreate 5.4.8](../docs/research/procreate-5.4.8/README.md) — one switch component, state
  sentences, a Gestures page that is the manual, per-tool bars, assist states on the layer card.
- [EffectCraft UI patterns](../docs/research/effectcraft-ui-patterns/README.md) — preferences as a
  live-checked schema, a paged settings dialog, Essential Graphics, an id on every control.

## The goal, in one sentence

Make 2Dope feel like a purpose-built classroom app without losing a single tool: **one obvious
mode switcher, a bar that belongs to the current mode, preferences you can find, and switches that
say what they did.**

The references all get there the same way. Dreams 2.0.4 gives each of its five modes a button, a
key command and its own toolbar, and turns commands into small named popovers. Procreate has a
single `ProToggle` row used for every boolean, a settings pane that is mostly "switch + delay", and
a Gestures screen whose rows are the manual. EffectCraft builds its whole Preferences dialog from a
declared schema and puts an automation id on every control.

## Scope and guardrails

**In scope:** the shell (`index.html`), the mode switcher, top-bar grouping, the settings dialog,
switch controls, auto-hide, and "Show me" targeting.

**Out of scope (do not touch):** the project/file formats (`io/schema.ts`, `SCHEMA` 17), comp
timing and keyframes, brush algorithms, residency/memory, export pipelines, Lite limits, or any
new dependency. No framework. No renaming of existing `localStorage` keys or student-profile shape.

**Preserve, explicitly:** every existing control stays reachable somewhere — the top bar's seven
tool buttons, the Ink/Colour planes, the part eyes, Ripple, Panel, Quick, Share, Hide, the full menu
grid (Help/Project/View/Drawing/Interface/Device), every App-settings section, and Ask's current
results. The test is: a student who knew yesterday's 2Dope can still do everything today, and gets
told where it moved.

**House rules:** one Undo step per edit (this work changes no document state), device preferences
stay in `localStorage` outside History, 44 px targets, keyboard focus returns to the canvas, and
`manualtext.ts` + `UPDATES` are updated in the same change.

## Where 2Dope is today

| Surface | File | What exists |
|---|---|---|
| Shell | `index.html` | One dense top bar: Projects, `.seg.ws` (5 workspaces), project name, Layers, planes, part eyes, 7 tools, colour, Ripple/Panel/Quick/Share/Hide. Menu = 6 sections, ~30 buttons, plus device mode |
| Mode row (simple level) | `src/ui/bubbles.ts` (`this.modes`, `.bub-modes`) | The same five workspaces, icon buttons, scrolls to the active one |
| Mode classes | `src/main.ts` | `body.ws-board|ws-draw|ws-animate|ws-time|ws-motion`, `bar-collapsed`, `tools-folded`, `timeline-folded` |
| Per-mode tools | `core/workspacelayout.ts`, `ui/paintingworkspace.ts` | Per-mode order/pinning/dock/labels, validated, edited in App settings |
| Commands | `ui/commands.ts`, `core/commandprefs.ts`, `ui/customize.ts` | Stable ids, contexts, order, `face` state labels, hidden set, Customize ticks |
| Settings | `ui/settings.ts` | One long modal: Profiles, Workspace layout, Visible tools/controls, Hidden controls, Drawing options, QuickMenu, Gestures, Pen, Gesture controls; Apply/Cancel |
| Gestures | `core/gestures.ts`, `ui/gesturecontrols.ts` | One declarative gesture list with generated sentences; three global taps can be switched off |
| Notices | `app.onNotice(message, action?)` + `#toasts` | Toast with an optional action |
| Hide interface | `app.toggleUI()` → `body.ui-hidden` | Manual only (Shift+Tab, four-finger tap) |
| Ask | `ui/ask.ts` | Word search over effects/tools/commands/gestures/manual; "Show me" opens the panel |

Known duplication and gaps this brief addresses: **two switchers for one set of modes**; **one
always-on toolbar regardless of mode**; **a menu grid instead of named popovers**; **checkboxes
where a switch row belongs**; **no auto-hide while drawing**; **no way to point at a control**.

## Phase 1 — One mode switcher, and a bar per mode

*Evidence: Dreams `BottomToolbar/Modes/{Compose,Drawing,Edit,Keyframe,Perform}` and
`TopToolbar/UpperToolbarButtons/*`; the "one toolbar per job" conclusion in the Dreams note.*

1. **One definition.** Add the five modes' `id`, `label`, one-line `help`, and icon name to
   `core/workspace.ts` (or a small `core/modes.ts` that `workspace.ts` re-exports), and make
   `ui/bubbles.ts` and `index.html` read from it. No second hard-coded list.
2. **One renderer.** New `src/ui/modebar.ts` exporting `renderModeBar(app, { compact })` that
   emits the five buttons (plus Share where it belongs today) with `aria-pressed`, an
   `aria-describedby` help line, 44 px targets, and `app.setWorkspace` on click. Mount it in place
   of `.seg.ws` in the top bar and in place of the duplicated list in `Bubbles`, so the two stay
   in step by construction. Keep the existing `data-ws` attributes so fixtures and
   `workspacelayout` keep working.
3. **Group the top bar by mode.** Add `data-modes="draw animate"` (etc.) to the top-bar groups in
   `index.html`. In `main.ts`'s existing workspace update, hide non-matching groups with a class
   (`mode-hidden`) rather than removing them from the DOM, so focus order and fixtures are stable.
   Keep Menu, projects, project name, Layers and Share visible everywhere; move the drawing groups
   (planes, part eyes, tools, colour, ripple) to Draw/Animate only; show Story/Motion-specific
   controls for those modes.
4. **Do not add digit shortcuts.** `1`–`5` are already taken in Draw (`Digit1` = 100%). If a
   keyboard route is wanted, use the existing menu and Ask, or Alt+digit, decided separately.

**Acceptance**

- At 1194×834 and 834×1194, switching modes shows only that mode's groups; the drawing groups are
  absent in Story and Motion.
- Every workspace, tool, panel and menu entry still reachable; `toolbars`, `workspacelayout` and
  `paintingworkflow` fixtures behave as before (or their expectations are updated in the same
  commit, with a note).
- `npm test` and `npm run build` pass.

**Risk:** hiding a control a student needs. Mitigation: nothing is deleted, the menu keeps every
command, and Ask can still find them; call this out in `UPDATES`.

## Phase 2 — A real switch, and state sentences

*Evidence: Procreate `ProToggle`, `switchesStack`/`switchLabel`, and the `… on/off` state strings.*

1. **New `src/ui/controls.ts`** with `switchRow({ id, label, help, checked, onChange })` returning a
   `<label class="switch-row">` containing a `role="switch"` button (`aria-checked`), the label, an
   optional one-line help, and a 44 px hit area. Space/Enter toggles; the change is announced.
2. **Replace behaviour checkboxes** in `ui/settings.ts` with `switchRow`: Ink & Paint, QuickShape,
   Finger paints, Hold ruler to set range, Show QuickMenu button. Leave the *tool visibility list*
   as checkboxes — it is a multi-select list, not a switch.
3. **Say what changed.** Where a toggle has a sentence (Ripple, Finger paints, Onion skin,
   Snapping/Magnetics, Hide interface, auto-hide), call `app.onNotice(...)` with the reference
   wording style: `Finger paints on`, `Ripple on`, `Auto-hide after 2 s`. One sentence, present
   tense, no "Oops".
4. Keep `aria-pressed` on the existing `aria-pressed` buttons that are not switches (tabs, mode
   buttons, tool picks); `role="switch"` is only for on/off state.

**Acceptance**

- A switch can be operated by keyboard and is announced with both label and state.
- No preference changed without Apply in Settings (draft behaviour preserved).
- A new `tests/switches.html` fixture proves role, target size, keyboard, toast text.

## Phase 3 — Preferences you can find

*Evidence: EffectCraft's page-list dialog with Prev/Next and per-page reset; Procreate's short,
grouped Prefs.*

1. **Split, don't rewrite.** Keep `AppSettingsUI` as the single owner of the draft and Apply, but
   turn its body into **pages** with a left page list: **Profiles · Interface · Tools & controls ·
   Drawing · QuickMenu · Gestures · Pen · Workspaces**. Reuse the existing section builders
   (`workspaceSettings`, `penSettingsSection`, the tool/control grid, the QuickMenu slots) — only
   the navigation and layout change.
2. **Keep the model.** The same `StudentSetup` draft, the same `readDraft`/`fillSetup`/apply path,
   the same keys (`2dope.student.profiles`, `2dope.student.ui`, `2dope.quickmenu`, …). Profiles
   must round-trip exactly.
3. **Add per-page "Restore defaults"** for QuickMenu, Drawing and Gestures (EffectCraft's
   `prefs.reset(page)`), scoped to that page and still inside the draft until Apply.
4. **Anchor each row with an id** (`data-pref="drawing.inkPaint"`, `settings.gesture.rangeHold`) so
   the manual and Ask can point at it in Phase 5. Do not change visible text ids.
5. **Interface page gets the new switch**: Auto-hide interface (Phase 4) plus the existing
   interface level (Focus/Simple/Full).

**Acceptance**

- Every setting currently in the modal is reachable in at most two taps from opening Settings.
- Cancel restores; Apply is all-or-nothing; failed storage keeps the draft (existing behaviour).
- `inspector`/`toolbars` fixtures unaffected; new `tests/settings-pages.html` covers navigation,
  per-page reset and profile round-trip.

**Size:** the largest phase. If time-boxed, do pages for **Profiles, Interface, Drawing, QuickMenu**
first and leave the rest on one "More" page rather than shipping a half-navigable dialog.

## Phase 4 — Auto-hide the interface while drawing

*Evidence: Procreate "Auto-hide Interface … after a certain delay", with `Automatic`; Dreams "Show
while painting / while hovering" and the fullscreen HUD.*

1. **Pure model first:** `core/autohide.ts` — `autoHideState({ mode, delayMs, penDown, lastInputAt,
   now, manuallyHidden })` returning `{ hidden }`, with unit tests for Off / After a pause / While
   the pen is down, and for "the first touch only reveals".
2. **Independent of manual hide.** Use `body.ui-auto-hidden` and `app.autoHidden`; never touch
   `app.uiHidden` / `body.ui-hidden`. Escaping auto-hide must not undo a manual hide.
3. **Reveal rules:** pen or pointer down while auto-hidden reveals chrome and *does not paint*;
   a second down paints. Any toolbar interaction resets the timer. Playback never auto-hides.
4. **Preference:** Settings → Interface: switch + `Off / After 1 s / 2 s / 3 s / While the pen is
   down`, stored device-only (a new `2dope.interface.autohide` key, validated on read, default off).
5. Respect `prefers-reduced-motion` for the fade and keep the existing `bar-collapsed` behaviour.

**Acceptance**

- `tests/autohide.html`: after the delay the top bar and strip are hidden but the canvas keeps
  painting; the first tap reveals without a stroke; Escape reveals; manual hide still works; the
  preference survives a reload and is off by default.
- No document change, no schema change, no History entry.

## Phase 5 — "Show me" points at the control

*Evidence: EffectCraft `app.auto.add(id, rect, label)` on every control.*

Today, Ask's "Show me" already *acts* for two kinds: an effect opens the Effects panel on the layer
(`app.openEffects`), a tool switches to that tool. Commands, gestures and manual pages only say
where to look. Keep those actions and add a visual target:

1. Add `data-ask="<id>"` to controls whose id the catalogue already knows: effect tiles in
   `ui/effectspanel.ts` (`effect:<type>`), tool buttons in `index.html` (`tool:<id>`), mode buttons
   from `ui/modebar.ts` (`workspace:<id>`), and the new settings rows (`pref:<key>`; reuse the
   `data-pref` from Phase 3 and let one attribute serve both).
2. In `ui/ask.ts`, after the existing action runs, look for a matching `[data-ask]` (opening
   Settings on the right page for a `pref:` id, consulting the last page the dialog was on):
   scroll it into view, focus it, and flash a highlight class for ~1.2 s.
3. For commands with a visible control (Undo, Redo, Ripple, Onion skin, Snapping), the same
   `data-ask` mapping lets "Show me" flash the button instead of only naming the menu. Nothing
   is *activated* by a search: highlight and focus only, per the existing Ask rule.

**Acceptance**

- "undo", "ripple", "quick shape", "auto-hide" each land on the right control, with the owning
  panel or Settings page open, and highlight it without pressing it.
- Searching still never changes the document; existing Ask tests and the No-network rule hold.
- Keyboard focus ends on the highlighted control; Escape returns to the canvas.

## Phase 6 (later, not this pass) — a curated Quick controls panel

The EffectCraft Essential Graphics idea, scaled down: one panel listing up to ~8 controls the
teacher picks for the shot (an effect's Amount, a layer's Opacity, a keyframe's easing), each a
labelled slider/switch driven through existing commands, saved device-side per comp. Do not start
it until Phases 1–3 are in and reviewed; it is a feature, not a polish pass.

## What "done" looks like

- One mode switcher rendered from one list; a bar that changes with the mode.
- One switch component; state sentences where a toggle already has a meaning.
- A paged Settings dialog that opens on the last page, with per-page reset and unchanged storage.
- Auto-hide that is off by default and never fights manual hide.
- Ask pointing at real controls.
- `npm test`, `npm run build`, the new fixtures and the related existing fixtures green; a short
  HANDOFF entry naming what changed and what was not checked (real iPad, touch feel, light theme).

## Reporting back

Follow the house handoff style: what changed per file, actual commands and results, fixture counts,
what was *not* checked, and any choice made without asking. Do not push `main` — that deploys.

## Open questions for the user

1. **Mode names.** Keep 2Dope's Story / Draw / Animate / Timing / Motion, or align with Dreams'
   Compose / Drawing / Edit / Keyframe / Perform? (Recommendation: keep ours — the words are
   already student-friendly — but add one-line subtitles.)
2. **Share placement.** Story's Share already moves into the Story header; should Share stay in
   the mode bar for every mode or move next to Projects?
3. **Auto-hide default.** Off for existing users (recommended) or on with a 2 s delay for new
   projects only?
