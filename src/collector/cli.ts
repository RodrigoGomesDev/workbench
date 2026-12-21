import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { collect } from './collect.ts';
import { OWNER, REPOS, WINDOW_DAYS } from './config.ts';
import { createClient } from './github.ts';

const { values } = parseArgs({ options: { out: { type: 'string', default: 'web/public/feed.json' } } });

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.error('GITHUB_TOKEN is not set. Locally: GITHUB_TOKEN=$(gh auth token) npm run collect');
  process.exit(1);
}

const started = Date.now();
const feed = await collect(createClient(token), {
  owner: OWNER,
  repos: REPOS.map((r) => r.name),
  windowDays: WINDOW_DAYS,
  now: new Date(),
});

const out = resolve(values.out);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(feed, null, 1)}\n`);

const byKind = Object.entries(Object.groupBy(feed.events, (e) => e.kind)).map(([kind, list]) => `${kind} ${list?.length ?? 0}`);
console.log(`${feed.events.length} events (${byKind.join(', ')}) -> ${out} in ${Date.now() - started} ms`);
