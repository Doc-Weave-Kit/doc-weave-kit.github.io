# CronLens accuracy benchmark

The measurements below describe a development environment and a hosted CI runner. They do not predict performance on a phone.

## Reproduce

Run from the repository root with Node 24. The legacy comparison uses the original worker, including its render cap and its incorrect analysis. Neither script uses a browser viewport.

```sh
git worktree add --detach /tmp/cronlens-before 7b96d09d039e9f19d37f69f0d74c8484de923b8b
BASELINE=1 CRON_ROOT=/tmp/cronlens-before/tools/cron-lens node tools/cron-lens/tests/benchmark.js
node tools/cron-lens/tests/benchmark.js
```

The worker harness calls the message handler synchronously, without thread startup, cloning or drawing. The start is 29-Dec-2026 00:00 UTC. Each case runs five times in the same process. The CSV column `cold` means the first call for that case. Only the first case starts with empty caches. Warm p95 is the maximum of the next four observations (nearest rank), a small-sample check. RSS is the process high-water mark so far, including prior cases, V8 and the harness. JSON KiB estimates the serialized response, overcounting typed arrays compared with structured clone for these fixtures.

[Legacy measurements](baseline.csv) and [all 60 new measurements](results.csv) used a Linux x64 development container, Xeon Platinum 8573C, Node v24.24.0. Each job has its own non-reentry rule and a group shared with its neighbor. Windows are one second, one day, 30 days and 365 days. The mix includes daily, weekly, five-minute and two-hour cadences with durations up to 50 hours. The phase case uses five second offsets and different millisecond durations. The worker receives 1,024 buckets and a 2,500 event display limit.

| Workload | First ms | Warm p95 ms | RSS high MiB | JSON KiB | Peak |
| --- | ---: | ---: | ---: | ---: | ---: |
| Legacy dense, 1 job, second | 66.34 | 6.21 | 57 | 133 | 2,500 (incorrect) |
| Legacy dense, 1 job, year | 11.26 | 16.01 | 99 | 678 | 2,500 (incorrect) |
| Dense, 1 job, year | 9.21 | 11.71 | 57 | 36 | 3,600 |
| Dense, 10 jobs, year | 63.86 | 78.79 | 68 | 114 | 36,000 |
| Dense, 50 jobs, year | 250.02 | 334.43 | 77 | 447 | 180,000 |
| Mixed, 50 jobs, 30 days | 270.52 | 163.45 | 222 | 469 | 4,442 |
| Different phases, 50 jobs, year | 1074.07 | 1330.29 | 233 | 479 | 36,010 |

All 60 new cases returned exact results. The 50-job annual dense case processed 1,576,800,000 new triggers. Legacy time comparisons are especially misleading for dense jobs because the previous worker discarded most triggers.

## Browser measurements

The Playwright benchmark in browser.py sends the same mixed and dense fixtures to a fresh worker per workload. Round trips include worker startup on the first request and message transport, excluding chart painting. The next five timings provide a nearest-rank warm p95. The desktop Chromium test also observes main-thread long tasks during a short year-zoom, pan and job-edit sequence. Browser memory is not instrumented. CI logs contain the raw samples.

[Reference run](https://github.com/Doc-Weave-Kit/doc-weave-kit.github.io/actions/runs/52460201287) on GitHub-hosted Ubuntu 24.04, Chromium 141.0.7390.37 at 1440 × 900, UTC. The performance probe finished before an unrelated dialog test failed. The browser reported no long tasks in that probe. This observation is limited to that short sequence.

| Jobs and window | First round trip ms | Next five ms | Warm p95 ms | Initial target ms |
| --- | ---: | --- | ---: | ---: |
| Mixed 50, 30 days | 68 | 42, 37, 31, 30, 39 | 42 | 500 |
| Dense 1, 365 days | 25 | 7, 7, 5, 3, 4 | 7 | 2,000 |
| Dense 50, 365 days | 113 | 81, 71, 66, 67, 66 | 81 | 5,000 |
