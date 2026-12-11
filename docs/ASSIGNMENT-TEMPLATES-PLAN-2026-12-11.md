# Assignment templates and teacher authoring: plan (2026-12-11)

Status: **Phases A and B built** (2026-12-11, see HANDOFF). Phases C–E are proposed and not approved.

## Goal

A student opens an assignment, knows the first action, works in a familiar interface, and
finds the correct hand-in path. The instructor prepares a semester of assignments once, with
class-wide defaults and per-assignment overrides, and shares them without a server.

This continues the direction agreed in the ChatGPT sessions of 2026-12-11. In that direction
each teaching template brings together five parts:

| Part | What the template prepares |
|---|---|
| Project | Canvas size, timing, layers, guides, reference material |
| Interface | Style (Minimal / Studio / Classic), workspace, visible tools, layout, corner bubbles |
| Presets | A brush shortlist, a palette, animation settings (FPS, onion skin) |
| Assignment | A short brief, the first action, a completion checklist |
| Hand-in | Recommended outputs, size, file naming |

## What already exists (committed through `d787ec1`)

- **Project:** starters in `core/projectstarter.ts` (`STARTERS`, including Empty, Character
  Model Sheet, Concept Art Board, Character Turnaround, Animation Background, Flipbook,
  storyboards). `io/projecttemplates.ts` adds layer names and sheet guides. Character
  proportion guides live in `Project.characterGuides`.
- **Interface:** `Project.projectInterface` (`core/projectinterface.ts`, version 1) stores the
  level, visible tools and controls, workspace layouts, the Classic dock and the Minimal
  corner bubbles. The New dialog offers Template UI, My current profile and Custom for this
  project. You can save a setup as the browser default (`2dope.project-ui.default`) or
  restore the template UI.
- **Styles:** Minimal (corner bubbles), Studio (desk and rail), Simple, Classic (docked panels).
  Short-screen clearance has been fixed locally; it is not live until `main` is pushed.
- **Hand-in:** Share → Hand-in bundle (`io/bundle.ts`, `ui/bundle.ts`) with MP4, PNG poster,
  GIF and editable `.2dope` choices.
- **Personal setup:** student profiles (`core/studentprefs.ts`, browser storage, up to 20)
  hold pen, QuickMenu and device preferences, which projects never override.

**Missing:** the Presets, Assignment and Hand-in parts; any way for the instructor to author
a template other than editing code; and class-wide defaults.

## Rules that carry over

- Templates are starting points. They never lock tools or formats. Every style keeps a visible
  way to show more tools and a **Restore assignment setup** action.
- Pen, accessibility, device and QuickMenu preferences stay personal.
- Assignment metadata stays outside artwork History, like `projectInterface`. Checklist ticks
  are not Undo steps.
- Metadata is optional and versioned. An older reader may drop it on resave; there is no
  schema minimum bump unless a phase needs one.
- No accounts and no server. Files move through Canvas, OneDrive or AirDrop. Classroom
  publishing stays optional and off lab PCs.

## Proposed data

```ts
// core/assignment.ts (new), stored as Project.assignment
interface Assignment {
  version: 1;
  id: string;              // stable across copies, so a pack update can find it
  title: string;           // ≤ 80 chars
  brief: string;           // short plain text, ≤ 1200 chars
  firstAction: string;     // one line shown on open, ≤ 140 chars
  checklist: { id: string; text: string; done: boolean }[];  // ≤ 12 items
  handIn?: { outputs: BundleStep[]; name: string };          // e.g. "{student}-{title}"
  presets?: { brushes?: string[]; palette?: string[]; fps?: number; onion?: number };
  template?: boolean;      // true in a template file: opening it makes a copy
  pack?: { id: string; version: number };  // set when it came from a class pack
}
```

Each field is validated and bounded on read, like `readProjectInterface`. Brush ids refer to
built-in or library presets. A missing id is skipped with a note, never an error.

## Phases (recommended order)

### A. Assignment card for students

- An **Assignment** entry in every style. In Minimal, a new corner bubble group `assignment`
  (added to `BUBBLE_GROUPS`) that opens the animated popup. In Studio, a header button. In
  Classic, a fourth dock tab.
- On first open, a short animated card shows the title, first action and **Start**. It can
  be opened again at any time.
- The checklist is ticked by hand and saved with the project. The last item can be
  **Hand in**, which opens Share → Hand-in.
- Three built-in exemplars prove the pattern:
  - Drawing: Character Model Sheet.
  - Animation: a 12-drawing bouncing ball Flipbook.
  - Storyboard: a 6-panel board with dialogue.
- Checks: unit tests for the reader and bounds. A browser fixture for each style covering the
  open, tick, reload and native reopen paths, that Undo ignores ticks, and the
  phone/tablet/landscape sizes.

### B. Hand-in preset

- `assignment.handIn` preselects the outputs in Hand-in and names the ZIP and the files
  inside it from a pattern.
- The student's name is typed once and kept on the device, outside the project.
- A **Ready to hand in?** step lists unticked checklist items without blocking the hand-in.
- Checks: extend `bundle.test.ts` and `motionfinish` with preselected outputs and naming
  edge cases (unsafe characters, empty name).

### C. Template presets

- When a project is created from a template:
  - The brush library opens on the shortlist.
  - The palette loads, reusing `core/palettefile.ts`.
  - FPS and onion skin are applied.
- Nothing is locked; the full library stays one tap away.
- Checks: creation applies the presets, missing brushes are skipped, and Restore assignment
  setup reapplies them.

### D. Teacher authoring

- Menu → **Make assignment template…** edits title, brief, first action, checklist, hand-in
  and presets on the current project. It then saves a `.2dope` file with
  `assignment.template = true`, the current interface and the current artwork, guides and
  references.
- New → **From a template file…** imports it. Opening a template creates a student copy
  (`duplicateProject` path) and leaves the template unchanged.
- Imported templates appear in a Templates group in the New dialog, beside the built-ins.
- Checks: author, save and import in a fresh profile. A copy never writes back to the
  template, and reopen restores interface and assignment.

### E. Class packs (class defaults and overrides)

- A **class pack** is one ZIP: `pack.json` (class name, version, a base `projectInterface`,
  the default style) plus template files.
- Each assignment may override the base interface. Otherwise it inherits the base at creation
  time.
- Importing a newer pack version updates the templates. Student projects already started are
  untouched; they show a note that their assignment has a newer version.
- Checks: import, inheritance versus override, an update that leaves started projects
  unchanged, and a malformed pack that is refused with a clear message.

Suggested order: **A → B → D → C → E**. A and B give students the full open-to-hand-in loop
using built-in exemplars. D lets the instructor make real assignments for next semester. C
and E refine them.

## Decisions needed from the user

1. **Student name for hand-in files:** typed once per device (proposed), or per project?
2. **Checklist:** manual ticks only (proposed), or some automatic checks later (for example
   "12 drawings exist")?
3. **Assignment entry in Minimal:** a fifth bubble, or replace one of the four by default in
   assignment projects?
4. **Distribution:** template files through Canvas/OneDrive (proposed), or also a link that
   opens a template from 2dope.xyz?
5. **Out of scope for now (proposed):** rubrics, grading, due dates enforced by the app, and
   any submission service.

## Not verified / risks

- Physical iPad and Pencil behaviour for all three styles is still unverified.
- File naming through the iPad share sheet and Canvas upload limits for large MP4 bundles
  need the classroom pilot in the queued list (HANDOFF, 2026-12-10, item 2).
