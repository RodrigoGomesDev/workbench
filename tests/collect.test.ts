import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { collect } from '../src/collector/collect.ts';
import { createClient, type GitHubClient } from '../src/collector/github.ts';
import type { GqlRepo, RestWorkflowRun } from '../src/collector/query.ts';

const graphql = JSON.parse(readFileSync(new URL('./fixtures/graphql.json', import.meta.url), 'utf8')) as {
  data: Record<string, GqlRepo>;
};
const runs = JSON.parse(readFileSync(new URL('./fixtures/runs-clima.json', import.meta.url), 'utf8')) as {
  workflow_runs: RestWorkflowRun[];
};

const fake: GitHubClient = {
  repos: (_owner, names) =>
    Promise.resolve(new Map(Object.values(graphql.data).filter((r) => names.includes(r.name)).map((r) => [r.name, r]))),
  runs: (_owner, repo) => Promise.resolve(repo === 'clima-capitais' ? runs.workflow_runs : []),
};

describe('collect', () => {
  it('builds a sorted feed with every kind of event', async () => {
    const feed = await collect(fake, {
      owner: 'RodrigoGomesDev',
      repos: ['clima-capitais', 'rodrigogomesdev.com', 't3code'],
      windowDays: 8,
      now: new Date('2026-12-21T00:00:00Z'),
    });
    expect(feed.version).toBe(1);
    expect(new Set(feed.events.map((e) => e.kind))).toEqual(new Set(['commit', 'pr_opened', 'pr_merged', 'deploy', 'ci']));
    const times = feed.events.map((e) => e.at);
    expect(times).toEqual([...times].sort().reverse());
    expect(new Set(feed.events.map((e) => e.id)).size).toBe(feed.events.length);
  });
});

describe('GitHub client', () => {
  it('keeps the repos that resolved when another one is missing', async () => {
    const fetchImpl = (() =>
      Promise.resolve(
        new Response(JSON.stringify({ data: { r0: graphql.data.r0, r1: null }, errors: [{ message: 'not found' }] })),
      )) as typeof fetch;
    const warn = console.warn;
    console.warn = () => {};
    try {
      const repos = await createClient('t', fetchImpl).repos('RodrigoGomesDev', ['clima-capitais', 'missing'], '2026-12-18');
      expect([...repos.keys()]).toEqual(['clima-capitais']);
    } finally {
      console.warn = warn;
    }
  });

  it('treats a repo without Actions as having no runs', async () => {
    const fetchImpl = (() => Promise.resolve(new Response('Not Found', { status: 404 }))) as typeof fetch;
    expect(await createClient('t', fetchImpl).runs('RodrigoGomesDev', 'missing', '2026-12-18')).toEqual([]);
  });
});
