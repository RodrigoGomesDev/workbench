import { localDay, minuteOfDay } from './time.ts';
import type { LabEvent } from './types.ts';

/** The whole day plays in this many seconds. */
export const REPLAY_SECONDS = 60;
export const DAY_MINUTES = 24 * 60;

export interface PlacedEvent extends LabEvent {
  /** Minutes since São Paulo midnight. */
  start: number;
  /** Where its bar ends: for CI and deploys the finish time, otherwise the same as start. */
  end: number;
}

export interface ReplayModel {
  day: string;
  /** Repos that did something that day, in order of their first event, so lanes fill top to bottom. */
  lanes: string[];
  /** Oldest first: the order the replay reveals them. */
  events: PlacedEvent[];
}

export function buildReplay(events: LabEvent[], day: string): ReplayModel {
  const placed = events
    .filter((e) => localDay(e.at) === day)
    .map((e): PlacedEvent => {
      const start = minuteOfDay(e.at);
      let end = start;
      if (e.endAt) end = localDay(e.endAt) === day ? Math.max(start, minuteOfDay(e.endAt)) : DAY_MINUTES;
      return { ...e, start, end };
    })
    .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  const lanes: string[] = [];
  for (const e of placed) if (!lanes.includes(e.repo)) lanes.push(e.repo);
  return { day, lanes, events: placed };
}

/** Progress 0..1 of the animation to a minute of the day. */
export function minuteAtProgress(progress: number): number {
  return Math.min(1, Math.max(0, progress)) * DAY_MINUTES;
}

/** How many events (oldest first) have happened by `minute`. */
export function revealedCount(model: ReplayModel, minute: number): number {
  let lo = 0;
  let hi = model.events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (model.events[mid]!.start <= minute) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export interface DayStats {
  commits: number;
  pullRequests: number;
  ciRuns: number;
  ciFailed: number;
  deploys: number;
}

export function dayStats(events: LabEvent[]): DayStats {
  const stats: DayStats = { commits: 0, pullRequests: 0, ciRuns: 0, ciFailed: 0, deploys: 0 };
  for (const e of events) {
    if (e.kind === 'commit' || e.kind === 'push') stats.commits++;
    else if (e.kind === 'pr_merged') stats.pullRequests++;
    else if (e.kind === 'ci') {
      stats.ciRuns++;
      if (e.status === 'failure') stats.ciFailed++;
    } else if (e.kind === 'deploy') stats.deploys++;
  }
  return stats;
}

export interface Bay {
  repo: string;
  /** Strips printed into this bay so far. */
  count: number;
  /** The newest strips, newest first: a bay only holds so many. */
  top: PlacedEvent[];
}

/** One bay per lane with what has been printed into it by `shown` (oldest first, as revealed). */
export function bays(model: ReplayModel, shown: PlacedEvent[], capacity: number): Bay[] {
  const byRepo = Map.groupBy(shown, (e) => e.repo);
  return model.lanes.map((repo) => {
    const list = byRepo.get(repo) ?? [];
    return { repo, count: list.length, top: list.slice(-capacity).reverse() };
  });
}

/** While the replay is inside a run, its strip shows it running; once past its end, the real outcome. */
export function statusAt(e: PlacedEvent, minute: number): LabEvent['status'] {
  if (!e.status || e.end <= e.start) return e.status;
  return minute < e.end ? 'running' : e.status;
}
