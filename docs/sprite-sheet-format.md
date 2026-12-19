# Sprite-sheet ZIP and sidecar, version 1

Share → Sprite Sheet creates `<safe-clip-name>-sprites.zip` containing
`<safe-clip-name>.png` and `<safe-clip-name>.json`. The JSON retains the chosen
clip name as text; filenames use the existing export name sanitizer.

The PNG is a transparent, fixed-cell grid (native size by default). Frames are rendered through
the shared export compositor **before** being copied at integer positions into the
sheet. Composition backgrounds are excluded; painted backgrounds remain artwork.
Optional `output: {width, height}` requests an exact size for each cell. Each original-size
frame is resampled independently with `resampling: smooth | pixel` before packing, preventing
neighbor-cell bleed. Pivot coordinates and grid dimensions refer to the output cells. The
version-1 JSON adds optional `sourceCanvas: {width, height}` and `resampling` fields. Existing
readers may ignore them. No trim, spacing, palette conversion or engine adapter is applied.

```json
{
  "format": "2dope-sprite-sheet",
  "version": 1,
  "clip": "walk",
  "image": "walk.png",
  "fps": 12,
  "loop": true,
  "sourceRange": { "start": 1, "end": 8, "convention": "one-based-inclusive" },
  "grid": {
    "columns": 4, "rows": 2, "width": 256, "height": 128,
    "cellWidth": 64, "cellHeight": 64,
    "order": "row-major", "frameCount": 8
  },
  "pivot": { "preset": "bottom-center", "x": 32, "y": 64, "units": "cell-edge-pixels" },
  "frames": [
    { "cell": 0, "sourceFrame": 1, "column": 0, "row": 0, "ticks": 1 }
  ]
}
```

The example abbreviates `frames`: the actual sidecar has one record per source
timeline tick, including repeated poses. Each lasts `1 / fps` seconds. Cell indices,
columns and rows start at zero; source frames start at one. Start and end are both
included. The whole-comp range ignores Motion's preview range; the playback option
resolves that comp's saved playback range using Motion's normal clamping rules.
An explicit range is validated without silently clamping it.

Center is `(cellWidth / 2, cellHeight / 2)` and bottom-center is
`(cellWidth / 2, cellHeight)`, measured from the top-left **cell edge**, with Y down.
A pivot is metadata; all artwork keeps its page coordinates. Unused cells in the
last row are transparent and are outside `frameCount`; skip them when importing.

A 64×64 walk at 12 FPS with pose holds 2, 2, 1 and 3 exports eight cells in order
`A A B B C D D D`, lasting 8/12 seconds. A PNG-only grid import into Godot
`SpriteFrames` uses eight unit-duration frames at 12 FPS. The loop switch and pivot
must be set in the engine by the user; JSON consumption is deferred.

The planner rejects more than 36,000 samples, columns outside 1–256, sheets wider
or taller than 4,096 on Lite / 8,192 otherwise, and allocations beyond conservative
memory estimates. It counts resident planes, missing source planes per frame,
padded/nested compositor scratch, the sheet, encoder/readback and archive copies.
The combined staging/render cap is the smaller of the device budget and 64 MiB
on Lite / 256 MiB otherwise. It refuses rather than changing cell size or timing.
Cancellation discards the result, unpins source drawings, releases render surfaces
and restores the previous effect-cache allowance.

Retro pixels stores `params.pageAnchor: true` for page-anchored ordered dithering.
Missing/false retains the legacy appearance. The normal effect param reader,
project IO, preset snapshots, undo commands and cache signature carry this toggle;
no project schema change is required. Older builds drop this unrecognized parameter
when reading/saving it, as with other newly added effect parameters.
