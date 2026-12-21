import type { EventStatus, LabEvent } from '../shared/types.ts';
import type { GqlRepo, RestWorkflowRun } from './query.ts';

const MERGE_COMMIT = /^Merge (pull request #\d+|branch )/;

export interface NormalizeOptions {
  owner: string;
  /** Drop anything older than this ISO instant. */
  since: string;
}

/**
 * Commits on the default branch authored by the owner. Merge commits are dropped because the pull request
 * event already says what was merged, and upstream commits in forks are dropped because they are not mine.
 */
export function commitsFromRepo(repo: GqlRepo, opts: NormalizeOptions): LabEvent[] {
  const nodes = repo.defaultBranchRef?.target?.history?.nodes ?? [];
  return nodes
    .filter((c) => c.author?.user?.login === opts.owner)
    .filter((c) => !MERGE_COMMIT.test(c.messageHeadline))
    .filter((c) => c.committedDate >= opts.since)
    .map((c) => ({
      id: `commit:${repo.name}:${c.oid}`,
      kind: 'commit',
      repo: repo.name,
      at: c.committedDate,
      title: c.messageHeadline,
      url: c.url,
      detail: c.oid.slice(0, 7),
    }));
}

/** An opened event per PR, plus a merged event when it was merged. Only the owner's PRs. */
export function pullRequestsFromRepo(repo: GqlRepo, opts: NormalizeOptions): LabEvent[] {
  const events: LabEvent[] = [];
  for (const pr of repo.pullRequests.nodes) {
    if (pr.author?.login !== opts.owner) continue;
    if (pr.createdAt >= opts.since) {
      events.push({
        id: `pr_opened:${repo.name}:${pr.number}`,
        kind: 'pr_opened',
        repo: repo.name,
        at: pr.createdAt,
        title: pr.title,
        url: pr.url,
        detail: `#${pr.number}`,
      });
    }
    if (pr.mergedAt && pr.mergedAt >= opts.since) {
      events.push({
        id: `pr_merged:${repo.name}:${pr.number}`,
        kind: 'pr_merged',
        repo: repo.name,
        at: pr.mergedAt,
        title: pr.title,
        url: pr.url,
        detail: `#${pr.number}`,
      });
    }
  }
  return events;
}

/** GitHub deployment states, mapped to the page's statuses. INACTIVE means "was live, then replaced". */
export function deploymentStatus(state: string | undefined): EventStatus {
  switch (state) {
    case 'SUCCESS':
    case 'INACTIVE':
      return 'success';
    case 'FAILURE':
    case 'ERROR':
      return 'failure';
    case 'IN_PROGRESS':
      return 'running';
    case 'QUEUED':
    case 'PENDING':
    case 'WAITING':
      return 'queued';
    default:
      return 'queued';
  }
}

export function deploymentsFromRepo(repo: GqlRepo, opts: NormalizeOptions & { selfRepo: string }): LabEvent[] {
  // The page's own redeploys would show up every few minutes; its code changes already show as commits.
  if (repo.name === opts.selfRepo) return [];
  return repo.deployments.nodes
    .filter((d) => d.createdAt >= opts.since)
    .map((d): LabEvent => {
      const status = deploymentStatus(d.latestStatus?.state);
      const environment = d.environment ?? 'deploy';
      const done = status === 'success' || status === 'failure';
      return {
        id: `deploy:${repo.name}:${d.databaseId}`,
        kind: 'deploy',
        repo: repo.name,
        at: d.createdAt,
        ...(done && d.latestStatus ? { endAt: d.latestStatus.createdAt } : {}),
        title: environment,
        url: d.latestStatus?.environmentUrl ?? repo.url,
        status,
        detail: d.commitOid ? d.commitOid.slice(0, 7) : environment,
      };
    });
}

export function runStatus(run: Pick<RestWorkflowRun, 'status' | 'conclusion'>): EventStatus {
  if (run.status !== 'completed') return run.status === 'in_progress' ? 'running' : 'queued';
  switch (run.conclusion) {
    case 'success':
      return 'success';
    case 'cancelled':
      return 'cancelled';
    case 'skipped':
    case 'neutral':
      return 'skipped';
    default:
      return 'failure';
  }
}

export function runsFromRepo(
  repo: string,
  runs: RestWorkflowRun[],
  opts: NormalizeOptions & { selfRepo: string; selfWorkflow: string },
): LabEvent[] {
  return runs
    .filter((r) => !(repo === opts.selfRepo && r.name === opts.selfWorkflow && r.event === 'schedule'))
    .filter((r) => (r.run_started_at ?? r.created_at) >= opts.since)
    .map((r): LabEvent => {
      const status = runStatus(r);
      const finished = status !== 'running' && status !== 'queued';
      return {
        id: `ci:${repo}:${r.id}`,
        kind: 'ci',
        repo,
        at: r.run_started_at ?? r.created_at,
        ...(finished ? { endAt: r.updated_at } : {}),
        title: r.display_title,
        url: r.html_url,
        status,
        detail: r.name ?? 'workflow',
      };
    });
}
