import type { Feed, LabEvent } from '../shared/types.ts';
import { sortEvents } from '../shared/types.ts';
import { SELF_COLLECTOR_WORKFLOW, SELF_REPO } from './config.ts';
import type { GitHubClient } from './github.ts';
import { commitsFromRepo, deploymentsFromRepo, pullRequestsFromRepo, runsFromRepo } from './normalize.ts';

export interface CollectOptions {
  owner: string;
  repos: string[];
  windowDays: number;
  now: Date;
}

/** Reads everything the page shows for the last `windowDays` days and returns the feed. */
export async function collect(client: GitHubClient, opts: CollectOptions): Promise<Feed> {
  const since = new Date(opts.now.getTime() - opts.windowDays * 24 * 60 * 60 * 1000).toISOString();
  const normalize = { owner: opts.owner, since, selfRepo: SELF_REPO, selfWorkflow: SELF_COLLECTOR_WORKFLOW };

  const [repos, runsPerRepo] = await Promise.all([
    client.repos(opts.owner, opts.repos, since),
    Promise.all(opts.repos.map(async (name) => [name, await client.runs(opts.owner, name, since.slice(0, 10))] as const)),
  ]);

  const events: LabEvent[] = [];
  for (const repo of repos.values()) {
    events.push(...commitsFromRepo(repo, normalize), ...pullRequestsFromRepo(repo, normalize), ...deploymentsFromRepo(repo, normalize));
  }
  for (const [name, runs] of runsPerRepo) events.push(...runsFromRepo(name, runs, normalize));

  return {
    version: 1,
    generatedAt: opts.now.toISOString(),
    owner: opts.owner,
    repos: opts.repos,
    windowDays: opts.windowDays,
    events: sortEvents(events),
  };
}
