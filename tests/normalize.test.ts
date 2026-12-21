import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  commitsFromRepo,
  deploymentStatus,
  deploymentsFromRepo,
  pullRequestsFromRepo,
  runStatus,
  runsFromRepo,
} from '../src/collector/normalize.ts';
import type { GqlRepo, RestWorkflowRun } from '../src/collector/query.ts';

const graphql = JSON.parse(readFileSync(new URL('./fixtures/graphql.json', import.meta.url), 'utf8')) as {
  data: Record<string, GqlRepo>;
};
const runs = JSON.parse(readFileSync(new URL('./fixtures/runs-clima.json', import.meta.url), 'utf8')) as {
  workflow_runs: RestWorkflowRun[];
};
const clima = graphql.data.r0!;
const portfolio = graphql.data.r1!;
const opts = { owner: 'RodrigoGomesDev', since: '2026-12-18T00:00:00Z' };

describe('commits', () => {
  it('keeps the owner commits on the default branch and drops merge commits', () => {
    const events = commitsFromRepo(clima, opts);
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.kind === 'commit' && e.repo === 'clima-capitais')).toBe(true);
    expect(events.some((e) => e.title.startsWith('Merge pull request'))).toBe(false);
    expect(events.find((e) => e.title === 'Show the data freshness line in the dashboard masthead')).toMatchObject({
      detail: expect.stringMatching(/^[0-9a-f]{7}$/) as unknown,
    });
  });

  it('drops commits by other authors, like upstream commits in a fork', () => {
    const forked: GqlRepo = structuredClone(clima);
    forked.defaultBranchRef!.target!.history!.nodes[0]!.author = { user: { login: 'someone-else' } };
    forked.defaultBranchRef!.target!.history!.nodes[0]!.messageHeadline = 'Upstream change';
    expect(commitsFromRepo(forked, opts).some((e) => e.title === 'Upstream change')).toBe(false);
  });

  it('respects the time window', () => {
    expect(commitsFromRepo(clima, { ...opts, since: '2099-01-01T00:00:00Z' })).toEqual([]);
  });
});

describe('pull requests', () => {
  it('emits opened and merged events with the PR number', () => {
    const events = pullRequestsFromRepo(clima, opts);
    const pr3 = events.filter((e) => e.detail === '#3');
    expect(pr3.map((e) => e.kind).sort()).toEqual(['pr_merged', 'pr_opened']);
    const merged = pr3.find((e) => e.kind === 'pr_merged')!;
    expect(merged.at).toBe('2026-12-20T23:42:19Z');
  });
});

describe('deployments', () => {
  it('maps GitHub states, treating INACTIVE as a deploy that went live', () => {
    expect(deploymentStatus('SUCCESS')).toBe('success');
    expect(deploymentStatus('INACTIVE')).toBe('success');
    expect(deploymentStatus('ERROR')).toBe('failure');
    expect(deploymentStatus('IN_PROGRESS')).toBe('running');
    expect(deploymentStatus(undefined)).toBe('queued');
  });

  it('links to the deployed URL and names the environment', () => {
    const events = deploymentsFromRepo(portfolio, { ...opts, selfRepo: 'workbench' });
    const production = events.find((e) => e.title === 'Production')!;
    expect(production.status).toBe('success');
    expect(production.url).toMatch(/^https:\/\//);
    expect(production.endAt).toBeDefined();
  });

  it('skips the page repo itself, which redeploys all the time', () => {
    expect(deploymentsFromRepo({ ...clima, name: 'workbench' }, { ...opts, selfRepo: 'workbench' })).toEqual([]);
  });
});

describe('workflow runs', () => {
  const ciOpts = { ...opts, selfRepo: 'workbench', selfWorkflow: 'collect' };

  it('maps finished runs with a duration and running runs without one', () => {
    const events = runsFromRepo('clima-capitais', runs.workflow_runs, ciOpts);
    const done = events.find((e) => e.status === 'success')!;
    expect(done.endAt).toBeDefined();
    const running = events.find((e) => e.title === 'Run that is still going')!;
    expect(running.status).toBe('running');
    expect(running.endAt).toBeUndefined();
  });

  it('keeps scheduled runs of other repos, like the daily data pipeline', () => {
    const events = runsFromRepo('clima-capitais', runs.workflow_runs, ciOpts);
    expect(events.some((e) => e.detail === 'daily')).toBe(true);
  });

  it("hides the page's own collector runs but keeps its CI", () => {
    const own = runs.workflow_runs.map((r) => ({ ...r, name: 'collect', event: 'schedule' }));
    expect(runsFromRepo('workbench', own, ciOpts)).toEqual([]);
    const ci = runs.workflow_runs.map((r) => ({ ...r, name: 'ci' }));
    expect(runsFromRepo('workbench', ci, ciOpts)).toHaveLength(ci.length);
  });

  it('maps conclusions', () => {
    expect(runStatus({ status: 'completed', conclusion: 'failure' })).toBe('failure');
    expect(runStatus({ status: 'completed', conclusion: 'timed_out' })).toBe('failure');
    expect(runStatus({ status: 'completed', conclusion: 'cancelled' })).toBe('cancelled');
    expect(runStatus({ status: 'queued', conclusion: null })).toBe('queued');
  });
});
