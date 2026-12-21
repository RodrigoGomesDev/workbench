/**
 * One GraphQL request covers commits, pull requests and deployments for every repo at once (one aliased field
 * per repo). Actions runs are not in GraphQL, so they come from REST, one request per repo.
 */
export function buildQuery(owner: string, repos: string[]): string {
  const fields = repos
    .map((name, i) => `  r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { ...Repo }`)
    .join('\n');
  return `query Workbench($since: GitTimestamp!) {
${fields}
}

fragment Repo on Repository {
  name
  url
  defaultBranchRef {
    name
    target {
      ... on Commit {
        history(since: $since, first: 100) {
          nodes { oid messageHeadline committedDate url author { user { login } } }
        }
      }
    }
  }
  pullRequests(last: 30, orderBy: { field: UPDATED_AT, direction: ASC }) {
    nodes { number title url createdAt mergedAt author { login } }
  }
  deployments(last: 30, orderBy: { field: CREATED_AT, direction: ASC }) {
    nodes { databaseId environment createdAt commitOid latestStatus { state environmentUrl createdAt } }
  }
}`;
}

export interface GqlCommit {
  oid: string;
  messageHeadline: string;
  committedDate: string;
  url: string;
  author: { user: { login: string } | null } | null;
}

export interface GqlPullRequest {
  number: number;
  title: string;
  url: string;
  createdAt: string;
  mergedAt: string | null;
  author: { login: string } | null;
}

export interface GqlDeployment {
  databaseId: number;
  environment: string | null;
  createdAt: string;
  commitOid: string | null;
  latestStatus: { state: string; environmentUrl: string | null; createdAt: string } | null;
}

export interface GqlRepo {
  name: string;
  url: string;
  defaultBranchRef: {
    name: string;
    target: { history?: { nodes: GqlCommit[] } } | null;
  } | null;
  pullRequests: { nodes: GqlPullRequest[] };
  deployments: { nodes: GqlDeployment[] };
}

/** The subset of a REST `GET /repos/{owner}/{repo}/actions/runs` item that the page needs. */
export interface RestWorkflowRun {
  id: number;
  name: string | null;
  display_title: string;
  status: string | null;
  conclusion: string | null;
  event: string;
  head_branch: string | null;
  html_url: string;
  created_at: string;
  run_started_at?: string | null;
  updated_at: string;
}
