import { REPOS, repoLabel } from '../../src/shared/repos.ts';
import { buildReplay, DAY_MINUTES, dayStats, revealedCount, statusAt, type PlacedEvent } from '../../src/shared/replay.ts';
import { localClock, localDay } from '../../src/shared/time.ts';
import { beside, box, fit, meter, padLine, seg, sparkline, width, type Line, type Seg } from '../../src/shared/tui.ts';
import type { EventKind, EventStatus, LabEvent } from '../../src/shared/types.ts';
import { dayLabel, longDay, type Lang, type Strings } from './i18n.ts';

export type Filter = 'all' | 'commits' | 'prs' | 'ci' | 'deploys';
export const FILTER_ORDER: Filter[] = ['all', 'commits', 'prs', 'ci', 'deploys'];
const FILTERS: Record<Filter, EventKind[] | null> = {
  all: null,
  commits: ['commit', 'push'],
  prs: ['pr_opened', 'pr_merged'],
  ci: ['ci'],
  deploys: ['deploy'],
};

export type Scope = 'live' | 'stale' | 'loading' | 'error';

/** The collector runs every 10 minutes, but GitHub's scheduler often lags by hours; past this the feed alone is "behind". */
export const STALE_AFTER_MIN = 30;
/** The events API is polled every 60 s; an answer this recent means the page is still following GitHub live. */
export const LIVE_WITHIN_MS = 3 * 60 * 1000;

/**
 * What the header badge says. An old feed only means "behind" when the live channel is silent too: while the
 * events API keeps answering, new pushes and PRs still reach the page within a minute.
 */
export function scopeOf(status: 'loading' | 'error' | 'ready', feedAgeMin: number | null, liveAgeMs: number | null): Scope {
  if (status !== 'ready') return status === 'error' ? 'error' : 'loading';
  if (feedAgeMin !== null && feedAgeMin <= STALE_AFTER_MIN) return 'live';
  return liveAgeMs !== null && liveAgeMs <= LIVE_WITHIN_MS ? 'live' : 'stale';
}

export interface ScreenState {
  cols: number;
  lang: Lang;
  s: Strings;
  nowIso: string;
  scope: Scope;
  feedAgeMin: number | null;
  /** All events, newest first. */
  events: LabEvent[];
  /** Ids that arrived while the page was open. */
  fresh: Set<string>;
  /** Runs queued or running right now. */
  active: LabEvent[];
  days: string[];
  day: string;
  /** Minute of the chosen day shown: the replay position, or the end of the day (now, for today) at rest. */
  minute: number;
  replaying: boolean;
  playing: boolean;
  filter: Filter;
  logLimit: number;
}

/** Below this many columns the panels stack instead of sitting side by side. */
export const WIDE = 100;
const NAME = 15;
const REPOS_W = 50;

const KIND_COLOR: Record<EventKind, string> = { commit: 'y', push: 'y', pr_opened: 'b', pr_merged: 'm', ci: 'c', deploy: 'g' };
const TAG_COLOR: Record<EventStatus, string> = { success: 'g', failure: 'r', running: 'y', queued: 'b', cancelled: 'dim', skipped: 'dim' };

const hhmm = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(Math.floor(minute % 60)).padStart(2, '0')}`;

export function wrap(text: string, n: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(/\s+/)) {
    if (cur && cur.length + 1 + word.length > n) {
      lines.push(cur);
      cur = word;
    } else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Left and right parts on one line when they fit, otherwise on two. */
function spread(left: Line, right: Line, w: number): Line[] {
  const gap = w - width(left) - width(right);
  if (gap >= 2) return [[...left, seg(' '.repeat(gap)), ...right]];
  return [padLine(left, w), padLine([seg(' '.repeat(Math.max(0, w - width(right)))), ...right], w)];
}

function duration(e: LabEvent): string {
  if (!e.endAt) return '';
  const sec = Math.max(0, Math.round((Date.parse(e.endAt) - Date.parse(e.at)) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  return min < 60 ? `${min}m${String(sec % 60).padStart(2, '0')}s` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}m`;
}

