# Wet brush fidelity study, 2026-12-11

Follow-up: an opt-in carried-pigment implementation now exists; see the current
HANDOFF section. It preserves legacy strokes, samples bounded source tiles and
adds Water / Paint load / Mixing controls. It does not implement the native
wet/render modes investigated below or resolve the corpus's 40 unknown keys.
The remainder of this document records the earlier static study.

The user reports weak response from imported watercolor / reactive wet brushes.
No brush-rendering behavior was changed in this slice. Templates and studio tags
are separate implementation work.

## Shipped evidence

REA opened and inventoried the local package
`D:\Organized\Software\Mobile App Packages\Procreate-v5-4-4.ipa`.
Info.plist confirms Procreate **5.4.4**, build **56832**, bundle
`au.com.savageinteractive.procreate`. SHA-256:
`7b1dad3ac95f8aeca3c22b432b5d6fd94182a3bf9f84fb93588adb126368b54e`.
This is a different package from the unavailable 5.4.9 path in an older study.

REA extracted only Classic Library Watercolor, Wet Acrylic, and Wet Glaze presets.
Evidence, original presets, importer report and decoded settings remain outside Git:
`E:\2026\Dev\Decompiles\work\2dope-wet-brush-study`.
`rea-evidence.json` retains the inventory/extraction records; `wet-settings.json`
records selected resolved Brush.archive values. No proprietary textures or presets
were added to the application.

## Observations

1. Importing these bundled preset files alone produces no tip image, grain image or
   wetPull value. They reference shared package resources rather than embedding all
   their images. Watercolor refers to `Brush-Preset-Ink2.jpg` and
   `Brush-Preset-Cardboard.jpg`. This does not prove that the user's exported brush
   has the same missing-resource issue.
2. Each has 40 keys currently reported as unknown, including Pencil roll,
   longitudinal jitter, spacing speed/jitter and preview metadata. Some keys are
   inactive/default or affect only previews; key counts are not a fidelity score.
3. All three have active `dynamicsWetAccumulation` (Watercolor ~0.9001,
   Wet Acrylic ~0.7496, Wet Glaze ~0.7702) and `renderingMaxTransfer = true`.
   2Dope classifies these as unsupported. These names/values establish stored
   settings, not the native formulas. Do not equate accumulation with wetPull.
4. `src/io/brushimport.ts` maps wetPull from selected aliases, while its report
   explicitly lists wet mix, glaze and rendering modes as unsupported. Tilt and
   combined brushes already exist, so the opening comment was corrected.
5. `src/brush/raster.ts` snapshots the target pixels once at stroke start when
   wetPull is active. Each dab samples one pixel at its center from that original
   snapshot and mixes that color with the brush color. It does not maintain a
   changing wetness/pigment reservoir across dabs or model continuing paint spread.

Official intended controls are described in the
[Procreate Brush Studio handbook](https://help.procreate.com/procreate/handbook/5.4/brushes/brush-studio-settings).
These descriptions support studying dilution, charge, attack, pull and rendering;
they do not reveal implementation formulas or prove a physical-fluid simulation.

## Checks and limits

The normal unit suite passed (146 files, 1201 tests, 1 skipped).
The opt-in real-corpus diagnostic was run separately against these three extracted
presets. Its zero-unknown-keys assertion **failed**, with 40 unknown keys; the other
19 importer tests passed. This is an exposed compatibility gap, not a passing
fidelity test. The initial diagnostic also discovered a sibling Claude worktree;
it was rerun with `.claude/worktrees/**` excluded, matching the normal npm script.

No Procreate runtime, same-stroke visual comparison, Apple Pencil latency test or
physical iPad performance test was performed. The user's exact watercolor file
is not yet identified. Static inspection cannot establish its individual cause.

## Next implementation slice

Use one self-contained watercolor export as the acceptance case. Record mapped,
unsupported, unknown and active values; handle missing bundled resources visibly.
Compare fixed pressure/speed strokes over clean paper and existing color, both
single-stroke and cross-stroke. Classify archive keys before mapping them. Improve
bounded live color pickup and pigment/charge/accumulation behavior incrementally,
with deterministic replay, Undo, selection masking and stroke-time/memory budgets.
Keep the student controls simple. Do not promise Procreate equivalence from a
successful import or from a new watercolor preset alone.
