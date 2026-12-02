import { describe, expect, it } from 'vitest';
import { PaletteFileError, readPaletteFile } from './palettefile';
import { writeZip } from '../io/zip';

const enc = (s: string) => new TextEncoder().encode(s);
/** A tiny byte writer for the binary formats (big-endian, as both Adobe formats are). */
function bytes(build: (w: { u16(n: number): void; u32(n: number): void; f32(n: number): void; str(s: string): void; utf16(s: string): void; raw(s: string): void }) => void): Uint8Array {
  const out: number[] = [];
  const dv = new DataView(new ArrayBuffer(4));
  const w = {
    u16: (n: number) => { out.push((n >> 8) & 255, n & 255); },
    u32: (n: number) => { dv.setUint32(0, n); out.push(...new Uint8Array(dv.buffer)); },
    f32: (n: number) => { dv.setFloat32(0, n); out.push(...new Uint8Array(dv.buffer)); },
    str: (s: string) => { for (const c of s) out.push(c.charCodeAt(0)); },
    utf16: (s: string) => { w.u16(s.length + 1); for (const c of s) w.u16(c.charCodeAt(0)); w.u16(0); },
    raw: (s: string) => { for (const c of s) out.push(c.charCodeAt(0)); },
  };
  build(w);
  return new Uint8Array(out);
}

describe('palette files', () => {
  it('reads Adobe Swatch Exchange: RGB, CMYK, grey, and groups as palettes', async () => {
    const colour = (w: Parameters<Parameters<typeof bytes>[0]>[0], name: string, model: string, vals: number[]) => {
      const len = 2 + (name.length + 1) * 2 + 4 + vals.length * 4 + 2;
      w.u16(0x0001); w.u32(len); w.utf16(name); w.raw(model); for (const v of vals) w.f32(v); w.u16(2);
    };
    const ase = bytes((w) => {
      w.str('ASEF'); w.u16(1); w.u16(0); w.u32(5);
      colour(w, 'red', 'RGB ', [1, 0, 0]);
      w.u16(0xc001); w.u32(2 + ('Skin'.length + 1) * 2); w.utf16('Skin');
      colour(w, 'cyan', 'CMYK', [1, 0, 0, 0]);
      colour(w, 'grey', 'Gray', [0.5]);
      w.u16(0xc002); w.u32(0);
    });
    const p = await readPaletteFile('My colours.ase', ase);
    expect(p).toEqual([{ name: 'My colours', colors: ['#ff0000'] }, { name: 'Skin', colors: ['#00ffff', '#808080'] }]);
  });
  it('reads Photoshop .aco (the named version 2 when present)', async () => {
    const aco = bytes((w) => {
      w.u16(1); w.u16(2); w.u16(0); w.u16(65535); w.u16(0); w.u16(0); w.u16(0); w.u16(0); w.u16(0); w.u16(65535); w.u16(0); w.u16(0);
      w.u16(2); w.u16(1); w.u16(0); w.u16(0); w.u16(32896); w.u16(65535); w.u16(0); w.u32(2); w.u16(65); w.u16(0);
    });
    expect(await readPaletteFile('ps.aco', aco)).toEqual([{ name: 'ps', colors: ['#0080ff'] }]);
    const v1 = aco.subarray(0, 4 + 2 * 10);
    expect(await readPaletteFile('ps.aco', v1)).toEqual([{ name: 'ps', colors: ['#ff0000', '#00ff00'] }]);
  });
  it('reads GIMP / Krita .gpl with its own name', async () => {
    const gpl = 'GIMP Palette\nName: Sunset\nColumns: 4\n# comment\n255 128   0\tOrange\n 10  20  30 Night\n';
    expect(await readPaletteFile('x.gpl', enc(gpl))).toEqual([{ name: 'Sunset', colors: ['#ff8000', '#0a141e'] }]);
  });
  it('reads hex lists in any common shape, without repeats', async () => {
    const txt = 'ff8800\n#00FF00\n;paint.net style: FF0000FF is not a 6-digit code\n#abc, #ABC\n';
    expect((await readPaletteFile('lospec-pal.hex', enc(txt))).map((p) => p.colors)).toEqual([['#ff8800', '#00ff00', '#aabbcc']]);
  });
  it('reads Procreate .swatches (hue, saturation, brightness 0–1)', async () => {
    const json = JSON.stringify([{ name: 'Forest', swatches: [{ hue: 0, saturation: 1, brightness: 1, alpha: 1 }, null, { hue: 1 / 3, saturation: 1, brightness: 0.5 }] }]);
    const file = writeZip([{ name: 'Swatches.json', data: enc(json) }]);
    expect(await readPaletteFile('forest.swatches', file)).toEqual([{ name: 'Forest', colors: ['#ff0000', '#008000'] }]);
  });
  it('keeps at most 60 colours and refuses files with none', async () => {
    const many = Array.from({ length: 80 }, (_, i) => (i * 3).toString(16).padStart(6, '0')).join('\n');
    expect((await readPaletteFile('a.hex', enc(many)))[0]!.colors.length).toBe(60);
    await expect(readPaletteFile('notes.txt', enc('hello there'))).rejects.toThrow(PaletteFileError);
    await expect(readPaletteFile('broken.ase', enc('nope'))).rejects.toThrow(/palette/);
  });
});
