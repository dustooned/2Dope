# Entering Draw: the motion

2026-11-29 · The feel of going from arranging a shot to drawing on it. Companion to
[MODE-SWITCHING-SPEC-2026-11-29.md](MODE-SWITCHING-SPEC-2026-11-29.md) (the transaction: state,
finish, announce) — this file is only about what moves, in what order, and how long it takes.

Corrected against the fit check recorded in `HANDOFF.md` (2026-11-29): Effects is a floating card,
Inspector and Parallax are columns that resize the stage, Draw/Animate/Timing share one view, `1`–`4`
are holds and Alt+←/→ moves frames. Those facts decide most of what follows.

One idea, three beats: **the chrome leaves, the page settles, the tools arrive.**

## Why it feels different elsewhere

The reference apps keep the drawing surface still and move everything around it: bars change height,
panels leave by their own width, the timeline re-scales, arriving controls stagger in behind the
departure. The canvas is the one thing that never moves, which is what makes a mode change feel like
the room clearing rather than the page being replaced. (The shipped-package evidence is in the study
kept with the research notes, outside this repository.)

What that cannot mean in 2Dope: you cannot tween a column's width (the stage has a `ResizeObserver`
and the canvas would re-lay out every frame), and you must not dim the artwork under a panel, because
the Effects card is opened to judge the picture.

## The three beats

Times are proposals. `--ease-out: cubic-bezier(.2, .8, .2, 1)`.

| Beat | Time | What moves | Notes |
|---|---|---|---|
| **1. Leave** | 0–120 ms | Top-bar groups that do not belong to Draw fade out and drop 8 px; the strip changes to its rail height **once, by class** (no tween); an open Inspector/Parallax slides away on `translateX`; an open Effects card fades and drops 8 px where it sits | The canvas size does not change during this beat |
| **2. Settle** | 80–260 ms | Only when the framing really changes (Motion ↔ a drawing mode): the **view** tweens — `view.x/y/zoom/rot` from the old value to the new over 180 ms, drawn by `App` every frame. The canvas element resizes **once**, after the panel has gone | Draw ↔ Animate ↔ Timing share one view: no framing tween at all, just chrome |
| **3. Arrive** | 200–360 ms | Tool bubbles fade in and rise 6 px with a 25 ms stagger (cap 8 items); the active-pill background slides under the mode button (220 ms); the rail's frame numbers fade in | Nothing arrives before the thing it replaces has gone |

Total ≤ 360 ms for Motion → Draw; ≤ 220 ms for a chrome-only switch between Draw, Animate and
Timing. One curve family, no bounce, no overshoot, no waiting on a render.

### What each destination keeps

| To | Chrome that stays | What changes |
|---|---|---|
| **Draw** | mode row, tool bubbles, strip rail | strip → rail height; asset buttons stay; a drawing-tool panel stays if it was open |
| **Animate** | mode row, tool bubbles, strip | strip grows to its remembered height; clip bars and thumbs appear 60 ms after the strip settles |
| **Timing** | mode row, strip | strip grows; ruler labels thicken; the X-sheet, if open, slides in from the right |
| **Motion** | mode row, inspector dock | strip → rail; the inspector/effects column, if it was open, slides in after the strip has gone |
| **Story** | mode row, board | board rises; no canvas dim — the artwork stays true |

## The minimal-UI rule in Draw

Draw has exactly three pieces of chrome:

1. the mode row, top-left, five buttons;
2. the tool bubbles, one row (two on a phone), 44 px;
3. the strip rail at the bottom: frame numbers, playhead, current frame.

Layers, Colour, Brushes, Effects, Inspector, Assets are panels: opened on demand, closed when
drawing resumes. Auto-hide (`core/autohide.ts`, already built) is the same idea on a slower clock.

No new control appears during the transition. The bar that arrives is the bar that stays.

## Tokens

