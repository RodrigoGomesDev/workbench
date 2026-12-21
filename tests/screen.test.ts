import { describe, expect, it } from 'vitest';
import { width } from '../src/shared/tui.ts';
import type { LabEvent } from '../src/shared/types.ts';
import { strings } from '../web/src/i18n.ts';
import { LIVE_WITHIN_MS, screen, scopeOf, STALE_AFTER_MIN, WIDE, type ScreenState } from '../web/src/screen.ts';

const ev = (id: string, repo: string, at: string, extra: Partial<LabEvent> = {}): LabEvent => ({
  id,
  kind: 'commit',
  repo,
  at,
  title: id,
  url: `https://github.com/x/${id}`,
  ...extra,
});

// São Paulo is UTC-3. Newest first, like the feed.
const events: LabEvent[] = [
  ev('deploy', 'tinysql', '2026-12-19T16:00:00Z', { kind: 'deploy', status: 'success', endAt: '2026-12-19T16:01:00Z' }),
  ev('ci', 'tinysql', '2026-12-19T15:00:00Z', { kind: 'ci', status: 'failure', endAt: '2026-12-19T15:30:00Z', detail: 'CI' }),
  ev('pr', 'json2types', '2026-12-19T14:00:00Z', { kind: 'pr_merged', title: 'A pull request \u{1F680} with an emoji' }),
  ev('commit', 'clima-capitais', '2026-12-19T12:00:00Z', { title: 'x'.repeat(300) }),
];

const base = (over: Partial<ScreenState> = {}): ScreenState => ({
  cols: 120,
  lang: 'en',
  s: strings.en,
  nowIso: '2026-12-20T15:00:00Z',
  scope: 'live',
  feedAgeMin: 3,
  events,
  fresh: new Set(['deploy']),
  active: [],
  days: ['2026-12-20', '2026-12-19', '2026-12-18'],
  day: '2026-12-19',
  minute: 1440,
  replaying: false,
  playing: false,
  filter: 'all',
  logLimit: 40,
  ...over,
});

const text = (st: ScreenState) => screen(st).map((l) => l.map((s) => s.t).join(''));

describe('terminal screen', () => {
  it.each([40, 57, WIDE - 1, WIDE, 132])('makes every line exactly %i cells wide', (cols) => {
    for (const line of screen(base({ cols }))) expect(width(line)).toBe(cols);
  });

  it('lists the day with counts and marks failed and fresh events', () => {
    const out = text(base()).join('\n');
    expect(out).toContain('FAIL');
    expect(out).toMatch(/failed\s+1/);
    expect(out).toContain(' new');
    expect(out).toContain('A pull request ? with an emoji');
  });

  it('shows a run as running while the replay is inside it', () => {
    const during = text(base({ replaying: true, minute: 12 * 60 + 10 })).join('\n');
    expect(during).toContain('RUN');
    expect(during).not.toContain('FAIL');
  });

  it('counts only what happened up to the replay position', () => {
    const early = text(base({ replaying: true, minute: 9 * 60 + 30 })).join('\n');
    expect(early).toMatch(/events\s+1\/4/);
  });

  it('filters the log', () => {
    const out = text(base({ filter: 'deploys' }));
    const log = out.slice(out.findIndex((l) => l.includes('┌ log')));
    expect(log.join('\n')).not.toContain('A pull request');
  });

  it('shows a loading state before the feed arrives', () => {
    const out = text(base({ scope: 'loading', events: [] })).join('\n');
    expect(out).toContain('loading...');
  });
});

describe('header badge', () => {
  it('is live while the feed is fresh', () => {
    expect(scopeOf('ready', STALE_AFTER_MIN, null)).toBe('live');
  });

  it('stays live with an old feed while the events API keeps answering', () => {
    expect(scopeOf('ready', 300, 60_000)).toBe('live');
  });

  it('is behind when the feed is old and the live channel is silent', () => {
    expect(scopeOf('ready', 300, null)).toBe('stale');
    expect(scopeOf('ready', 300, LIVE_WITHIN_MS + 1)).toBe('stale');
  });

  it('reports loading and errors before the feed arrives', () => {
    expect(scopeOf('loading', null, 1000)).toBe('loading');
    expect(scopeOf('error', null, 1000)).toBe('error');
  });
});
