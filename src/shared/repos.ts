/**
 * Only these public repositories appear on the page. An allowlist instead of "every public repo" keeps
 * anything that is not a personal project off the workbench, even if it happens to be public.
 */
export const OWNER = 'RodrigoGomesDev';

export interface RepoConfig {
  name: string;
  /** Shown instead of the repo name, e.g. the Kov fork is called `t3code` on GitHub. */
  label?: string;
  /** Four-letter code printed on every strip, like an ICAO airport code. Unique across the list. */
  callsign: string;
}

export const REPOS: RepoConfig[] = [
  { name: 'workbench', callsign: 'WKBN' },
  { name: 't3code', label: 'kov', callsign: 'KOVI' },
  { name: 'rodrigogomesdev.com', label: 'portfolio', callsign: 'PFLO' },
  { name: 'RodrigoGomesDev', label: 'profile', callsign: 'PRFL' },
  { name: 'clima-capitais', callsign: 'CLIM' },
  { name: 'tinysql', callsign: 'TSQL' },
  { name: 'regex-automata', callsign: 'RGXA' },
  { name: 'kiwi-lang', callsign: 'KIWI' },
  { name: 'json2types', callsign: 'J2TS' },
];

export function repoLabel(name: string): string {
  return REPOS.find((r) => r.name === name)?.label ?? name;
}

/** A repo outside the list (only possible in old feeds) falls back to its first four letters. */
export function callsign(name: string): string {
  return REPOS.find((r) => r.name === name)?.callsign ?? name.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
}
