/**
 * Animation concept exercises ("Learn Animation" starters): one principle each, in the order a
 * first 2D animation course meets them. Each carries a See it / Try it brief and a Check it list
 * (the assignment), and most carry a guide drawing: reference geometry on a locked, hideable
 * guide layer, also used for the starter's thumbnail. Principles only; no course or school content.
 */
import type { HandInOutput } from './assignment';

export const CONCEPT_IDS = ['bouncing-ball', 'learn-hit-the-beat', 'learn-key-poses', 'learn-slow-in-out', 'learn-arcs', 'learn-anticipation', 'learn-walk-cycle', 'learn-staging'] as const;
export type ConceptId = typeof CONCEPT_IDS[number];
export const readConcept = (id: unknown): ConceptId | undefined => CONCEPT_IDS.find(c => c === id);

export interface ConceptText { id: string; title: string; brief: string; firstAction: string; items: string[]; outputs: HandInOutput[] }

const POSE_TEST = 'Pose test: in Range, set Show while playing to Keys only, then play';

export const CONCEPT_ASSIGNMENTS: Record<ConceptId, ConceptText> = {
  'bouncing-ball': {
    id: 'sample-bouncing-ball', title: 'Bouncing ball',
    brief: 'Animate a ball dropping and bouncing to a stop in about 12 drawings. Show squash on contact, stretch on fast falls and slower spacing at the top of each arc. Use onion skin to check your spacing.',
    firstAction: 'Draw the ball at the top of its first drop.',
    items: ['Draw the key poses: top, contact, top', 'Add in-betweens with tighter spacing near the top', 'Squash on contact, stretch on the fall', 'Play it back and fix any pops', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-hit-the-beat': {
    id: 'concept-hit-the-beat', title: 'Hit the beat',
    brief: 'See it: animation reads when its big moments land on the sound. A hit is a frame where the picture changes on a beat, a clap or a word.\n'
      + 'Try it: add a sound with Audio · Import sound. Play it and tap Hit on the Marker button each time you hear a hit, or add a beat grid from the BPM in Marker. Then animate a simple shape so something happens on at least 3 hits: a bounce, a squash, a flash.\n'
      + 'Check it: play with the sound on. Keep the shapes simple: this exercise is about timing, not detail.',
    firstAction: 'Import your sound, play it and tap Hit on every beat you hear.',
    items: ['Mark at least 3 hits with markers', 'Something changes on every marked hit', 'A small wind-up before one hit', 'A settle after one hit', 'Play with sound: the hits land on the sound', 'Hand in an MP4 with sound and the editable project'],
    outputs: ['video', 'project'],
  },
  'learn-key-poses': {
    id: 'concept-key-poses', title: 'Key poses first',
    brief: 'See it: pose to pose means drawing the storytelling poses first and the drawings between them last. If the keys read on their own, the motion will read.\n'
      + 'Try it: animate one simple action, such as a jump, a throw or sitting down, in 3 or 4 key poses. Mark each one Key in the options bar. Then add a breakdown between each pair (mark it Breakdown) and finally the in-betweens.\n'
      + 'Check it: in Range, set Show while playing to Keys only, then play. Each key holds until the next, so you see the action as poses alone.',
    firstAction: 'Draw the starting pose and mark it Key.',
    items: ['Draw 3 or 4 key poses, each marked Key', 'Pose test with Keys only: the action reads from the keys alone', 'Add a breakdown between each pair of keys', 'Fill in the in-betweens', 'Every pose has a clear silhouette', 'Hand in an MP4 and the editable project'],
    outputs: ['video', 'project'],
  },
  'learn-slow-in-out': {
    id: 'concept-slow-in-out', title: 'Slow in and slow out',
    brief: 'See it: things speed up as they leave a pose and slow down as they arrive. On a spacing chart the drawings bunch up near each key and spread out in the middle.\n'
      + 'Try it: move a ball from Key 1 to Key 2 along the guide in 9 drawings. Put each in-between on the next tick of the chart: close together near the keys, far apart in the middle.\n'
      + 'Check it: turn on onion skin to see your spacing, then hide the guide layer to judge the motion on its own.',
    firstAction: 'Draw the ball on Key 1 at the left end of the chart.',
    items: ['Draw both keys on the chart', 'In-betweens follow the ticks: tight near the keys, wide in the middle', 'Onion skin shows the same spacing on both sides', 'Play it: the ball eases out and eases in', 'Compare with an evenly spaced version', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-arcs': {
    id: 'concept-arcs', title: 'Follow the arc',
    brief: 'See it: natural movement travels on arcs, not straight lines. A swinging pendulum is the clearest example: every drawing sits on the curve, and it slows at both ends of the swing.\n'
      + 'Try it: animate the pendulum swinging from one side to the other and back. Keep the weight on the arc guide, with drawings closer together near the ends of the swing.\n'
      + 'Check it: turn on onion skin. The weights should trace one smooth curve with no bumps.',
    firstAction: 'Draw the pendulum at the left end of its swing.',
    items: ['Draw both ends of the swing as keys', 'The breakdown hangs straight down at the bottom of the arc', 'Every drawing stays on the arc guide', 'Spacing is tighter near the ends of the swing', 'Onion skin traces a smooth curve with no bumps', 'The swing loops: the last drawing leads into the first', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-anticipation': {
    id: 'concept-anticipation', title: 'Anticipation and follow-through',
    brief: 'See it: before a big action comes a small move the other way (anticipation). After it, loose parts keep going and then settle (follow-through). Together they tell the audience what is about to happen and give the action weight.\n'
      + 'Try it: animate a character or a sack jumping, throwing or kicking. Crouch or wind up before the action, make the action fast, then let it overshoot and settle. The bar at the bottom of the guide shows a typical split: a short wind-up, a fast action, a longer settle.',
    firstAction: 'Draw the resting pose, then the wind-up before the action.',
    items: ['A wind-up in the opposite direction before the action', 'The action is fast: only a few drawings', 'Something overshoots and settles afterwards', 'Hair, a tail or cloth drags behind and catches up', `${POSE_TEST}: rest, wind-up, action and settle read`, 'Hand in an MP4 and the editable project'],
    outputs: ['video', 'project'],
  },
  'learn-walk-cycle': {
    id: 'concept-walk-cycle', title: 'Walk cycle',
    brief: 'See it: a walk is a controlled fall. Each step has four positions: Contact (both feet down, legs apart), Down (the weight drops), Passing (one leg passes the other) and Up (the body at its highest). Two steps make one cycle that loops.\n'
      + 'Try it: draw both contacts first, then the passing positions, then down and up. The guide shows the positions and the hips rising and falling. At 24 fps one step takes about 12 frames: try 12 drawings on 2s, or 24 on 1s.\n'
      + 'Check it: play it on a loop and watch the feet. They should plant without sliding.',
    firstAction: 'Draw the first Contact pose at the left of the guide.',
    items: ['Draw both Contact poses and mark them Key', 'Add the Passing positions and mark them Breakdown', 'Add Down and Up: the hips rise and fall', 'The feet plant without sliding', 'The arms swing opposite the legs', 'The cycle loops with no jump', 'Hand in an MP4, a GIF and the editable project'],
    outputs: ['video', 'gif', 'project'],
  },
  'learn-staging': {
    id: 'concept-staging', title: 'Stage the shot',
    brief: 'See it: staging is presenting an idea so it reads at a glance. A clear focal point, a readable silhouette and depth (foreground, middle ground and background) lead the eye.\n'
      + 'Try it: thumbnail three small layouts for one moment first. Pick one and draw it large: put the focal point near a third line, overlap the planes to show depth and keep the main shape readable as a silhouette.\n'
      + 'Check it: squint, or fill the main character solid black. Can you still tell what is happening?',
    firstAction: 'Thumbnail three small layout ideas for the same moment.',
    items: ['Three thumbnail layouts', 'One clear focal point near a third line', 'Foreground, middle ground and background overlap', 'The main shape reads as a solid silhouette', 'Lines and contrast lead the eye to the focal point', 'Hand in a PNG and the editable project'],
    outputs: ['poster', 'project'],
  },
};

/** Slow in and slow out: where `count` drawings from one key to the next sit, 0..1. */
export function easedSpacing(count: number): number[] {
  const n = Math.max(2, Math.round(count));
  return Array.from({ length: n }, (_, i) => (1 - Math.cos(Math.PI * i / (n - 1))) / 2);
}

export interface ConceptGuide { lines: number[][]; labels: { x: number; y: number; text: string }[] }

/**
 * Guide geometry in page fractions (0..1), as line segments [x1, y1, x2, y2] and centred labels.
 * Curves are short segments; `aspect` (width / height) keeps arcs round on any page shape.
 * Hit the beat has no guide: its reference is the sound.
 */
export function conceptGuide(id: ConceptId, aspect = 16 / 9): ConceptGuide | null {
  const lines: number[][] = [], labels: ConceptGuide['labels'] = [];
  const ground = (y: number, text = 'Ground') => { lines.push([.05, y, .95, y]); labels.push({ x: .08, y: y - .02, text }); };
  const tick = (x: number, y: number, h: number) => lines.push([x, y - h / 2, x, y + h / 2]);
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
      easedSpacing(9).forEach((t, i, all) => tick(left + t * (right - left), y, i === 0 || i === all.length - 1 ? .14 : .07));
      labels.push({ x: left, y: y - .1, text: 'Key 1' }, { x: right, y: y - .1, text: 'Key 2' }, { x: .5, y: .3, text: 'Spacing chart: drawings bunch up near the keys' });
      break;
    }
    case 'learn-arcs': {
      // the radius shrinks on a narrow page so the whole swing stays on it
      const px = .5, py = .1, swing = 50 * Math.PI / 180, r = Math.min(.72, .44 * aspect / Math.sin(swing));
      const at = (a: number, rr = r): [number, number] => [px + rr * Math.sin(a) / aspect, py + rr * Math.cos(a)];
      for (let i = 0; i < 24; i++) { const a = at(-swing + 2 * swing * i / 24), b = at(-swing + 2 * swing * (i + 1) / 24); lines.push([...a, ...b]); }
      for (const t of easedSpacing(9)) { const a = -swing + 2 * swing * t; lines.push([...at(a, r - .035), ...at(a, r + .035)]); }
      lines.push([px, py, ...at(0, r - .035)]);
      labels.push({ x: px, y: py - .03, text: 'Pivot' }, { x: px, y: .95, text: 'Keep every drawing on the arc' });
      break;
    }
    case 'learn-anticipation': {
      ground(.8);
      const top = .88, bottom = .95, parts: [number, number, string][] = [[.06, .22, 'Rest'], [.22, .42, 'Wind-up'], [.42, .54, 'Action'], [.54, .94, 'Follow-through and settle']];
      lines.push([.06, top, .94, top], [.06, bottom, .94, bottom]);
      for (const [a, b, text] of parts) { lines.push([a, top, a, bottom]); labels.push({ x: (a + b) / 2, y: top + .045, text }); }
      lines.push([.94, top, .94, bottom]);
      break;
    }
    case 'learn-walk-cycle': {
      ground(.82);
      const poses: [string, number][] = [['Contact', .4], ['Down', .44], ['Passing', .4], ['Up', .36], ['Contact', .4]];
      poses.forEach(([text, hip], i) => {
        const x = .14 + i * .18; tick(x, .82, .05); labels.push({ x, y: .9, text });
        const next = poses[i + 1]; if (next) lines.push([x, hip, x + .18, next[1]]);
      });
      labels.push({ x: .07, y: .37, text: 'Hips' });
      break;
    }
    case 'learn-staging':
      lines.push([1 / 3, .02, 1 / 3, .98], [2 / 3, .02, 2 / 3, .98], [.02, 1 / 3, .98, 1 / 3], [.02, 2 / 3, .98, 2 / 3]);
      labels.push({ x: .5, y: .05, text: 'Thirds: put the focal point near a crossing' }, { x: .12, y: .3, text: 'Background' }, { x: .12, y: .63, text: 'Middle ground' }, { x: .12, y: .96, text: 'Foreground' });
      break;
  }
  return { lines, labels };
}
