import { useEffect, useMemo, useRef, useState } from 'react';
import { repoLabel } from '../../src/shared/repos.ts';
import {
  buildReplay,
  DAY_MINUTES,
  dayStats,
  minuteAtProgress,
  REPLAY_SECONDS,
  revealedCount,
  type PlacedEvent,
} from '../../src/shared/replay.ts';
import { localClock, minuteOfDay } from '../../src/shared/time.ts';
import type { LabEvent } from '../../src/shared/types.ts';
import { dayLabel, type Lang, type Strings } from './i18n.ts';

const W = 1000;
const LABEL_W = 132;
const RIGHT_PAD = 12;
const AXIS_H = 28;
const LANE_H = 36;

const x = (minute: number) => LABEL_W + (minute / DAY_MINUTES) * (W - LABEL_W - RIGHT_PAD);

interface Props {
  events: LabEvent[];
  days: string[];
  /** Current time, so today's replay stops at "now" instead of drawing an empty future. */
  now: number;
  lang: Lang;
  s: Strings;
}

export function Replay({ events, days, now, lang, s }: Props) {
  const [day, setDay] = useState(days[0]!);
  // null = at rest, the whole day drawn. While playing (or paused) it is 0..end.
  const [progress, setProgressState] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const progressRef = useRef(0);
  const last = useRef<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  const isToday = day === days[0];
  const end = isToday ? minuteOfDay(new Date(now).toISOString()) / DAY_MINUTES : 1;
  const endRef = useRef(end);
  useEffect(() => {
    endRef.current = end;
  }, [end]);

  const setProgress = (p: number | null) => {
    progressRef.current = p ?? 0;
    setProgressState(p);
  };

  const model = useMemo(() => buildReplay(events, day), [events, day]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = (t: number) => {
      const dt = last.current === null ? 0 : t - last.current;
      last.current = t;
      const next = Math.min(endRef.current, progressRef.current + dt / (REPLAY_SECONDS * 1000));
      progressRef.current = next;
      if (next >= endRef.current) {
        setProgressState(null);
        setPlaying(false);
      } else {
        setProgressState(next);
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      last.current = null;
    };
  }, [playing]);

  const minute = minuteAtProgress(progress ?? end);

  // On narrow screens the chart scrolls sideways; keep the playhead in view while it moves.
  useEffect(() => {
    const el = wrap.current;
    if (!el || progress === null || el.scrollWidth <= el.clientWidth) return;
    const px = (x(minute) / W) * el.scrollWidth;
    el.scrollLeft = px - el.clientWidth / 2;
  }, [minute, progress]);
  const shown = model.events.slice(0, revealedCount(model, minute));
  const stats = dayStats(shown);
  const latest = shown.at(-1);
  const height = AXIS_H + Math.max(1, model.lanes.length) * LANE_H + 8;

  const toggle = () => {
    if (playing) return setPlaying(false);
    if (progress === null) setProgress(0);
    setPlaying(true);
  };

  const pickDay = (d: string) => {
    setDay(d);
    setPlaying(false);
    setProgress(null);
  };

  return (
    <section className="card replay" aria-labelledby="replay-title">
      <header className="replay-head">
        <div>
          <h2 id="replay-title">{s.replay}</h2>
          <p className="hint">{s.replayHint}</p>
        </div>
        <div className="replay-controls">
          <button type="button" className="play" onClick={toggle} disabled={model.events.length === 0}>
            <span aria-hidden="true" className={playing ? 'icon-pause' : 'icon-play'} />
            {playing ? s.pause : s.play}
          </button>
          {progress !== null && progress > 0 && !playing && (
            <button type="button" className="ghost" onClick={() => setProgress(0)}>
              {s.restart}
            </button>
          )}
        </div>
      </header>

      <div className="days" role="tablist" aria-label={s.replay}>
        {days.map((d) => (
          <button key={d} type="button" role="tab" aria-selected={d === day} className="day" onClick={() => pickDay(d)}>
            {dayLabel(d, days[0]!, days[1]!, lang, s)}
          </button>
        ))}
      </div>

      <dl className="stats">
        <Stat value={stats.commits} label={s.stats.commits} />
        <Stat value={stats.pullRequests} label={s.stats.pullRequests} />
        <Stat value={stats.ciRuns} label={s.stats.ciRuns} note={stats.ciFailed > 0 ? `${stats.ciFailed} ${s.stats.ciFailed}` : undefined} />
        <Stat value={stats.deploys} label={s.stats.deploys} />
        <div className="stat clock" aria-live="off">
          <dt>{isToday ? s.today : dayLabel(day, days[0]!, days[1]!, lang, s)}</dt>
          <dd>{progress === null && !isToday ? '24:00' : formatMinute(Math.min(minute, DAY_MINUTES - 1))}</dd>
        </div>
      </dl>

      {model.events.length === 0 ? (
        <p className="quiet">{s.quietDay}</p>
      ) : (
        <div className="chart-wrap" ref={wrap}>
          <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`${s.replay}: ${model.events.length}`}>
            {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
              <g key={h}>
                <line className="grid" x1={x(h * 60)} x2={x(h * 60)} y1={AXIS_H - 6} y2={height} />
                <text className="axis" x={x(h * 60)} y={14} textAnchor={h === 24 ? 'end' : h === 0 ? 'start' : 'middle'}>
                  {String(h).padStart(2, '0')}h
                </text>
              </g>
            ))}
            {model.lanes.map((repo, i) => (
              <g key={repo}>
                <line className="lane" x1={LABEL_W} x2={W - RIGHT_PAD} y1={laneY(i)} y2={laneY(i)} />
                <text className="lane-label" x={0} y={laneY(i) + 4}>
                  {repoLabel(repo)}
                </text>
              </g>
            ))}
            {shown.map((e) => (
              <Mark key={e.id} e={e} y={laneY(model.lanes.indexOf(e.repo))} s={s} />
            ))}
            {progress !== null && (
              <line className="playhead" x1={x(minute)} x2={x(minute)} y1={AXIS_H - 6} y2={height} />
            )}
          </svg>
        </div>
      )}

      <p className="ticker" aria-live="polite">
        {latest ? (
          <>
            <span className="mono">{localClock(latest.at)}</span>
            <span className={`chip kind-${latest.kind}`}>{s.kinds[latest.kind]}</span>
            <span className="repo">{repoLabel(latest.repo)}</span>
            <span className="ticker-title">{latest.title}</span>
          </>
        ) : (
          <span className="muted">00:00</span>
        )}
      </p>
    </section>
  );
}

