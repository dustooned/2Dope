/**
 * "Keep this look": what it takes to freeze the current pan into the artwork and drop the control
 * without the frame changing.
 *
 * Parallax shows each layer at `shift(layer) + its own matrix`. After the freeze the same picture
 * has to come from positions alone, so each layer's Position moves by the difference between its
 * shift and its parent's (which moves it already), measured in its parent's space. That one rule
 * also covers a child at another depth than its parent, and a camera or guide parented to a layer
 * that moves.
 */
import { activeEffects, outlineTrail, temporalEffect } from './effects';
import { worldMatrix, type Comp, type Layer } from './comp';
import { isAnimated, type Vec2 } from './anim';
import { parallaxController, parallaxMoves, parallaxOffset } from './parallax';

export interface BakePlan {
  /** Why it cannot be done now, in words for a student; null when it can. */
  refusal: string | null;
  /** How far each layer's Position moves, in its own position space. */
  deltas: Map<string, Vec2>;
  /** Pan X, Pan Y or Strength has keys, so the animated pan will be lost: ask first. */
  keyed: boolean;
  /** What will not look quite the same. */
  warnings: string[];
}

/** Is this comp drawn somewhere as part of a group that Parallax moves (so its own is left out)? */
function leftOutSomewhere(comps: ReadonlyMap<string, Comp>, id: string, seen: Set<string> = new Set()): boolean {
  if (seen.has(id)) return false;
  seen.add(id);
  for (const c of comps.values()) {
    for (const l of c.layers) {
      if (l.kind === 'comp' && l.comp === id && (parallaxMoves(c, l) || leftOutSomewhere(comps, c.id, seen))) return true;
    }
  }
  return false;
}

/** Does this group hold a Parallax of its own, at any depth? */
function holdsParallax(comps: ReadonlyMap<string, Comp>, id: string, seen: Set<string> = new Set()): boolean {
  const c = comps.get(id);
  if (!c || seen.has(id)) return false;
  seen.add(id);
  return !!parallaxController(c)?.visible || c.layers.some((l) => l.kind === 'comp' && holdsParallax(comps, l.comp, seen));
}

const names = (layers: Layer[]) => {
  const first = layers.slice(0, 3).map((l) => `“${l.name}”`).join(', ');
  return layers.length > 3 ? `${first} and ${layers.length - 3} more` : first;
};

export function planBake(comps: ReadonlyMap<string, Comp>, c: Comp, frame: number): BakePlan {
  const deltas = new Map<string, Vec2>();
  const warnings: string[] = [];
  const control = parallaxController(c);
  const no = (refusal: string): BakePlan => ({ refusal, deltas: new Map(), keyed: false, warnings: [] });
  if (!control) return no('There is no Parallax here to keep.');
  if (!control.visible) return no('Parallax is off (its control layer is hidden). Turn it on first, or use Remove Parallax.');
  if (control.locked) return no('Unlock the Parallax layer first.');
  if (leftOutSomewhere(comps, c.id)) return no('This group already moves with Parallax outside it, so there is nothing here to keep. Use Remove Parallax here instead.');
  const inner = c.layers.find((l) => l.kind === 'comp' && parallaxMoves(c, l) && holdsParallax(comps, l.comp));
  if (inner) return no(`“${inner.name}” has Parallax of its own inside, which would switch back on. Open that group, use Remove Parallax there, then try again.`);

  for (const l of c.layers) {
    const parent = l.parent ? c.layers.find((x) => x.id === l.parent) : undefined;
    const mine = parallaxOffset(c, l, frame), theirs = parent ? parallaxOffset(c, parent, frame) : [0, 0];
    const dx = mine[0] - theirs[0]!, dy = mine[1] - theirs[1]!;
    if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) continue;
    if (!parent) { deltas.set(l.id, [dx, dy]); continue; }
    // the parent turns and scales Position, so the shift is taken back through it
    const [a, b, d, e] = worldMatrix(c, parent, frame, false);
    const det = a * e - b * d;
    if (Math.abs(det) < 1e-10) return no(`“${parent.name}” is scaled to zero here, so the layers on it cannot keep their place. Change its scale, or move the playhead.`);
    deltas.set(l.id, [(e * dx - d * dy) / det, (a * dy - b * dx) / det]);
  }

  const moving = (l: Layer) => l.kind !== 'null' && l.kind !== 'camera' && parallaxMoves(c, l);
  const locked = c.layers.filter((l) => l.locked && (moving(l) || deltas.has(l.id)));
  if (locked.length) return no(`Unlock ${names(locked)} first. Keep this look needs every moving layer unlocked.`);

  const p = control.parallax!;
  const keyed = !!(p.panX.keys.length || p.panY.keys.length || p.strength.keys.length);
  // effects that draw other frames show the pan's movement; frozen, that movement is gone
  const turning = (l: Layer) => {
    const seen = new Set<string>();
    let id = l.parent;
    while (id && !seen.has(id)) {
      seen.add(id);
      const x = c.layers.find((y) => y.id === id);
      if (x?.transform.rotation.keys.length || (x && isAnimated(x.transform.scale))) return true;
      id = x?.parent ?? null;
    }
    return false;
  };
  const trails = c.layers.filter((l) => moving(l) && (keyed || (deltas.has(l.id) && turning(l)))
    && activeEffects(l).some((e) => temporalEffect(e.type) || outlineTrail(e)));
  if (trails.length) warnings.push(`Echo, motion blur and trails on ${names(trails)} will look different: they drew the pan’s movement, which will be gone.`);

  return { refusal: null, deltas, keyed, warnings };
}
