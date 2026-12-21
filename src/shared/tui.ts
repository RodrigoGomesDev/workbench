/**
 * A tiny text-mode layout kit: the page is a grid of monospace cells, like a terminal. A line is a list of
 * segments (text plus a color class, a link or a click action); boxes and columns are built by padding text.
 * Everything counts code points, and titles are sanitized so every character takes exactly one cell.
 */
export interface Seg {
  t: string;
  /** Color class. */
  c?: string;
  href?: string;
  /** Click action id, handled by the page (e.g. "day:2026-12-19"). */
  act?: string;
}
export type Line = Seg[];

export const seg = (t: string, c?: string): Seg => (c ? { t, c } : { t });

const len = (t: string) => [...t].length;

export function width(line: Line): number {
  return line.reduce((n, s) => n + len(s.t), 0);
}

/**
 * Keeps text to characters that are one cell wide in the bundled font: Latin, punctuation, box drawing and
 * block elements. Anything else (emoji, CJK, symbols) would break the grid, so it becomes "?".
 */
export function clean(text: string): string {
  return [...text]
    .map((ch) => {
      const cp = ch.codePointAt(0)!;
      if (cp < 0x20) return ' ';
      if (cp <= 0x024f || (cp >= 0x2000 && cp <= 0x206f) || (cp >= 0x2500 && cp <= 0x259f)) return ch;
      return '?';
    })
    .join('');
}

/** Exactly n cells: cut with an ellipsis, or padded with spaces. */
export function fit(text: string, n: number): string {
  if (n <= 0) return '';
  const chars = [...clean(text)];
  if (chars.length > n) return n === 1 ? '…' : chars.slice(0, n - 1).join('') + '…';
  return chars.join('') + ' '.repeat(n - chars.length);
}

/** Exactly w cells: segments past w are cut (the last one with an ellipsis), short lines are padded. */
export function padLine(line: Line, w: number): Line {
  const out: Line = [];
  let used = 0;
  for (const s of line) {
    const n = len(s.t);
    if (used + n <= w) {
      out.push(s);
      used += n;
      continue;
    }
    if (w - used > 0) out.push({ ...s, t: fit(s.t, w - used) });
    used = w;
    break;
  }
  if (used < w) out.push(seg(' '.repeat(w - used)));
  return out;
}

/** A box w cells wide with the title in the top border. Short bodies are padded to minRows. */
export function box(title: Line | string, body: Line[], w: number, minRows = 0): Line[] {
  const head = typeof title === 'string' ? [seg(title, 'hi')] : title;
  const inner = w - 4;
  const titleCells = Math.min(width(head), w - 5);
  const top: Line = [seg('┌ ', 'dim'), ...padLine(head, titleCells), seg(' ' + '─'.repeat(Math.max(0, w - 4 - titleCells)) + '┐', 'dim')];
  const rows = [...body];
  while (rows.length < minRows) rows.push([]);
  return [
    top,
    ...rows.map((l) => [seg('│ ', 'dim'), ...padLine(l, inner), seg(' │', 'dim')]),
    [seg('└' + '─'.repeat(w - 2) + '┘', 'dim')],
  ];
}

/** Two blocks side by side; the shorter one is padded with blank lines of its own width. */
export function beside(left: Line[], lw: number, right: Line[], rw: number): Line[] {
  const rows = Math.max(left.length, right.length);
  return Array.from({ length: rows }, (_, i) => [...padLine(left[i] ?? [], lw), ...padLine(right[i] ?? [], rw)]);
}

const BLOCKS = '▁▂▃▄▅▆▇█';

/** One cell per value, scaled to the largest; zero is a dot, and cells from `upto` on are blank (the future). */
export function sparkline(values: number[], upto = values.length): string {
  const max = Math.max(1, ...values);
  return values
    .map((v, i) => (i >= upto ? ' ' : v === 0 ? '·' : BLOCKS[Math.min(7, Math.max(0, Math.ceil((v / max) * 8) - 1))]))
    .join('');
}

/** A horizontal meter: filled and empty parts, cells adding up to `cells`. */
export function meter(value: number, max: number, cells: number): [string, string] {
  const filled = max <= 0 ? 0 : Math.min(cells, Math.round((value / max) * cells));
  return ['█'.repeat(filled), '░'.repeat(cells - filled)];
}
