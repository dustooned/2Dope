# 2Dope maintenance handoff

## Panels, pickers, menus and dialogs scanned for accessibility (2026-12-18, pushed)

- **Layer cards:** choosing a layer only worked with a pointer, and each card was an `option` holding
  buttons. A card is now a group; its name (`.lc-info`) is the button. Enter = tap, Shift+Enter = add
  to the selection. Hidden layers' names are less faint; tags on the chosen card reach 4.5:1.
- **Context menus:** named, every button a menu item, arrows/Home/End, Tab leaves, Escape returns
  focus. A keyboard choice returns focus before the item runs; a tap does not, so Space stays the canvas's.
- `ui/keyfocus.ts`: `keepKeyboard` (focus survives a panel redraw) and `returnTo` (focus goes back to
  the opener even if its bar was rebuilt). Used by Layers, Effects and the toolbar editor.
- Brush collections are a real tab list (arrow keys; counts read out; New is outside it). Ask announces
  the number of results. Dialogs without `ariaLabel` are named by their title (`ui/modal.ts`).
- Story panel buttons are named by their visible text. Menu: Escape and closed windows return to it.

Checks: axe (WCAG 2.1 A/AA) 0 on all workspaces, pickers, menus, dialogs and export formats found by
a crawl; content-dependent windows were scanned from copies captured in their fixtures. New fixture
`panelkeys` 7; real key presses in headless Chrome; unit tests 1,268 passed, 1 skipped; build passed.
Full browser suite 142 of 144; `spritesheet` and `studiotag` passed when run alone (known).
Not done: a screen-reader session, a real iPad, speech input.

## Project and folder cards for screen readers (2026-12-18, pushed)

- `gallery.ts`: a card was a `role=button` holding the ⋯ button (axe `nested-interactive`, 4.1.2), and
  its label hid the details and open state. Now a plain box with two buttons: the name (`.gopen`,
  stretched over the card in CSS) and ⋯. Details are its description; Select mode uses `aria-pressed`.
- Opening uses a real click, not pointerup, so assistive tech that sends no pointer events works.
- The ⋯ menu takes focus, has arrow keys, Home/End and Escape. Redrawing the screen keeps focus.

Checks: new fixture `projectcards` 7, `projectpreview` 7; real mouse click/drag and touch tap/hold-drag
in headless Chrome; axe 0 on Projects, Select mode and the ⋯ menu; unit tests and build passed. Full
browser suite not rerun. No screen-reader session or real iPad.

## Single-key shortcuts switch and student privacy page (2026-12-18, pushed)

- App settings > Keyboard > **Single-key shortcuts** (`2dope.keys.single`, this device, on by default).
  Off, `ui/keymap.ts` stops one-character keys without Ctrl/Cmd/Alt before any canvas handler sees
  them. Space, arrows, Delete and modifier shortcuts (including remapped ones) still work. The
  X-sheet keeps N and D while focused. Closes WCAG 2.1.4; ACR and `/ada/` updated.
- New `public/privacy/` (2dope.xyz/privacy): what is stored, shared computers and erasing, the host's
  IP logs, notes for schools. Linked from the projects screen, About and `/ada/`. **If storage or
  network behaviour changes, update this page.**
- ACR 1.3.5 corrected: the app does have an optional name field (Share, Hand in), with autofill off.
- Accessibility (ADA) and Student privacy links: always at the bottom of the Menu (`index.html`
  `.menu-links`) and in the projects screen footer.
- New project cards no longer hide their description and size from screen readers, and the chosen card's small text meets 4.5:1.

Checks: `npm test` 1,268 passed, 1 skipped; build and `test:offline` passed; fixtures settings-pages 21,
askpoint 10, switches 16, commandrow 69, tabfocus 17, project starters. axe (WCAG 2.1 A/AA): 0 on the
privacy, ADA and ACR pages (dark and light) and the Keyboard settings page. The full browser suite was
not rerun after this change.

Gaps: no screen-reader or speech-input session. No in-app "erase my work" button; the privacy page
gives browser steps, which were not tried in each browser.

## Public-repo and accessibility sweep (2026-12-18, pushed)

Third-party app study notes moved from `docs/` to a private folder outside Git, and their references
removed here. Originals are kept there. Git history still contains the old versions.

- Checks: `npm test` 1267 passed, 1 skipped; `npm run build` passed. axe-core (WCAG 2.1 A/AA) on the
  built start screen and `/ada/`: 0 violations, no outside hosts contacted, no cookies.
