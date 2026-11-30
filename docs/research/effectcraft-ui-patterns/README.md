# EffectCraft: the settings and control patterns worth copying

2026-11-29 · Source read of the local EffectCraft checkout (`C:\Users\dusto\effectcraft`,
workspace 0.6.0, MIT OR Apache-2.0). Reference only; no code is copied. This note looks at four
things 2Dope does not have yet: a settings *schema*, a settings *dialog shape*, a curated control
panel, and an automation id on every control. Companion:
[Dreams 2.0.4](../procreate-dreams-2.0.4/README.md),
[Procreate 5.4.8](../procreate-5.4.8/README.md), and the
[2Dope handoff](../../CLAUDE-UI-TOGGLES-HANDOFF.md).

## 1. Preferences are data, not hand-built UI

`crates/engine/src/prefs.rs` (module doc, read directly):

- Settings are a **versioned serde model** addressed by **dotted keys**
  (`general.undoLevels`, `autoSave.intervalMinutes`, `labels.3.name`), stored as `prefs.json`,
  `PREFS_VERSION = 2`.
- Loading is forgiving: missing keys take defaults, **unknown keys are kept and written back**, and
  older layouts are migrated.
- The **page schema** (`pages()`) is what the Settings dialog *and* the `prefs.pages` command are
  built from, "so the dialog, `prefs.pages` and the docs agree".
- **Every setting says whether it already changes behaviour** (`live`). Settings that do not yet are
  still shown and are listed in `docs/preferences.md`; *a test keeps that list in step with the
  schema*.

Pages are declared with a small macro, one struct per page (`General`, `Startup`, `ProjectPrefs`,
`AutoSave`, `CompositionPrefs`, …). A `General` row set, for example: language, undo levels, path
point size, show tool tips, create layers at comp start, switches affect nested comps, default
spatial interpolation, preserve constant vertex count, synchronise time of related items, recent
items.

Why this matters for 2Dope: `ui/settings.ts` builds the same preferences by hand, with ad-hoc
`<details>` sections and checkboxes, so the settings, their help text, the manual and any
"show me where that is" feature can drift independently. A single validated list would let the
dialog, the manual (`ui/manualtext.ts`) and Ask's "Show me" target the same ids.

## 2. The Settings dialog shape

`crates/ui-egui/src/panels/settings.rs`:

- **Page list on the left**, page body on the right, and `OK / Cancel / Previous / Next`.
- Edits are drafted and applied on OK; Cancel restores.
- Automation ids: `settings.page.<id>` and `settings.<key>` (e.g. `settings.general.undoLevels`).
- A reset exists per page (`prefs.reset` with a `page` argument).
- When a setting cannot apply (host has no device list), the page says so inline instead of
  failing silently.

That is a five-line description of a screen 2Dope does not have: page navigation, per-page reset,
drafted edits, and a stable id per row.

## 3. Essential Graphics: a panel of only the controls that matter

`crates/ui-egui/src/panels/essential.rs` (module doc, read directly) is a curated control panel for
a composition:

- A property is **dragged in** from the timeline (or added from a menu) and appears as a typed
  control: **text, colour, slider, checkbox, point, angle, dropdown**.
- Controls can be renamed (double-click), reordered (▲▼), removed (✕), and grouped/commented.
- **Mirrors and links**: adding the same property twice gives a second control driving the same
  value; a control can link to a selected timeline property and then drive both.
- A precomp instance's exposed values can be overridden, reverted, or pushed to the comp.
- **Export template…** writes a shareable `.ectemplate`.
- Every control runs an engine `essential.*` / `prop.set` command and registers an automation id
  (`essential.control.<id>.value`).

The idea to take: **a short, teacher-curated list of the six controls that matter for this shot**,
sitting in one panel, with the full property list still available elsewhere. That is a direct
answer to "make it easier for students without removing tools".

## 4. Every control registers an automation id

In `crates/ui-egui/src/header.rs` and across the panels, each interactive rectangle is registered:

```rust
app.auto.add("header.home", home, "Home");
app.auto.add(&format!("tools.{cur:?}"), r, cur.label());
app.auto.add(&format!("settings.page.{}", p.id), r, p.title);
```

The same file shows the toolbar's other student-relevant choice: **tool slots with a hold-for-flyout**
(0.35 s) for tools that have variants, a small corner triangle as the affordance, and reassignable
slots (`app.ui.slot_tools`). The header is: brand → Home → tool slots → separator → tool options →
snapping → workspaces → community.

An automation id per control is the missing half of 2Dope's Ask feature: the catalogue can already
find a tool or effect by word, but "Show me" can only open a panel. With ids on the real controls,
"Show me" can highlight the exact button, and a screen-reader/help layer can name it.

## 5. Widget kit and docks

- `widgets::checkbox(ui, rect, on, &tokens, id)` and `panel_kit::checkbox(app, ui, at, auto_id,
  text, on)` are the two switch renderers: a custom-drawn box with an id and a label, not a native
  widget, so hit-target and focus behaviour stay consistent across panels.
- `dock.rs` has ~30 `PanelKind`s (Project, EffectControls, Composition, Layer, Timeline, Info,
  Audio, Preview, EffectsPresets, Properties, Character, Paragraph, Align, Tracker, Wiggler,
  Smoother, MotionSketch, Paint, Brushes, RenderQueue, Flowchart, History, Markers, …, EssentialGraphics,
  LumetriScopes, Footage, MediaBrowser, Metadata, Progress, ContentAwareFill, CreateNullsFromPaths,
  VrCompEditor) with `toggle_stacked`, `toggle_maximize` and dock positions Center/Left/Right/Top/Bottom.
  This is a professional density 2Dope should *not* copy wholesale; what is worth keeping is the
  **stack/maximize** pair on a small number of panels (2Dope's Inspector/Effects/Parallax already
  share one dock, which is the same idea at a much smaller scale).

## What to copy, what to leave

| Pattern | For 2Dope | Why |
|---|---|---|
| Preferences as a declared, versioned schema with `live` flags and stable ids | **Copy** | One source for dialog, manual, Ask, and tests; prevents silent dead switches |
| Settings dialog: page list + Prev/Next + per-page reset + drafted edits | **Copy** | 2Dope's single long modal is the main obstacle to finding a setting |
| Essential Graphics (curated controls per comp) | **Copy, smaller** | The student-facing win; cap the count and keep the full list elsewhere |
| Automation id on every control | **Copy** | Powers "Show me", help anchors and future agent control |
| Hold-for-flyout tool slots with a corner marker | **Copy** | 2Dope already has long-press variants; this makes them discoverable |
| 30-panel docks, stacked/maximised everything | **Leave** | Wrong density for a tablet classroom app |
| AE-style menu tree of hundreds of commands | **Leave** | 2Dope's command registry plus Ask is the better fit |

## Limits of this read

This is a source read, not a build or a run: behaviour, performance and the rendered result were
not observed. Line numbers and wording above come from the files named; the `settings.rs` page
schema itself lives in `crates/engine/src/prefs.rs` and the exact page list was not exhaustively
transcribed.
