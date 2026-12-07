# Accessibility audit — 2026-12-06

Target: WCAG 2.1 AA (the ADA Title II rule for public colleges), plus WCAG 2.2 target size.
Method: axe-core 4.14.1 in headless Chrome over the first-run dialog, all five workspaces
(Story/board, Draw, Animate, Timing, Motion), the main menu and the manual, at 1440×900.
Custom checks: keyboard Tab walk, text sizes, target sizes, 320px reflow, 200% zoom,
forced-colors and prefers-contrast. Script: `.rea-work/a11y-audit.mjs` (ignored); raw
results and screenshots: `.rea-work/a11y-audit/`. axe-core was installed in a temp folder,
not added to `package.json`.
Part 2 (same day): `.rea-work/a11y-audit2.mjs`, which reruns the Tab walk with the app's Tab
shortcut bypassed (simulating a fix) and reads Chrome's accessibility tree. Share, Settings
and flash risk were checked by hand in the in-app browser and in `core/effects.ts`.

## Blocking (fix first)

1. **Tab key is taken over (2.1.1 Keyboard, 2.4.3 Focus order, 2.1.4).** `app.ts` keydown
   (`case 'Tab'`, about line 7856) calls `preventDefault()` and opens Quick Animate; Shift+Tab
   hides the interface. The guard (about line 7584) exempts only text fields, dialogs and
   `[data-own-keys]`, so Tab is blocked even when a toolbar button has focus. Checked: the
   Tab walk never left `<body>`, and a Tab keydown on the focused Menu button was cancelled.
   A keyboard-only or screen-reader student cannot move between controls outside dialogs.
   Suggested fix: let Tab move focus normally whenever focus is on a control. Keep Quick
   Animate on Tab only when the canvas has focus, or move it to another key, with a setting.
2. **Pinch-zoom is disabled (1.4.4 Resize text).** The viewport meta has `maximum-scale=1,
   user-scalable=no`. axe flags it on every screen. Pinch is used for the canvas, so the
   app needs its own UI-scale setting before that line can go.

## Serious

- **Colour contrast (1.4.3).** White on the pink accent `#ff5a8a` is 2.96:1. This is the
  primary button on the first-run dialog, the empty Story board and the manual. The hint
  text on it is 2.66:1. Pink text on `#2f2f37` is 4.47:1 (needs 4.5). Grey hints
  `#858591` on `#2f2f37` are 3.64:1. `.flip-kind` is 3.87:1. Suggested fix: use dark text
  on the accent, or darken the accent for button backgrounds. axe also left 4–7 contrast
  items per screen for manual review.
- **Visible label not in the accessible name (2.5.3 Label in Name).** Examples: Markers,
  `.flip-eye`, New Motion layer, Motion tools and the key menu. Speech-control users who say
  the visible word won't hit these.
- **Missing ARIA values.** `role=separator`/slider grips have no `aria-valuenow`:
  `#splitter`, `.mleft-grip`, `.flip-handle`. `aria-required-children`: `.board-cards`
  holds buttons directly, and the `#menu` role has section/button children it doesn't allow.
- **Small targets (2.5.8, WCAG 2.2).** Timing: `.rail-fold` 18×20, Hide 36×20, Drawing 54×20,
  Hold 40×22, a 16px onion opacity slider. Motion: Time zoom and Row height sliders are 16px
  tall, and the layer-column grip is 10px wide. Resize bars are 14px tall.

## Moderate / structure

- No `<h1>`, no skip link. One landmark has a duplicate name (`#motion`). Some menu
  content is outside landmarks.
- There are 12 live/status regions (good), but none was tested with a screen reader yet.
- No `forced-colors` or `prefers-contrast` styles; Windows High Contrast was not styled.
  The screenshot is in `.rea-work/a11y-audit/forced-colors-draw.png`.

## Passed or fine

- Text: almost all visible text is 12–13px. Only one 11px label was found (Story "Select").
  Readable, but on the small side for low vision, which supports adding a UI-scale setting.
- 320px reflow and 200% zoom: no page-level overflow. 3 buttons are clipped at the edge;
  see the `reflow-320.png` / `zoom200.png` screenshots.
- The Draw workspace had no axe violations apart from the viewport meta.
- Reduced motion is respected in many places. Onion skin colours can be changed.
  Captions export as SRT/VTT.

## Part 2 results

### Keyboard (with the Tab shortcut bypassed)

- Draw: 36 Tab stops; Motion: 47. Both form a complete loop. Shift+Tab works. Nothing
  focusable is hidden or off-screen. The drawing canvas is reachable (it is the second stop,
  right after Menu). The order is sensible: Menu, canvas, brush controls, mode bar, tools,
  timeline.
- Missing focus ring: the Brush size and Brush opacity sliders (`div[role=slider]`), the
  Motion "Layers and keyframes" region and the "Layer column width" separator (2.4.7).