function header(st: ScreenState): Line[] {
  const { s, scope } = st;
  const color = scope === 'live' ? 'g' : scope === 'stale' ? 'y' : scope === 'error' ? 'r' : 'dim';
  const word = scope === 'live' ? s.live : scope === 'stale' ? s.stale : scope === 'error' ? s.offline : s.loading;
  const left: Line = [seg(' workbench ', 'inv'), seg('  ' + s.owner, 'dim')];
  const right: Line = [
    seg('• ' + word, color),
    seg(st.feedAgeMin === null ? '' : '  ' + s.feed(s.ago(st.feedAgeMin)), 'dim'),
    seg('   ' + longDay(st.nowIso, st.lang) + ' ', 'dim'),
    seg(localClock(st.nowIso) + ':' + st.nowIso.slice(17, 19), 'hi'),
  ];
  return spread(left, right, st.cols);
}

function dayTabs(st: ScreenState): Line[] {
  const { days, s, lang } = st;
  const tabs: Line = [];
  for (const d of days) {
    tabs.push({ t: ` ${dayLabel(d, days[0]!, days[1]!, lang, s)} `, c: d === st.day ? 'inv' : '', act: `day:${d}` }, seg(' '));
  }
  const lines: Line[] = [];
  let cur: Line = [];
  for (let i = 0; i < tabs.length; i += 2) {
    const pair = tabs.slice(i, i + 2);
    if (width(cur) + width(pair) > st.cols && cur.length) {
      lines.push(cur);
      cur = [];
    }
    cur.push(...pair);
  }
  lines.push(cur);
  return lines;
}

function replayBar(st: ScreenState, end: number): Line {
  const { s } = st;
  const button: Line = [{ t: ' space ', c: 'key', act: 'play' }, { t: ' ' + (st.playing ? s.keys.pause : s.keys.play) + ' ', c: '', act: 'play' }];
  const clock = seg(` ${st.replaying || st.day === st.days[0] ? hhmm(Math.min(st.minute, DAY_MINUTES - 1)) : '24:00'} `, 'hi');
  const tail = seg(' ' + s.replay, 'dim');
  const cells = Math.max(10, Math.min(60, st.cols - width(button) - width([clock]) - width([tail]) - 2));
  const head = Math.min(cells - 1, Math.floor((st.minute / DAY_MINUTES) * cells));
  const limit = Math.ceil(end * cells);
  const bar: Line = Array.from({ length: cells }, (_, i): Seg => ({
    t: i < head ? '━' : i === head ? '╸' : '─',
    c: i <= head ? 'hi' : i < limit ? 'dim' : 'faint',
    act: `seek:${((i + 0.5) / cells).toFixed(4)}`,
  }));
  return [...button, clock, ...bar, tail];
}

function reposPanel(st: ScreenState, shown: PlacedEvent[], model: ReturnType<typeof buildReplay>, w: number): Line[] {
  const inner = w - 4;
  const cells = inner >= NAME + 1 + 24 + 5 ? 24 : 12;
  const per = 24 / cells;
  const name = Math.min(NAME, inner - cells - 6);
  const upto = Math.ceil(st.minute / 60 / per);
  const order = [...model.lanes, ...REPOS.map((r) => r.name).filter((r) => !model.lanes.includes(r))];
  const axis = cells === 24 ? '00    06    12    18    ' : '00 06 12 18 ';
  const rows: Line[] = [[seg(' '.repeat(name + 1)), seg(axis, 'faint')]];
  for (const repo of order) {
    const buckets = Array<number>(cells).fill(0);
    let n = 0;
    for (const e of shown) if (e.repo === repo) {
      buckets[Math.min(cells - 1, Math.floor(e.start / 60 / per))]!++;
      n++;
    }
    rows.push([seg(fit(repoLabel(repo), name) + ' ', n ? '' : 'dim'), seg(sparkline(buckets, upto), n ? 'g' : 'faint'), seg(String(n).padStart(5), n ? 'hi' : 'dim')]);
  }
  return box(st.s.repos, rows, w);
}

