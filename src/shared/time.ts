/**
 * Day math in São Paulo local time. The workbench lives in São Paulo, so "today" and the replay's 24 hours
 * follow that clock no matter where the visitor is.
 */
export const TIME_ZONE = 'America/Sao_Paulo';

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

interface LocalParts {
  day: string;
  minutes: number;
}

function localParts(iso: string): LocalParts {
  const parts = Object.fromEntries(partsFormatter.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute) + Number(parts.second) / 60,
  };
}

/** `YYYY-MM-DD` of the instant in São Paulo. */
export function localDay(iso: string): string {
  return localParts(iso).day;
}

/** Minutes since local midnight in São Paulo, 0 to 1440 (fractional seconds included). */
export function minuteOfDay(iso: string): number {
  return localParts(iso).minutes;
}

/** The `count` local days ending at `nowIso`, newest first. */
export function recentDays(nowIso: string, count: number): string[] {
  const days: string[] = [];
  let cursor = new Date(nowIso).getTime();
  while (days.length < count) {
    const day = localDay(new Date(cursor).toISOString());
    if (days.at(-1) !== day) days.push(day);
    cursor -= 6 * 60 * 60 * 1000;
  }
  return days;
}

/** `HH:mm` in São Paulo. */
export function localClock(iso: string): string {
  const m = Math.floor(minuteOfDay(iso));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
