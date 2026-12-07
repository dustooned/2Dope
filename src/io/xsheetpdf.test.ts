import { describe, expect, it } from 'vitest';
import { drawingsLayer, newComp } from '../core/comp';
import { xsheetData, xsheetPdf, XSHEET_ROWS_PER_PAGE } from './xsheetpdf';

const nums: Record<string, number> = { a: 1, b: 2, c: 3, bg: 1 };

describe('printable X-sheet', () => {
  const comp = () => {
    const c = newComp('c', 'Walk', 100, 100, 12);
    const char = drawingsLayer('L1', 'Character', [{ drawing: 'a', length: 2, note: 'step' }, { drawing: 'b', length: 3 }, { drawing: 'a', length: 1 }], 100, 100);
    const bg = drawingsLayer('L0', 'BG', [{ drawing: 'bg', length: 4 }], 100, 100);
    c.layers = [char, bg]; // top first
    return c;
  };

  it('writes numbers where drawings start, holds as lines, blanks where a layer ends', () => {
    const d = xsheetData(comp(), (id) => nums[id], 8, 'Walk');
    expect(d.columns.map((c) => c.name)).toEqual(['BG', 'Character']);
    expect(d.columns[1]!.cells).toEqual(['1', '|', '2', '|', '|', '1', '', '']);
    expect(d.columns[0]!.cells).toEqual(['1', '|', '|', '|', '', '', '', '']);
    expect(d.notes[0]).toBe('Character: step');
    expect(d.notes[1]).toBe('');
  });

  it('marks a drawing exposed twice in a row as a new start', () => {
    const c = newComp('c', 'S', 10, 10, 12);
    c.layers = [drawingsLayer('L', 'A', [{ drawing: 'a', length: 2 }, { drawing: 'a', length: 2 }], 10, 10)];
    expect(xsheetData(c, (id) => nums[id], 4, '').columns[0]!.cells).toEqual(['1', '|', '1', '|']);
  });

  it('makes a PDF with one sheet per page of frames', () => {
    const one = xsheetPdf(xsheetData(comp(), (id) => nums[id], 8, 'Walk'));
    expect(one.pages).toBe(1);
    expect(new TextDecoder().decode(one.pdf.slice(0, 5))).toBe('%PDF-');
    expect(new TextDecoder('latin1').decode(one.pdf)).toContain('(Character)');
    const many = xsheetPdf(xsheetData(comp(), (id) => nums[id], XSHEET_ROWS_PER_PAGE * 2 + 1, 'Long'));
    expect(many.pages).toBe(3);
  });
});
