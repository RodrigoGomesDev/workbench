import type { EventKind, EventStatus } from '../../src/shared/types.ts';

export type Lang = 'pt' | 'en';

const pt = {
  owner: 'RodrigoGomesDev · repositórios públicos',
  live: 'ao vivo',
  stale: 'atrasado',
  loading: 'carregando',
  offline: 'sem feed',
  feed: (ago: string) => `feed ${ago}`,
  ago: (minutes: number) => (minutes < 1 ? 'agora' : minutes < 60 ? `há ${minutes} min` : `há ${Math.round(minutes / 60)} h`),
  repos: 'repos',
  day: 'dia',
  jobs: 'execuções',
  log: 'registro',
  about: 'como funciona',
  stats: { commits: 'commits', merges: 'merges', ci: 'builds', failed: 'falharam', deploys: 'deploys', events: 'eventos', peak: 'pico' },
  replay: '24 h em 60 s',
  keys: { play: 'tocar', pause: 'pausar', restart: 'início', day: 'dia', filter: 'filtro', more: 'mais', lang: 'EN' },
  filters: { all: 'tudo', commits: 'commits', prs: 'prs', ci: 'ci', deploys: 'deploys' },
  today: 'hoje',
  yesterday: 'ontem',
  quiet: 'nenhuma atividade neste dia',
  noJobs: 'nenhuma execução',
  empty: 'nada com este filtro',
  newTag: 'novo',
  howText:
    'Um coletor no GitHub Actions lê commits, pull requests, deploys e execuções de CI dos repositórios públicos a cada 10 minutos e publica um feed.json num branch de dados. Esta página carrega o feed e consulta a API pública de eventos a cada minuto, para mostrar pushes antes da próxima coleta. Horário de São Paulo.',
  source: 'código',
  portfolio: 'portfólio',
  kinds: {
    commit: 'commit',
    push: 'push',
    pr_opened: 'pr aberto',
    pr_merged: 'pr merge',
    ci: 'ci',
    deploy: 'deploy',
  } satisfies Record<EventKind, string>,
  tags: {
    success: 'OK',
    failure: 'FALHA',
    running: 'RODA',
    queued: 'FILA',
    cancelled: 'CANC',
    skipped: 'PULO',
  } satisfies Record<EventStatus, string>,
};

export type Strings = typeof pt;

const en: Strings = {
  owner: 'RodrigoGomesDev · public repos',
  live: 'live',
  stale: 'behind',
  loading: 'loading',
  offline: 'no feed',
  feed: (ago) => `feed ${ago}`,
  ago: (minutes) => (minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : `${Math.round(minutes / 60)} h ago`),
  repos: 'repos',
  day: 'day',
  jobs: 'jobs',
  log: 'log',
  about: 'how it works',
  stats: { commits: 'commits', merges: 'merges', ci: 'builds', failed: 'failed', deploys: 'deploys', events: 'events', peak: 'peak' },
  replay: '24 h in 60 s',
  keys: { play: 'play', pause: 'pause', restart: 'start', day: 'day', filter: 'filter', more: 'more', lang: 'PT' },
  filters: { all: 'all', commits: 'commits', prs: 'prs', ci: 'ci', deploys: 'deploys' },
  today: 'today',
  yesterday: 'yesterday',
  quiet: 'no activity this day',
  noJobs: 'no runs',
  empty: 'nothing with this filter',
  newTag: 'new',
  howText:
    'A collector on GitHub Actions reads commits, pull requests, deploys and CI runs from the public repos every 10 minutes and publishes a feed.json on a data branch. This page loads the feed and checks the public events API every minute, so pushes show up before the next collection. São Paulo time.',
  source: 'source',
  portfolio: 'portfolio',
  kinds: { commit: 'commit', push: 'push', pr_opened: 'pr opened', pr_merged: 'pr merged', ci: 'ci', deploy: 'deploy' },
  tags: { success: 'OK', failure: 'FAIL', running: 'RUN', queued: 'QUEUE', cancelled: 'CANC', skipped: 'SKIP' },
};

export const strings: Record<Lang, Strings> = { pt, en };

export function dayLabel(day: string, today: string, yesterday: string, lang: Lang, s: Strings): string {
  if (day === today) return s.today;
  if (day === yesterday) return s.yesterday;
  const date = new Date(`${day}T12:00:00-03:00`);
  return new Intl.DateTimeFormat(lang === 'pt' ? 'pt-BR' : 'en-US', { weekday: 'short', day: 'numeric', timeZone: 'America/Sao_Paulo' })
    .format(date)
    .replaceAll(/[.,]/g, '')
    .toLowerCase();
}

/** Long date for the header, e.g. "dom 20 dez". */
export function longDay(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'pt' ? 'pt-BR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' })
    .format(new Date(iso))
    .replaceAll('.', '')
    .replaceAll(',', '')
    .toLowerCase();
}
