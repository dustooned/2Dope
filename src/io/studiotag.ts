import { outputSize } from './outputsize';

export interface StudioTag {
  placement: 'off' | 'footer' | 'corner';
  studio: string;
  title: string;
  scale: number;
  icon: string;
}
export function readStudioTag(raw: unknown): StudioTag {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<StudioTag>;
  return {
    placement: r.placement === 'footer' || r.placement === 'corner' ? r.placement : 'off',
    studio: typeof r.studio === 'string' ? r.studio.slice(0, 80) : '',
    title: typeof r.title === 'string' ? r.title.slice(0, 100) : '',
    scale: typeof r.scale === 'number' && Number.isFinite(r.scale) ? Math.max(.75, Math.min(1.5, r.scale)) : 1,
    icon: typeof r.icon === 'string' && r.icon.length <= 220000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(r.icon) ? r.icon : '',
  };
}
/** The artwork retains its requested dimensions; a footer adds height below it. */
export function studioTagSize(w: number, h: number, tag: StudioTag, lite = false) {
  const band = tag.placement === 'off' ? 0 : Math.max(1, Math.round(Math.min(w, h) * .14 * tag.scale));
  const size = outputSize(w, h + (tag.placement === 'footer' ? band : 0), {}, 1, lite);
  return { ...size, band };
}
export async function studioIcon(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  const image = new Image(); image.src = src;
  await image.decode();
  return image;
}
/** Rasterize imported logos to a bounded PNG, preserving their aspect ratio and transparency. */
export async function importStudioIcon(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error('Choose a PNG, JPEG or WebP icon under 5 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 32 * 1024 * 1024) throw new Error('Choose a smaller studio icon.');
    const k = Math.min(1, 192 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * k)); canvas.height = Math.max(1, Math.round(bitmap.height * k));
    try { canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height); return canvas.toDataURL('image/png'); }
    finally { canvas.width = canvas.height = 0; }
  } finally { bitmap.close(); }
}
export function paintStudioTag(g: CanvasRenderingContext2D, w: number, h: number, tag: StudioTag, icon: HTMLImageElement | null): void {
  if (tag.placement === 'off') return;
  const { band } = studioTagSize(w, h, tag);
  const inset = band * .16, boxW = tag.placement === 'footer' ? w : Math.min(w, Math.max(w * .42, band * 3));
  const x = tag.placement === 'footer' ? 0 : w - boxW - inset;
  const y = tag.placement === 'footer' ? h : h - band - inset;
  g.save(); g.setTransform(1,0,0,1,0,0);
  g.beginPath(); g.rect(x,y,boxW,band); g.clip();
  g.fillStyle = '#fff'; g.fillRect(x,y,boxW,band);
  g.strokeStyle = '#b6bec8'; g.lineWidth = Math.max(1, band / 80); g.strokeRect(x,y,boxW,band);
  let textX = x + inset;
  if (icon) {
    const room = band - inset * 2, k = room / Math.max(icon.naturalWidth, icon.naturalHeight);
    const iw = icon.naturalWidth * k, ih = icon.naturalHeight * k;
    g.drawImage(icon,x+inset+(room-iw)/2,y+(band-ih)/2,iw,ih); textX += room + inset;
  }
  const maxText = Math.max(1,x+boxW-inset-textX);
  g.fillStyle = '#253344'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `600 ${band * .25}px sans-serif`; g.fillText(tag.studio.trim() || 'Studio',textX,y+band*.35,maxText);
  g.font = `${band * .22}px sans-serif`; g.fillText(tag.title.trim() || 'Reference sheet',textX,y+band*.69,maxText);
  g.restore();
}
