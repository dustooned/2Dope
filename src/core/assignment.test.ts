import { describe, expect, it } from 'vitest';
import { ASSIGNMENT_LIMITS, assignmentProgress, readAssignment, sampleAssignment } from './assignment';

describe('assignment', () => {
  it('rejects missing, wrong-version and untitled data', () => {
    expect(readAssignment(undefined)).toBeUndefined();
    expect(readAssignment({ version: 2, id: 'a', title: 'T' })).toBeUndefined();
    expect(readAssignment({ version: 1, id: 'bad id', title: 'T' })).toBeUndefined();
    expect(readAssignment({ version: 1, id: 'a', title: '   ' })).toBeUndefined();
  });
  it('bounds text and the checklist, dropping bad and duplicate items', () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, text: `Step ${i}`, done: i === 1 }));
    const a = readAssignment({ version: 1, id: 'a', title: 'x'.repeat(200), brief: 'b'.repeat(5000), firstAction: '  go\n now ',
      checklist: [{ id: 's0', text: '' }, { id: 'dup', text: 'One' }, { id: 'dup', text: 'Two' }, 'junk', ...items], started: 'yes' })!;
    expect(a.title).toHaveLength(ASSIGNMENT_LIMITS.title);
    expect(a.brief).toHaveLength(ASSIGNMENT_LIMITS.brief);
    expect(a.firstAction).toBe('go now');
    expect(a.checklist).toHaveLength(ASSIGNMENT_LIMITS.items);
    expect(a.checklist[0]).toEqual({ id: 'dup', text: 'One', done: false });
    expect(a.checklist.filter(i => i.id === 'dup')).toHaveLength(1);
    expect(a.started).toBe(false);
    expect(assignmentProgress(a)).toEqual({ done: 1, total: 12 });
  });
  it('offers fresh sample copies only for the sample starters', () => {
    for (const id of ['character-model-sheet', 'bouncing-ball', 'six-panel-board']) {
      const a = sampleAssignment(id)!;
      expect(readAssignment(structuredClone(a))).toEqual(a);
      expect(a.checklist.every(i => !i.done)).toBe(true);
    }
    const one = sampleAssignment('bouncing-ball')!; one.checklist[0]!.done = true;
    expect(sampleAssignment('bouncing-ball')!.checklist[0]!.done).toBe(false);
    expect(sampleAssignment('empty')).toBeUndefined();
    expect(sampleAssignment('toString')).toBeUndefined();
  });
});
