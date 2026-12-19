/**
 * Palette files students bring from other apps, read into 2Dope palettes (a name and up to 60
 * `#rrggbb` colours): Procreate `.swatches`, Adobe Swatch Exchange `.ase`, Photoshop `.aco`, GIMP /
 * Krita `.gpl`, and plain lists of hex codes (`.hex`, `.txt`, as Lospec offers). Pure and defensive:
 * a file that is not a palette throws `PaletteFileError` with a plain sentence.
 */
import { hsvToRgb, rgbToHex } from './color';
import { readZip } from '../io/zip';

export const PALETTE_MAX = 60;
export const PALETTE_ACCEPT = '.swatches,.ase,.aco,.gpl,.hex,.txt';
export interface ImportedPalette { name: string; colors: string[] }
export class PaletteFileError extends Error {}

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const hex = (r: number, g: number, b: number) => rgbToHex(clamp(r), clamp(g), clamp(b)).toLowerCase();
const baseName = (file: string) => file.replace(/\.[a-z0-9]+$/i, '').trim().slice(0, 40) || 'Imported';

function finish(name: string, colors: string[]): ImportedPalette {
  const unique = [...new Set(colors)].slice(0, PALETTE_MAX);
  if (!unique.length) throw new PaletteFileError('it has no colours in it');
  return { name: name.trim().slice(0, 40) || 'Imported', colors: unique };
}

/** CMYK (0–1) to RGB, the simple way most swatch apps use. */
const cmyk = (c: number, m: number, y: number, k: number) => hex(255 * (1 - c) * (1 - k), 255 * (1 - m) * (1 - k), 255 * (1 - y) * (1 - k));

/** CIE Lab (D50, as Adobe files store it) to sRGB. */
function lab(L: number, a: number, b: number): string {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const f = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = 0.9642 * f(fx), Y = f(fy), Z = 0.8249 * f(fz);
  // Bradford-adapted D50 → linear sRGB
  const r = 3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z, g = -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z, bl = 0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z;
  const gam = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);
  return hex(gam(r), gam(g), gam(bl));
}

/** Adobe Swatch Exchange. Groups become separate palettes; loose colours one more. */
function readAse(bytes: Uint8Array, file: string): ImportedPalette[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 12 || v.getUint32(0) !== 0x41534546) throw new PaletteFileError('it is not an Adobe swatch file');
  const blocks = v.getUint32(8);
  const out: ImportedPalette[] = [];
  let group: { name: string; colors: string[] } | null = null;
  const loose: string[] = [];
  let p = 12;
  const text = (at: number): [string, number] => {
    const n = v.getUint16(at); let s = '';
    for (let i = 0; i < n; i++) { const c = v.getUint16(at + 2 + i * 2); if (c) s += String.fromCharCode(c); }
    return [s, at + 2 + n * 2];
  };
  for (let i = 0; i < blocks && p + 6 <= bytes.length; i++) {
    const type = v.getUint16(p), len = v.getUint32(p + 2), body = p + 6;
    if (body + len > bytes.length) throw new PaletteFileError('the swatch file is cut short');
    if (type === 0xc001) { const [name] = text(body); group = { name, colors: [] }; }
    else if (type === 0xc002) { if (group?.colors.length) out.push(group); group = null; }
    else if (type === 0x0001) {
      const [, at] = text(body);
      const model = String.fromCharCode(bytes[at]!, bytes[at + 1]!, bytes[at + 2]!, bytes[at + 3]!);
      const f = (k: number) => v.getFloat32(at + 4 + k * 4);
      const c = model === 'RGB ' ? hex(f(0) * 255, f(1) * 255, f(2) * 255)
        : model === 'CMYK' ? cmyk(f(0), f(1), f(2), f(3))
        : model === 'LAB ' ? lab(f(0) * 100, f(1), f(2))
        : model === 'Gray' ? hex(f(0) * 255, f(0) * 255, f(0) * 255) : null;
      if (c) (group ? group.colors : loose).push(c);
    }
    p = body + len;
  }
  if (group?.colors.length) out.push(group);
  if (loose.length) out.unshift({ name: baseName(file), colors: loose });
  return out.map((g) => finish(g.name || baseName(file), g.colors));
}

