import { useEffect, useRef, useState } from 'react';
import { DAY_MINUTES, REPLAY_SECONDS } from '../../src/shared/replay.ts';
import { minuteOfDay, recentDays } from '../../src/shared/time.ts';
import { strings, type Lang } from './i18n.ts';
import { FILTER_ORDER, screen, type Filter, type Scope } from './screen.ts';
import { Terminal, useColumns } from './Terminal.tsx';
import { useNow, useWorkbench } from './useWorkbench.ts';

/** The collector runs every 10 minutes, but GitHub's scheduler can lag; past this the header says "behind". */
const STALE_AFTER_MIN = 30;
/** A run still "running" after this long is almost certainly a run the collector saw before it finished. */
const RUNNING_WINDOW_MIN = 6 * 60;
const LOG_PAGE = 40;

function initialLang(): Lang {
  const param = new URLSearchParams(location.search).get('lang');
  if (param === 'pt' || param === 'en') return param;
  return navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const s = strings[lang];
  const { state, events, fresh } = useWorkbench();
  const now = useNow(1000);
  const nowIso = new Date(now).toISOString();
  const days = recentDays(nowIso, 7);
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && days.includes(picked) ? picked : days[0]!;
  const [filter, setFilter] = useState<Filter>('all');
  const [logLimit, setLogLimit] = useState(LOG_PAGE);
  const ref = useRef<HTMLPreElement>(null);
  const cols = useColumns(ref);

  // Replay: null = at rest (the whole day, or today up to now). While playing or paused, 0..end of the day.
  const [progress, setProgress] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const progressRef = useRef(0);
  const isToday = day === days[0];
  const end = isToday ? minuteOfDay(nowIso) / DAY_MINUTES : 1;
  const endRef = useRef(end);
  useEffect(() => {
    endRef.current = end;
  }, [end]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (t: number) => {
      const dt = last === null ? 0 : t - last;
      last = t;
      const next = Math.min(endRef.current, progressRef.current + dt / (REPLAY_SECONDS * 1000));
      progressRef.current = next;
      if (next >= endRef.current) {
        setProgress(null);
        setPlaying(false);
      } else {
        setProgress(next);
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  }, [lang]);

  const seekTo = (p: number) => {
    progressRef.current = p;
    setProgress(p);
  };

  const pickDay = (d: string) => {
    setPicked(d);
    setPlaying(false);
    setProgress(null);
  };

  const act = (a: string) => {
    if (a === 'play') {
      if (playing) return setPlaying(false);
      if (progress === null) seekTo(0);
      return setPlaying(true);
    }
    if (a === 'restart') {
      seekTo(0);
      return setPlaying(true);
    }
    if (a === 'prev' || a === 'next') {
      const i = days.indexOf(day) + (a === 'prev' ? 1 : -1);
      if (days[i]) pickDay(days[i]);
      return;
    }
    if (a.startsWith('day:')) return pickDay(a.slice(4));
    if (a.startsWith('seek:')) {
      setPlaying(false);
      return seekTo(Math.min(end, Number(a.slice(5))));
    }
    if (a.startsWith('filter:') || a === 'cycle') {
      const next = a === 'cycle' ? FILTER_ORDER[(FILTER_ORDER.indexOf(filter) + 1) % FILTER_ORDER.length]! : (a.slice(7) as Filter);
      setFilter(next);
      return setLogLimit(LOG_PAGE);
    }
    if (a === 'more') return setLogLimit((n) => n + LOG_PAGE);
    if (a === 'lang') {
      const next = lang === 'pt' ? 'en' : 'pt';
      setLang(next);
      const url = new URL(location.href);
      url.searchParams.set('lang', next);
      history.replaceState(null, '', url);
    }
  };

  const actRef = useRef(act);
  useEffect(() => {
    actRef.current = act;
  });
  useEffect(() => {
    const keys: Record<string, string> = { ' ': 'play', ArrowLeft: 'prev', ',': 'prev', '<': 'prev', ArrowRight: 'next', '.': 'next', '>': 'next', r: 'restart', f: 'cycle', m: 'more', l: 'lang' };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      // Enter still activates a focused link or button; every other key is a terminal shortcut, space included.
      if (ev.key === 'Enter') return;
      const n = Number(ev.key);
      const a = n >= 1 && n <= FILTER_ORDER.length ? `filter:${FILTER_ORDER[n - 1]}` : keys[ev.key];
      if (!a) return;
      ev.preventDefault();
      actRef.current(a);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const feedAgeMin = state.status === 'ready' ? Math.max(0, Math.floor((now - Date.parse(state.feed.generatedAt)) / 60000)) : null;
  const scope: Scope = state.status === 'ready' ? (feedAgeMin! > STALE_AFTER_MIN ? 'stale' : 'live') : state.status === 'error' ? 'error' : 'loading';
  const active = events.filter((e) => (e.status === 'running' || e.status === 'queued') && now - Date.parse(e.at) < RUNNING_WINDOW_MIN * 60000);

  const lines = screen({
    cols,
    lang,
    s,
    nowIso,
    scope,
    feedAgeMin,
    events,
    fresh,
    active,
    days,
    day,
    minute: (progress ?? end) * DAY_MINUTES,
    replaying: progress !== null,
    playing,
    filter,
    logLimit,
  });

  return (
    <main className="page">
      <h1 className="sr-only">workbench</h1>
      <Terminal ref={ref} lines={lines} onAct={act} />
    </main>
  );
}
