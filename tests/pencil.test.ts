import { describe, expect, it } from 'vitest';
import { markFor, pencilPath, type MarkShape } from '../src/shared/pencil.ts';
import type { EventStatus } from '../src/shared/types.ts';

const SHAPES: MarkShape[] = ['tick', 'cross', 'slash', 'circle', 'dash'];

describe('grease-pencil marks', () => {
  it('maps every status to a mark, and no status to none', () => {
    const statuses: EventStatus[] = ['success', 'failure', 'running', 'queued', 'cancelled', 'skipped'];
    expect(statuses.map(markFor)).toEqual(['tick', 'cross', 'slash', 'circle', 'dash', 'dash']);
    expect(markFor(undefined)).toBeNull();
  });

  it('draws the same path for the same event, so a mark never jumps between renders', () => {
    for (const shape of SHAPES) expect(pencilPath(shape, 'ci:123')).toBe(pencilPath(shape, 'ci:123'));
  });

  it('draws a slightly different path for another event', () => {
    for (const shape of SHAPES) expect(pencilPath(shape, 'ci:123')).not.toBe(pencilPath(shape, 'ci:124'));
  });

  it('stays inside the 24 x 24 box', () => {
    for (const shape of SHAPES) {
      for (let i = 0; i < 50; i++) {
        const numbers = pencilPath(shape, `seed-${i}`).match(/-?\d+(\.\d+)?/g)!.map(Number);
        for (const n of numbers) {
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(24);
        }
      }
    }
  });
});
