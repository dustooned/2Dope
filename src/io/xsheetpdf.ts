/**
 * A printable exposure sheet (X-sheet) as a PDF: one row per frame, one column per drawing
 * layer, the way animation is timed on paper. A drawing's number is written on the frame it
 * starts; a line runs down the frames it is held; an empty cell means the layer shows nothing.
 * A heavier rule marks every second. Exposure notes go in the Action / notes column.
 */
import { contentFrameAt, drawingOf, type Comp, type DrawingsLayer } from '../core/comp';
import { locate, totalFrames } from '../core/timeline';
import { PdfPage, writePdf, wrapText } from './pdf';

export interface XSheetColumn { name: string; /** Per frame: the drawing number where one starts, '|' while held, '' when empty. */ cells: string[] }
export interface XSheetData { title: string; fps: number; frames: number; columns: XSheetColumn[]; notes: string[] }

const EMPTY = new Map<string, Comp>();

/** The sheet's contents, bottom layer first (column A is the bottom of the stack, as on paper). */
export function xsheetData(comp: Comp, numberOf: (drawing: string) => number | undefined, frames: number, title: string): XSheetData {
  const layers = comp.layers.filter((l): l is DrawingsLayer => l.kind === 'drawings' && !l.video).slice().reverse();
  const notes: string[][] = Array.from({ length: frames }, () => []);
  const columns = layers.map((l) => {
    const cells: string[] = [];
    let prev: string | null = null;
    for (let f = 0; f < frames; f++) {
      const id = drawingOf(l, f);
      if (id === null) { cells.push(''); prev = null; continue; }
      const lf = contentFrameAt(l, f, totalFrames(l.exposures), EMPTY);
      const at = lf === null ? null : locate(l.exposures, lf);
      const starts = id !== prev || (at !== null && at.offset === 0 && f > 0 && cells[f - 1] !== '');
      cells.push(starts ? String(numberOf(id) ?? '?') : '|');
      const note = at && at.offset === 0 ? l.exposures[at.index]?.note?.trim() : '';
      if (note && starts) notes[f]!.push(layers.length > 1 ? `${l.name}: ${note}` : note);
      prev = id;
    }
    return { name: l.name, cells };
  });
  return { title, fps: comp.fps, frames, columns, notes: notes.map((n) => n.join(' · ')) };
}

const PAGE_W = 612, PAGE_H = 792, MARGIN = 36, ROW_H = 13, HEAD = 74, FRAME_W = 34, NOTE_W = 170, COL_W = 38, MAX_COLS = 10;
export const XSHEET_ROWS_PER_PAGE = Math.floor((PAGE_H - MARGIN - HEAD - MARGIN) / ROW_H);

/** Width of Helvetica text, close enough to wrap notes (average glyph ≈ 0.5 em). */
const measure = (s: string, size: number) => s.length * size * 0.5;

/** Lay the sheet out on US Letter pages: frames down the page, layers across (10 per page). */
export function xsheetPdf(data: XSheetData): { pdf: Uint8Array; pages: number } {
  const rows = XSHEET_ROWS_PER_PAGE;
  const colGroups: XSheetColumn[][] = [];
  for (let i = 0; i < Math.max(1, data.columns.length); i += MAX_COLS) colGroups.push(data.columns.slice(i, i + MAX_COLS));
  const frameChunks = Math.max(1, Math.ceil(data.frames / rows));
  const total = frameChunks * colGroups.length, pages: PdfPage[] = [];
  const letter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `${String.fromCharCode(64 + Math.floor(i / 26))}${String.fromCharCode(65 + (i % 26))}`);
  for (let fc = 0; fc < frameChunks; fc++) {
    for (let g = 0; g < colGroups.length; g++) {
      const cols = colGroups[g]!, page = new PdfPage(PAGE_W, PAGE_H), n = pages.length + 1;
      const f0 = fc * rows, f1 = Math.min(data.frames, f0 + rows);
      page.text(MARGIN, MARGIN + 12, data.title || 'Exposure sheet', 14, { bold: true });
      page.text(MARGIN, MARGIN + 28, `${data.frames} frames · ${data.fps} fps · ${secs(data.frames, data.fps)}`, 9, { gray: 0.3 });
      page.text(PAGE_W - MARGIN - 70, MARGIN + 12, `Sheet ${n} of ${total}`, 9, { gray: 0.3 });
      const top = MARGIN + HEAD, x0 = MARGIN, noteX = x0 + FRAME_W, colX = noteX + NOTE_W;
      // column heads
      const headY = top - 8;
      page.text(x0 + 2, headY, 'Frame', 8, { bold: true });
      page.text(noteX + 3, headY, 'Action / notes', 8, { bold: true });
      cols.forEach((c, i) => {
        const index = g * MAX_COLS + i;
        page.text(colX + i * COL_W + 3, headY - 10, letter(index), 8, { bold: true });
        page.text(colX + i * COL_W + 3, headY, fit(c.name, COL_W - 5, 7), 7, { gray: 0.25 });
      });
      const width = FRAME_W + NOTE_W + cols.length * COL_W, height = (f1 - f0) * ROW_H;
      page.rect(x0, top, width, height, 0, 0.9);
      // rows
      for (let f = f0; f < f1; f++) {
        const y = top + (f - f0) * ROW_H;
        const second = f > 0 && f % data.fps === 0;
        if (f > f0) page.line(x0, y, x0 + width, y, second ? 0 : 0.7, second ? 1.1 : 0.3);
        page.text(x0 + 3, y + ROW_H - 3.5, String(f + 1), 7.5, { gray: (f + 1) % data.fps === 1 || data.fps === 1 ? 0 : 0.35 });
        const note = data.notes[f];
        if (note) page.text(noteX + 3, y + ROW_H - 3.5, wrapText(note, NOTE_W - 6, (s) => measure(s, 7), 1)[0] ?? '', 7);
        cols.forEach((c, i) => {
          const cell = c.cells[f] ?? '', cx = colX + i * COL_W;
          if (cell === '|') page.line(cx + COL_W / 2, y, cx + COL_W / 2, y + ROW_H, 0, 0.9);
          else if (cell) page.text(cx + COL_W / 2 - measure(cell, 8.5) / 2, y + ROW_H - 3.5, cell, 8.5, { bold: true });
        });
      }
      // column rules
      page.line(noteX, top, noteX, top + height, 0, 0.6);
      cols.forEach((_, i) => page.line(colX + i * COL_W, top, colX + i * COL_W, top + height, 0, 0.6));
      if (!cols.length) page.text(colX + 4, top + 12, 'No drawing layers', 8, { gray: 0.4 });
      pages.push(page);
    }
  }
  return { pdf: writePdf(pages, [], data.title || 'Exposure sheet'), pages: pages.length };
}

function secs(frames: number, fps: number): string {
  const s = Math.floor(frames / fps), r = frames % fps;
  return r ? `${s}s ${r}f` : `${s}s`;
}

function fit(s: string, w: number, size: number): string {
  if (measure(s, size) <= w) return s;
  let t = s;
  while (t.length > 1 && measure(`${t}…`, size) > w) t = t.slice(0, -1);
  return `${t}…`;
}
