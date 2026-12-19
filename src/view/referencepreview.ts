import type { Project, Drawing } from '../core/project';
import type { Residency } from '../core/residency';
import { frameContent } from '../core/comp';
import { drawComp, releaseScratch } from './composite';
import { captionFontsReady } from './captionfonts';
import { videoFramesReady } from './videoframes';

/** A bounded, independent reference picture; includes visible template guides. */
export async function referenceSnapshot(p: Project, id: string, frame: number, hold: Residency, current: () => boolean): Promise<ImageBitmap | null> {
  const c = p.comps.get(id); if (!c || !current()) return null;
  const pins: Drawing[] = [], canvas = document.createElement('canvas');
  try {
    const content = frameContent(p.comps, c, frame);
    for (const id of content.drawings) {
      if (!current()) return null;
      const d = p.drawing(id); pins.push(d); await hold.pin(d);
    }
    await captionFontsReady(p); await videoFramesReady(p, content.videos);
    if (!current()) return null;
    const scale = Math.min(1, 1600 / Math.max(c.width, c.height));
    canvas.width = Math.max(1, Math.round(c.width * scale)); canvas.height = Math.max(1, Math.round(c.height * scale));
    const g = canvas.getContext('2d')!; g.scale(canvas.width / c.width, canvas.height / c.height);
    drawComp(g, p, c, frame, { planes: 'all', camera: true });
    const bitmap = await createImageBitmap(canvas);
    if (!current()) { bitmap.close(); return null; }
    return bitmap;
  } finally { for (const d of pins) hold.unpin(d); canvas.width = canvas.height = 0; releaseScratch(); }
}
