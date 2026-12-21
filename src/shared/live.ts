import type { Feed, LabEvent } from './types.ts';
import { sortEvents } from './types.ts';

/**
 * The public events API (`/users/{user}/events/public`) is polled by the page between collector runs. It
 * is cheap (ETag + 304) but thin: pushes carry no commit list, so they show up as a single "push" event until
 * the next collector run replaces them with the real commits.
 */
export interface PublicEvent {
  id: string;
  type: string;
  created_at: string;
  repo: { name: string };
  payload: {
    ref?: string;
    head?: string;
    action?: string;
    number?: number;
    pull_request?: { number?: number; title?: string; html_url?: string; merged?: boolean; merged_at?: string | null };
  };
}

export function fromPublicEvent(e: PublicEvent): LabEvent | null {
  const [owner, repo] = e.repo.name.split('/');
  if (!owner || !repo) return null;
  const base = `https://github.com/${owner}/${repo}`;

  if (e.type === 'PushEvent' && e.payload.head) {
    const branch = e.payload.ref?.replace('refs/heads/', '') ?? '';
    return {
      id: `push:${repo}:${e.id}`,
      kind: 'push',
      repo,
      at: e.created_at,
      title: branch,
      url: `${base}/commit/${e.payload.head}`,
      detail: e.payload.head.slice(0, 7),
    };
  }

  if (e.type === 'PullRequestEvent') {
    const number = e.payload.number ?? e.payload.pull_request?.number;
    if (number === undefined) return null;
    const merged = e.payload.action === 'merged' || (e.payload.action === 'closed' && e.payload.pull_request?.merged === true);
    const kind = e.payload.action === 'opened' ? 'pr_opened' : merged ? 'pr_merged' : null;
    if (!kind) return null;
    return {
      id: `${kind}:${repo}:${number}`,
      kind,
      repo,
      at: e.created_at,
      title: e.payload.pull_request?.title ?? `#${number}`,
      url: e.payload.pull_request?.html_url ?? `${base}/pull/${number}`,
      detail: `#${number}`,
    };
  }

  return null;
}

/**
 * Adds live events the feed does not know about yet: only allowlisted repos, only newer than the feed, and
 * never a second copy of something the feed already has (PR ids are the same in both sources).
 */
export function mergeLive(feed: Feed, live: PublicEvent[]): LabEvent[] {
  const known = new Set(feed.events.map((e) => e.id));
  const fresh: LabEvent[] = [];
  for (const raw of live) {
    const event = fromPublicEvent(raw);
    if (!event || !feed.repos.includes(event.repo)) continue;
    if (event.at <= feed.generatedAt || known.has(event.id)) continue;
    known.add(event.id);
    fresh.push(event);
  }
  return sortEvents([...fresh, ...feed.events]);
}
