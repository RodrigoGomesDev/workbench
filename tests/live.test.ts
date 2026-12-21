import { describe, expect, it } from 'vitest';
import { fromPublicEvent, mergeLive, type PublicEvent } from '../src/shared/live.ts';
import type { Feed } from '../src/shared/types.ts';

const push: PublicEvent = {
  id: '1',
  type: 'PushEvent',
  created_at: '2026-12-21T00:20:00Z',
  repo: { name: 'RodrigoGomesDev/tinysql' },
  payload: { ref: 'refs/heads/main', head: '9783eb17876f29e267f7e6f301156abd7056e75f' },
};

const merged: PublicEvent = {
  id: '2',
  type: 'PullRequestEvent',
  created_at: '2026-12-21T00:25:00Z',
  repo: { name: 'RodrigoGomesDev/tinysql' },
  payload: { action: 'merged', number: 4, pull_request: { number: 4 } },
};

const feed: Feed = {
  version: 1,
  generatedAt: '2026-12-21T00:10:00Z',
  owner: 'RodrigoGomesDev',
  repos: ['tinysql'],
  windowDays: 8,
  events: [
    { id: 'pr_opened:tinysql:4', kind: 'pr_opened', repo: 'tinysql', at: '2026-12-21T00:05:00Z', title: 'Window functions', url: '#' },
  ],
};

describe('public events', () => {
  it('turns a push into a push event linking to the head commit', () => {
    expect(fromPublicEvent(push)).toMatchObject({ kind: 'push', repo: 'tinysql', title: 'main', detail: '9783eb1' });
  });

  it('understands both the new "merged" action and the old closed + merged shape', () => {
    expect(fromPublicEvent(merged)?.kind).toBe('pr_merged');
    const old: PublicEvent = { ...merged, payload: { action: 'closed', pull_request: { number: 4, merged: true } } };
    expect(fromPublicEvent(old)?.kind).toBe('pr_merged');
    const closed: PublicEvent = { ...merged, payload: { action: 'closed', pull_request: { number: 4, merged: false } } };
    expect(fromPublicEvent(closed)).toBeNull();
  });

  it('ignores event types the page does not show', () => {
    expect(fromPublicEvent({ ...push, type: 'WatchEvent' })).toBeNull();
  });
});

describe('merging live events into the feed', () => {
  it('adds only newer events from allowlisted repos, newest first', () => {
    const outsider: PublicEvent = { ...push, id: '3', repo: { name: 'RodrigoGomesDev/not-listed' } };
    const stale: PublicEvent = { ...push, id: '4', created_at: '2026-12-21T00:00:00Z' };
    const events = mergeLive(feed, [push, merged, outsider, stale]);
    expect(events.map((e) => e.id)).toEqual(['pr_merged:tinysql:4', 'push:tinysql:1', 'pr_opened:tinysql:4']);
  });

  it('does not duplicate what the feed already has', () => {
    const opened: PublicEvent = { ...merged, created_at: '2026-12-21T00:30:00Z', payload: { action: 'opened', number: 4 } };
    expect(mergeLive(feed, [opened]).filter((e) => e.id === 'pr_opened:tinysql:4')).toHaveLength(1);
  });
});
