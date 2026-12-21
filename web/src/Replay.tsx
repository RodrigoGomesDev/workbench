import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { callsign, repoLabel } from '../../src/shared/repos.ts';
import {
  bays,
  buildReplay,
  DAY_MINUTES,
  dayStats,
  minuteAtProgress,
  REPLAY_SECONDS,
  revealedCount,
  statusAt,
} from '../../src/shared/replay.ts';
import { localClock, minuteOfDay } from '../../src/shared/time.ts';
import type { LabEvent } from '../../src/shared/types.ts';
import { dayLabel, type Lang, type Strings } from './i18n.ts';
import { Strip } from './Strip.tsx';

/** How many strips a bay holds; older ones are counted but not drawn. */
const BAY_CAPACITY = 4;

const RULER_W = 1000;
const RULER_PAD = 10;
const rx = (minute: number) => RULER_PAD + (minute / DAY_MINUTES) * (RULER_W - 2 * RULER_PAD);

interface Props {
  events: LabEvent[];
  days: string[];
  /** Current time, so today's replay stops at "now" instead of printing an empty future. */
  now: number;
  lang: Lang;
  s: Strings;
}

export function Replay({ events, days, now, lang, s }: Props) {
  const [day, setDay] = useState(days[0]!);
  // null = at rest, the whole day printed. While playing (or paused) it is 0..end.
  const [progress, setProgressState] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const progressRef = useRef(0);
  const last = useRef<number | null>(null);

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
  const shownCount = revealedCount(model, minute);
  const shown = model.events.slice(0, shownCount);
  const stats = dayStats(shown);
  const board = bays(model, shown, BAY_CAPACITY);
  const latest = shown.at(-1);
  const clock = progress === null && !isToday ? '24:00' : formatMinute(Math.min(minute, DAY_MINUTES - 1));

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

  /** Clicking the ruler jumps there and pauses, like scrubbing a tape. */
  const seek = (ev: PointerEvent<SVGSVGElement>) => {
    const box = ev.currentTarget.getBoundingClientRect();
    const m = ((ev.clientX - box.left) / box.width) * RULER_W;
    const p = Math.min(end, Math.max(0, (m - RULER_PAD) / (RULER_W - 2 * RULER_PAD)));
    setPlaying(false);
    setProgress(p);
  };

  return (
    <section className="board replay" aria-labelledby="replay-title">
      <header className="board-head">
        <div>
          <h2 id="replay-title" className="plate">
            {s.replay}
          </h2>
          <p className="hint">{s.replayHint}</p>
        </div>
        <div className="replay-controls">
          {progress !== null && progress > 0 && !playing && (
            <button type="button" className="key" onClick={() => setProgress(0)}>
              {s.restart}
            </button>
          )}
          <button type="button" className="key play" onClick={toggle} disabled={model.events.length === 0}>
            <span aria-hidden="true" className={playing ? 'icon-pause' : 'icon-play'} />
            {playing ? s.pause : s.play}
          </button>
          <p className="tower-clock small" aria-live="off">
            <small>{isToday ? s.today : dayLabel(day, days[0]!, days[1]!, lang, s)}</small>
            <span>
              {clock}
              <i>L</i>
            </span>
          </p>
        </div>
      </header>

      <div className="keys days" role="tablist" aria-label={s.replay}>
        {days.map((d) => (
          <button key={d} type="button" role="tab" aria-selected={d === day} className="key day" onClick={() => pickDay(d)}>
            {dayLabel(d, days[0]!, days[1]!, lang, s)}
          </button>
        ))}
      </div>

      <dl className="counters">
        <Counter code="CMT" value={stats.commits} label={s.stats.commits} />
        <Counter code="MRG" value={stats.pullRequests} label={s.stats.pullRequests} />
        <Counter code="CI" value={stats.ciRuns} label={s.stats.ciRuns} note={stats.ciFailed > 0 ? `${stats.ciFailed} ${s.stats.ciFailed}` : undefined} />
        <Counter code="DEP" value={stats.deploys} label={s.stats.deploys} />
      </dl>

      {model.events.length === 0 ? (
        <p className="quiet">{s.quietDay}</p>
      ) : (
        <>
          <svg className="ruler" viewBox={`0 0 ${RULER_W} 44`} onPointerDown={seek} aria-hidden="true">
            <rect className="ruler-track" x={RULER_PAD} y={18} width={RULER_W - 2 * RULER_PAD} height={18} rx={2} />
            {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
              <g key={h}>
                <line className="ruler-hour" x1={rx(h * 60)} x2={rx(h * 60)} y1={14} y2={36} />
                <text className="ruler-label" x={rx(h * 60)} y={10} textAnchor={h === 24 ? 'end' : h === 0 ? 'start' : 'middle'}>
                  {String(h).padStart(2, '0')}
                </text>
              </g>
            ))}
            {model.events.map((e, i) => (
              <line
                key={e.id}
                className={`tick tick-${e.kind === 'push' ? 'commit' : e.kind.startsWith('pr_') ? 'pr' : e.kind}${i < shownCount ? '' : ' ahead'}`}
                x1={rx(e.start)}
                x2={rx(e.start)}
                y1={21}
                y2={33}
              />
            ))}
            {progress !== null && <line className="ruler-head" x1={rx(minute)} x2={rx(minute)} y1={14} y2={40} />}
          </svg>

          <div className="replay-bays">
            {board.map((bay) => (
              <div key={bay.repo} className="bay">
                <h3 className="rack-label">
                  <span>
                    <b className="mono">{callsign(bay.repo)}</b> {repoLabel(bay.repo)}
                  </span>
                  <span className="mono">{String(bay.count).padStart(2, '0')}</span>
                </h3>
                <ol className="rack">
                  {bay.top.length === 0 ? (
                    <li className="slot">{s.emptyBay}</li>
                  ) : (
                    bay.top.map((e) => (
                      <li key={e.id}>
                        <Strip e={e} s={s} compact printed={progress !== null} status={statusAt(e, minute)} />
                      </li>
                    ))
                  )}
                </ol>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="sr-only" aria-live="polite">
        {playing && latest ? `${localClock(latest.at)} ${repoLabel(latest.repo)} ${s.kinds[latest.kind]}: ${latest.title}` : ''}
      </p>
    </section>
  );
}

function formatMinute(m: number): string {
  const whole = Math.floor(m);
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

function Counter({ code, value, label, note }: { code: string; value: number; label: string; note?: string | undefined }) {
  return (
    <div className="counter">
      <dt>
        <b className="mono">{code}</b> {label}
      </dt>
      <dd>
        {String(value).padStart(2, '0')}
        {note && <small className="fail-note">{note}</small>}
      </dd>
    </div>
  );
}
