# Performance benchmarks

`npm run bench` load-tests the main read endpoints with [autocannon](https://github.com/mcollina/autocannon) (50 connections, 10 s each) and fails if p99 latency exceeds the SRS NFR1 budget or any request errors.

| Endpoint          | p99 budget |
| ----------------- | ---------- |
| `GET /search`     | 300 ms     |
| `GET /titles/:id` | 200 ms     |
| `GET /feed/home`  | 400 ms     |

Results are saved to `bench/results/<timestamp>.json` (git-ignored). Record notable runs in the PR description. If search misses its budget consistently, see ADR-0005 (OpenSearch).