- So fixing the Tab handler unlocks a mostly working keyboard order. The remaining work is
  focus rings and dialog focus, not a rebuild.
- Not confirmed: whether Enter/Space opens the Menu. The CDP Enter event sent no text, so
  this needs a real key press.

### Dialogs

- **Settings** (Menu → Interface and device → App settings): a real modal `<dialog>` with
  focus moved inside. The only axe failure is the pink primary button's contrast.
- **Share**: `div.share[role=dialog][aria-label=Share]`, but it has no `aria-modal`. Focus stays
  on `<body>` when it opens, and nothing behind it is `inert`, so Tab and screen readers
  reach the hidden Motion controls underneath (2.4.3, 1.3.1). axe found no problems inside
  the panel itself.
- **Ask**: not found from the main screen in this pass; not scanned.
- Settings already has useful motor and access options: an Interface level (Focus, Simple
  or Full), auto-hide off, a configurable QuickMenu, a pressure curve, an ignore-below
  threshold, pen-tilt off and cursor choices. It has **no Display/Accessibility page**: no
  text size, contrast, reduce-motion or keyboard-shortcut options.

### Screen-reader structure (Chrome accessibility tree)

- Every workspace: no interactive element without a name (Draw 41, Animate 49, Timing 69,
  Motion 43, Story 34). Labelling is in good shape.
- The canvas has a name ("Drawing canvas") and is focusable, but has no role or
  description. A screen reader user gets no text alternative to what is drawn, and no
  announcement of the current frame or layer when it gets focus.
- The page title is just "2Dope". It does not change with the workspace or project (2.4.2;
  that's acceptable for a single-page app, but naming the project would help).

### Photosensitive flashing (2.3.1, from code)

- 2Dope makes user content, so it cannot guarantee exports are flash-safe. Some built-in
  effects can produce rapid full-frame change, though:
  - **Retro TV** redraws static every frame (`hold: 1`), at 100% strength by default.
  - **Glitch** changes every 2 frames, which is 12 times a second at 24 fps.
  - **Camera shake** jitters every frame.
  - **Film grain** also changes every frame, but at low contrast.
  - **Threshold** with keyed levels, or alternating black and white drawings, can strobe.
- There is no flash warning in playback or export. Suggested fix: on export (and
  optionally in preview), check luminance change between frames over more than 25% of the
  frame, and warn when it happens more than 3 times a second. Also offer a "reduce
  flashing" preview option that holds animated effects to 4 or more frames.

## Prioritized fix list

1. **Done 2026-12-06 (local), see HANDOFF.** Let Tab move focus whenever focus is on a control. Keep Quick Animate on Tab only when
   the canvas has focus, or make the key configurable. (Unblocks all keyboard use.)
2. **Done 2026-12-06 (local), also Projects; see HANDOFF.** Share: add `aria-modal`, move focus in, make the content behind it `inert`, and return focus
   to the Share button on close. Check other full-screen panels for the same pattern.
3. **Done 2026-12-06 (local), see HANDOFF.** Contrast: change the primary button (dark text on `#ff5a8a`, or a darker accent), the
   `#858591` hints and `.flip-kind`.
4. **Done 2026-12-06 (local), see HANDOFF.** Add a Display page in Settings: UI/text scale (then remove `maximum-scale=1,
   user-scalable=no`), high contrast plus `forced-colors` styles, and an in-app Reduce
   motion switch.
5. **Done 2026-12-06 (local), see HANDOFF.** Focus rings on the two brush sliders and the Motion region/separator. Add
   `aria-valuenow`/`valuetext` to the splitter, `.mleft-grip` and `.flip-handle`. Fix the
   board-cards and `#menu` role structure.
6. **Done 2026-12-06 (local), see HANDOFF.** Label in Name: make aria-labels start with the visible word (Markers, New layer, etc.).
7. **Done 2026-12-06 (local), see HANDOFF.** Make Timing/Motion targets at least 24px (or add spacing): rail fold, Hide, Drawing,
   Hold, the thin sliders and the column grip.
8. **Done 2026-12-06 (local), see HANDOFF.** Flash warning on export and a reduce-flashing preview.
9. **Done 2026-12-06 (local), see HANDOFF.** Canvas: an `aria-describedby` status giving frame, layer and tool, announced on focus.
   Add an `<h1>` (visually hidden is fine) and a skip link to the canvas.
10. **Done 2026-12-06 (local), see HANDOFF.** Paperwork: an Accessibility Statement page with a contact, and an ACR/VPAT built from
    this report.

## Still not covered

- A real screen-reader session (NVDA or Narrator on Windows, VoiceOver on iPad). The
  accessibility tree is only a proxy.
- The Ask panel, export sub-dialogs, brush and effect pickers, and the context menus.
- Touch, iPad and switch access. Physical Enter/Space activation of the Menu.
