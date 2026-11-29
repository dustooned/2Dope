import type { Workspace } from './workspace';

export interface Mode {
  id: Workspace;
  /** The name on every mode button. */
  label: string;
  /** One line saying what the mode is for (button tooltip and description). */
  help: string;
  /** The same, shorter, for the line beside the Full layout's Tools and Timeline buttons. */
  short: string;
  /** Icon name in ui/icons.ts. */
  icon: string;
}

/** The only list of modes, in the order of a shot: plan it, draw it, time it, move it. */
export const MODES: readonly Mode[] = [
  { id: 'board', label: 'Story', help: 'Story: panels, captions and the animatic', short: 'plan the story', icon: 'board' },
  { id: 'draw', label: 'Draw', help: 'Draw: painting, backgrounds and assets', short: 'paint and create assets', icon: 'draw' },
  { id: 'animate', label: 'Animate', help: 'Animate: draw frames and arrange clips', short: 'draw and arrange frames', icon: 'flipbook' },
  { id: 'time', label: 'Timing', help: 'Timing: holds, marks and the exposure sheet', short: 'adjust exposure', icon: 'time' },
  { id: 'motion', label: 'Motion', help: 'Motion: move layers, keyframes and the camera', short: 'composite and animate', icon: 'motion' },
];
