/**
 * Animation concept exercises ("Learn Animation" starters): one principle each, in the order a
 * first 2D animation course meets them. Each carries a See it / Try it brief and a Check it list
 * (the assignment), and most carry a guide drawing: reference geometry on a locked, hideable
 * guide layer, also used for the starter's thumbnail. Principles only; no course or school content.
 */
import type { HandInOutput } from './assignment';
import type { Layer } from './comp';
import type { ProjectPurpose } from './projectstarter';

/** A lesson reference stays legible independently of the storyboard light table. */
export function isLessonGuide(purpose: ProjectPurpose | undefined, layer: Layer): boolean {
  return purpose === 'learn' && layer.kind === 'comp' && layer.guide === true;
}

export const CONCEPT_IDS = ['bouncing-ball', 'learn-hit-the-beat', 'learn-key-poses', 'learn-slow-in-out', 'learn-arcs', 'learn-anticipation', 'learn-walk-cycle', 'learn-staging'] as const;
export type ConceptId = typeof CONCEPT_IDS[number];
export const readConcept = (id: unknown): ConceptId | undefined => CONCEPT_IDS.find(c => c === id);

export interface ConceptText { id: string; title: string; brief: string; firstAction: string; items: string[]; outputs: HandInOutput[] }

const POSE_TEST = 'Pose test: in Range, set Show while playing to Keys only, then play';

