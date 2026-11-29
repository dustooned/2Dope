import { valueAt, type Prop, type Vec2 } from './anim';
import type { Comp, Layer, NullLayer } from './comp';

/**
 * Parallax: one shared pan that artwork follows at different speeds.
 *
 * The control is an anchor (null) layer carrying `parallax` (Pan X and Strength, keyed in its own
 * time like any layer property). Each participating artwork layer carries its own
 * `parallaxDepth`, so copying, duplicating or deleting a layer takes the choice with it and there
 * are no ids to keep in step. The offset is added in comp space on top of the layer's finished
 * transform (see `worldMatrix`), so existing motion is untouched and parents never add it twice.
 */

export type ParallaxDepth = 'near' | 'middle' | 'far';

export const PARALLAX_DEPTHS: { id: ParallaxDepth; label: string; factor: number }[] = [
  { id: 'near', label: 'Near', factor: 1 },
  { id: 'middle', label: 'Middle', factor: 0.5 },
  { id: 'far', label: 'Far', factor: 0.2 },
];

export const PARALLAX_STRENGTH_MAX = 200;

export interface ParallaxControl {
  /** How far the view pans, in comp pixels (positive: the artwork slides left). */
  panX: Prop<number>;
  /** Percent of the depth offsets applied (0 = the layers' own motion only). */
  strength: Prop<number>;
}

export type ParallaxKey = keyof ParallaxControl;
export const PARALLAX_KEYS: { key: ParallaxKey; label: string; unit: string }[] = [
  { key: 'panX', label: 'Pan X', unit: 'px' },
  { key: 'strength', label: 'Strength', unit: '%' },
];

export const isDepth = (v: unknown): v is ParallaxDepth => PARALLAX_DEPTHS.some((d) => d.id === v);
export const depthInfo = (d: ParallaxDepth) => PARALLAX_DEPTHS.find((x) => x.id === d)!;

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
  depth: ParallaxDepth;
  /** The layer whose choice is used. */
  from: Layer;
  /** own: this layer's choice. Otherwise it travels with another layer. */
  via: 'own' | 'linked' | 'clip' | 'parent';
}

const clipped = (l: Layer) => l.kind === 'drawings' && l.clip === true && !l.guide;

/**
 * The one depth a layer moves at, or null. Its own choice wins; otherwise it travels with what it
 * is drawn with: linked art, the layer it is clipped to, then its parent. Exactly one applies, so
 * a parented or grouped layer is never offset twice.
 */
export function depthSource(c: Comp, l: Layer, seen: Set<string> = new Set()): DepthSource | null {
  if (seen.has(l.id) || l.kind === 'camera') return null;
  seen.add(l.id);
  // adjustment, board and notes layers never move, not even with a parent
  if (l.kind !== 'null' && !parallaxEligible(l)) return null;
  if (l.kind !== 'null') {
    if (l.parallaxDepth) return { depth: l.parallaxDepth, from: l, via: 'own' };
    if (l.cel) {
      const mate = c.layers.find((x) => x.cel === l.cel && x.parallaxDepth && parallaxEligible(x));
      if (mate) return { depth: mate.parallaxDepth!, from: mate, via: 'linked' };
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
  const x = -valueAt(p.panX, f) * depthInfo(source.depth).factor * (valueAt(p.strength, f) / 100);
  return [x || 0, 0];
}

/**
 * Depths for layers that join without one, given top first: the top of the stack is Near, the
 * bottom Far, the rest Middle (a single layer starts at Middle).
 */
export function defaultDepths(count: number): ParallaxDepth[] {
  if (count <= 1) return count === 1 ? ['middle'] : [];
  return Array.from({ length: count }, (_, i) => (i === 0 ? 'near' : i === count - 1 ? 'far' : 'middle'));
}
