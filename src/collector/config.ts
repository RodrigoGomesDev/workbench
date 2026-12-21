export { OWNER, REPOS, repoLabel } from '../shared/repos.ts';

/** How many days of history the feed keeps. The replay can pick any of them. */
export const WINDOW_DAYS = 8;

/** This repo's own scheduled collector runs every few minutes; showing them would drown everything else. */
export const SELF_REPO = 'workbench';
export const SELF_COLLECTOR_WORKFLOW = 'collect';
