/**
 * Controls Ask can point at: buttons on screen and rows in App settings. Pure. "Show me" only
 * highlights and focuses the target; it never presses it.
 */
import type { AskEntry } from './ask';
import { MODES } from './modes';

export interface PointTarget {
  /** CSS selector; the first match that is on screen is highlighted. */
  selector: string;
  /** The App settings page to open first. */
  page?: string;
}

export interface ControlEntry extends AskEntry {
  point: PointTarget;
}

const control = (id: string, name: string, text: string, words: string, where: string, selector: string): ControlEntry =>
  ({ id: `control.${id}`, kind: 'command', name, text, words, where, boost: 1.4, point: { selector } });

/** A settings row, found by its data-pref name ("page.row"). */
const pref = (key: string, name: string, text: string, words: string, pageName: string): ControlEntry => {
  const page = key.slice(0, key.indexOf('.'));
  return { id: `pref.${key}`, kind: 'command', boost: 1.2, name, text, words: `setting preference ${words}`, where: `Menu, App settings, ${pageName}`, point: { page, selector: `.app-settings [data-pref="${key}"]` } };
};

export function controlEntries(): ControlEntry[] {
  return [
    control('undo', 'Undo', 'Take back the last change', 'oops mistake back revert', 'the Undo arrow beside the canvas (Ctrl+Z, or tap with two fingers)', '[data-ask="control:undo"]'),
    control('redo', 'Redo', 'Put back what Undo took away', 'forward again', 'the Redo arrow beside the canvas (Ctrl+Shift+Z, or tap with three fingers)', '[data-ask="control:redo"]'),
    control('ripple', 'Ripple', 'A timing change moves everything after it', 'timing push shift later frames', 'Shift+R; its button is on the Full layout’s top bar in Timing and Motion', '[data-ask="control:ripple"]'),
    control('onion', 'Onion skin', 'See the drawings before and after faintly', 'ghost previous next drawing light table', 'the Onion button in the Draw, Animate or Timing tools (O)', '[data-ask="control:onion"]'),
    ...MODES.map((m): ControlEntry => control(`mode.${m.id}`, `${m.label} mode`, m.help, 'workspace screen switch', 'the mode buttons at the top', `[data-ask="workspace:${m.id}"]`)),
    pref('profiles.profile', 'Student profiles', 'Save and choose a whole setup', 'profile setup student class save settings', 'Profiles'),
    pref('interface.level', 'Interface level', 'Minimal, Simple, Studio or Classic', 'layout minimal simple studio classic full focus bars', 'Customize screen'),
    pref('interface.autoHide', 'Auto-hide interface', 'Hide the controls while you draw', 'autohide hide disappear fullscreen clean screen toolbar', 'Customize screen'),
    pref('interface.tabFocus', 'Tab moves between controls', 'Use Tab to move through buttons instead of opening Quick Animate', 'keyboard tab focus accessibility screen reader navigate ada', 'Customize screen'),
    pref('display.textSize', 'Text size', 'Bigger text in menus, settings, the manual and Share', 'text size font bigger larger zoom low vision read magnify ada', 'Display'),
    pref('display.contrast', 'High contrast', 'Brighter text, borders and focus rings', 'contrast bright see hard to read low vision ada', 'Display'),
    pref('display.reduceMotion', 'Reduce motion', 'Stop interface animations and smooth glides', 'motion animation dizzy sick vestibular reduce ada', 'Display'),
    pref('display.calmFlashing', 'Calm flashing effects', 'Hold flashing effects still while you work', 'flash flashing strobe seizure epilepsy photosensitive flicker ada', 'Display'),
    pref('keyboard.singleKeys', 'Single-key shortcuts', 'Turn off shortcuts that are one letter, number or symbol', 'keyboard keys shortcut disable off speech voice dictation accident accessibility ada', 'Keyboard'),
    pref('drawing.inkPaint', 'Ink & Paint', 'Fills colour automatically under your ink', 'auto paint colour automatically', 'Drawing'),
    pref('drawing.quickShape', 'QuickShape', 'Hold at the end of a stroke to make a shape', 'quick shape straight line perfect circle snap', 'Drawing'),
    pref('drawing.quickShapeDelay', 'QuickShape hold', 'How long to hold before a stroke snaps to a shape', 'quick shape delay hold time wait too fast slow snaps by accident', 'Drawing'),
    pref('drawing.fingerPaint', 'Finger paints', 'Draw with a finger as well as the pen', 'finger touch draw no pencil', 'Drawing'),
    pref('interface.quickmenu', 'QuickMenu button', 'Show or hide the QuickMenu button', 'quick menu radial six actions', 'Customize screen'),
    pref('interface.leftHanded', 'Left-handed layout', 'Put brush size, opacity and Undo on the right', 'left handed lefty hand mirror side', 'Customize screen'),
    pref('interface.toolNames', 'Name every tool', 'Words beside the tool icons', 'labels names text icons what is this', 'Customize screen'),
    pref('interface.view-scrubWheel', 'Scrub wheel', 'Show or hide the dial that steps through frames', 'jog dial frames hide', 'Customize screen'),
    pref('interface.view-overview', 'Frames strip', 'Show or hide the strip of drawing thumbnails with play, add and onion skin', 'frame overview thumbnails drawings filmstrip animation assist', 'Customize screen'),
    pref('gestures.rangeHold', 'Hold ruler to set playback range', 'Hold the frame numbers and drag to loop', 'loop range playback ruler hold', 'Gestures'),
    pref('gestures.controls', 'Gesture controls', 'What each touch gesture does, and which are on', 'tap swipe fingers turn off gesture', 'Gestures'),
    pref('workspaces.mode', 'Workspace layout', 'Pin, order and dock the tools of each mode', 'toolbar customise pin dock tools', 'Workspace layout'),
  ];
}