function dayPanel(st: ScreenState, shown: PlacedEvent[], all: PlacedEvent[], w: number, minRows: number): Line[] {
  const { s } = st;
  const now = dayStats(shown);
  const full = dayStats(all);
  const max = Math.max(1, full.commits, full.pullRequests, full.ciRuns, full.deploys);
  const cells = Math.max(4, Math.min(32, w - 4 - 10 - 6));
  const row = (label: string, v: number, color: string): Line => {
    const [on, off] = meter(v, max, cells);
    return [seg(fit(label, 10)), seg(String(v).padStart(4) + '  ', 'hi'), seg(on, color), seg(off, 'faint')];
  };
  const hours = Array<number>(24).fill(0);
  for (const e of shown) hours[Math.floor(e.start / 60)]!++;
  const peak = Math.max(...hours);
  const rows: Line[] = [
    row(s.stats.commits, now.commits, 'y'),
    row(s.stats.merges, now.pullRequests, 'm'),
    row(s.stats.ci, now.ciRuns, 'c'),
    [seg(fit('  ' + s.stats.failed, 10), 'dim'), seg(String(now.ciFailed).padStart(4), now.ciFailed ? 'r' : 'dim')],
    row(s.stats.deploys, now.deploys, 'g'),
    [],
    [seg(fit(s.stats.events, 10)), seg(`${shown.length}/${all.length}`.padStart(4), 'dim')],
    [seg(fit(s.stats.peak, 10)), seg(peak ? `${String(hours.indexOf(peak)).padStart(2, '0')}h (${peak})`.padStart(4) : '--', 'dim')],
  ];
  if (all.length === 0) rows.splice(0, rows.length, [seg(s.quiet, 'dim')]);
  return box(s.day, rows, w, minRows);
}

function jobsPanel(st: ScreenState, shown: PlacedEvent[], wide: boolean): Line[] {
  const { s } = st;
  const isLiveToday = st.day === st.days[0] && !st.replaying;
  const jobs: { e: LabEvent; status: EventStatus | undefined }[] = [];
  if (isLiveToday) for (const e of st.active) jobs.push({ e, status: e.status });
  const done = shown.filter((e) => (e.kind === 'ci' || e.kind === 'deploy') && !jobs.some((j) => j.e.id === e.id));
  for (const e of done.reverse()) {
    if (jobs.length >= 5) break;
    jobs.push({ e, status: st.replaying ? statusAt(e, st.minute) : e.status });
  }
  const inner = st.cols - 4;
  const fixed = 6 + NAME + 1 + 7 + (wide ? 15 + 9 : 0);
  const rows: Line[] = jobs.map(({ e, status }) => [
    seg(fit(status ? s.tags[status] : '', 6), status ? TAG_COLOR[status] : 'dim'),
    seg(fit(repoLabel(e.repo), NAME) + ' '),
    ...(wide ? [seg(fit(e.detail ?? s.kinds[e.kind], 14) + ' ', KIND_COLOR[e.kind])] : []),
    { t: fit(e.title, inner - fixed), href: e.url },
    seg(' ' + localClock(e.at) + ' ', 'dim'),
    ...(wide ? [seg((status === 'running' || status === 'queued' ? '...' : duration(e)).padStart(8), 'dim')] : []),
  ]);
  if (rows.length === 0) rows.push([seg(s.noJobs, 'dim')]);
  return box(s.jobs, rows, st.cols, 5);
}

