import { describe, expect, it } from 'vitest';
import html from '../../index.html?raw';
import { MODES } from './modes';

describe('modes', () => {
  it('lists the five modes once each, in shot order', () => {
    expect(MODES.map((m) => m.id)).toEqual(['board', 'draw', 'animate', 'time', 'motion']);
    expect(MODES.map((m) => m.label)).toEqual(['Story', 'Draw', 'Animate', 'Timing', 'Motion']);
    for (const m of MODES) expect(m.help.startsWith(`${m.label}: `)).toBe(true);
  });
  it('is the only list: the page holds no mode buttons of its own', () => {
    expect(html).not.toContain('data-ws=');
    expect(html).toContain('id="ws"');
    expect(html).toContain('id="menu-ws"');
  });
});
