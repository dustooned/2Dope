/**
 * Changing a Motion value by number: Keep proportions for Scale (a layer's chain lock, on unless
 * turned off) and the step sizes shared by dragging a value and the arrow keys. Pure.
 */
export type Pair = [number, number];

/**
 * Scale with Keep proportions: one part becomes `next` and the other follows by the same ratio.
 * From 0 there is no ratio to keep, so both take `next`.
 */
export function linkedScale(start: Pair, part: 0 | 1, next: number): Pair {
  const a = start[part], b = start[part ? 0 : 1];
  if (Math.abs(a) < 1e-9) return [next, next];
  const other = b * (next / a);
  return part ? [other, next] : [next, other];
}

/** Which part an X / Y edit changed: 0, 1, or null when both (or neither) did. */
export function changedPart(before: Pair, after: Pair): 0 | 1 | null {
  const x = Math.abs(after[0] - before[0]) > 1e-9, y = Math.abs(after[1] - before[1]) > 1e-9;
  return x && !y ? 0 : y && !x ? 1 : null;
}

/** An X / Y value after an edit, keeping proportions when the layer's lock is on and only one part was typed. */
export function keepProportions(before: Pair, after: Pair, linked: boolean): Pair {
  const part = linked ? changedPart(before, after) : null;
  return part === null ? after : linkedScale(before, part, after[part]);
}

/** Modifier keys on a drag or an arrow key: Shift ×10, Alt (or Ctrl / Cmd) ×0.1. */
export const stepScale = (e: { shiftKey: boolean; altKey: boolean; ctrlKey?: boolean; metaKey?: boolean }): number =>
  e.shiftKey ? 10 : e.altKey || e.ctrlKey || e.metaKey ? 0.1 : 1;
