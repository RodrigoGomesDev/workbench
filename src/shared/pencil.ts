import type { EventStatus } from './types.ts';

/**
 * Grease-pencil marks, the way a controller marks a paper strip: a tick when it went well, a cross when it
 * failed, a slash while it is in progress, a circle while it waits, a dash when it was called off.
 * Each mark wobbles a little, seeded by the event id, so it looks hand drawn but never changes between renders.
 */
export type MarkShape = 'tick' | 'cross' | 'slash' | 'circle' | 'dash';

const SHAPES: Record<EventStatus, MarkShape> = {
  success: 'tick',
  failure: 'cross',
  running: 'slash',
  queued: 'circle',
  cancelled: 'dash',
  skipped: 'dash',
};

export function markFor(status: EventStatus | undefined): MarkShape | null {
  return status ? SHAPES[status] : null;
}

/** FNV-1a, then mulberry32: small, fast and the same in every browser. Also places radar blips. */
export function seeded(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** An SVG path in a 24 x 24 box. */
export function pencilPath(shape: MarkShape, seed: string): string {
  const rnd = seeded(`${shape}:${seed}`);
  const j = (amount: number) => (rnd() - 0.5) * 2 * amount;
  const p = (x: number, y: number, amount = 1.2) => `${r1(x + j(amount))} ${r1(y + j(amount))}`;
  switch (shape) {
    case 'tick':
      return `M${p(4.5, 12.5)} Q${p(7.5, 15.5, 1.5)} ${p(9.5, 19)} Q${p(13, 10, 2)} ${p(20.5, 4.5)}`;
    case 'cross':
      return `M${p(5, 5)} Q${p(12, 12, 2)} ${p(19, 19)} M${p(19, 4.5)} Q${p(12, 12, 2)} ${p(5, 19.5)}`;
    case 'slash':
      return `M${p(6.5, 19.5)} Q${p(12, 12, 2)} ${p(17.5, 4.5)}`;
    case 'dash':
      return `M${p(4.5, 12.5, 1)} Q${p(12, 12, 1.5)} ${p(19.5, 11.5, 1)}`;
    case 'circle': {
      // Nine points round the centre, going a little past a full turn so the ends overlap like a real stroke.
      const start = rnd() * Math.PI * 2;
      const pts = Array.from({ length: 9 }, (_, i) => {
        const a = start + (i * (Math.PI * 2 + 0.6)) / 8;
        const r = 7 + j(0.9);
        return [12 + Math.cos(a) * r, 12 + Math.sin(a) * r] as const;
      });
      let d = `M${r1(pts[0]![0])} ${r1(pts[0]![1])}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const [cx, cy] = pts[i]!;
        const [nx, ny] = pts[i + 1]!;
        d += ` Q${r1(cx)} ${r1(cy)} ${r1((cx + nx) / 2)} ${r1((cy + ny) / 2)}`;
      }
      const [lx, ly] = pts.at(-1)!;
      return `${d} L${r1(lx)} ${r1(ly)}`;
    }
  }
}