- Gaps: other workspaces were not rescanned; no full screen-reader or iPad assistive-tech session;
  single-key shortcuts could not be turned off at the time (WCAG 2.1.4; since added).

## Share panel import failure after an update (2026-12-14, pushed 2026-12-18)

Report: a student using **https://2dope.xyz/** could not Share/export video: "That panel could
not load ... (Importing a module script failed)". The general phone/tablet usability pass remains
paused; read Claude's Frames/settings work below before resuming it. Those existing local changes
were preserved, including their edits in `main.ts` and `manualtext.ts`.

- Live Share and its Video controls opened on this visit; no movie was rendered. An update-ready
  notice appeared. The student's specific device/network failure is not confirmed.
- Reproduced an update bug in disposable Chromium: the worker's immediate takeover deleted the
  previous build's cached lazy modules while an old tab still used their URLs. Replacing the static
  deployment then made the tab's never-opened panel fail to import.
- `scripts/sw-template.js` now keeps the current and one previous build, serves current resources
  first, and falls back to the previous build only for built `/assets/` files. New navigation gets
  current HTML. Failed installations remove a newly created incomplete cache; unrelated caches
  and project IndexedDB are untouched.
- `src/main.ts` gives panel failures a persistent, replaceable notice with **Save .2dope copy**
  using the eager FileUI export path, then instructions to reload online without clearing site
  data. The update notice also offers the backup button. There is no automatic reload.
  `src/offline.ts` comment and the manual/UPDATES describe the behavior.
- Added `npm run test:update` (`scripts/update-check.mjs`): real worker template with a changing
  tiny static site, separate temporary Chrome profile, old lazy panel plus dependency, failed
  install, current HTML, bounded cache cleanup, unrelated cache retention and offline loading.

Checks: `npm test` **158 files, 1,267 passed, 1 skipped**; `npm run build` passed (existing large
chunk/static-vs-dynamic import warnings); `npm run test:update` **16 checks passed**;
`npm run test:offline` **7 checks passed, all 102 emitted files available offline**. Recovery flow
checked in the in-app browser at a separate `127.0.0.1:5219` production test server with the Share
chunk deliberately returning 404: notice appeared and its backup button downloaded a 578,926-byte
`.2dope` sample; all ZIP checksums and project JSON checked. Test tab/server closed. No student
storage was cleared. Full browser fixture suite was not rerun for this fix.

Limits/delivery: one previous build is retained; a tab spanning several deployments, missing cache
or blocked network can still need a reload. No physical iPad/Safari verification and no live
student-device reproduction. **Pushed 2026-12-18** with the Frames strip below. Immediate student recovery: Menu > Export .2dope, keep the file, reload the same browser
online, retry Share; do not clear site data.

## Frames view and closable settings rows (2026-12-13, pushed 2026-12-18)

Request: close the secondary settings (Simple and elsewhere); find the Procreate-style frame strip
and make it a timeline view you can switch.

- The strip was the optional "Frame overview", off by default under View. Now **Frames strip**: a
  view beside Canvas/Flipbook/Clips in Draw and Animate (`paintingworkspace.ts`), and in Minimal's
  Playback corner. Added play, duplicate, onion skin and the hold/right-click frame menu
  (`canvasview.ts`). Same stored flag (`overview`). It hides while the Flipbook shows; turning it on
  closes the Flipbook. In Animate, Frames closes the Clips editor. Two rows on phones.
- The options row has a close button (`bubbles.ts` `closableRow`, per mode, this device,
  `2dope.settings.row.closed`); closed it is one named button. Selection, transform, points and other
  finishing rows stay. Studio/Classic's Tool settings button reopens it open.

Checks: vitest 158 files, 1,267 passed, 1 skipped; build passed. Full browser run 2026-12-18:
140 of 142; `spritesheet` and `studiotag` failed only in the full run (as in earlier full runs) and
passed alone (10, 4). `test:update` 16 and `test:offline` 7 passed.

Gaps: not tried on a real iPad or with a Pencil. The strip still pages five drawings. Motion, Story
and Timing have no Frames view (Timing already shows the drawings as blocks).

## Less repetition, one Customize screen page, Layers not cut off (2026-12-13, pushed)

Request: polish the view modes and other UI, no repetition, easy usage and changes, customizable.

