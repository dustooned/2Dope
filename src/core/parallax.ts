import { valueAt, type Prop, type Vec2 } from './anim';
import type { Comp, Layer, NullLayer } from './comp';

/**
 * Parallax: one shared pan that artwork follows at different speeds.
 *
 * The control is an anchor (null) layer carrying `parallax` (Pan X, Pan Y and Strength, keyed in
 * its own time like any layer property). Each participating artwork layer carries its own `depth`,
 * so copying, duplicating or deleting a layer takes the choice with it and there are no ids to keep
 * in step. The offset is added in comp space on top of the layer's finished transform (see
 * `worldMatrix`), so existing motion is untouched and parents never add it twice.
 *
 * Depth is how far back a layer sits, as a fraction of four camera distances: 0 is the reference
 * plane, 1 is four distances back. Speed falls off with perspective, `1 / (1 + 4 * depth)`, and the
 * artwork's size never changes.
 */

export const PARALLAX_DEPTH_MAX = 2;

export type ParallaxPreset = 'near' | 'middle' | 'far';

export const PARALLAX_PRESETS: { id: ParallaxPreset; label: string; depth: number }[] = [
  { id: 'near', label: 'Near', depth: 0 },
  { id: 'middle', label: 'Middle', depth: 0.25 },
  { id: 'far', label: 'Far', depth: 1 },
];

/** How far a layer at this depth moves, as a share of the pan (1 = all of it). */
export const speedForDepth = (depth: number): number => 1 / (1 + 4 * depth);

export const isDepth = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= PARALLAX_DEPTH_MAX;

/** Kept to six places, so spreading never leaves 0.17000000000000004 in a file. */
export const clampDepth = (d: number): number => (Number.isFinite(d) ? Math.round(Math.max(0, Math.min(PARALLAX_DEPTH_MAX, d)) * 1e6) / 1e6 : 0);

/** The preset this depth is, or null for a value of its own. */
export const presetOfDepth = (depth: number) => PARALLAX_PRESETS.find((p) => Math.abs(p.depth - depth) < 1e-6) ?? null;

/** "Far" or "depth 40%": how a depth reads in a sentence. */
export const depthName = (depth: number): string => presetOfDepth(depth)?.label ?? `depth ${Math.round(depth * 100)}%`;

export type SpreadMode = 'closer' | 'flat' | 'apart';

/** Move depths toward their average (closer, flat) or away from it (apart). */
export function spreadDepths(depths: number[], mode: SpreadMode): number[] {
  if (!depths.length) return [];
  const mean = depths.reduce((a, b) => a + b, 0) / depths.length;
  const k = mode === 'closer' ? 0.85 : mode === 'apart' ? 1.15 : 0;
  return depths.map((d) => clampDepth(mean + (d - mean) * k));
}

export const PARALLAX_STRENGTH_MAX = 200;
export const PARALLAX_PAN_MAX = 100000;

export interface ParallaxControl {
  /** How far the view pans across, in comp pixels (positive: the artwork slides left). */
  panX: Prop<number>;
  /** The same up and down (positive: the artwork slides up). */
  panY: Prop<number>;
  /** Percent of the depth offsets applied (0 = the layers' own motion only). */
  strength: Prop<number>;
}

export type ParallaxKey = keyof ParallaxControl;
export const PARALLAX_KEYS: { key: ParallaxKey; label: string; unit: string }[] = [
  { key: 'panX', label: 'Pan X', unit: 'px' },
  { key: 'panY', label: 'Pan Y', unit: 'px' },
  { key: 'strength', label: 'Strength', unit: '%' },
];

/** The comp's control: the topmost one (only one is used, even if a copy was made). */
export function parallaxController(c: Comp): NullLayer | undefined {
  return c.layers.find((l): l is NullLayer => l.kind === 'null' && !!l.parallax);
}

/** Can this layer be given a depth? Artwork (drawings and groups), not helpers or guides. */
export function parallaxEligible(l: Layer): boolean {
  if (l.kind === 'comp') return !l.guide && !l.adjust;
  return l.kind === 'drawings' && !l.adjust && !l.guide && !l.notes;
}

