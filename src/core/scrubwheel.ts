/**
 * Scrub wheel: a dial you turn to step through frames, one frame per notch. Pure maths; the
 * dial itself is ui/scrubwheel.ts.
 */

/** Degrees of turn per frame: a full turn steps 24 frames. */
export const DEG_PER_FRAME = 15;

/** The angle in degrees (0 = right, clockwise positive on screen) of a point around a centre. */
export function angleOf(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
}

/** The shortest signed turn from one angle to another, in -180..180. */
export function turnBetween(from: number, to: number): number {
  let d = (to - from) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/**
 * Add a turn to what is left over from earlier moves and say how many whole frames that steps
 * (clockwise = forwards). The rest carries to the next move so slow turns still step.
 */
export function wheelSteps(carry: number, turn: number, degPerFrame = DEG_PER_FRAME): { frames: number; carry: number } {
  const total = carry + turn, frames = Math.trunc(total / degPerFrame);
  return { frames, carry: total - frames * degPerFrame };
}
