import { useState } from 'react';
import { localDay } from '../../src/shared/time.ts';
import type { EventKind, LabEvent } from '../../src/shared/types.ts';
import { dayLabel, type Lang, type Strings } from './i18n.ts';
import { Strip } from './Strip.tsx';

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
    <section className="board log" aria-labelledby="log-title">
      <header className="board-head">
        <h2 id="log-title" className="plate">
          {s.feed}
        </h2>
        <div className="keys" role="group" aria-label={s.feed}>
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              className="key"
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
          <h3 className="rack-label">
            <span>{dayLabel(day, today, yesterday, lang, s)}</span>
            <span className="mono">{day}</span>
          </h3>
          <ol className="rack">
            {list.map((e) => (
              <li key={e.id}>
                <Strip e={e} s={s} fresh={fresh.has(e.id)} />
              </li>
            ))}
          </ol>
        </div>
      ))}

      {visible.length === limit && (
        <button type="button" className="key more" onClick={() => setLimit((l) => l + PAGE)}>
          +{PAGE}
        </button>
      )}
    </section>
  );
}
