import type { EventKind, EventStatus } from '../../src/shared/types.ts';

export type Lang = 'pt' | 'en';

export function initialLang(): Lang {
  const param = new URLSearchParams(location.search).get('lang');
  if (param === 'pt' || param === 'en') return param;
  return navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

const pt = {
  title: 'workbench',
  tagline: 'O que está sendo construído agora no GitHub de Rodrigo Gomes: commits, pull requests, CI e deploys.',
  live: 'ao vivo',
  stale: 'atrasado',
  loading: 'carregando',
  offline: 'sem conexão com o feed',
  updated: (ago: string) => `feed de ${ago}`,
  now: 'agora',
  running: (n: number) => (n === 1 ? '1 coisa rodando' : `${n} coisas rodando`),
  idle: 'Nada rodando agora.',
  lastActivity: 'Última atividade',
  replay: 'Replay do dia',
  replayHint: '24 horas em 60 segundos',
  play: 'Reproduzir',
  pause: 'Pausar',
  restart: 'Do início',
  today: 'Hoje',
  yesterday: 'Ontem',
  quietDay: 'Dia sem atividade.',
  stats: { commits: 'commits', pullRequests: 'PRs', ciRuns: 'execuções de CI', ciFailed: 'falharam', deploys: 'deploys' },
  feed: 'Registro',
  fields: { time: 'HORA', duration: 'DUR' },
  all: 'Tudo',
  newBadge: 'novo',
  empty: 'Nada por aqui com esse filtro.',
  how: 'Como funciona',
  howText:
    'Um coletor no GitHub Actions lê commits, PRs, deploys e execuções de CI dos repositórios públicos a cada 10 minutos e publica um feed. A página também consulta a API pública de eventos a cada minuto, para mostrar pushes antes da próxima coleta.',
  source: 'Código',
  portfolio: 'Portfólio',
  kinds: {
    commit: 'commit',
    push: 'push',
    pr_opened: 'PR aberto',
    pr_merged: 'PR merge',
    ci: 'CI',
    deploy: 'deploy',
  } satisfies Record<EventKind, string>,
  statuses: {
    success: 'ok',
    failure: 'falhou',
    running: 'rodando',
    queued: 'na fila',
    cancelled: 'cancelado',
    skipped: 'pulado',
  } satisfies Record<EventStatus, string>,
  ago: (minutes: number) =>
    minutes < 1 ? 'agora' : minutes < 60 ? `há ${minutes} min` : minutes < 48 * 60 ? `há ${Math.round(minutes / 60)} h` : `há ${Math.round(minutes / 1440)} dias`,
};

type Strings = typeof pt;

const en: Strings = {
  title: 'workbench',
  tagline: "What is being built right now on Rodrigo Gomes's GitHub: commits, pull requests, CI and deploys.",
  live: 'live',
  stale: 'behind',
  loading: 'loading',
  offline: 'cannot reach the feed',
  updated: (ago) => `feed from ${ago}`,
  now: 'now',
  running: (n) => (n === 1 ? '1 thing running' : `${n} things running`),
  idle: 'Nothing running right now.',
  lastActivity: 'Last activity',
  replay: 'Replay the day',
  replayHint: '24 hours in 60 seconds',
  play: 'Play',
  pause: 'Pause',
  restart: 'Restart',
  today: 'Today',
  yesterday: 'Yesterday',
  quietDay: 'A quiet day.',
  stats: { commits: 'commits', pullRequests: 'PRs', ciRuns: 'CI runs', ciFailed: 'failed', deploys: 'deploys' },
  feed: 'Log',
  fields: { time: 'TIME', duration: 'DUR' },
  all: 'All',
  newBadge: 'new',
  empty: 'Nothing here with this filter.',
  how: 'How it works',
  howText:
    'A collector on GitHub Actions reads commits, PRs, deploys and CI runs from the public repos every 10 minutes and publishes a feed. The page also checks the public events API every minute, so pushes show up before the next collection.',
  source: 'Source',
  portfolio: 'Portfolio',
  kinds: { commit: 'commit', push: 'push', pr_opened: 'PR opened', pr_merged: 'PR merged', ci: 'CI', deploy: 'deploy' },
  statuses: {
    success: 'ok',
    failure: 'failed',
    running: 'running',
    queued: 'queued',
    cancelled: 'cancelled',
    skipped: 'skipped',
  },
  ago: (minutes) =>
    minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`,
};

export const strings: Record<Lang, Strings> = { pt, en };
export type { Strings };

export function dayLabel(day: string, today: string, yesterday: string, lang: Lang, s: Strings): string {
  if (day === today) return s.today;
  if (day === yesterday) return s.yesterday;
  const date = new Date(`${day}T12:00:00-03:00`);
  return new Intl.DateTimeFormat(lang === 'pt' ? 'pt-BR' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(date);
}
