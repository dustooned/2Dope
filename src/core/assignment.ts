/**
 * An assignment that travels with a project: a short brief, the first thing to do and a checklist
 * the student ticks by hand. It is metadata, like the project interface: it is outside artwork
 * History (ticks are not Undo steps) and never limits tools or export formats.
 */
export const ASSIGNMENT_LIMITS = { title: 80, brief: 1200, firstAction: 140, item: 140, items: 12, name: 80 } as const;
export interface AssignmentItem { id: string; text: string; done: boolean }
/** Hand-in bundle files, in the bundle's own order (mirrors io/bundle BUNDLE_STEPS). */
export const HAND_IN_OUTPUTS = ['video', 'poster', 'gif', 'project'] as const;
export type HandInOutput = typeof HAND_IN_OUTPUTS[number];
/** Recommended Hand-in choices. `name` is a file-name pattern with {student} {class} {title} {project} {date}. */
export interface HandInPreset { outputs: HandInOutput[]; name: string }
export const HAND_IN_DEFAULT_NAME = '{student}-{title}';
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
  handIn?: HandInPreset;
}

const text = (v: unknown, max: number): string => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : '';
const line = (v: unknown, max: number): string => text(v, max).replace(/\s+/g, ' ');
const ID = /^[a-zA-Z0-9_-]{1,64}$/;

export function readHandIn(raw: unknown): HandInPreset | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const v = raw as Record<string, unknown>, list = Array.isArray(v.outputs) ? v.outputs : [];
  const outputs = HAND_IN_OUTPUTS.filter(o => list.includes(o));
  if (!outputs.length) return undefined;
  return { outputs, name: line(v.name, ASSIGNMENT_LIMITS.name) || HAND_IN_DEFAULT_NAME };
}

/** File-safe pieces: letters, digits, '-' and '_' only; spaces become '-'. */
const safe = (v: string): string => v.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-');
/**
 * The base name for hand-in files. Missing values drop out with their separators, so an
 * unnamed student never produces "-Bouncing-ball" or "Bouncing-ball--".
 */
export function handInName(pattern: string, values: { student?: string; klass?: string; title?: string; project?: string; date?: Date }): string {
  const d = values.date ?? new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const map: Record<string, string> = { student: values.student ?? '', class: values.klass ?? '', title: values.title ?? '', project: values.project ?? '', date };
  const filled = pattern.replace(/\{(student|class|title|project|date)\}/g, (_, k: string) => safe(map[k]!));
  const out = safe(filled).replace(/[-_]{2,}/g, m => m[0]!).replace(/^[-_]+|[-_]+$/g, '').slice(0, 60).replace(/[-_]+$/, '');
  return out || safe(values.project ?? '').slice(0, 60) || 'hand-in';
}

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
  const handIn = readHandIn(v.handIn);
  return { version: 1, id: v.id, title, brief: text(v.brief, ASSIGNMENT_LIMITS.brief), firstAction: line(v.firstAction, ASSIGNMENT_LIMITS.firstAction), checklist, started: v.started === true, ...(handIn ? { handIn } : {}) };
}

export function assignmentProgress(a: Assignment): { done: number; total: number } {
  return { done: a.checklist.filter(i => i.done).length, total: a.checklist.length };
}

const make = (id: string, title: string, brief: string, firstAction: string, items: string[], outputs: HandInOutput[]): Assignment =>
  ({ version: 1, id, title, brief, firstAction, checklist: items.map((t, i) => ({ id: `step-${i + 1}`, text: t, done: false })), started: false, handIn: { outputs, name: HAND_IN_DEFAULT_NAME } });

/** Built-in sample assignments, keyed by project starter id. Each call returns a fresh copy. */
const SAMPLES: Record<string, () => Assignment> = {
  'character-model-sheet': () => make('sample-model-sheet', 'Character model sheet',
    'Design one character and present it so another artist could draw them on model. Use the sheet areas for a main pose, expressions, details and colour. Keep proportions consistent between views.',
    'Sketch the main pose large in the left area.',
    ['Rough the main pose', 'Draw three expressions', 'Add two close-up details', 'Pick a palette of five to eight colours', 'Write short character notes', 'Hand in a PNG and the editable project'], ['poster', 'project']),
  'bouncing-ball': () => make('sample-bouncing-ball', 'Bouncing ball',
    'Animate a ball dropping and bouncing to a stop in about 12 drawings. Show squash on contact, stretch on fast falls and slower spacing at the top of each arc. Use onion skin to check your spacing.',
    'Draw the ball at the top of its first drop.',
    ['Draw the key poses: top, contact, top', 'Add in-betweens with tighter spacing near the top', 'Squash on contact, stretch on the fall', 'Play it back and fix any pops', 'Hand in an MP4, a GIF and the editable project'], ['video', 'gif', 'project']),
  'six-panel-board': () => make('sample-six-panel', 'Six-panel story',
    'Tell a short moment in six storyboard panels: set up the place, introduce the character, build to a problem and land a clear ending. Write one line of action or dialogue for each panel.',
    'Sketch panel 1: where are we?',
    ['Panel 1: establish the place', 'Panels 2–3: introduce the character and goal', 'Panels 4–5: the problem builds', 'Panel 6: a clear ending', 'Add action or dialogue under every panel', 'Hand in the animatic MP4 and the editable project'], ['video', 'project']),
};
export function sampleAssignment(starter: unknown): Assignment | undefined {
  return typeof starter === 'string' && Object.hasOwn(SAMPLES, starter) ? SAMPLES[starter]!() : undefined;
}
