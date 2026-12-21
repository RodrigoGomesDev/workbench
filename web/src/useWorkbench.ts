import { useEffect, useRef, useState } from 'react';
import { mergeLive, type PublicEvent } from '../../src/shared/live.ts';
import { OWNER } from '../../src/shared/repos.ts';
import type { Feed, LabEvent } from '../../src/shared/types.ts';

const FEED_URL = import.meta.env.DEV
  ? `${import.meta.env.BASE_URL}feed.json`
  : `https://raw.githubusercontent.com/${OWNER}/workbench/data/feed.json`;
const EVENTS_URL = `https://api.github.com/users/${OWNER}/events/public?per_page=30`;

const FEED_EVERY_MS = 2 * 60 * 1000;
/** GitHub asks clients to poll the events API no more than its X-Poll-Interval, 60 s by default. */
const EVENTS_EVERY_MS = 60 * 1000;

export type FeedState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; feed: Feed };

export interface Workbench {
  state: FeedState;
  events: LabEvent[];
  /** Ids that arrived after the page opened, to highlight them. */
  fresh: Set<string>;
  /** When the events API last answered (200 or 304), or null if it never has. */
  liveAt: number | null;
}

export function useWorkbench(): Workbench {
  const [state, setState] = useState<FeedState>({ status: 'loading' });
  const [live, setLive] = useState<PublicEvent[]>([]);
  /** What the first feed contained; anything else arrived while the page was open. */
  const [initialIds, setInitialIds] = useState<Set<string> | null>(null);
  const [liveAt, setLiveAt] = useState<number | null>(null);
  const etag = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`${FEED_URL}?t=${Math.floor(Date.now() / FEED_EVERY_MS)}`, { cache: 'no-cache' });
        if (!res.ok) throw new Error(String(res.status));
        const feed = (await res.json()) as Feed;
        if (cancelled) return;
        setState({ status: 'ready', feed });
        setInitialIds((prev) => prev ?? new Set(feed.events.map((e) => e.id)));
      } catch {
        if (!cancelled) setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
      }
    };
    void load();
    const timer = setInterval(() => void load(), FEED_EVERY_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      try {
        const res = await fetch(EVENTS_URL, { headers: etag.current ? { 'if-none-match': etag.current } : {} });
        if (res.status === 304) {
          setLiveAt(Date.now());
          return;
        }
        // Rate limited (60 requests an hour per visitor without a token): stop quietly, the feed still refreshes.
        if (res.status === 403 || res.status === 429) {
          stopped = true;
          return;
        }
        if (!res.ok) return;
        etag.current = res.headers.get('etag');
        setLive((await res.json()) as PublicEvent[]);
        setLiveAt(Date.now());
      } catch {
        // Offline for a moment; try again on the next tick.
      }
    };
    void poll();
    const timer = setInterval(() => {
      if (!stopped) void poll();
    }, EVENTS_EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  const events = state.status === 'ready' ? mergeLive(state.feed, live) : [];

  const fresh = new Set(initialIds ? events.filter((e) => !initialIds.has(e.id)).map((e) => e.id) : []);

  return { state, events, fresh, liveAt };
}

/** Re-renders every `ms` so relative times ("3 min ago") and the live badge stay current. */
export function useNow(ms = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}