- Classic Timing/Motion: the old `.focusbar` (second Share, Timeline, Tools) is removed, with the
  `tools-folded` state only it could set. The top bar's Panel button is gone (the floating Panels
  button stays, moved off the canvas menu button). The dock no longer repeats the mode and style
  lists. The frame buttons join the Tracks bar in every style (one timeline row). The dock's
  Timeline button is now "Motion timeline", a show/hide switch.
- Motion: find/select row and "Easing and timeline settings" share a row; default track height
  230 to 188 px; tool names no longer cut off.
- Simple names the brush settings (600px+ wide, 500px+ tall). Studio drops its own style list and
  uses the Interface button like every style; its Customize icon is a gear. Story has the Share tab
  again (all Share buttons open the storyboard formats in Story; the panel's own shows only in
  Minimal). Menu "Toolbar on/off" shows only in Classic Timing/Motion, where it does something.
- App settings' Interface page is now **Customize screen**: style, Left-handed, Name every tool,
  QuickMenu button (moved from the QuickMenu page; ask id `interface.quickmenu`), canvas view
  switches, Auto-hide, links to tool pages. Reached from the Interface button list, Menu, Studio
  gear, Classic dock and Minimal corner menu. Left-handed and names write `brushEdge`/`labels`
  into every mode's workspace layout.

- Layers panel cut off (report: Minimal): it always opened under its button and got only the space
  left there, at least 160 px. `layercards.ts` `place()` now takes the height the layers need, up to
  the screen, moving up and standing beside the button when it does not fit under it. All styles
  share this panel. Seen in Minimal at 1280x600, 768x1024, 844x390 and 375x667.

Checks: vitest 158 files, 1,267 passed, 1 skipped; build passed; browser fixtures 142 run,
137 passed first time. Re-run alone, all 5 passed: `assignment-responsive` (real overlap in Studio's
phone header, fixed), `storyui` and `storyui-responsive` (checks updated: exactly one visible Share,
the tab or Minimal's panel button), `spritesheet` and `studiotag` (also failed only in the full run
before this work). Browser pane on 127.0.0.1:5217 for the screens above.

Gaps: not checked on a real iPad or with a Pencil. Phone Draw still stacks mode, asset, tool and
brush rows. Studio still picks the mode from a list, not tabs. Minimal's corners do not mirror for
left-handed (each corner menu sets its own). Accent colour roles and menu restructure from the
research audit are still open.

## Captions keep their own layer (2026-12-12, pushed)

Report: scaling a new caption also scaled other drawing. Cause: the new caption layer stays
selected, so later strokes and fills landed on it and followed its transform. `App.beginStroke` now
calls `leaveCaptionLayer`: it switches to the drawing layer under the caption (else above, via
`paintLayerForCaption` in `core/comp.ts`), or makes one under it, and says so in a notice. Also the
Brush/Eraser/Vector button now leaves the Letter tool instead of opening the brush library.

Checks: vitest 158 files, 1,267 passed, 1 skipped (new `core/captionlayer.test.ts`); build passed;
in the Browser pane on 127.0.0.1:5217 a stroke after adding a caption went to the drawing layer,
also after picking Brush while in Letter. Browser fixture suite not run.

Gaps: paint already on a caption layer in saved projects stays there. Only strokes and fills
(`beginStroke`) switch; paste, shapes and images into a selected caption layer were not checked.
In Draw, the caption is hidden with the other layers once you are on the drawing layer (Others).

## Bloat cleanup (2026-12-12, pushed)

Older handoff entries moved to `docs/archive/HANDOFF-history.md` (this file: 706 KB to about 23 KB);
22 past documents (`CLAUDE-*`, dated reviews and audits, the M1 test report) moved to
`docs/archive/` with `git mv`. Removed `PRESET_VERSION`, `masksAnimated`, `copyShapeMasks`,
`getKeyMap`, `lassoFill` and `toVtt` (the last two were reached only by their tests, which went with
them) and five unused CSS rules or selectors. Test-only helpers such as `computeFill` stay.

Not done: `opentype.js` might be replaceable by `fontkit` (not tried); a local folder outside Git (34 MB) is untouched. The clean `dreams-tracks` worktree (177 MB) was removed after the push; its branch remains.
Checks: `npm test` 157 files, 1,264 passed, 1 skipped; build passed; `git diff --check` clean;
Markdown links resolve (history file not checked). The browser suite was not run. 157 is every
tracked test file here; the 257 in older entries matches these plus the 100 in the
`dreams-tracks` worktree, so those runs seem to have counted it too.