```css
:root {
  --t-leave: 120ms;
  --t-stage: 180ms;
  --t-arrive: 160ms;
  --t-pill: 220ms;
  --stagger: 25ms;
  --ease-out: cubic-bezier(.2, .8, .2, 1);
}

@media (prefers-reduced-motion: reduce) {
  :root { --t-leave: 0ms; --t-stage: 0ms; --t-arrive: 0ms; --t-pill: 0ms; --stagger: 0ms; }
}
```

Rules:

- Only `transform` and `opacity` animate. Never `width`, `height`, `top` or `margin`.
- The strip's height is the single exception: it changes by a class at the start of beat 1, and its
  content fades inside the new height. No height tween.
- `will-change: transform, opacity` is added for the duration only (a `body` class removed after
  ~400 ms).
- One layer per beat. Bar, strip, panel and tools moving together reads as a shake.
- No dimming of the canvas. If the chrome needs separation, dim the chrome.

## The canvas never scales

Scaling the `<canvas>` resamples pixels and the drawing goes soft. So:

1. "Coming forward" is the chrome leaving and the view tweening, not the canvas growing.
2. The element resizes once, at a frame boundary, after any panel has left.
3. A framing change is a `view` interpolation, drawn by the app:

```ts
// app.ts — one place that animates the view instead of snapping
animateViewTo(target: View, ms = 180): void {
  const from = { ...this.view };
  const token = ++this.viewAnim;
  const t0 = performance.now();
  const step = (now: number) => {
    if (token !== this.viewAnim) return;              // cancelled
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);                 // easeOutCubic
    this.view.x = from.x + (target.x - from.x) * e;   // same for y, zoom, rot
    this.requestRender();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
```

Any pointer down, wheel, pinch or another mode change bumps `viewAnim` and snaps to the end value.

## The pill that slides

The mode row already comes from one list (`core/modes.ts`) through one renderer
(`ui/modebar.ts`). Add a background element behind the buttons and set one variable:

```css
.mode-row { --mode-i: 1; }
.mode-row .pill {
  transform: translateX(calc(var(--mode-i) * 100%));
  transition: transform var(--t-pill) var(--ease-out);
}
```

Buttons never move. On first paint set `--mode-i` with no transition.

## Input wins

- A `pointerdown` on the canvas 80 ms into the transition snaps every animation to its end state and
  then paints. A stroke never waits.
- Two mode changes within 300 ms: the second wins; the first's animations are cancelled (the
  generation counter covers the async half).
- Reduced motion and Escape jump to the end state.
- Escape does **not** change mode: there is no defined "mode to leave to" (`1`–`4` are holds,
  Alt+←/→ moves frames). Escape closes a panel or a sub-mode only.

## What not to animate

- Text, numbers and the project name.
- Clip bars inside the strip (redrawn by the paint path; fading them flashes).
- Panels that are already closed.
- Canvas width or the stage inset. One resize, at the end, never per frame.
- Anything with a spring, bounce or overshoot.

## Acceptance

1. Motion → Draw at 1194×834: strip reaches rail height, groups leave, tools arrive with stagger;
   sampled total ≤ 360 ms.
2. Draw ↔ Animate ↔ Timing: chrome only, ≤ 220 ms, no view change, no canvas resize.
3. The drawing stays sharp through every switch (no canvas transform; one resize at most).
4. A stroke started 80 ms in ends in Draw with every point drawn.
5. Reduced motion: every step instant, end state identical.
6. No dimming of the artwork under any panel or board.
7. At 390×844 the tool bubbles still fit in ≤ 2 rows and the rail stays ≥ 44 px.

## Limits

Design values, not measurements: durations and the 25 ms stagger want tuning on a real iPad at arm's
length with a Pencil. The reference package's own onboarding video for drawing was sampled and is a
static product shot, not a recording of the switch, so the structure (what moves) is evidence-backed
but every timing is a proposal. A fixture can assert order, end state and cancellation; it cannot
judge feel.
