// Performance benchmark for the API (NFR1). Usage: API running, catalog synced, then `npm run bench`.
// Env: BENCH_URL (default http://localhost:4000/api/v1), BENCH_DURATION seconds (default 10), BENCH_CONNECTIONS (default 50).
import autocannon from 'autocannon';
import { writeFileSync, mkdirSync } from 'node:fs';

const base = process.env.BENCH_URL ?? 'http://localhost:4000/api/v1';
const duration = Number(process.env.BENCH_DURATION ?? 10);
const connections = Number(process.env.BENCH_CONNECTIONS ?? 50);

const first = await fetch(`${base}/search?limit=1`)
  .then((r) => r.json())
  .catch(() => null);
const titleId = first?.data?.[0]?.id;
if (!titleId) {
  console.error(`No titles at ${base}. Start the API and run \`npm run sync\` first.`);
  process.exit(1);
}

// Budgets in ms for p99 latency (SRS NFR1).
const cases = [
  { name: 'search (text)', path: '/search?q=the', p99: 300 },
  { name: 'search (filters)', path: '/search?lang=hi&type=MOVIE&sort=rating', p99: 300 },
  { name: 'title detail', path: `/titles/${titleId}`, p99: 200 },
  { name: 'home feed', path: '/feed/home', p99: 400 },
];

const results = [];
for (const c of cases) {
  const r = await autocannon({ url: base + c.path, connections, duration });
  const row = {
    case: c.name,
    rps: Math.round(r.requests.average),
    p50: r.latency.p50,
    p99: r.latency.p99,
    budget: c.p99,
    errors: r.errors + r.non2xx,
    pass: r.latency.p99 <= c.p99 && r.errors + r.non2xx === 0,
  };
  results.push(row);
  console.log(
    `${row.pass ? 'PASS' : 'FAIL'}  ${c.name.padEnd(18)} ${String(row.rps).padStart(6)} req/s  p50 ${row.p50} ms  p99 ${row.p99} ms (budget ${c.p99})  errors ${row.errors}`,
  );
}
mkdirSync('bench/results', { recursive: true });
writeFileSync(
  `bench/results/${new Date().toISOString().slice(0, 19).replace(/:/g, '')}.json`,
  JSON.stringify({ base, duration, connections, results }, null, 2),
);
process.exit(results.every((r) => r.pass) ? 0 : 1);