## Feather in painting and Adjustments, saved selection in the file, phone tool row (2026-12-12, pushed)

- Feather now reaches painting: a feathered selection's weights (`Area.soft`) are passed as the
  stroke clip, so the raster engine, smudge and vector clipping use them. A stroke clip reads
  1 as "wholly selected" and 2-255 as an edge weight (`brush/clip.ts` `maskCanvas`;
  `featherArea` drops weights under 2 so 1 never means a faint edge). `core/vectorclip.ts` and
  `core/vectorstyle.ts` treat any non-zero clip as inside (vector lines clip at the feather's
  outer edge, not softened). Adjustments: `keepOutside` takes the soft weights and keeps only
  that share of the change at the edge.
- Save selection is stored with the project: `Project.savedSelection` / `ProjectFile.savedSelection`
  (new `core/savedselection.ts`): the hard outline as run lengths inside its box, the feather and
  the outline points; the feather is recomputed on load. Validated against the canvas on read
  (`readSavedSelection`), dropped when artwork is resized, additive (no schema bump). Selections
  over 200,000 runs stay for the session only (the notice says so). Save marks autosave dirty.
- Phone tool row (`Bubbles.placePaintingRows`): under 600 px wide, when the Draw/Animate tool row
  would scroll beside the asset buttons it gets its own line under them (`tools-own-row`) and, if
  still too long, packs edge to edge without separators (`tools-tight`); buttons stay 44 px. Draw's
  eight tools fit at 375/390 px; Animate's nine still scroll by one; 320 px scrolls.
- Effects panel: in a short window that is not a phone or touch tablet (max-height 480, wider
  than 760 without a coarse pointer, or wider than 1024) it starts at the top and uses the full
  height. This was the cause of the old `motionfinish-responsive` failure at 812×375 headless.
- `tests/shareexport.html`: Escape now goes to the Share panel (where focus is in the app) and the
  test waits for Share to close; this was the old 3/1 failure, a test bug.

Checks: vitest 257 files, 2,108 passed, 2 skipped (new savedselection 2, keepOutside soft edge,
io saved-selection round trip); build passed; `git diff --check` clean. Full browser suite
(headless): 140 of 142; spritesheet and studiotag failed in the full run (as in the previous full
run) and pass alone (10/10, 4/4), so they look order- or load-sensitive, not investigated. New or
changed checks: selectionpaint 61 (brush fades at a feathered edge; saved selection reloads from
the project file), workspacelayout-responsive 90 (phone tool row), touchspaces-responsive 28,
shareexport 4/4, motionfinish-responsive 66/66. In the Browser pane: phone 375×812 Draw shows all
eight tools on their own row; tablet 768×1024 unchanged.

Gaps: no real iPad or pen test. Animate's nine short-bar tools still scroll by one button on a
375 px phone, and every short bar scrolls at 320 px. Vector lines are clipped, not faded, at a
feathered edge.


## Interface styles that differ, Transform pointer, Minimal mode button, Feather and Save/Load selection (2026-12-12, pushed in f4c3522)

Request: fix the open UI items from the afac30e audit: Simple and Studio near-identical, no mode
switch in Minimal, three overlapping hiding systems, tablet spacing, and the selection gaps against
Procreate (Feather, Save/Load). Real iPad and pen testing is still the user's.

- One rule for the tool bar: Minimal and Simple share the short bar (`2dope.minimal.tools`,
  `minimalSet` in `ui/bubbles.ts` now covers `simple` too); Studio and Classic use the full
  workspace layout; a project with its own `projectInterface` keeps its setup in every style.
  `Bubbles.toolBarScope()` puts this in the Edit tool bar tray (`BarEditTarget.hint`,
  `.bar-tray-scope`), and the level menu, App settings note and Ask controls (no more "Focus")
  describe the styles this way.
- Transform as Procreate's pointer: `pointer` icon (arrow) for the Transform tool, and
  `transform` added after `select` in `MINIMAL_DEFAULT_TOOLS` (draw and animate). Saved short
  bars keep their own list. Its sub-options were already there (Uniform, Freeform, Distort, Warp;
  Snapping, Magnetics, Flip, Rotate 45, Fit, Reset under Transform options).