function laneY(i: number): number {
  return AXIS_H + i * LANE_H + LANE_H / 2;
}

function formatMinute(m: number): string {
  const whole = Math.floor(m);
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

function Stat({ value, label, note }: { value: number; label: string; note?: string | undefined }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        {value}
        {note && <small className="fail-note">{note}</small>}
      </dd>
    </div>
  );
}

function Mark({ e, y, s }: { e: PlacedEvent; y: number; s: Strings }) {
  const cx = x(e.start);
  const label = `${localClock(e.at)} ${s.kinds[e.kind]}: ${e.title}`;
  const status = e.status ? `status-${e.status}` : '';
  let shape;
  switch (e.kind) {
    case 'ci':
      shape = <rect className={`ci ${status}`} x={cx} y={y - 9} width={Math.max(3, x(e.end) - cx)} height={5} rx={2} />;
      break;
    case 'deploy':
      shape = <path className={`deploy ${status}`} d={`M${cx} ${y + 3} l6 10 h-12 z`} />;
      break;
    case 'pr_opened':
    case 'pr_merged':
      shape = <path className={e.kind} d={`M${cx} ${y - 6} l6 6 l-6 6 l-6 -6 z`} />;
      break;
    default:
      shape = <circle className="commit" cx={cx} cy={y} r={4} />;
  }
  return (
    <a href={e.url} target="_blank" rel="noreferrer" className="mark">
      <title>{label}</title>
      {shape}
    </a>
  );
}
