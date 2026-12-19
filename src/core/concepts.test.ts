import { describe, expect, it } from 'vitest';
import { CONCEPT_ASSIGNMENTS, CONCEPT_IDS, conceptGuide, easedSpacing, readConcept } from './concepts';
import { ASSIGNMENT_LIMITS, readAssignment, sampleAssignment } from './assignment';
import { STARTERS } from './projectstarter';

describe('animation concepts', () => {
  it('every concept is a Learn starter with a valid sample assignment within the limits', () => {
    for (const id of CONCEPT_IDS) {
      expect(STARTERS.find(s => s.id === id)?.purpose).toBe('learn');
      const a = sampleAssignment(id)!;
      expect(readAssignment(JSON.parse(JSON.stringify(a)))).toEqual(a);
      const t = CONCEPT_ASSIGNMENTS[id];
      expect(t.brief.length).toBeLessThanOrEqual(ASSIGNMENT_LIMITS.brief);
      expect(t.firstAction.length).toBeLessThanOrEqual(ASSIGNMENT_LIMITS.firstAction);
      expect(t.items.length).toBeLessThanOrEqual(ASSIGNMENT_LIMITS.items);
      for (const item of t.items) expect(item.length).toBeLessThanOrEqual(ASSIGNMENT_LIMITS.item);
    }
    expect(new Set(CONCEPT_IDS.map(id => CONCEPT_ASSIGNMENTS[id].id)).size).toBe(CONCEPT_IDS.length);
    expect(readConcept('learn-arcs')).toBe('learn-arcs');
    expect(readConcept('flipbook')).toBeUndefined();
  });
  it('the bouncing ball keeps its Phase A assignment id', () => {
    expect(sampleAssignment('bouncing-ball')!.id).toBe('sample-bouncing-ball');
  });
  it('eased spacing bunches up at both keys', () => {
    const s = easedSpacing(9);
    expect(s[0]).toBe(0); expect(s[8]).toBeCloseTo(1); expect(s[4]).toBeCloseTo(.5);
    expect(s[1]! - s[0]!).toBeLessThan(s[4]! - s[3]!);
  });
  it('guides stay on the page and the arc stays round on other page shapes', () => {
    for (const id of CONCEPT_IDS) for (const aspect of [16 / 9, 1, 9 / 16]) {
      const g = conceptGuide(id, aspect);
      if (id === 'learn-hit-the-beat') { expect(g).toBeNull(); continue; }
      const guide = g!;
      for (const l of [...guide.lines, ...guide.construction, ...guide.marks.map(m => [m.x, m.y]), ...guide.labels.map(l => [l.x, l.y])]) {
        for (const v of l) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      }
    }
    // in pixels (x scaled by the page shape) every point of the arc is the same distance from the pivot
    for (const aspect of [16 / 9, 1, 9 / 16]) {
      const guide = conceptGuide('learn-arcs', aspect)!;
      const pivot = guide.marks.at(-1)!;
      const distance = (x: number, y: number) => Math.hypot((x - pivot.x) * aspect, y - pivot.y);
      const radius = distance(guide.lines[0]![0], guide.lines[0]![1]);
      expect(guide.marks).toHaveLength(10);
      for (const [x1, y1, x2, y2] of guide.lines) {
        expect(distance(x1, y1)).toBeCloseTo(radius, 6);
        expect(distance(x2, y2)).toBeCloseTo(radius, 6);
      }
      for (const { x, y } of guide.marks.slice(0, -1)) expect(distance(x, y)).toBeCloseTo(radius, 6);
    }
  });
});
