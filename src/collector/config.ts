/**
 * Only these public repositories appear on the page. An allowlist instead of "every public repo" keeps
 * anything that is not a personal project off the workbench, even if it happens to be public.
 */
export const OWNER = 'RodrigoGomesDev';

export interface RepoConfig {
  name: string;
  /** Shown instead of the repo name, e.g. the Kov fork is called `t3code` on GitHub. */
  label?: string;
}

export const REPOS: RepoConfig[] = [
  { name: 'bancada' },
  { name: 't3code', label: 'kov' },
  { name: 'rodrigogomesdev.com', label: 'portfolio' },
  { name: 'RodrigoGomesDev', label: 'profile' },
  { name: 'clima-capitais' },
  { name: 'tinysql' },
  { name: 'regex-automata' },
  { name: 'kiwi-lang' },
  { name: 'json2types' },
];

/** How many days of history the feed keeps. The replay can pick any of them. */
export const WINDOW_DAYS = 8;

/** This repo's own scheduled collector runs every few minutes; showing them would drown everything else. */
export const SELF_REPO = 'bancada';
export const SELF_COLLECTOR_WORKFLOW = 'collect';

export function repoLabel(name: string): string {
  return REPOS.find((r) => r.name === name)?.label ?? name;
}
