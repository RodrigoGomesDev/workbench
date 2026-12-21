import type { GqlRepo, RestWorkflowRun } from './query.ts';
import { buildQuery } from './query.ts';

const API = 'https://api.github.com';

export interface GitHubClient {
  repos(owner: string, names: string[], since: string): Promise<Map<string, GqlRepo>>;
  runs(owner: string, repo: string, sinceDay: string): Promise<RestWorkflowRun[]>;
}

export class GitHubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function createClient(token: string, fetchImpl: typeof fetch = fetch): GitHubClient {
  const headers = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'workbench-collector',
  };

  async function request<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetchImpl(url, { ...init, headers: { ...headers, ...init?.headers } });
    if (!res.ok) throw new GitHubError(`${init?.method ?? 'GET'} ${url} -> ${res.status} ${await res.text()}`, res.status);
    return (await res.json()) as T;
  }

  return {
    async repos(owner, names, since) {
      const body = JSON.stringify({ query: buildQuery(owner, names), variables: { since } });
      const json = await request<{ data?: Record<string, GqlRepo | null>; errors?: { message: string }[] }>(
        `${API}/graphql`,
        { method: 'POST', body },
      );
      // A repo that does not exist (yet) comes back as null with an error; the rest of the data is still good.
      for (const error of json.errors ?? []) console.warn(`graphql: ${error.message}`);
      const out = new Map<string, GqlRepo>();
      names.forEach((name, i) => {
        const repo = json.data?.[`r${i}`];
        if (repo) out.set(name, repo);
      });
      return out;
    },

    async runs(owner, repo, sinceDay) {
      const all: RestWorkflowRun[] = [];
      for (let page = 1; page <= 3; page++) {
        const url = `${API}/repos/${owner}/${repo}/actions/runs?created=%3E%3D${sinceDay}&per_page=100&page=${page}`;
        let json: { workflow_runs: RestWorkflowRun[] };
        try {
          json = await request<{ workflow_runs: RestWorkflowRun[] }>(url);
        } catch (error) {
          if (error instanceof GitHubError && error.status === 404) return all;
          throw error;
        }
        all.push(...json.workflow_runs);
        if (json.workflow_runs.length < 100) break;
      }
      return all;
    },
  };
}