/** Photoshop colour swatches (version 2 has names; version 1 is read when it is alone). */
function readAco(bytes: Uint8Array, file: string): ImportedPalette[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const section = (at: number, named: boolean): [string[], number] | null => {
    if (at + 4 > bytes.length) return null;
    const ver = v.getUint16(at), n = v.getUint16(at + 2);
    if ((ver !== 1 && ver !== 2) || (ver === 2) !== named) return null;
    const colors: string[] = [];
    let p = at + 4;
    for (let i = 0; i < n; i++) {
      if (p + 10 > bytes.length) throw new PaletteFileError('the swatch file is cut short');
      const space = v.getUint16(p), w = [v.getUint16(p + 2), v.getUint16(p + 4), v.getUint16(p + 6), v.getUint16(p + 8)];
      p += 10;
      if (named) { const len = v.getUint32(p); p += 4 + len * 2; }
      const c = space === 0 ? hex(w[0]! / 257, w[1]! / 257, w[2]! / 257)
        : space === 1 ? rgbHex(hsvToRgb({ h: (w[0]! / 65535) * 360, s: w[1]! / 65535, v: w[2]! / 65535 }))
        : space === 2 ? cmyk(1 - w[0]! / 65535, 1 - w[1]! / 65535, 1 - w[2]! / 65535, 1 - w[3]! / 65535)
        : space === 8 ? hex((1 - w[0]! / 10000) * 255, (1 - w[0]! / 10000) * 255, (1 - w[0]! / 10000) * 255) : null;
      if (c) colors.push(c);
    }
    return [colors, p];
  };
  const v1 = section(0, false);
  if (!v1) throw new PaletteFileError('it is not a Photoshop swatch file');
  const v2 = section(v1[1], true);
  return [finish(baseName(file), (v2 ?? v1)[0])];
}
const rgbHex = (c: [number, number, number]) => hex(...c);

/** GIMP / Krita palette: `GIMP Palette`, optional `Name:`, then `R G B name` lines. */
function readGpl(text: string, file: string): ImportedPalette[] {
  const lines = text.split(/\r?\n/);
  if (!/^GIMP Palette/i.test(lines[0]?.trim() ?? '')) throw new PaletteFileError('it is not a GIMP palette');
  let name = baseName(file);
  const colors: string[] = [];
  for (const raw of lines.slice(1)) {
    const l = raw.trim();
    const n = /^Name:\s*(.+)$/i.exec(l);
    if (n) { name = n[1]!; continue; }
    const m = /^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\b/.exec(l);
    if (m) colors.push(hex(+m[1]!, +m[2]!, +m[3]!));
  }
  return [finish(name, colors)];
}

/** Any text with hex codes in it: `ff8800`, `#FF8800`, `#f80`, one or several per line. */
function readHexList(text: string, file: string): ImportedPalette[] {
  const colors: string[] = [];
  for (const m of text.matchAll(/(?:^|[^0-9a-z])#?([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])/gim)) {
    let h = m[1]!.toLowerCase();
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    colors.push(`#${h}`);
  }
  return [finish(baseName(file), colors)];
}

/** Procreate swatches: a zip with Swatches.json (hue, saturation, brightness from 0 to 1). */
async function readSwatches(bytes: Uint8Array, file: string): Promise<ImportedPalette[]> {
  let json: unknown;
  try {
    const zip = await readZip(bytes, { lenient: true });
    const entry = [...zip.keys()].find((k) => /(^|\/)Swatches\.json$/i.test(k));
    if (!entry) throw new Error('no json');
    json = JSON.parse(new TextDecoder().decode(zip.get(entry)!));
  } catch {
    throw new PaletteFileError('it is not a Procreate swatches file');
  }
  const sets = Array.isArray(json) ? json : [json];
  const out: ImportedPalette[] = [];
  for (const set of sets) {
    const s = set as { name?: unknown; swatches?: unknown };
    if (!Array.isArray(s.swatches)) continue;
    const colors: string[] = [];
    for (const w of s.swatches) {
      const c = w as { hue?: unknown; saturation?: unknown; brightness?: unknown } | null;
      if (!c || typeof c.hue !== 'number' || typeof c.saturation !== 'number' || typeof c.brightness !== 'number') continue;
      colors.push(rgbHex(hsvToRgb({ h: c.hue * 360, s: c.saturation, v: c.brightness })));
    }
    if (colors.length) out.push(finish(typeof s.name === 'string' && s.name.trim() ? s.name : baseName(file), colors));
  }
  if (!out.length) throw new PaletteFileError('it has no colours in it');
  return out;
}

/** Read a palette file by its content (the name only breaks ties for plain text). */
export async function readPaletteFile(name: string, bytes: Uint8Array): Promise<ImportedPalette[]> {
  if (bytes.length > 4 * 1024 * 1024) throw new PaletteFileError('it is too big to be a palette');
  const ext = (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase();
  const head = String.fromCharCode(...bytes.subarray(0, 4));
  if (head === 'ASEF') return readAse(bytes, name);
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readSwatches(bytes, name);
  if (ext === 'aco' || (bytes[0] === 0 && (bytes[1] === 1 || bytes[1] === 2))) return readAco(bytes, name);
  const text = new TextDecoder().decode(bytes);
  if (/^\s*GIMP Palette/i.test(text)) return readGpl(text, name);
  if (ext === 'ase' || ext === 'swatches') throw new PaletteFileError('it is not a palette this app can read');
  return readHexList(text, name);
}
