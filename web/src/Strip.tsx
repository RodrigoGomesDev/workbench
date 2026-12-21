import { callsign, repoLabel } from '../../src/shared/repos.ts';
import { localClock } from '../../src/shared/time.ts';
import type { EventKind, EventStatus, LabEvent } from '../../src/shared/types.ts';
import type { Strings } from './i18n.ts';
import { Pencil } from './Pencil.tsx';

/** Printed under the callsign, like the aircraft type on a real strip. Same in both languages. */
const KIND_CODE: Record<EventKind, string> = {
  commit: 'CMT',
  push: 'PSH',
  pr_opened: 'PR',
  pr_merged: 'MRG',
  ci: 'CI',
  deploy: 'DEP',
};

export function duration(e: LabEvent): string | null {
  if (!e.endAt) return null;
  const sec = Math.max(0, Math.round((Date.parse(e.endAt) - Date.parse(e.at)) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m${String(sec % 60).padStart(2, '0')}`;
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

interface Props {
  e: LabEvent;
  s: Strings;
  /** Narrow bays drop the duration box. */
  compact?: boolean;
  fresh?: boolean;
  /** Comes out of the printer when it mounts (replay). */
  printed?: boolean;
  /** Status to draw instead of the final one, e.g. a run still in progress at this point of the replay. */
  status?: EventStatus | undefined;
}

/** One event as a flight progress strip: boxed fields, colored by kind, with a grease-pencil status mark. */
export function Strip({ e, s, compact = false, fresh = false, printed = false, status = e.status }: Props) {
  const dur = duration(e);
  const kindClass = e.kind === 'push' ? 'commit' : e.kind.startsWith('pr_') ? 'pr' : e.kind;
  return (
    <a
      className={`strip strip-${kindClass}${compact ? ' compact' : ''}${fresh || printed ? ' fresh' : ''}`}
      href={e.url}
      target="_blank"
      rel="noreferrer"
      title={`${repoLabel(e.repo)} · ${s.kinds[e.kind]}: ${e.title}`}
    >
      <span className="f f-call">
        <b>{callsign(e.repo)}</b>
        <small>{KIND_CODE[e.kind]}</small>
      </span>
      <span className="f f-main">
        <span className="f-title">{e.title}</span>
        <small>
          {repoLabel(e.repo)}
          {e.detail && <> · {e.detail}</>}
        </small>
      </span>
      <span className="f f-time">
        <small>{s.fields.time}</small>
        <time dateTime={e.at}>{localClock(e.at)}</time>
      </span>
      {!compact && (
        <span className="f f-dur">
          <small>{s.fields.duration}</small>
          <span>{dur ?? ''}</span>
        </span>
      )}
      <span className="f f-mark">
        {fresh && <span className="fresh-tag">{s.newBadge}</span>}
        <Pencil status={status} seed={e.id} label={status ? s.statuses[status] : ''} />
      </span>
    </a>
  );
}
