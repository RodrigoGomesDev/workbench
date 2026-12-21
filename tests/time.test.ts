import { describe, expect, it } from 'vitest';
import { localClock, localDay, minuteOfDay, recentDays } from '../src/shared/time.ts';

describe('São Paulo day math', () => {
  it('puts late UTC evening on the next UTC day back on the São Paulo day', () => {
    expect(localDay('2026-12-21T02:30:00Z')).toBe('2026-12-20');
    expect(localDay('2026-12-21T03:00:00Z')).toBe('2026-12-21');
  });

  it('counts minutes since local midnight', () => {
    expect(minuteOfDay('2026-12-20T03:00:00Z')).toBe(0);
    expect(minuteOfDay('2026-12-20T15:30:30Z')).toBe(12 * 60 + 30.5);
  });

  it('formats a local clock', () => {
    expect(localClock('2026-12-20T23:42:19Z')).toBe('20:42');
    expect(localClock('2026-12-20T03:05:00Z')).toBe('00:05');
  });

  it('lists recent local days without repeats, newest first', () => {
    expect(recentDays('2026-12-21T01:00:00Z', 3)).toEqual(['2026-12-20', '2026-12-19', '2026-12-18']);
  });
});
