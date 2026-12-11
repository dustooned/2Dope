# One-clip animation frames, version 1

## Multi-clip wrapper, version 1

With saved-clip checkboxes selected, the ZIP contains one safe, unique folder per clip.
Each folder contains the single-clip package below. `animations.json` at the root uses
`{format:'2dope-animation-batch',version:1,clips:[{id,name,folder,settings}]}`; settings is
the relative path to that clip.json. A root README describes separate animation imports.
Ranges and loops come from saved metadata; output dimensions, resampling and pivot are
shared batch settings. Folder collisions after filename sanitization get numeric suffixes.
All selected intervals are validated before rendering. Retained PNGs are budgeted across
clips, and the writer avoids per-clip ZIP copies. Errors/cancellation return no batch ZIP.

## Single clip

Share → Sprite Sheet → Sprite output → GDevelop · numbered PNG frames creates a
ZIP with `frames/<safe-name>-00001.png` onward, `clip.json`, and `README.txt`.
Every source tick in the selected range gets an image, including holds. Images are
transparent and untrimmed; composition backgrounds are excluded, painted backgrounds remain.

`clip.json` uses format `2dope-animation-frames`, version 1. It contains the clip name,
FPS, `timeBetweenFrames` in seconds (`1/fps`), loop boolean, output `cell` width/height,
source canvas size, resampling, and fixed pivot in cell-edge pixels. `sourceRange` is
one-based inclusive; each ordered `frames` entry has file, sourceFrame and ticks:1.
Filename numbering restarts at 00001 for each clip, independent of its source range.

This is a manual GDevelop handoff, not a native project/importer. Import images into
one Sprite animation in filename order, set its frame time and loop, then set Origin
on every frame from the pivot. Center is a separate rotation point. See official
[Sprite docs](https://wiki.gdevelop.io/gdevelop5/objects/sprite/) and
[Edit Points](https://wiki.gdevelop.io/gdevelop5/objects/sprite/edit-points/).

Frames and sheet share rendering, resizing, residency, media readiness and cancellation.
Frame export allocates one output cell rather than a whole sheet. Preflight bounds
retained PNGs plus copies/ZIP against device limits; failure or cancellation returns no ZIP.
Saved named ranges are optional composition metadata; selecting one loads the interval,
name and loop setting. The package still contains only one selected clip, not multiple clips.

## Editor pilot still required

Create a 64×64 idle/walk/jump study; export each range separately. Add one clip to a local
GDevelop Sprite in one scene and confirm time, loop, transparency and Origin. Replace
artwork using the same filenames, size, frame count and settings, and confirm timing and
registration remain stable. Repeat for idle/walk/jump before considering multiple clips.
The package/browser checks do not establish that this editor pilot has passed.
