export type Resampling = 'smooth' | 'pixel';
export interface RasterOutput {
  output?: { width: number; height: number };
  resampling?: Resampling;
}
/** Validate before allocating. Never silently alter an explicitly requested output. */
export function outputSize(width: number, height: number, options: RasterOutput, scale = 1, lite = false) {
  const size = options.output ?? { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  if (![size.width, size.height].every(n => Number.isInteger(n) && n >= 1 && n <= 8192) || size.width * size.height > (lite ? 4 : 16) * 1024 * 1024)
    throw new Error('Output size exceeds the image limit. Choose smaller dimensions.');
  if (options.resampling !== undefined && options.resampling !== 'smooth' && options.resampling !== 'pixel') throw new Error('Invalid image scaling method.');
  return { ...size };
}
export function sampling(g: CanvasRenderingContext2D, mode?: Resampling) {
  g.imageSmoothingEnabled = mode !== 'pixel';
  g.imageSmoothingQuality = 'high';
}
