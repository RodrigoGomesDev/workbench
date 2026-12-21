# workbench

A live page of what is being built on my public GitHub repos: commits landing on main, pull requests, CI runs and
deploys. It looks and works like a terminal dashboard in the spirit of htop: a repos panel with a sparkline per hour,
the day's counters as meters, recent CI runs and deploys, and the log. Press space and the whole day replays in 60
seconds.

Keys: `space` play or pause, `<` `>` change day, `r` restart, `f` or `1`-`5` filter the log, `m` more, `l` language.
Everything is clickable too.

**Live:** https://rodrigogomesdev.github.io/workbench/

## How it works

```
GitHub GraphQL: commits on the default branch,  ┐
pull requests and deployments of every repo     ├─> collector (Node, GitHub Actions, every 10 min)
GitHub REST: Actions workflow runs per repo     ┘        │  normalizes everything into one event model
                                                         v
                                   feed.json on the `data` branch (one commit, replaced on every run)
                                                         │  raw.githubusercontent.com
page (React, GitHub Pages) <─────────────────────────────┘
   └─ also polls the public events API every 60 s with an ETag (a 304 costs no rate limit)
      and shows pushes and pull requests newer than the feed until the next collector run.
```

- **One query for all repos.** Commits, pull requests and deployments come from a single GraphQL request with one
  aliased field per repo. Actions runs are not in GraphQL, so they come from REST, one request per repo. A full
  collection is about ten requests.
- **One event model.** Every source becomes a `LabEvent` (`commit`, `push`, `pr_opened`, `pr_merged`, `ci`,
  `deploy`) with a stable id, so the live layer and the feed merge without duplicates.
- **São Paulo time.** "Today" and the replay's 24 hours follow São Paulo's clock wherever the visitor is.
- **Replay.** Events are placed by minute of the day; as the replay runs through the day in 60 seconds, the
  sparklines, counters and jobs show only what had happened by then, and a run shows RUN until the replay passes its
  end. The bar under the day tabs seeks when clicked. Today's replay stops at the current time.
- **A real text grid.** The page measures how many monospace cells fit and one pure function draws the screen as
  lines of text (`web/src/screen.ts`, helpers in `src/shared/tui.ts`). Titles are cleaned to characters that are
  one cell wide, and a test checks that every line has the same width at several sizes.

## What it shows, and what it never shows

Only an allowlist of my public repos (`src/shared/repos.ts`). Commits only when I authored them (the Kov repo is a
fork, so upstream commits are skipped), merge commits are folded into their pull request, and the page's own
collector runs are hidden. Nothing private is read: the collector uses the workflow's `GITHUB_TOKEN` against public
data, and the page only calls public endpoints.

## Run it locally

Node 24.

```sh
npm install
GITHUB_TOKEN=$(gh auth token) npm run collect   # writes web/public/feed.json
npm run dev                                       # http://localhost:5190/workbench/
```

`npm test` runs the unit tests (normalization against recorded GitHub responses, São Paulo day math, replay and
live merge). `npm run lint`, `npm run typecheck` and `npm run build` are what CI runs.

## Layout

```
src/shared/      event model, day math, replay and live-merge logic (runs in Node and the browser)
src/collector/   GitHub client, normalization, CLI
web/src/         the page
tests/           unit tests and recorded GitHub responses
```

## Next

- Webhooks into a small always-on worker that pushes events to open tabs over WebSocket, for seconds-level updates
  and a "people watching" counter.
- A year view with a heatmap that opens any day's replay, a share image per day, and an embeddable widget.
- End-to-end tests of the replay and the live merge with Playwright.

## License

MIT
