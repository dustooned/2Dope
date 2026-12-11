/**
 * An assignment that travels with a project: a short brief, the first thing to do and a checklist
 * the student ticks by hand. It is metadata, like the project interface: it is outside artwork
 * History (ticks are not Undo steps) and never limits tools or export formats.
 */
export const ASSIGNMENT_LIMITS = { title: 80, brief: 1200, firstAction: 140, item: 140, items: 12 } as const;
export interface AssignmentItem { id: string; text: string; done: boolean }
export interface Assignment {
  version: 1;
  /** Stable across copies, so a later class pack update can find it. */
  id: string;
  title: string;
  brief: string;
  firstAction: string;
  checklist: AssignmentItem[];
  /** The student dismissed the first-open card. */
  started: boolean;
}

const text = (v: unknown, max: number): string => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : '';
const line = (v: unknown, max: number): string => text(v, max).replace(/\s+/g, ' ');
const ID = /^[a-zA-Z0-9_-]{1,64}$/;

export function readAssignment(raw: unknown): Assignment | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const v = raw as Record<string, unknown>;
  if (v.version !== 1 || typeof v.id !== 'string' || !ID.test(v.id)) return undefined;
  const title = line(v.title, ASSIGNMENT_LIMITS.title);
  if (!title) return undefined;
  const checklist: AssignmentItem[] = [], ids = new Set<string>();
  for (const item of Array.isArray(v.checklist) ? v.checklist : []) {
    if (checklist.length >= ASSIGNMENT_LIMITS.items) break;
    if (!item || typeof item !== 'object') continue;
    const i = item as Record<string, unknown>, t = line(i.text, ASSIGNMENT_LIMITS.item);
    if (typeof i.id !== 'string' || !ID.test(i.id) || ids.has(i.id) || !t) continue;
    ids.add(i.id); checklist.push({ id: i.id, text: t, done: i.done === true });
  }
  return { version: 1, id: v.id, title, brief: text(v.brief, ASSIGNMENT_LIMITS.brief), firstAction: line(v.firstAction, ASSIGNMENT_LIMITS.firstAction), checklist, started: v.started === true };
}

export function assignmentProgress(a: Assignment): { done: number; total: number } {
  return { done: a.checklist.filter(i => i.done).length, total: a.checklist.length };
}

const make = (id: string, title: string, brief: string, firstAction: string, items: string[]): Assignment =>
  ({ version: 1, id, title, brief, firstAction, checklist: items.map((t, i) => ({ id: `step-${i + 1}`, text: t, done: false })), started: false });

/** Built-in sample assignments, keyed by project starter id. Each call returns a fresh copy. */
const SAMPLES: Record<string, () => Assignment> = {
  'character-model-sheet': () => make('sample-model-sheet', 'Character model sheet',
    'Design one character and present it so another artist could draw them on model. Use the sheet areas for a main pose, expressions, details and colour. Keep proportions consistent between views.',
    'Sketch the main pose large in the left area.',
    ['Rough the main pose', 'Draw three expressions', 'Add two close-up details', 'Pick a palette of five to eight colours', 'Write short character notes', 'Hand in a PNG and the editable project']),
  'bouncing-ball': () => make('sample-bouncing-ball', 'Bouncing ball',
    'Animate a ball dropping and bouncing to a stop in about 12 drawings. Show squash on contact, stretch on fast falls and slower spacing at the top of each arc. Use onion skin to check your spacing.',
    'Draw the ball at the top of its first drop.',
    ['Draw the key poses: top, contact, top', 'Add in-betweens with tighter spacing near the top', 'Squash on contact, stretch on the fall', 'Play it back and fix any pops', 'Hand in an MP4 or GIF and the editable project']),
  'six-panel-board': () => make('sample-six-panel', 'Six-panel story',
    'Tell a short moment in six storyboard panels: set up the place, introduce the character, build to a problem and land a clear ending. Write one line of action or dialogue for each panel.',
    'Sketch panel 1: where are we?',
    ['Panel 1: establish the place', 'Panels 2–3: introduce the character and goal', 'Panels 4–5: the problem builds', 'Panel 6: a clear ending', 'Add action or dialogue under every panel', 'Hand in the storyboard PDF and the editable project']),
};
export function sampleAssignment(starter: unknown): Assignment | undefined {
  return typeof starter === 'string' && Object.hasOwn(SAMPLES, starter) ? SAMPLES[starter]!() : undefined;
}
