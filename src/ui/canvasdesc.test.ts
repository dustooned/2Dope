import { describe, expect, it } from 'vitest';
import { canvasDescription } from './canvasdesc';

describe('canvas description', () => {
  it('names the mode, frame, layer and tool in plain words', () => {
    expect(canvasDescription({ workspace: 'draw', frame: 0, length: 30, layer: 'Drawing', tool: 'brush' })).toBe('Draw mode, frame 1 of 30, layer Drawing, tool Brush.');
  });
  it('never says a frame past the end, and leaves out what it does not know', () => {
    expect(canvasDescription({ workspace: 'motion', frame: 4, length: 0, tool: 'pen', project: 'Walk cycle' })).toBe('Motion mode, frame 5 of 5, tool Vector, project Walk cycle.');
  });
});
