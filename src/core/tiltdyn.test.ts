import { describe, expect, it } from 'vitest';
import { cloneBrush, PRESETS, sanitizeBrushExtras, tiltFactors, tiltRamp } from './brush';
import { dabsForStroke } from '../brush/dabs';

const flat = (tiltX: number) => Array.from({ length: 30 }, (_, i) => ({ x: i * 4, y: 0, pressure: 1, tiltX, tiltY: 0, t: i * 8 }));

describe('tilt dynamics', () => {
  it('ramps from the start angle to flat', () => {
    const t = { size: 1, opacity: 0.5, start: 30 };
    expect(tiltRamp(t, 0, 0)).toBe(0);
    expect(tiltRamp(t, 30, 0)).toBe(0);
    expect(tiltRamp(t, 60, 0)).toBeCloseTo(0.5);
    expect(tiltRamp(t, 90, 0)).toBe(1);
    expect(tiltFactors(t, 90, 0)).toEqual({ size: 2, opacity: 0.5 });
    expect(tiltFactors(undefined, 90, 0)).toEqual({ size: 1, opacity: 1 });
    expect(tiltFactors({ size: -0.5, opacity: 0, start: 0 }, 90, 0).size).toBeCloseTo(0.5);
  });

  it('makes dabs bigger and lighter as the pen leans, and leaves upright strokes alone', () => {
    const b = cloneBrush(PRESETS[0]!);
    b.tiltShade = { ...b.tiltShade, enabled: false };
    b.sizeDyn = { ...b.sizeDyn, control: 'off', jitter: 0 }; b.opacityDyn = { ...b.opacityDyn, control: 'off', jitter: 0 }; b.flowDyn = { ...b.flowDyn, control: 'off', jitter: 0 };
    b.taperStart = b.taperEnd = 0;
    const plain = dabsForStroke(b, 1, flat(0), 120)[5]!;
    b.tiltDyn = { size: 1, opacity: 0.5, start: 0 };
    const upright = dabsForStroke(b, 1, flat(0), 120)[5]!, leaning = dabsForStroke(b, 1, flat(90), 120)[5]!;
    expect(upright.size).toBeCloseTo(plain.size);
    expect(upright.alpha).toBeCloseTo(plain.alpha);
    expect(leaning.size).toBeCloseTo(plain.size * 2);
    expect(leaning.alpha).toBeCloseTo(plain.alpha * 0.5);
  });

  it('turns the tip to the lean with azimuth', () => {
    const b = cloneBrush(PRESETS[0]!);
    b.tiltShade = { ...b.tiltShade, enabled: false }; b.followDirection = false; b.angle = 0;
    b.tiltDyn = { size: 0, opacity: 0, start: 0, azimuth: true };
    const pts = flat(0).map(p => ({ ...p, tiltX: 0, tiltY: 40 }));
    expect(dabsForStroke(b, 1, pts, 120)[3]!.angle).toBeCloseTo(Math.PI / 2);
  });

  it('keeps valid tilt settings from a file and drops broken ones', () => {
    const b = cloneBrush(PRESETS[0]!);
    b.tiltDyn = { size: 3, opacity: -1, start: 200, azimuth: true };
    expect(sanitizeBrushExtras(b).tiltDyn).toEqual({ size: 1, opacity: 0, start: 80, azimuth: true });
    (b as { tiltDyn?: unknown }).tiltDyn = { size: 'x' };
    expect(sanitizeBrushExtras(b).tiltDyn).toBeUndefined();
  });
});

describe('dual brush settings', () => {
  it('paints the second brush with the main feel and its own size, tip and spacing', async () => {
    const { dualSettings } = await import('./brush');
    const b = cloneBrush(PRESETS[0]!);
    expect(dualSettings(b)).toBeNull();
    b.size = 40; b.dual = { mode: 'mask', hardness: 0.3, size: 0.5, spacing: 0.8, scatter: 2, roundness: 1, tipImage: 'data:image/png;base64,AA' };
    const d = dualSettings(b)!;
    expect(d).toMatchObject({ size: 20, spacing: 0.8, scatter: 2, hardness: 0.3, tipImage: 'data:image/png;base64,AA', grain: 0 });
    expect(d.dual).toBeUndefined();
    expect(d.sizeDyn.control).toBe(b.sizeDyn.control);
  });
  it('cleans dual settings read from storage', () => {
    const b = cloneBrush(PRESETS[0]!);
    (b as { dual?: unknown }).dual = { mode: 'add', hardness: 2, size: 9, spacing: 0.001, scatter: 99, roundness: 0, follow: 'yes' };
    expect(sanitizeBrushExtras(b).dual).toEqual({ mode: 'add', hardness: 1, size: 4, spacing: 0.02, scatter: 8, roundness: 0.05 });
    (b as { dual?: unknown }).dual = { mode: 'blend', hardness: 1, size: 1, spacing: 1 };
    expect(sanitizeBrushExtras(b).dual).toBeUndefined();
  });
});