export const CONCEPT_ASSIGNMENTS: Record<ConceptId, ConceptText> = {
  'bouncing-ball': {
    id: 'sample-bouncing-ball', title: 'Bouncing ball',
    brief: 'See it: the ball moves farther between drawings as it falls. It squashes on impact and rises to a lower height with each bounce.\n'
      + 'Try it: animate a drop and two smaller bounces in about 12 drawings on twos (two frames per drawing at 24 fps). Start with the top and contact poses. Add in-betweens that bunch up near each high point. Stretch the ball on the fastest part of the fall.\n'
      + 'Check it: turn on onion skin to compare spacing. Play the bounce and watch that each squash touches the floor.',
    firstAction: 'Draw the first high point, the first floor contact and the top of the rebound.',
    items: ['Draw the high points and floor contacts', 'Each rebound reaches a lower height', 'Space drawings closer together near the high points', 'Squash on contact and stretch during fast movement', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-hit-the-beat': {
    id: 'concept-hit-the-beat', title: 'Hit the beat',
    brief: 'See it: animation reads when its big moments land on the sound. A hit is a frame where the picture changes on a beat, a clap or a word.\n'
      + 'Try it: add a sound with Audio · Import sound. Play it and tap Hit on the Marker button each time you hear a hit, or add a beat grid from the BPM in Marker. Then animate a simple shape so something happens on at least 3 hits: a bounce, a squash, a flash.\n'
      + 'Check it: play with the sound on. Keep the shapes simple: this exercise is about timing, not detail.',
    firstAction: 'Import a short sound and mark three clear beats, claps or words.',
    items: ['Mark three audible hits', 'Place a visible change on each marked frame', 'Add a small wind-up before one hit and a settle after one hit', 'Play with sound and adjust any early or late hits', 'Hand in an MP4 with sound and the editable project'],
    outputs: ['video', 'project'],
  },
  'learn-key-poses': {
    id: 'concept-key-poses', title: 'Key poses first',
    brief: 'See it: key poses show the main beats of an action. A breakdown shows how the body moves between two keys.\n'
      + 'Try it: use three or four keys to show a jump, throw or sit. Mark them Key. Test the action, add a Breakdown between each pair of keys, then add the in-betweens.\n'
      + 'Check it: in Range, set Show while playing to Keys only. Can you tell what the character does from the keys alone? Switch back to Every drawing to check the finished motion.',
    firstAction: 'Draw the starting pose and mark it Key.',
    items: ['Draw 3 or 4 key poses, each marked Key', 'Pose test with Keys only: the action reads from the keys alone', 'Add a breakdown between each pair of keys', 'Fill in the in-betweens', 'Every pose has a clear silhouette', 'Hand in an MP4 and the editable project'],
    outputs: ['video', 'project'],
  },
  'learn-slow-in-out': {
    id: 'concept-slow-in-out', title: 'Slow in and slow out',
    brief: 'See it: with equal exposure lengths, small gaps between drawings look slow and large gaps look fast. The guide shows both on one path.\n'
      + 'Try it: draw a ball at each key, then give each dot its own drawing. Keep the ball the same size and hold each of the nine drawings for two frames at 24 fps.\n'
      + 'Check it: onion skin shows the tight gaps near the keys. Hide the guide and play. The ball should leave slowly, speed through the middle and slow down on arrival.',
    firstAction: 'Draw the ball on Key 1 at the left end of the chart.',
    items: ['Draw both keys on the squares', 'Centre the seven in-betweens on the dots', 'Hold each drawing for two frames', 'Hide the guide and play the ease out and ease in', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-arcs': {
    id: 'concept-arcs', title: 'Follow the arc',
    brief: 'See it: a pendulum swings around a fixed pivot. Its weight follows a circular path and slows as it approaches each end.\n'
      + 'Try it: draw the Left key, the Bottom breakdown and the Right key. Keep the rod the same length and place the centre of the weight on each guide mark. Add the return swing. Use the end poses once per loop.\n'
      + 'Check it: onion skin should show a smooth curve, with tight spacing near the ends and wider spacing through the bottom. Play the loop to check both turns.',
    firstAction: 'Connect the Pivot to the Left key and draw the weight centred on the square.',
    items: ['Draw both end keys and the bottom breakdown', 'Keep the pivot fixed and the rod the same length', 'Centre each weight on the arc. The marks bunch up at both ends', 'Play the loop and check for a hitch at either turn', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-anticipation': {
    id: 'concept-anticipation', title: 'Anticipation and follow-through',
    brief: 'See it: before a big action comes a small move the other way (anticipation). After it, loose parts keep going and then settle (follow-through). Together they tell the audience what is about to happen and give the action weight.\n'
      + 'Try it: animate a simple jump, throw or kick. Use the timing strip to plan four beats: rest, wind-up, action and settle. Make the action quick. Let one loose part, such as a tail or sleeve, keep moving briefly after the body lands.\n'
      + 'Check it: watch for a clear wind-up, a quick action and a settle that takes longer than the action.',
    firstAction: 'Draw the resting pose, then the wind-up before the action.',
    items: ['A wind-up in the opposite direction before the action', 'The action is fast: only a few drawings', 'Something overshoots and settles afterwards', 'Hair, a tail or cloth drags behind and catches up', `${POSE_TEST}: rest, wind-up, action and settle read`, 'Hand in an MP4 and the editable project'],
    outputs: ['video', 'project'],
  },
  'learn-walk-cycle': {
    id: 'concept-walk-cycle', title: 'Walk cycle',
    brief: 'See it: on Contact the front heel meets the ground. The body sinks on Down, the free leg passes on Passing, and the body rises to its highest point on Up.\n'
      + 'Try it: read the reference from left to right, then draw one pose per cel in one place on the page. Draw both Contacts first, then the Passing poses, then Down and Up. Swap the legs for the second step. At 24 fps, use about 12 frames per step.\n'
      + 'Check it: loop both steps. The planted foot should hold its place relative to the ground in a travelling walk. In a walk in place, it should sweep backward evenly.',
    firstAction: 'Use the left Contact example to draw your first pose near the centre of the page.',
    items: ['Draw both Contact poses and mark them Key', 'Add the Passing positions and mark them Breakdown', 'Add Down and Up: the hips rise and fall', 'The feet plant without sliding', 'The arms swing opposite the legs', 'The cycle loops with no jump', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-staging': {
    id: 'concept-staging', title: 'Stage the shot',
    brief: 'See it: staging is presenting an idea so it reads at a glance. A clear focal point, a readable silhouette and depth (foreground, middle ground and background) lead the eye.\n'
      + 'Try it: thumbnail three layouts for the same moment. Draw one at full size. Try placing the focal point near a marked crossing. Overlap foreground, middle ground and background shapes to show depth.\n'
      + 'Check it: squint, or fill the main character solid black. Can you still tell what is happening?',
    firstAction: 'Thumbnail three small layout ideas for the same moment.',
    items: ['Make three thumbnail layouts for one moment', 'Choose one layout with a clear focal point', 'Overlap foreground, middle ground and background shapes', 'Check that the main action reads in silhouette', 'Hand in a PNG and the editable project'],
    outputs: ['poster', 'project'],
  },
};

/** Slow in and slow out: where `count` drawings from one key to the next sit, 0..1. */
export function easedSpacing(count: number): number[] {
  const n = Math.max(2, Math.round(count));
  return Array.from({ length: n }, (_, i) => (1 - Math.cos(Math.PI * i / (n - 1))) / 2);
}

type Segment = [number, number, number, number];
export interface ConceptGuide {
  lines: Segment[];
  construction: Segment[];
  marks: { x: number; y: number; key: boolean }[];
  labels: { x: number; y: number; text: string; width?: number }[];
}

export const LESSON_INK = { line: '#233f69', construction: '#526480', key: '#ad4326', halo: '#ffffff' };

/**
 * Guide geometry in page fractions (0..1), as line segments [x1, y1, x2, y2] and centred labels.
 * Curves are short segments; `aspect` (width / height) keeps arcs round on any page shape.
 * Hit the beat has no guide: its reference is the sound.
 */
export function conceptGuide(id: ConceptId, aspect = 16 / 9): ConceptGuide | null {
  const lines: Segment[] = [], construction: Segment[] = [], labels: ConceptGuide['labels'] = [], marks: ConceptGuide['marks'] = [];
  const ground = (y: number, text = 'Ground') => { lines.push([.05, y, .95, y]); labels.push({ x: .14, y: y - .048, text, width: .18 }); };
  const tick = (x: number, y: number, h: number) => lines.push([x, y - h / 2, x, y + h / 2]);
  const mark = ([x, y]: [number, number], key = false) => marks.push({ x, y, key });
  switch (id) {
    case 'learn-hit-the-beat': return null;
    case 'bouncing-ball': ground(.86, 'Floor'); break;
    case 'learn-key-poses':
      ground(.84);
      ['Start', 'Key', 'Key', 'End'].forEach((text, i) => { const x = .17 + i * .22; tick(x, .84, .04); labels.push({ x, y: .91, text }); });
      break;
    case 'learn-slow-in-out': {
      const y = .5, left = .12, right = .88;
      lines.push([left, y, right, y]);
      easedSpacing(9).forEach((t, i) => mark([left + t * (right - left), y], i === 0 || i === 8));
      labels.push({ x: left, y: y - .08, text: 'Key 1', width: .18 }, { x: right, y: y - .08, text: 'Key 2', width: .18 }, { x: .5, y: .64, text: 'One drawing per mark', width: .7 });
      break;
    }
    case 'learn-arcs': {
      // the radius shrinks on a narrow page so the whole swing stays on it
      const px = .5, py = .1, swing = 50 * Math.PI / 180, r = Math.min(.72, .39 * aspect / Math.sin(swing));
      const at = (a: number): [number, number] => [px + r * Math.sin(a) / aspect, py + r * Math.cos(a)];
      for (let i = 0; i < 24; i++) { const a = at(-swing + 2 * swing * i / 24), b = at(-swing + 2 * swing * (i + 1) / 24); lines.push([...a, ...b]); }
      easedSpacing(9).forEach((t, i) => mark(at(-swing + 2 * swing * t), i === 0 || i === 8));
      for (const [a, text] of [[-swing, 'Left key'], [0, 'Bottom breakdown'], [swing, 'Right key']] as const) {
        const [x, y] = at(a);
        construction.push([px, py, x, y]);
        labels.push({ x: Math.max(.15, Math.min(.85, x)), y: y + .067, text, width: a ? .24 : .56 });
      }
      mark([px, py], true);
      labels.push({ x: px, y: .045, text: 'Pivot', width: .4 });
      break;
    }
    case 'learn-anticipation': {
      ground(.8);
      const y = .91, parts: [number, number, string][] = [[.06, .22, 'Rest'], [.22, .42, 'Wind-up'], [.42, .56, 'Action'], [.56, .94, 'Follow-through + settle']];
      lines.push([.06, y, .94, y]);
      for (const [a, b, text] of parts) { tick(a, y, .045); labels.push({ x: (a + b) / 2, y: .966, text, width: b - a - .022 }); }
      tick(.94, y, .045);
      break;
    }
    case 'learn-walk-cycle': {
      lines.push([.05, .86, .95, .86]);
      // Relative hip, knee and foot positions for one step. The last contact starts the next step.
      const poses = [
        { text: 'Contact', hip: .70, legs: [[-.018, -.047, .86], [.022, .049, .86]], arms: [.034, -.034] },
        { text: 'Down', hip: .73, legs: [[-.024, -.038, .83], [.029, .026, .86]], arms: [.026, -.025] },
        { text: 'Passing', hip: .69, legs: [[.028, -.018, .81], [-.009, -.018, .86]], arms: [.007, -.006] },
        { text: 'Up', hip: .65, legs: [[.032, .041, .82], [-.023, -.036, .86]], arms: [-.026, .028] },
        { text: 'Contact', hip: .70, legs: [[.022, .049, .86], [-.018, -.047, .86]], arms: [-.034, .034] },
      ] as const;
      const across = Math.min(1.3, 1 / aspect);
      poses.forEach(({ text, hip, legs, arms }, i) => {
        const x = .14 + i * .18, neck = hip - .092;
        labels.push({ x, y: .93, text, width: .15 });
        lines.push([x, hip, x, neck]);
        const head = (a: number): [number, number] => [x + .017 * across * Math.cos(a), neck - .023 + .023 * Math.sin(a)];
        for (let j = 0; j < 12; j++) lines.push([...head(j * Math.PI / 6), ...head((j + 1) * Math.PI / 6)]);
        legs.forEach(([knee, foot, y], limb) => {
          const strokes = limb === 0 ? construction : lines;
          const kx = x + knee * across, fx = x + foot * across, ky = (hip + y) / 2;
          strokes.push([x, hip, kx, ky], [kx, ky, fx, y], [fx, y, fx + .022 * across, y], [x, neck + .015, x + arms[limb]! * across, hip - .022]);
        });
        const next = poses[i + 1];
        if (next) lines.push([x, hip - .24, x + .18, next.hip - .24]);
        mark([x, hip - .24], i === 0 || i === 4);
      });
      labels.push({ x: .5, y: .325, text: 'Hip height through one step', width: .8 });
      break;
    }
    case 'learn-staging':
      lines.push([1 / 3, .02, 1 / 3, .98], [2 / 3, .02, 2 / 3, .98], [.02, 1 / 3, .98, 1 / 3], [.02, 2 / 3, .98, 2 / 3]);
      for (const x of [1 / 3, 2 / 3]) for (const y of [1 / 3, 2 / 3]) mark([x, y], true);
      labels.push({ x: .5, y: .065, text: 'Try a focal point near a crossing', width: .84 });
      break;
  }
  return { lines, construction, marks, labels };
}