- Simple: tool names under the icons from 600px wide (CSS block "Interface styles that differ");
  `PaintingWorkspaceUI` ignores folded parts and hides the fold switches and Workspace button in
  Simple and Minimal (`body.painting-no-folds`). Studio keeps them.
- Minimal: `ui/corners.ts` adds a mode button (`.corner-mode`, current mode's icon) to the tool
  dock's mini pill, opening a mode list (`modeList`); without the dock (Timing) the Tools corner
  menu lists the modes. Menus from the dock open beside the column.
- Canvas fit: `measure()` counts Studio's brush rail (not on short screens) and Minimal's docked
  column as side obstacles, so the page no longer sits under them (tablet Studio, phone Minimal).
- Selection: `fill/feather.ts` (`featherArea`, `selWeight`, `MAX_FEATHER` 64) and
  `Area.soft` (0-255 weights). Fill (`paintMask` blends), Delete (`clearedPixels`), Copy/Cut/to
  layer (`cutOut`) and Transform (`transformRegion` weight param) honour it; painting and
  Adjustments inside a selection still clip hard. App: `featherSelection`, `selectionFeather`,
  `openFeather` (slider `ui/featherpop.ts`), `saveSelection`, `loadSelection`,
  `canLoadSelection` (one saved selection per project, in memory only). Commands
  `select.feather` / `select.save` / `select.load` sit in Select · More (orders 190-210).
- Fixtures: toolbars and workspacelayout start in Studio (they test the full bar, fold switches
  and Edit workspace); commandrow reaches Transform through More tools and expects Feather and Save
  selection in More; touchspaces skips the Canvas menu check when that button is hidden (it shows
  only on touch screens, and headless Chrome has none). New checks: Simple short bar with names,
  tool bar scope text, Studio keeps the full bar (toolbars 40); Minimal mode button and switch
  (projectinterface); feathered Fill, hard edge again, Save then Load on another drawing
  (selectionpaint 59). Unit tests: `fill/feather.test.ts`; `commands.test.ts` lists updated.

Also in this pass: Simple keeps one fold switch, Brush controls (the size/opacity rail, for short
tablet screens); tool names under the icons need 600px wide and 500px tall (a phone on its side
keeps icons only); Ask's "Show me" opens More tools and points at a tool that is not on the bar
(`pointOrMore` in `ui/ask.ts`; drawer buttons carry `data-ask`). More fixtures moved to Studio
because they test the full bar or fold switches: flipbooksource, paintinglayout, playbackrange
(set after `loadProject`, which resets the style). grainboil's 44 px check now scopes to the grain
group (the dual brush's Mask/Add reuse `.grain-boil-seg`, so it counted 6; an older test bug).

Checks: vitest 256 files, 2,104 passed, 2 skipped; build passed; `git diff --check` clean. Full
browser suite (142 fixtures, headless): 127 passed on the first run; every failure was rerun after
fixes and passes (askpoint 10, brushcontrols 26, commandrow 69, flipbooksource 30, grainboil 12,
paintinglayout 16, playbackrange 55, playbackrange-responsive 55, spritesheet 10, studiotag 4,
touchspaces 6, touchspaces-responsive 24, drawperf 3, toolbars 40, selectionpaint 59,
projectinterface 6, projectinterface-responsive 18, workspacelayout-responsive 88), except two
that fail without today's changes too: shareexport 3/1 (known since 2026-12-11, Escape sent to
`document`) and motionfinish-responsive 65/1 (Touch Effects list, headless only; with the
committed stylesheet it fails at all three sizes; passes in the Browser pane at 812×375). In the
app (127.0.0.1:5217): Simple, Studio and Minimal at 1024×768, 768×1024 and 375×812; Minimal mode
button and Timing menu; Transform from the short bar with its options row; feathered fill and
Save/Load across drawings.

Gaps (at the time; the three below were addressed in the next section): no real iPad or pen test.
Feather did not soften brush strokes or Adjustments inside a selection. The saved selection was
not stored in the project file. Simple's tool bar on a phone scrolled beside the asset buttons.

## Minimal is lighter and works everywhere (2026-12-12, pushed in afac30e)

Request: keep the bubble interface for super-minimal use, make its controls smaller, give it the
drawing essentials and keep it customizable. Found: the corner-bubble Minimal only ran in
projects with a `projectInterface` (starters); every other project's "Focus" (`clean`) looked the
same as Simple in Draw/Animate, because `body.painting-workspace .bub-modes{display:flex!important}`
overrides the Focus rule (measured: 52 visible controls in both). Minimal's bubbles were 48px
labelled pills, tools needed a popup, and the 13-chip Brush settings row still showed.

- `ui/corners.ts`: active whenever the level is `clean`. Corners come from the project space, else
  from this device (`2dope.minimal.corners`, `setCorner`, "Reset the corners"). With a `tools`
  hook (main passes `#studio-tools`), the Tools corner becomes `.corner-dock`: the real tool bar
  moved in (`in-corner`, a comment node marks its home; `body[data-minimal-tools]`), plus a mini
  pill with Undo, Redo and a gear that opens the corner menu (Colour + Customize this space).
  New option "Show the Brush settings row" (`2dope.minimal.brushRow`, body
  `minimal-brush-row`).
- `ui/bubbles.ts`: `measure` ignores the docked tool bar; level menus say Minimal, not Focus
  (`settings.ts` too).
- `style.css` "Minimal: compact bubbles" block: 40px round icon bubbles (names in title/aria),
  38px tool column, 34px Undo/Redo, smaller menus; non-essential options rows
  (`data-essential=false`) hidden unless the option is on; the options row and on-strip keep clear
  of the column and bottom-left bubble; the scrub wheel sits above the bottom-right bubble.
- projectinterface fixture: new check (plain project docks the tool bar, Undo/Redo, brush row
  option, device corner choice returns the bar, leaving Minimal restores it).

Checks: vitest 255 files, 2,098 passed, 2 skipped; build passed. Fixtures all passed:
projectinterface 6, projectinterface-responsive 18, touchspaces 6, touchspaces-responsive 24,
assignment 13, characterguides, classic 5, layerdelete, modalpanel, modeswitch 20,
studentprofiles 28, tabfocus, quickmenu-responsive 34, workspacelayout-responsive 88,
commandrow 69, selectionpaint 56, toolbars 37. In the app (127.0.0.1:5217) at 800×600 and
375×812: column, Select row beside it, brush list opening from Brush, on-strip clear.

Follow-up: Minimal's own short tool set. `core/workspacelayout.ts` adds `MINIMAL_TOOLS_KEY`
(`2dope.minimal.tools`), `MINIMAL_DEFAULT_TOOLS` (Draw: brush, eraser, fill, color, select,
layers; Animate adds onion; Story: brush, eraser, color), `readMinimalTools` (keeps Brush) and
`minimalTools`. `ui/bubbles.ts` reads and writes the bar through `barTools`/`setBarTools`, which
use that list in Minimal outside project spaces (project spaces keep their own workspaces);
Edit tool bar, Remove from the bar and Reset act on it. Unit tests added (vitest 2,100 passed);
toolbars 37, projectinterface 6, projectinterface-responsive 18, workspacelayout-responsive 88,
commandrow 69, touchspaces-responsive 24, studentprofiles 28 passed; checked in the app.

Gaps: Mode switching in Minimal is only
via Menu or Customize this space. The interface-level redundancy (Studio vs Simple, three hiding
systems) is still open.

Older entries: [docs/archive/HANDOFF-history.md](docs/archive/HANDOFF-history.md).

## Start here

- Workspace: `E:\2026\Dev\Apps\2Dope`.
- **Application and Git root:** `E:\2026\Dev\Apps\2Dope\beta`.
- `reference/` beside it contains separate Craft reference projects, not the app or its dependencies.
- Read `AGENTS.md`, then `ARCHITECTURE.md`, then relevant source. Preserve user/Claude edits visible in `git status`.
- Current source, tests, and manual are stronger evidence of present behavior than an early milestone paragraph or a proposed feature study.

## Checked baseline

The repository began this review clean on `main`, at `92bb08fcd42dc30dd5727cdcdf6593fab995b4f0` (2026-10-14): Motion end trims keep the board and animation in step. Upstream status was local Git information; the remote/deployed site was not checked.

Recent preceding work includes two-way Board/Draw timing, adding/retiming/deleting the last panel, deleting the first panel without shifting animation before frame 0, repaired older files, Time's frame bar, Draw's Split/touch selection, and finishing interrupted pointer strokes.

Environment: Node `v24.20.0`, npm `11.19.0`, existing installed dependencies and lockfile. CI uses Node 22. No dependency upgrades or clean reinstall were performed.

| Check on 2026-10-14 | Result |
|---|---|
| `npm test` | 21 files, **212 tests passed**. |
| Initial `npm run build` | Failed on an unescaped apostrophe in `src/ui/manualtext.ts`, in the update note about a layer's end. |
| Build after the one-line fix | **Passed:** strict TypeScript check and Vite production output. |
| Production browser smoke check | **Passed** in desktop Chrome on a separate loopback origin; scope below. |

The sole application-code change in this review escapes that apostrophe. The displayed sentence is unchanged. Other changes document the current implementation and maintenance workflow. This baseline describes the local review; consult Git history and GitHub Actions for subsequent commits and deployment status.

## Run and check

Run from the application root in PowerShell:

```powershell
Set-Location 'E:\2026\Dev\Apps\2Dope\beta'
git status --short --branch
npm test
npm run build
```

For a clean install use `npm ci`. For editing use `npm run dev`: port **5180** by default, but read Vite's printed URL if busy. Claude's `.claude/launch.json` explicitly uses **5181** with `--strictPort`.

To check a production build on a separate origin:

```powershell
npm exec -- vite preview --host 127.0.0.1 --port 5182 --strictPort
```

`npm run dev:lan` enables the HTTPS LAN configuration for device testing; it is a development server. `dist/` and `node_modules/` are ignored/generated. Edit source and rebuild. Pushing `main` triggers `.github/workflows/pages.yml`: Node 22, `npm ci`, tests, build, GitHub Pages deployment.

Browser libraries are tied to their origin. `localhost`, `127.0.0.1`, different ports, and the deployed site have separate libraries. Keep the same origin to see an existing library, or transfer an exported `.2dope` file. Avoid clearing site storage while investigating a missing project.

## Current product

A browser-based 2D drawing, animation, and storyboard app intended for pen/touch as well as desktop:

- **Board:** guide-layer panels, captions, duration, animatic playback, Animate this shot, PDF or PNG/CSV export.
- **Draw:** raster/vector pen, eraser, fill, Line/Fill planes, brush dynamics/smoothing, QuickShape, layers, flipbook, onion skin, Quick Animate.
- **Time:** X-sheet, holds, drawing selection/order/roles/notes, frame bar, shared time formats and ripple timing.
- **Motion:** layers, transforms, keyframes/easing, parenting/nulls/camera, precomps, pins/overrides and playback modes.
- **Projects:** local IndexedDB library, folders, autosave, versions, standalone `.2dope` files, Lite/device limits and parked drawings.
- **Output/help:** PNG frames and sequence passes, storyboard PDF/images/CSV, Blender package/importer, searchable student manual and update notes.

No application backend is present. Raster planes are saved as pixels; vector strokes retain point data. Do not assume raster stroke replay/editing survives a file round trip.

## Where to make a change

| Request | Start with | Related checks |
|---|---|---|
| Pen feel, smoothing, QuickShape, interrupted strokes | `src/app.ts`, `src/brush/`, `src/core/brush.ts`, `src/core/quickshape.ts` | Core/ink/stabilize/QuickShape tests; real pen and cancellation gestures. |
| Fill/eraser, Line/Fill | `src/fill/fill.ts`, `src/app.ts`, `src/core/vectorcut.ts`, `src/view/composite.ts` | Fill tests; canvas output, undo, saved images. |
| Exposure, Board sync, insert/delete/hold/ripple | `src/core/timeline.ts`, `src/core/ripple.ts`, `src/app.ts`, `src/compedit.ts` | Timeline/ripple/editor tests; the same edit across workspaces and undo/redo. |
| Board cards/captions/export | `src/ui/board.ts`, `src/ui/boardexport.ts`, `src/io/storyboard*.ts`, `src/io/pdf.ts` | Storyboard tests; actual exported PDF/images/CSV. |
| Layers, keys, camera, precomps | `src/compedit.ts`, `src/core/comp.ts`, `src/core/anim.ts`, `src/ui/motion.ts` | Editor/comp/anim tests; composed playback/export. |
| Save/open, versions, gallery, file format | `src/ui/files.ts`, `src/ui/gallery.ts`, `src/io/{schema,projectio,persist,autosave,zip}.ts` | IO/autosave tests; browser reload and standalone file round trip. |
| Memory/older devices | `src/core/residency.ts`, `src/core/device.ts`, `src/view/` | Residency/device tests; target-device stress testing. |
| Blender | `src/io/blender.ts`, `src/io/blenderpack.ts`, `blender/2dope_import.py` | Planning tests; import/render in intended Blender version. |
| Layout/controls/manual | `index.html`, `src/main.ts`, `src/style.css`, relevant `src/ui/` | Build and desktop/touch-width flows; update the manual when behavior changes. |
| Draw/Time timeline rails | `src/ui/rails.ts`, `src/ui/strip.ts` | Rows follow comp order and the strip's cell width; the editable row keeps the strip's own pointer logic. |
| Audio | `src/core/audio.ts`, `src/audio.ts`, `src/io/sound*.ts`, `src/ui/audiotracks.ts`, `src/io/exportvideo.ts` | Audio tests; import, playback sync, save/reload, video export with sound. |

## Invariants

1. One document/clock across workspaces. Layer keys/exposures use layer time; start/in/out use comp time. Reuse timing/content-frame functions.
2. One undo step per gesture. Preview, cancel, undo, and redo must preserve document state and autosave/render notifications.
3. Parked drawings have no live pixels. Use residency for canvas access, declare pixel-dependent command drawings, and preserve assets needed by history.
4. Fill stays under ink. Guide boards stay out of final export unless included. Check both plain-flipbook and compositor export paths when relevant.
5. File schema 2 and IndexedDB version 2 are separate. Breaking file changes need migration; standalone archives need every referenced asset's bytes.
6. Brush randomness stays seeded, predicted points are never committed, and interrupted pointers must finish/cancel their stroke so frame changes cannot stay blocked.
7. Device limits, touch workflows, and the student manual are product requirements.

## Browser verification scope

Desktop Chrome, production build at `http://127.0.0.1:5182/`, a new `Codex maintenance check` project at 1280-by-720 and 12 fps:

- First-run New project dialog rendered and created the named project.
- Added a frame (1 -> 2), undid it (2 -> 1), redid it (1 -> 2).
- Board, Time, and Motion controls rendered; Time/Motion showed the same two-frame shot.
- What's new rendered the repaired sentence correctly.
- Reload reopened the named project and both frames from browser storage.
- A mouse stroke drew on the canvas; after autosave and reload, it visibly reopened intact.
- No warning/error console entries were captured during the checks. A screenshot was saved outside the repository in this chat's visualization directory.

This is a smoke check, not full regression coverage. Tests include mock App/canvas/storage components. `docs/archive/test-report-m1.md` and `docs/blender.md` describe historical checks, not new device/Blender verification from this review.

## Open work and evidence gaps

- **Video export** exists (Quick Share MP4/WebM with audio, plus looping GIF). A higher-quality transparent export is still queued in `DECISIONS.md`; confirm formats and devices before building it.
- **Latest timing fixes need repeatable browser regression coverage:** both ends of layers, two-way board/animation synchronization, undo/redo. Pure timeline/ripple tests include first-panel deletion, but there is no checked-in end-to-end browser runner.
- **Real iPad/Apple Pencil checks remain necessary:** pressure/tilt, palm rejection, touch conflicts, playback feel, long-project memory. Desktop/mocked tests do not establish these results.
- **Blender import/render was not rerun.** `docs/blender.md` records earlier checks and simplifications: non-normal blend modes, animated anchors, nested cameras, combined Line/Fill images.
- **PDF Unicode is limited:** the custom PDF writer uses WinAnsi; unsupported characters become `?`. PNG/CSV export preserves text.
- **Version labels:** `package.json` and `APP_VERSION` in `src/io/projectio.ts` both say `0.0.2` (reconciled 2026-10-15). Neither is the schema version.
- **Large coordinating files:** `app.ts`, `compedit.ts`, `ui/motion.ts`. Keep fixes narrow; preserve command, event, timing, and residency boundaries during any later extraction.
- **Historical future-tense documentation remains:** README milestone prose, format examples, the old test report, feature studies. Earlier memory findings were followed by residency work and should not automatically be treated as current defects.

Older proposals (audio, shot organization, masks/effects, drawing assists and more) were design studies. They do not establish a new implementation request or current feature support.

## Next-session prompt

> Continue 2Dope in `E:\2026\Dev\Apps\2Dope\beta`. Read AGENTS.md, HANDOFF.md and ARCHITECTURE.md, check git status for concurrent changes, then implement the requested adjustment within the existing architecture. Preserve shared timing, undo/autosave, residency, device limits and file compatibility. Run relevant tests and the production build, verify the affected browser flow, and distinguish new verification from historical reports.
