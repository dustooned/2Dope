import type { App } from '../app';
import { POSE_TESTS, hasPoses, poseDrawingAt, readPoseTest, type PoseTest } from '../core/posetest';

/** Remembered on this device, like what Play does at the end of the range. */
const KEY = '2dope.posetest';
let mode: PoseTest = (() => { try { return readPoseTest(localStorage.getItem(KEY)); } catch { return 'off'; } })();
const installed = new WeakSet<App>();

export const poseTest = (): PoseTest => mode;
export const poseTestLabel = (m: PoseTest = mode): string => POSE_TESTS.find(p => p.id === m)!.label;

export function setPoseTest(app: App, next: PoseTest): void {
  if (next === mode) return;
  mode = next;
  try { localStorage.setItem(KEY, next); } catch { /* optional */ }
  app.requestRender();
  app.onFrameChange();
}

const roles = (app: App) => (id: string) => app.project.drawings.get(id)?.role;

/** Hooks the pose test into playback once per App: the canvas holds poses; nothing else changes. */
export function installPoseTest(app: App): void {
  if (installed.has(app)) return;
  installed.add(app);
  app.playDrawing = () => {
    if (mode === 'off' || app.project.layer.kind !== 'drawings') return null;
    const id = poseDrawingAt(app.project.exposures, roles(app), app.lf, mode);
    const d = id ? app.project.drawings.get(id) : undefined;
    return d && !d.parked ? d : null;
  };
  // say what Play is showing when it starts, so a held pose never looks like a bug
  let was = app.playing;
  const prev = app.onFrameChange;
  app.onFrameChange = () => {
    prev.call(app);
    if (app.playing === was) return;
    was = app.playing;
    if (!was || mode === 'off' || app.project.layer.kind !== 'drawings') return;
    app.onNotice?.(hasPoses(app.project.exposures, roles(app), mode)
      ? `Pose test: ${mode === 'keys' ? 'keys only' : 'keys and breakdowns'}, each held until the next. Turn it off in Range.`
      : 'Pose test is on, but no drawing on this layer is marked Key yet. Mark keys in the options bar, or turn the test off in Range.', undefined, 'posetest');
  };
}
