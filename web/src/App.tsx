import { useEffect, useState } from 'react';
import { localClock, recentDays } from '../../src/shared/time.ts';
import type { LabEvent } from '../../src/shared/types.ts';
import { initialLang, strings, type Lang, type Strings } from './i18n.ts';
import { Log } from './Log.tsx';
import { Radar, type ScopeState } from './Radar.tsx';
import { Replay } from './Replay.tsx';
import { Strip } from './Strip.tsx';
import { useNow, useWorkbench } from './useWorkbench.ts';

/** The collector runs every 10 minutes, but GitHub's scheduler can lag; past this the scope stops sweeping. */
const STALE_AFTER_MIN = 30;
/** A run still "running" after this long is almost certainly a run the collector saw before it finished. */
const RUNNING_WINDOW_MIN = 6 * 60;
const DONE_SHOWN = 3;

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const s = strings[lang];
  const { state, events, fresh } = useWorkbench();
  const now = useNow();
  const nowIso = new Date(now).toISOString();
  const days = recentDays(nowIso, 7);

  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  }, [lang]);

  const switchLang = (next: Lang) => {
    setLang(next);
    const url = new URL(location.href);
    url.searchParams.set('lang', next);
    history.replaceState(null, '', url);
  };

  const feedAgeMin = state.status === 'ready' ? Math.floor((now - Date.parse(state.feed.generatedAt)) / 60000) : null;
  const scope: ScopeState =
    state.status === 'ready' ? (feedAgeMin! > STALE_AFTER_MIN ? 'stale' : 'live') : state.status === 'error' ? 'error' : 'loading';
  const active = events.filter(
    (e) => (e.status === 'running' || e.status === 'queued') && now - Date.parse(e.at) < RUNNING_WINDOW_MIN * 60000,
  );

  return (
    <div className="page">
      <header className="console-head">
        <div className="ident">
          <h1>workbench</h1>
          <p className="tagline">{s.tagline}</p>
        </div>
        <div className="instruments">
          <TowerClock s={s} />
          <div className={`scope-unit scope-${scope}`}>
            <Radar state={scope} steady={active.map((e) => e.id)} flashes={[...fresh].slice(-4)} />
            <p>
              <strong>{scope === 'live' ? s.live : scope === 'stale' ? s.stale : scope === 'error' ? s.offline : s.loading}</strong>
              {feedAgeMin !== null && <small>{s.updated(s.ago(feedAgeMin))}</small>}
            </p>
          </div>
          <div className="keys lang" role="group" aria-label="Language">
            {(['pt', 'en'] as const).map((l) => (
              <button key={l} type="button" className="key" aria-pressed={l === lang} onClick={() => switchLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      {state.status === 'ready' && (
        <main>
          <NowBoard events={events} active={active} s={s} />
          <Replay key={days[0]} events={events} days={days} now={now} lang={lang} s={s} />
          <Log events={events} fresh={fresh} today={days[0]!} yesterday={days[1]!} lang={lang} s={s} />
        </main>
      )}
      {state.status === 'loading' && <div className="board skeleton" aria-busy="true" />}

      <footer className="footer">
        <div>
          <h2 className="plate">{s.how}</h2>
          <p>{s.howText}</p>
        </div>
        <nav>
          <a href="https://github.com/RodrigoGomesDev/workbench">{s.source}</a>
          <a href={`https://rodrigogomesdev-com.vercel.app/${lang}`}>{s.portfolio}</a>
        </nav>
      </footer>
    </div>
  );
}

/** São Paulo time with the "L" (local) suffix, like a tower clock. Ticks on its own so the page does not re-render. */
function TowerClock({ s }: { s: Strings }) {
  const now = useNow(5_000);
  return (
    <p className="tower-clock">
      <small>{s.localTime}</small>
      <span>
        {localClock(new Date(now).toISOString())}
        <i>L</i>
      </span>
    </p>
  );
}

function NowBoard({ events, active, s }: { events: LabEvent[]; active: LabEvent[]; s: Strings }) {
  const activeIds = new Set(active.map((e) => e.id));
  const bays: { key: string; title: string; list: LabEvent[] }[] = [
    { key: 'queued', title: s.bays.queued, list: active.filter((e) => e.status === 'queued') },
    { key: 'running', title: s.bays.running, list: active.filter((e) => e.status === 'running') },
    { key: 'done', title: s.bays.done, list: events.filter((e) => !activeIds.has(e.id)).slice(0, DONE_SHOWN) },
  ];
  return (
    <section className="board now" aria-labelledby="now-title">
      <header className="board-head">
        <h2 id="now-title" className="plate">
          {s.now}
        </h2>
      </header>
      <div className="bays">
        {bays.map((bay) => (
          <div key={bay.key} className={`bay bay-${bay.key}`}>
            <h3 className="rack-label">
              <span>{bay.title}</span>
              <span className="mono">{String(bay.list.length).padStart(2, '0')}</span>
            </h3>
            <ol className="rack">
              {bay.list.length === 0 ? (
                <li className="slot">{s.emptyBay}</li>
              ) : (
                bay.list.map((e) => (
                  <li key={e.id}>
                    <Strip e={e} s={s} compact />
                  </li>
                ))
              )}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
