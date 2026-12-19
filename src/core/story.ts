import type { Comp } from './comp';
import type { Exposure } from './timeline';

/** Editorial identity is independent of artwork and displayed panel numbers. */
export const storyId = (): string => `p${crypto.randomUUID().replaceAll('-', '')}`;
export interface StoryShot { id: string; name: string; start: number; end: number; frames: number }

/** Keep panels distinct, including repeats. Separated shot fragments become independent shots. */
export function identifyPanels(ex: Exposure[], fresh = storyId): Exposure[] {
  const reserved = new Set(ex.flatMap(e => [e.panelId, e.shotId].filter((id): id is string => !!id)));
  const used = new Set<string>(), shots = new Set<string>();
  const next = () => { let id: string; do { id = fresh(); } while (reserved.has(id)); reserved.add(id); return id; };
  let previous: string | undefined, group: string | undefined, name: string | undefined;
  let changed = false;
  const out = ex.map(e => {
    const panelId = e.panelId && !used.has(e.panelId) ? e.panelId : next(); used.add(panelId);
    if (e.shotId !== previous) {
      group = e.shotId ? shots.has(e.shotId) ? next() : e.shotId : undefined;
      if (e.shotId) shots.add(e.shotId);
      name = e.shotName?.trim().slice(0, 60) || undefined;
    }
    previous = e.shotId;
    if (e.panelId === panelId && e.shotId === group && e.shotName === (group ? name : undefined)) return e;
    changed = true;
    const result = { ...e, panelId };
    delete result.shotId; delete result.shotName;
    if (group) { result.shotId = group; if (name) result.shotName = name; }
    return result;
  });
  return changed ? out : ex;
}

export function storyShots(ex: readonly Exposure[]): StoryShot[] {
  const shots: StoryShot[] = [];
  ex.forEach((e, i) => {
    if (!e.shotId) return;
    const last = shots.at(-1);
    if (last?.id === e.shotId && last.end === i - 1) { last.end = i; last.frames += e.length; }
    else shots.push({ id: e.shotId, name: e.shotName || `Shot ${shots.length + 1}`, start: i, end: i, frames: e.length });
  });
  return shots;
}

/** A full editorial copy: new panels and shots, independently editable artwork supplied by caller. */
export function copyStoryPanels(items: readonly Exposure[], drawings: readonly string[], fresh = storyId): Exposure[] {
  const groups = new Map<string, string>();
  return items.map((e, i) => {
    const copy = { ...e, drawing: drawings[i]!, panelId: fresh() };
    if (e.shotId) { if (!groups.has(e.shotId)) groups.set(e.shotId, fresh()); copy.shotId = groups.get(e.shotId)!; }
    return copy;
  });
}

/** Deterministic upgrade of old boards. Resolve old audio occurrence links once, before any edit. */
export function migrateStoryComp(comp: Comp): void {
  for (const layer of comp.layers) {
    if (layer.kind !== 'drawings' || !layer.guide) continue;
    let serial = 0;
    layer.exposures = identifyPanels(layer.exposures, () => `legacy-${++serial}`);
    for (const clip of comp.audio ?? []) {
      const link = clip.link;
      if (!link || link.layer !== layer.id || link.panelId) continue;
      let occurrence = 0;
      const panel = layer.exposures.find(e => e.drawing === link.drawing && occurrence++ === link.occurrence);
      // An already missing legacy occurrence must stay missing, even after a new panel is added.
      clip.link = { ...link, panelId: panel?.panelId ?? 'missing-panel' };
    }
  }
}