function logPanel(st: ScreenState, wide: boolean): Line[] {
  const { s } = st;
  const kinds = FILTERS[st.filter];
  const list = kinds ? st.events.filter((e) => kinds.includes(e.kind)) : st.events;
  const title: Line = [seg(s.log, 'hi'), seg('  ')];
  FILTER_ORDER.forEach((f, i) => title.push({ t: ` ${i + 1} ${s.filters[f]} `, c: f === st.filter ? 'inv' : 'dim', act: `filter:${f}` }));
  const inner = st.cols - 4;
  const fixed = 6 + NAME + 1 + (wide ? 11 : 0);
  const rows: Line[] = [];
  let day = '';
  for (const e of list.slice(0, st.logLimit)) {
    const d = localDay(e.at);
    if (d !== day) {
      day = d;
      rows.push([seg(`── ${dayLabel(d, st.days[0]!, st.days[1]!, st.lang, s)} ${d} `, 'dim')]);
    }
    const fresh = st.fresh.has(e.id);
    const tag = fresh ? ` ${s.newTag}` : '';
    rows.push([
      seg(localClock(e.at) + ' ', 'dim'),
      seg(fit(repoLabel(e.repo), NAME) + ' '),
      ...(wide ? [seg(fit(s.kinds[e.kind], 10) + ' ', KIND_COLOR[e.kind])] : []),
      { t: fit(e.title, inner - fixed - [...tag].length), href: e.url, c: fresh ? 'hi' : '' },
      seg(tag, 'r'),
    ]);
  }
  if (list.length === 0) rows.push([seg(s.empty, 'dim')]);
  if (list.length > st.logLimit) rows.push([{ t: ' m ', c: 'key', act: 'more' }, { t: ` ${s.keys.more} (${list.length - st.logLimit})`, c: 'dim', act: 'more' }]);
  return box(title, rows, st.cols);
}

function aboutPanel(st: ScreenState): Line[] {
  const { s } = st;
  const rows: Line[] = wrap(s.howText, st.cols - 4).map((l) => [seg(l, 'dim')]);
  rows.push([], [
    { t: s.source, href: 'https://github.com/RodrigoGomesDev/workbench', c: 'b' },
    seg('  ·  ', 'dim'),
    { t: s.portfolio, href: `https://rodrigogomesdev-com.vercel.app/${st.lang}`, c: 'b' },
  ]);
  return box(s.about, rows, st.cols);
}

function keybar(st: ScreenState): Line[] {
  const { s } = st;
  const items: [string, string, string][] = [
    ['space', st.playing ? s.keys.pause : s.keys.play, 'play'],
    ['<', '', 'prev'],
    ['>', s.keys.day, 'next'],
    ['r', s.keys.restart, 'restart'],
    ['f', s.keys.filter, 'cycle'],
    ['l', s.keys.lang, 'lang'],
  ];
  const lines: Line[] = [];
  let cur: Line = [];
  for (const [key, label, act] of items) {
    const item: Line = [{ t: ` ${key} `, c: 'key', act }, { t: label ? ` ${label}  ` : ' ', c: 'dim', act }];
    if (width(cur) + width(item) > st.cols && cur.length) {
      lines.push(cur);
      cur = [];
    }
    cur.push(...item);
  }
  lines.push(cur);
  return lines;
}

export function screen(st: ScreenState): Line[] {
  const out: Line[] = [...header(st), []];
  if (st.scope === 'loading' || (st.scope === 'error' && st.events.length === 0)) {
    out.push(...box(st.s.log, [[seg(st.scope === 'loading' ? st.s.loading + '...' : st.s.offline, 'dim')]], st.cols, 3));
    return out.map((l) => padLine(l, st.cols));
  }
  const wide = st.cols >= WIDE;
  const model = buildReplay(st.events, st.day);
  const shown = model.events.slice(0, revealedCount(model, st.minute));
  const end = st.day === st.days[0] ? Math.min(1, st.minute / DAY_MINUTES) : 1;

  out.push(...dayTabs(st), replayBar(st, st.replaying ? (st.day === st.days[0] ? end : 1) : end), []);
  if (wide) {
    // One blank column between the two boxes.
    const repos = reposPanel(st, shown, model, REPOS_W - 1);
    const day = dayPanel(st, shown, model.events, st.cols - REPOS_W, repos.length - 2);
    out.push(...beside(repos, REPOS_W, day, st.cols - REPOS_W));
  } else {
    out.push(...reposPanel(st, shown, model, st.cols), ...dayPanel(st, shown, model.events, st.cols, 0));
  }
  out.push(...jobsPanel(st, shown, wide), ...logPanel(st, wide), ...aboutPanel(st), [], ...keybar(st));
  return out.map((l) => padLine(l, st.cols));
}
