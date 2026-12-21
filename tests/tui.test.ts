import { describe, expect, it } from 'vitest';
import { beside, box, clean, fit, meter, padLine, seg, sparkline, width } from '../src/shared/tui.ts';

const text = (lines: { t: string }[][]) => lines.map((l) => l.map((s) => s.t).join(''));

describe('text grid', () => {
  it('fits text to an exact number of cells', () => {
    expect(fit('abc', 5)).toBe('abc  ');
    expect(fit('abcdef', 4)).toBe('abc…');
    expect(fit('São Paulo', 9)).toBe('São Paulo');
    expect(fit('x', 0)).toBe('');
  });

  it('replaces characters that are not one cell wide', () => {
    expect(clean('ship it \u{1F680} now')).toBe('ship it ? now');
    expect(clean('tab\there')).toBe('tab here');
    expect(clean('ação ─ █')).toBe('ação ─ █');
  });

  it('pads and cuts a line of segments to a width', () => {
    expect(width(padLine([seg('ab'), seg('cd')], 6))).toBe(6);
    expect(text([padLine([seg('abc'), seg('defgh')], 6)])).toEqual(['abcde…']);
  });

  it('draws a box whose every line has the same width', () => {
    const lines = box('repos', [[seg('kov')], [seg('a very long line that does not fit in the box')]], 20, 3);
    expect(lines).toHaveLength(5);
    for (const l of lines) expect(width(l)).toBe(20);
    expect(text(lines)[0]).toBe('┌ repos ───────────┐');
    expect(text(lines).at(-1)).toBe('└──────────────────┘');
  });

  it('puts two blocks side by side, padding the shorter one', () => {
    const rows = beside([[seg('a')], [seg('b')]], 3, [[seg('x')]], 2);
    expect(text(rows)).toEqual(['a  x ', 'b    ']);
  });

  it('draws a sparkline with dots for zero and blanks for the future', () => {
    expect(sparkline([0, 1, 2, 4, 8], 5)).toBe('·▁▂▄█');
    expect(sparkline([3, 0, 5], 2)).toBe('▅· ');
  });

  it('fills a meter in proportion', () => {
    expect(meter(5, 10, 10)).toEqual(['█████', '░░░░░']);
    expect(meter(50, 10, 4)).toEqual(['████', '']);
    expect(meter(1, 0, 3)).toEqual(['', '░░░']);
  });
});
