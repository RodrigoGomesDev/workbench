import { describe, expect, it } from 'vitest';
import { bays, buildReplay, dayStats, minuteAtProgress, revealedCount, statusAt } from '../src/shared/replay.ts';
import type { LabEvent } from '../src/shared/types.ts';

const ev = (id: string, repo: string, at: string, extra: Partial<LabEvent> = {}): LabEvent => ({
  id,
  kind: 'commit',
  repo,
  at,
  title: id,
  url: '#',
  ...extra,
});

// São Paulo is UTC-3: 12:00Z is 09:00 local.
const events: LabEvent[] = [
  ev('late', 'tinysql', '2026-12-20T23:00:00Z'),
  ev('early', 'clima-capitais', '2026-12-20T12:00:00Z'),
  ev('ci', 'tinysql', '2026-12-20T13:00:00Z', { kind: 'ci', status: 'failure', endAt: '2026-12-20T13:30:00Z' }),
  ev('other-day', 'tinysql', '2026-12-20T02:00:00Z'),
  ev('deploy', 'portfolio', '2026-12-21T02:50:00Z', { kind: 'deploy', status: 'success', endAt: '2026-12-21T03:10:00Z' }),
];

describe('replay model', () => {
  const model = buildReplay(events, '2026-12-20');

  it('keeps only the local day, oldest first', () => {
    expect(model.events.map((e) => e.id)).toEqual(['early', 'ci', 'late', 'deploy']);
  });

  it('orders lanes by first activity', () => {
    expect(model.lanes).toEqual(['clima-capitais', 'tinysql', 'portfolio']);
  });

  it('places bars from start to finish and clips runs that end after midnight', () => {
    const ci = model.events.find((e) => e.id === 'ci')!;
    expect([ci.start, ci.end]).toEqual([600, 630]);
    const deploy = model.events.find((e) => e.id === 'deploy')!;
    expect(deploy.end).toBe(1440);
  });

  it('reveals events as the playhead moves', () => {
    expect(revealedCount(model, 0)).toBe(0);
    expect(revealedCount(model, 540)).toBe(1);
    expect(revealedCount(model, 600)).toBe(2);
    expect(revealedCount(model, minuteAtProgress(1))).toBe(4);
  });

  it('clamps progress', () => {
    expect(minuteAtProgress(-1)).toBe(0);
    expect(minuteAtProgress(2)).toBe(1440);
  });

  it('counts the day', () => {
    expect(dayStats(model.events)).toEqual({ commits: 2, pullRequests: 0, ciRuns: 1, ciFailed: 1, deploys: 1 });
  });
});

describe('bays', () => {
  const model = buildReplay(events, '2026-12-20');

  it('opens one bay per lane, empty until something is printed into it', () => {
    const shown = model.events.slice(0, revealedCount(model, 600));
    expect(bays(model, shown, 3).map((b) => [b.repo, b.count, b.top.map((e) => e.id)])).toEqual([
      ['clima-capitais', 1, ['early']],
      ['tinysql', 1, ['ci']],
      ['portfolio', 0, []],
    ]);
  });

  it('keeps the newest strips on top and counts the rest', () => {
    const shown = model.events;
    const tinysql = bays(model, shown, 1).find((b) => b.repo === 'tinysql')!;
    expect(tinysql.count).toBe(2);
    expect(tinysql.top.map((e) => e.id)).toEqual(['late']);
  });

  it('shows a run as running until the replay passes its end', () => {
    const ci = model.events.find((e) => e.id === 'ci')!;
    expect(statusAt(ci, 610)).toBe('running');
    expect(statusAt(ci, 630)).toBe('failure');
    const commit = model.events.find((e) => e.id === 'early')!;
    expect(statusAt(commit, 0)).toBeUndefined();
  });
});
