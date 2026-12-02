# Retro pixels and sprite-sheet export in 2Dope

December 1, 2026 · Research and proposed implementation · Baseline `55bb519`

Start with one transparent sprite-sheet export and stable ordered dithering. That gives an animator a reliable path from a 2Dope timeline to Godot and gives us a way to test new effect settings in a real loop. Follow with project palettes and optional animated dither for effects such as water, portals, and hit flashes.

## First slice implemented locally (December 1, 2026)

- Retro pixels → Advanced → **Page-anchored ordered pattern** defaults off. The new **Game pixels (page anchored)** starter preset enables it. Absolute cell coordinates account for effect padding; saved effects and existing presets retain their crop-relative result. Scattered diffusion remains unchanged.
- Share → More formats → **Sprite Sheet** offers a clip name, Whole composition / Motion playback range / Explicit frame range, columns, center / bottom-center pivot, and Loop. The native-size fixed grid is transparent; every tick has a cell. A range animation preview and a numbered layout with pivots precede Make; the finished PNG is shown before Save downloads the PNG + JSON ZIP.
- See [sprite-sheet format](sprite-sheet-format.md) for the version-1 sidecar. Source frame numbers are one-based inclusive; cells are zero-based, row-major. Empty cells at the end are excluded from `frameCount`.
- Verification: moving/changing bounds with soft and hard alpha, padding compensation, legacy phase, direct-render equality for all eight cells of the 12 FPS `A A B B C D D D` walk, middle-of-hold excerpts, partial rows, nested transformed shape masks, cancellation/retry, residency failure, limits, project/preset round trips, and the real Share controls. Local Godot 4.6.2 imported the actual exported PNG into eight equal-duration `SpriteFrames` cells at 12 FPS; headless playback verified order and an approximately 2/3-second loop. Detailed final counts and limitations are in the current HANDOFF section.
- Deferred: project/custom palettes, animated dither (including the threshold-pulse acceptance case below), trim/padding packing, hold compression, multiple clips, size overrides, engine adapters and physical iPad/Safari checks. The original research and later proposals below are retained.

## Palettes, creative motion and shading implemented locally (December 1, 2026)

The user approved the next recommended order after the first slice: shared/custom
palettes, threshold and pattern strength, loopable dither, then woodcut/crosshatch.

- Retro pixels can copy any device drawing palette (including imported palettes),
  edit 1–60 hex colors, or extract one palette from a source frame range. Concrete
  colors are stored with each effect and portable preset. Extraction uses the
  owning Residency and shared compositor, excluding this dither effect; at most
  twelve 96-pixel-long-side samples include both endpoints. Progress, cancellation,
  stale-document/panel guards and memory preflight apply. Transparent/mostly
  transparent pixels do not bias the palette.
- Luminance threshold, Pattern strength and Pattern scale are separate from Mix
  and Pixel size. Defaults preserve previous rendering. Pattern strength changes
  ordered offsets or diffusion error; pattern scale affects ordered patterns.
- Static / Threshold pulse supplies deterministic, frame-addressed animation.
  Pulse strength can be keyed; cycle length is an integer number of layer frames.
  The frame-content signature changes while a held drawing pulses. A cycle that
  divides clip length repeats seamlessly; excerpts keep source-frame phase.
- Woodcut lines and Crosshatch shading are original ordered threshold patterns,
  with new starter presets alongside Shimmering pixels. They produce wavy carved
  ridges/intersecting diagonals, not contour following or vector paths.
- Settings appear in Effects and Inspector. See [project format](project-format.md)
  and the manual’s Custom palettes and animated Retro pixels section.
- Validation and final counts are recorded in the current HANDOFF section. The
  original proposals below remain as research history; project-wide shared palette
  identities, automatic live palette linking, more animation modes, ASCII, CMYK
  separations, vector export and engine adapters remain future work.

## What the Dither Boy study found

