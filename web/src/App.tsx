import { useEffect, useState } from 'react';
import { repoLabel } from '../../src/shared/repos.ts';
import { recentDays } from '../../src/shared/time.ts';
import type { LabEvent } from '../../src/shared/types.ts';
import { initialLang, strings, type Lang, type Strings } from './i18n.ts';
import { Log } from './Log.tsx';
import { Replay } from './Replay.tsx';
import { useNow, useWorkbench } from './useWorkbench.ts';

/** The collector runs every 10 minutes, but GitHub's scheduler can lag; past this the badge says so. */
const STALE_AFTER_MIN = 30;
/** A run still "running" after this long is almost certainly a run the collector saw before it finished. */
const RUNNING_WINDOW_MIN = 6 * 60;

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
  const stale = feedAgeMin !== null && feedAgeMin > STALE_AFTER_MIN;

  return (
    <div className="page">
      <header className="masthead">
        <div className="brand">
          <h1>{s.title}</h1>
          <p className="tagline">{s.tagline}</p>
        </div>
        <div className="masthead-side">
          <div className="lang" role="group" aria-label="Language">
            {(['pt', 'en'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={l === lang} onClick={() => switchLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <p className={`signal ${state.status === 'ready' ? (stale ? 'is-stale' : 'is-live') : `is-${state.status}`}`}>
            <span className="dot" aria-hidden="true" />
            <strong>{state.status === 'ready' ? (stale ? s.stale : s.live) : state.status === 'error' ? s.offline : s.loading}</strong>
            {feedAgeMin !== null && <span className="muted">{s.updated(s.ago(feedAgeMin))}</span>}
          </p>
        </div>
      </header>

      {state.status === 'ready' && (
        <main>
          <Now events={events} now={now} s={s} />
          <Replay key={days[0]} events={events} days={days} now={now} lang={lang} s={s} />
          <Log events={events} fresh={fresh} today={days[0]!} yesterday={days[1]!} lang={lang} s={s} />
        </main>
      )}
      {state.status === 'loading' && <div className="card skeleton" aria-busy="true" />}

      <footer className="footer">
        <div>
          <h2>{s.how}</h2>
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

function Now({ events, now, s }: { events: LabEvent[]; now: number; s: Strings }) {
  const running = events.filter(
    (e) => (e.status === 'running' || e.status === 'queued') && now - Date.parse(e.at) < RUNNING_WINDOW_MIN * 60000,
  );
  const last = events[0];
  return (
    <section className="now" aria-label={s.now}>
      <span className="now-label">{s.now}</span>
      {running.length > 0 ? (
        <ul className="now-list">
          <li className="now-count">{s.running(running.length)}</li>
          {running.slice(0, 3).map((e) => (
            <li key={e.id}>
              <span className="dot running" aria-hidden="true" />
              <span className="repo">{repoLabel(e.repo)}</span>
              <a href={e.url} target="_blank" rel="noreferrer">
                {e.detail ?? s.kinds[e.kind]}: {e.title}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          {s.idle}{' '}
          {last && (
            <>
              <span className="muted">{s.lastActivity}:</span> {s.kinds[last.kind]} <span className="repo">{repoLabel(last.repo)}</span>{' '}
              <span className="muted">{s.ago(Math.max(0, Math.floor((now - Date.parse(last.at)) / 60000)))}</span>
            </>
          )}
        </p>
      )}
    </section>
  );
}
