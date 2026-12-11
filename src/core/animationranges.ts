export interface AnimationRange { id: string; name: string; start: number; end: number; loop: boolean }
export const MAX_ANIMATION_RANGES = 64;
/** File endpoints are zero-based, end-exclusive. Fixed frames, not a second timing store. */
export function readAnimationRanges(raw: unknown): AnimationRange[] {
  if (!Array.isArray(raw) || raw.length > MAX_ANIMATION_RANGES) throw new Error('Animation ranges must be a list of up to 64 clips.');
  const ids = new Set<string>(), names = new Set<string>();
  return raw.map(r => {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[a-zA-Z0-9_-]{1,96}$/.test(r.id) || typeof r.name !== 'string') throw new Error('Animation range needs a valid id and name.');
    const name = r.name.trim().normalize('NFKC'), key = name.toLocaleLowerCase();
    if (!name || name.length > 60 || ids.has(r.id) || names.has(key)) throw new Error('Use unique animation names of 1–60 characters.');
    if (!Number.isInteger(r.start) || !Number.isInteger(r.end) || r.start < 0 || r.end <= r.start || r.end > 1_000_000 || typeof r.loop !== 'boolean') throw new Error('Animation range needs a nonempty frame interval and a loop setting.');
    ids.add(r.id); names.add(key); return { id: r.id, name, start: r.start, end: r.end, loop: r.loop };
  });
}
export function saveAnimationRange(ranges: readonly AnimationRange[], range: AnimationRange, length: number): AnimationRange[] {
  if (range.end > length) throw new Error('Keep this animation range inside the composition.');
  return readAnimationRanges(ranges.some(r => r.id === range.id) ? ranges.map(r => r.id === range.id ? range : r) : [...ranges,range]);
}