| Finding | Evidence | Implication for 2Dope |
| --- | --- | --- |
| The supplied Windows package is Dither Boy **6.0.3**, packaged as Electron. | REA identified `resources/app.asar` as the application payload. The version came from its hash-verified `package.json`. | The useful reference is the controls and workflow. 2Dope can build on its existing canvas renderer. |
| The local package separates luminance threshold and processing scale from algorithm-specific options. Its metadata declares selectable Bayer matrix size, diffusion scan direction for Atkinson and Floyd–Steinberg, and diffusion strength control for Atkinson. | Hash-verified `dist/dither-metadata.json`, corroborated by strings in the packaged V8 code cache. | Expose settings by method and distinguish output mix, pixel-block size, threshold, and pattern strength. 2Dope already has multiple matrix sizes and always uses serpentine diffusion, so neither needs to lead the work. |
| The renderer has temporal variation controls for enable, intensity, speed, and pattern. Studio AAA documents animated dithering from a still, palette extraction, live preview, and a reorderable effect stack. | Static inspection of the verified renderer bundle and [Studio AAA’s product documentation](https://studioaaa.com/product/dither-boy/). | A held drawing can animate as an effect. In 2Dope, drive that change from Motion’s frame clock so scrubbing, playback, and exports use the same phase. |
| Studio AAA documents PNG sequence support. Sprite-sheet export was unverified in the inspected build. | [Studio AAA’s version 3 release notes](https://studioaaa.com/dither-boy-v3-0/) and bounded static inspection of 6.0.3. | Fixed sprite cells, stable pivots, and clip timing are 2Dope’s game-export requirements. |

REA found two unpacked files whose SHA-256 hashes differed from the archive declarations, the dither worker loader and the license manifest. The version, effect metadata, and renderer findings come from other entries that passed their digest checks. The app was inspected statically. Exact live behavior and its visual output remain unverified. The proposal uses 2Dope’s own effect model and the ordered and diffusion methods already implemented in the project.

## What 2Dope has today

- **Retro pixels** already offers nine built-in palettes, 18 method choices including flat quantization, grayscale, mix, pixel size, RGB thresholds, and optional hard alpha edges. Numeric settings already use the effect keyframe system. The effect has no automatic temporal phase. [Model](../src/core/effects.ts) · [Dither math](../src/core/dither.ts) · [Compositor effect](../src/view/effects.ts)
- **Ordered dither can shift phase as the artwork bounds change.** The block sampler starts on page-aligned cells at `cx0, cy0`, then the Bayer lookup starts at `0, 0` in the cropped buffer. An eight-cell 50% gray probe produced `.#.#.#.#`. Keeping page phase after a one-cell crop should produce `#.#.#.#`, while the current re-originated input produced `.#.#.#.`. This isolates the sampling issue at the pixel-processor level. A moving sprite in the browser is still a verification case for the eventual fix. [Cell sampling](../src/view/effects.ts#L578) · [Ordered lookup](../src/core/dither.ts#L177)
- **Share** exports transparent numbered PNGs, APNG, and GIF. The PNG sequence already renders with the shared compositor and can reuse rendered bytes for holds. Its options are whole animation or selected drawings. Motion’s playback range is a separate preview feature. A sprite export can add an explicit **Use playback range** choice and reuse the validated range conventions in Hand-in bundle. [PNG sequence writer](../src/io/exportseq.ts) · [Motion range](../src/ui/playbackrange.ts) · [Bundle planner](../src/io/bundle.ts)

## Proposed slices

### 1. A game-ready baseline

**Effects → Retro pixels.** Add a page-anchored ordered mode and use it in the new game preset. Pass the absolute cell origin to the threshold lookup. Phase should stay stable in its layer’s page coordinates as opaque bounds change. A layer effect follows a transformed layer, while an adjustment layer can apply the look to what lies beneath it in the composition. Preserve the current crop-relative result for saved effects and presets. Verify partially transparent pixels and existing hard-edge behavior. Make any deliberate phase animation opt-in.

**Share → Sprite Sheet.** Export one named animation over a whole comp or an explicit frame range to a transparent, row-major PNG grid. Start with native-size fixed cells and an adjustable column count. Offer a grid preview and an animation preview over transparency. Use the comp’s frame rate and a cell-local pivot that stays fixed throughout the range, with center and bottom-center presets. A ZIP can pair the PNG with a small versioned JSON sidecar carrying clip name, loop flag, FPS, source range, grid dimensions, pivot, and cell/frame mapping. Default to preserving every timeline sample as a cell, including holds, so rectangular grid import preserves timing without a helper script.

Reuse `drawComp`, frame-content residency, video-frame readiness, and export progress/cancellation patterns. Render and dither the frames individually before placing them on the sheet. This prevents the sheet position or neighboring sprites from changing a frame’s dither phase. Use integer placement. Check canvas dimensions and working-memory limits before allocation, count the sheet and frame scratch buffers, and give the user a way to shorten the range or change the layout. Verify a native-size export byte-for-byte at the cell level against the same frame rendered directly. [Shared renderer](../src/view/composite.ts) · [PNG rendering and pinning](../src/io/exportseq.ts)

**Example for a DMA game exercise.** A `walk` comp at 12 FPS has four poses held for two, two, one, and three ticks. A 4 × 2 sheet of 64 × 64 cells is 256 × 128 pixels and runs for 8/12 of a second. The frame-to-pose order is `A A B B C D D D`; bottom-center is at `(32, 64)` in cell-edge coordinates. In Godot, add the sheet to an `AnimatedSprite2D` via `SpriteFrames`, select a 4 × 2 grid, and set the clip to 12 FPS. The PNG grid supports manual import. A later adapter could read the JSON and create the animation, with relative durations of 2, 2, 1, and 3 if it uses only one texture per pose. [Godot’s sprite-sheet tutorial](https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html) · [Godot’s frame timing reference](https://docs.godotengine.org/en/stable/classes/class_spriteframes.html)

### 2. Project palettes and creative motion

| Control | Proposed behavior |
| --- | --- |
| **Palette** | Start with built-ins or copy colors from a 2Dope palette. Add **Extract from range** by sampling a bounded set of frames and saving the resulting colors with the effect or preset. Reuse one palette throughout the clip to avoid per-frame palette changes. Check the existing extraction and quantization code before adding another generator. |
| **Luminance threshold** | Add a keyable neutral-at-zero control for pushing the light/dark split across channels. Keep the existing RGB thresholds for color tuning. |
| **Pattern strength** | Scale the ordered threshold offset or propagated diffusion error before quantization. Leave **Mix** to blend the result with the original. At 100% mix, every visible RGB output is from the chosen palette at the effect stage. Later layer blending or resampling can introduce intermediate colors, so a strict-palette export would need an explicit final quantization pass. |
| **Pattern motion** | Start with **Static** and one deterministic **Threshold pulse** mode. Give the pulse a strength and cycle length resolved in timeline frames. A cycle that divides the clip length repeats at the seam without adding a duplicate endpoint. Use the shared effect evaluator and cache signature so out-of-order rendering and exports come back to the same phase. Add stepped or seeded variation later if the pulse is useful in practice. |

### 3. Engine workflow after the grid export works

Add multiple named clips, a Godot `SpriteFrames` adapter, and optional fixed sampling or hold compression. Add trim and padding together when the runtime path can preserve the cell origin and pivot after trimming. Prioritize import of a finished PNG sequence or sheet for round trips once export is verified. A single fixed grid remains usable in Godot without an adapter.

## Acceptance checks for a future implementation

| Fixture | Expected result |
| --- | --- |
| Walk cycle with shifting bounds and asymmetric alpha. | A stationary page-space sample keeps its ordered phase as the opaque bounds shift. Soft alpha survives on the regular setting and hard edges remain deliberate. The feet stay registered when the sheet plays. |
| Static drawing with an eight-tick threshold pulse, then export from a range starting mid-scene. | Out-of-order scrubbing and sheet generation yield identical pixels at the same source frames. A full-cycle range closes at the intended phase. Still settings keep the same output throughout the hold. |
| Nested sprite comp with transforms, a shape mask, and a held drawing. | Preview and export show the same visible pixels with transparency. Holds consume the right number of ticks. Sheet packing introduces no sampling, clipping, or cross-cell contamination. |
| Saved effect from before this work, then new game preset saved and reopened. | The old effect displays the same pixels. The new preset retains its palette and sampling origin in its project data. |
| Godot import and device limits. | Verify the sample in a real Godot project. Try an oversized sheet and a cancel/retry on desktop and a constrained browser, including iPad Safari when available. |

## REA evidence references

| Inspection | Retained evidence ID |
| --- | --- |
| Desktop application inventory | `ev_ffac8ac1c11b01cda89451eb5083b83a2e271b90fc39b0d6f26947977a59c33d` |
| ASAR inventory and integrity evidence | `ev_0de89bc55ffeb2c440eb1cebdf02797578f0543f1c02e8a88d6a98133866112e` |
| Verified renderer AST structure | `ev_7c5c311ba42f78af735cc69b74e34a1683bf4f49239b22e7a3fddb645d8a7326` |
| V8 cache strings corroborating dither controls | `ev_52cc9be80d7bd032bed72c991430f4b8c25c801fd34ac28b22c64ff28a1dfcf4` |
