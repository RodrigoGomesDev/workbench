import { useState } from 'react';
import { repoLabel } from '../../src/shared/repos.ts';
import { localClock, localDay } from '../../src/shared/time.ts';
import type { EventKind, LabEvent } from '../../src/shared/types.ts';
import { dayLabel, type Lang, type Strings } from './i18n.ts';
import { Pencil } from './Pencil.tsx';

type Filter = 'all' | 'commits' | 'prs' | 'ci' | 'deploys';

const FILTERS: Record<Filter, EventKind[] | null> = {
  all: null,
  commits: ['commit', 'push'],
  prs: ['pr_opened', 'pr_merged'],
  ci: ['ci'],
  deploys: ['deploy'],
};

const PAGE = 60;

interface Props {
  events: LabEvent[];
  fresh: Set<string>;
  today: string;
  yesterday: string;
  lang: Lang;
  s: Strings;
}

export function Log({ events, fresh, today, yesterday, lang, s }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);

  const kinds = FILTERS[filter];
  const visible = (kinds ? events.filter((e) => kinds.includes(e.kind)) : events).slice(0, limit);
  const groups = Map.groupBy(visible, (e) => localDay(e.at));
  const label = (f: Filter) =>
    ({ all: s.all, commits: s.stats.commits, prs: s.stats.pullRequests, ci: 'CI', deploys: s.stats.deploys })[f];

  return (
    <section className="card log" aria-labelledby="log-title">
      <header className="log-head">
        <h2 id="log-title">{s.feed}</h2>
        <div className="filters" role="group" aria-label={s.feed}>
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              className="filter"
              aria-pressed={f === filter}
              onClick={() => {
                setFilter(f);
                setLimit(PAGE);
              }}
            >
              {label(f)}
            </button>
          ))}
        </div>
      </header>

      {visible.length === 0 && <p className="quiet">{s.empty}</p>}

      {[...groups].map(([day, list]) => (
        <div key={day} className="log-day">
          <h3>{dayLabel(day, today, yesterday, lang, s)}</h3>
          <ol>
            {list.map((e) => (
              <li key={e.id} className={fresh.has(e.id) ? 'row fresh' : 'row'}>
                <time className="mono" dateTime={e.at}>
                  {localClock(e.at)}
                </time>
                <span className={`chip kind-${e.kind}`}>{s.kinds[e.kind]}</span>
                <span className="repo">{repoLabel(e.repo)}</span>
                <a className="row-title" href={e.url} target="_blank" rel="noreferrer">
                  {e.title}
                </a>
                <span className="row-meta">
                  {e.detail && <span className="mono detail">{e.detail}</span>}
                  {e.status && <Pencil status={e.status} seed={e.id} label={s.statuses[e.status]} />}
                  {fresh.has(e.id) && <span className="badge">{s.newBadge}</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}

      {visible.length === limit && (
        <button type="button" className="ghost more" onClick={() => setLimit((l) => l + PAGE)}>
          +{PAGE}
        </button>
      )}
    </section>
  );
}
