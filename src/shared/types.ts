/** One thing that happened on the workbench. Every source (GraphQL, REST, events API) is mapped to this. */
export type EventKind = 'commit' | 'push' | 'pr_opened' | 'pr_merged' | 'ci' | 'deploy';

export type EventStatus = 'success' | 'failure' | 'running' | 'queued' | 'cancelled' | 'skipped';

export interface LabEvent {
  /** Stable across collector runs, so the page can merge feeds without duplicates. */
  id: string;
  kind: EventKind;
  /** Repository name without the owner, e.g. `tinysql`. */
  repo: string;
  /** ISO timestamp of when it happened (for CI and deploys: when it started). */
  at: string;
  /** ISO timestamp of when it finished, for CI runs and deploys that are done. */
  endAt?: string;
  title: string;
  url: string;
  status?: EventStatus;
  /** Short commit sha, branch, workflow or environment name, PR number. */
  detail?: string;
}

export interface Feed {
  version: 1;
  generatedAt: string;
  owner: string;
  repos: string[];
  windowDays: number;
  events: LabEvent[];
}

/** Newest first, then by id so the order is stable for equal timestamps. */
export function sortEvents(events: LabEvent[]): LabEvent[] {
  return [...events].sort((a, b) => (a.at === b.at ? a.id.localeCompare(b.id) : b.at.localeCompare(a.at)));
}
