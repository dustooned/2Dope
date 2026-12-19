import { describe, expect, it } from 'vitest';
import { angleOf, turnBetween, wheelSteps, DEG_PER_FRAME } from './scrubwheel';
import { readCanvasView } from './canvasview';

describe('scrub wheel', () => {
  it('measures angles clockwise on screen', () => {
    expect(angleOf(0, 0, 1, 0)).toBe(0);
    expect(angleOf(0, 0, 0, 1)).toBe(90);
  });
  it('takes the short way round across the ±180 seam', () => {
    expect(turnBetween(170, -170)).toBe(20);
    expect(turnBetween(-170, 170)).toBe(-20);
    expect(turnBetween(10, 40)).toBe(30);
  });
  it('steps one frame per notch and carries the rest', () => {
    let r = wheelSteps(0, DEG_PER_FRAME * 0.6);
    expect(r.frames).toBe(0);
    r = wheelSteps(r.carry, DEG_PER_FRAME * 0.6);
    expect(r.frames).toBe(1);
    expect(r.carry).toBeCloseTo(DEG_PER_FRAME * 0.2);
    expect(wheelSteps(0, -DEG_PER_FRAME * 3.5).frames).toBe(-3);
    expect(wheelSteps(0, 360).frames).toBe(24);
  });
  it('is off by default and remembered as a view option', () => {
    expect(readCanvasView(null).scrubWheel).toBe(false);
    expect(readCanvasView({ scrubWheel: true }).scrubWheel).toBe(true);
  });
});