export interface DepthSource {
  depth: number;
  /** The layer whose choice is used. */
  from: Layer;
  /** own: this layer's choice. Otherwise it travels with another layer. */
  via: 'own' | 'linked' | 'clip' | 'parent';
}

const clipped = (l: Layer) => l.kind === 'drawings' && l.clip === true && !l.guide;

/**
 * The one depth a layer moves at, or null. Its own choice wins; otherwise it travels with what it
 * is drawn with: linked art, the layer it is clipped to, then its parent. Exactly one applies, so
 * a parented or grouped layer is never offset twice. Depth 0 is a real depth (Near), not "none".
 */
export function depthSource(c: Comp, l: Layer, seen: Set<string> = new Set()): DepthSource | null {
  if (seen.has(l.id) || l.kind === 'camera') return null;
  seen.add(l.id);
  // adjustment, board and notes layers never move, not even with a parent
  if (l.kind !== 'null' && !parallaxEligible(l)) return null;
  if (l.kind !== 'null') {
    if (l.depth !== undefined) return { depth: l.depth, from: l, via: 'own' };
    if (l.cel) {
      const mate = c.layers.find((x) => x.cel === l.cel && x.depth !== undefined && parallaxEligible(x));
      if (mate) return { depth: mate.depth!, from: mate, via: 'linked' };
    }
    if (clipped(l)) {
      let i = c.layers.indexOf(l) + 1;
      while (i < c.layers.length && clipped(c.layers[i]!)) i++;
      const base = c.layers[i];
      const got = base && depthSource(c, base, seen);
      if (got) return { ...got, via: 'clip' };
    }
  }
  const parent = l.parent ? c.layers.find((x) => x.id === l.parent) : undefined;
  const got = parent && depthSource(c, parent, seen);
  return got ? { ...got, via: 'parent' } : null;
}

/**
 * Does the comp's Parallax move this layer? Used for groups too: a group that moves does so as one
 * piece, and any Parallax inside it is left out there, so nothing is ever shifted twice.
 */
export function parallaxMoves(c: Comp, l: Layer): boolean {
  return !!parallaxController(c)?.visible && !!depthSource(c, l);
}

/** The shift added to a layer at a comp frame, in comp pixels. Hiding the control turns it off. */
export function parallaxOffset(c: Comp, l: Layer, compFrame: number): Vec2 {
  const control = parallaxController(c);
  if (!control?.visible) return [0, 0];
  const source = depthSource(c, l);
  if (!source) return [0, 0];
  const f = compFrame - control.start, p = control.parallax!;
  const k = speedForDepth(source.depth) * (valueAt(p.strength, f) / 100);
  const x = -valueAt(p.panX, f) * k, y = -valueAt(p.panY, f) * k;
  return [x || 0, y || 0];
}

/**
 * The selected layers a spread works on: unlocked layers with a depth of their own (or their
 * linked art's), one entry for each set of linked art, which always moves together.
 */
export function spreadTargets(c: Comp, ids: readonly string[]): { layer: Layer; depth: number }[] {
  const out: { layer: Layer; depth: number }[] = [];
  const cels = new Set<string>();
  for (const l of c.layers) {
    if (!ids.includes(l.id) || l.locked || !parallaxEligible(l)) continue;
    const s = depthSource(c, l);
    if (!s || (s.via !== 'own' && s.via !== 'linked')) continue;
    if (l.cel) {
      if (cels.has(l.cel)) continue;
      cels.add(l.cel);
    }
    out.push({ layer: l, depth: s.depth });
  }
  return out;
}

/**
 * Depths for layers that join without one, given top first: the top of the stack is Near, the
 * bottom Far, the rest Middle (a single layer starts at Middle).
 */
export function defaultDepths(count: number): number[] {
  const [near, middle, far] = PARALLAX_PRESETS.map((p) => p.depth) as [number, number, number];
  if (count <= 1) return count === 1 ? [middle] : [];
  return Array.from({ length: count }, (_, i) => (i === 0 ? near : i === count - 1 ? far : middle));
}
