import { describe, expect, it, vi } from 'vitest';
import { App } from './app';

describe('App playback transport', () => {
  it('can pause during an active edit and ignores a later clock tick', () => {
    const app = Object.create(App.prototype) as App;
    Object.defineProperty(app, 'strokeActive', { value: true });
    app.playing = true;
    app.frame = 3;
    app.onFrameChange = vi.fn();
    app.requestRender = vi.fn();

    app.togglePlay();
    Reflect.get(app, 'tickPlayback').call(app, performance.now());
    expect(app.playing).toBe(false);
    expect(app.frame).toBe(3);
    expect(app.onFrameChange).toHaveBeenCalledTimes(1);
    expect(app.requestRender).toHaveBeenCalledTimes(1);

    app.togglePlay();
    expect(app.playing).toBe(false);
    expect(app.onFrameChange).toHaveBeenCalledTimes(1);
  });

  it('reports the final frame already paused when Play Once finishes during an edit', () => {
    const app = Object.create(App.prototype) as App;
    Object.defineProperties(app, {
      strokeActive: { value: true },
      playbackRange: { value: { start: 2, end: 6 } },
      playClock: { value: { t0: 0, f0: 2 } },
      project: { value: { fps: 10 } },
    });
    app.playing = true;
    app.previewMode = 'once';
    app.frame = 2;
    app.requestRender = vi.fn();
    const changes: [number, boolean][] = [];
    app.onFrameChange = () => changes.push([app.frame, app.playing]);

    Reflect.get(app, 'tickPlayback').call(app, 400);
    expect(changes).toEqual([[5, false]]);
  });
});
