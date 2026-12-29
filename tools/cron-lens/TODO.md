# CronLens — P0: Calculation Accuracy and Regression Tests

Status: planned, not implemented.
Baseline: version 20261229-30, commit 18f050f2a93a8a87271d57aa2f509deb3a18ecd3.

## 0. Scope and invariants

Make the theoretical schedule analyzer reliable before adding features that consume its results. Keep the existing Jobs, Cron Builder, Execution Timeline, concurrency chart, Range Navigator, overlap details and mutual exclusion UI. Changes to presentation should be limited to correcting misleading results, calculation state, and necessary performance feedback.

- [ ] Preserve the browser-only architecture, no backend, no runtime third-party dependency, existing saved job/group IDs, timezone preferences, and bulk exchange format.
- [ ] Keep explicit dialect selection (Spring default for new jobs; never infer a dialect). Preserve existing valid Linux, Spring and Quartz configurations.
- [ ] Maintain one selected schedule time zone; fixed UTC offsets never apply DST; IANA zones use local calendar semantics.
- [ ] Model theoretical trigger instants and independent fixed-duration executions, not actual scheduler misfires, skips, queues, task dependencies or observed execution history. Mutual exclusion and non-reentrancy are constraints to analyze, not instructions to suppress triggers.
- [ ] Do not implement P1/P2/P3 features (conflict matrix, heatmap, available slots, what-if, workspaces, sharing, resource modeling, etc.).
- [ ] Do not increase the 2,500 trigger cap as a substitute for a correct algorithm. A rendering cap must never silently cap analysis.

## 1. Confirmed defects and baseline regression tests

### P0.1 — Dense schedules and carry-in truncation

Current files: engine.js, worker.js, timeline-analysis.js, app.js.

The worker calls getOccurrences() with MAX_PER_JOB = 2500 for both carry-in and current-window events, then calculates overlap and group conflicts from those truncated lists. The current-window and carry-in limits can independently omit executions. Narrowing the viewport does not eliminate dense carry-in. Overview charts and counts inherit the same issue.

Reproduced with the current worker:
- Spring: `* * * * * *`, duration 1 hour, non-reentrant, UTC.
- Analysis window: [29-Dec-2026 00:00:00, 29-Dec-2026 00:00:01).
- Expected: 3,599 still-running prior executions, 1 new trigger, 3,600 concurrent executions throughout this one-second window. Exactly one contiguous self-conflict interval. No omitted executions from the analytical result.
- Actual: 2,500 returned events and a reported peak of 2,500, with a truncation flag.

The warning that counts and conflicts are lower bounds is insufficient: a sampled peak is a lower bound, but the number of merged/split conflict intervals is not necessarily a mathematically valid lower bound. Never label every metric a lower bound without proof.

- [ ] Commit a failing baseline regression test for this exact reproduction.
- [ ] Add tests for omitted late-window conflicts, long carry-in even for very small viewports, and a render cap of 0, 1, 2,500 and another value returning identical exact metrics.
- [ ] Correct analytical results; if exact calculation cannot finish within an explicit resource budget, expose an incomplete/unsupported result and do not imply that no conflict exists.

### P0.2 — Incorrect participants in merged overlap intervals

Current engine.js overlap() merges adjacent regions if their counts match, ignoring membership. app.js derives participants afterward by scanning events at the beginning of a merged region (global overlaps) or across the entire region (group conflicts).

Reproduction, relative seconds:
- A = [0,10), B = [0,5), C = [5,10).
- Current result: one region [0,10), count 2.
- Expected participant-aware details: [0,5) {A:1,B:1}, then [5,10) {A:1,C:1}, both count 2.
- Count-only concurrency series may keep [0,10) at count 2, but detail regions must not claim B and C ran together.

- [ ] Add a failing regression test covering global and group details.
- [ ] Track per-job active multiplicities, not merely job IDs or total counts.
- [ ] Include actual participants in the engine/worker result. Remove UI reconstruction by scanning sampled events.
- [ ] Only coalesce adjacent detail regions when rule identity, participant multiplicities and relevant event kind are equal.
- [ ] Define and document the distinct meanings of contiguous conflict episodes, participant segments, instantaneous conflict points and peak concurrency. Do not silently change the meaning of an existing UI count; label updated semantics explicitly.

## 2. Define exact analysis semantics before implementation

- [ ] Use integer epoch milliseconds for instants and durations. Validate numeric inputs, normalize duration to a documented millisecond policy, reject non-finite/out-of-range values, and test fractional durations.
- [ ] All windows and positive-duration executions are half-open: [from,to), [start,start+duration). End events cease contributing before start events at the same instant.
- [ ] Include a positive-duration execution iff start < to and end > from. Count it once as carry-in if start < from, or as a new trigger if from <= start < to. Triggers at to are excluded. Prior executions ending exactly at from are excluded.
- [ ] Instantaneous jobs (duration 0) contribute only at their exact trigger time, not to adjacent intervals. A point's concurrency equals the positive-duration active count at that instant plus all simultaneous instantaneous triggers.
- [ ] Keep trigger counts, execution counts including carry-in, peak active concurrency, peak including points, and conflict counts distinct. Preserve current UI peak semantics (includes instantaneous triggers), or explicitly name any additional active-only metric.
- [ ] Global overlaps: total simultaneous executions >= 2; same-job overlap is included. A mutual exclusion group counts only executions of its member jobs, including repeat runs of a member; violation if group concurrency >= 2. A non-reentrant job violates only its own execution overlap, independently of group membership. Disabled/invalid jobs excluded with clear invalid-configuration indication.
- [ ] A single interval can violate multiple independent rules; report each separately. Do not sum these as unique real-world incidents. Keep zero-duration point records separate from duration segments and explain any combined count.
- [ ] Stable chronological ordering and deterministic ordering of participant IDs. Merge contiguous episodes for summary only if the defined rule remains violated; maintain membership-aware segment details.
- [ ] Use selected local calendar fields for recurrence generation, never assume each local day is 24 hours. Never convert weekdays between dialects automatically. Test Spring vs Quartz numeric weekdays explicitly.

## 3. Analytical engine architecture

### P0.3 — Separate exact analysis, details and rendering

- [ ] Introduce a pure, testable analysis module (e.g. schedule-analysis.js) with documented request/response schema. Keep cron parsing and calendar/zone logic in engine.js. Keep chart rendering and binning separate.
- [ ] Refactor getOccurrences into reusable calendar traversal and count/range operations. Retain a bounded iterator API for Schedule and Cron Builder previews; preview limits are valid because those APIs explicitly request only N results.
- [ ] Maintain separate analytical and visual pipelines. Analysis produces exact counts, peak values, conflict episode/segment/point counts and participant details. Rendering consumes bounded samples or exact aggregate bins. A sample must never feed analytical metrics or participant determination.
- [ ] Use a versioned result contract such as:
  - window/from/to, zone, normalized input revision;
  - analysis status: exact | incomplete | cancelled | error;
  - triggerCount, carryInCount, peakConcurrency, perJob metrics;
  - per-rule conflict summaries and exact participant details (paginated/bounded independently of summary);
  - render mode: individual | aggregated, display events/bins and render-only limit;
  - diagnostics: omitted display detail, exactness by metric, computation budget state and timing.
  Names may be refined, but the distinction between analytical exactness and display truncation is mandatory.
- [ ] Exact means complete for the requested window and supported theoretical semantics. Do not fill unavailable values with 0, stale data, or unqualified estimates. If a metric is provably bounded, label its direction and reason; otherwise mark unknown. Invalid expressions and incomplete analysis are not a clean bill of health.
- [ ] Exact details can be lazily paginated or queried for a subwindow. Do not require materializing every conflict segment merely to show exact summary counts; never display a partial page as the entire conflict count. Preserve ability to jump to a conflict's exact time.

### P0.4 — Dense analytical calculation

Design and benchmark before replacing the engine. The following is a proposed implementation strategy, not a requirement to use one particular algorithm.

- [ ] Build reusable local-calendar recurrence blocks: matching date ranges, sorted seconds-of-day, timezone offset segments and UTC interval mapping. Use integer/binary-search counting over recurrence sets (including carry-in). Cache reusable parsed/calendar data with bounded memory.
- [ ] For an instant t, positive-duration active multiplicity for a job is the number of triggers in (t-duration,t]; use this identity for carry-in and dense-window calculations. Instantaneous triggers use exact equality. Verify window endpoints against the independent reference implementation.
- [ ] For sparse schedules, use a streaming sweep-line of sorted start/end/point events with per-job multiplicities; merge streams with a priority queue or equivalent. Avoid allocating all execution objects and avoid repeated full-event scans per group and per detail row.
- [ ] For dense schedules, use compressed arithmetic progressions / recurring-day blocks and repeated occupancy patterns where applicable. Split at actual calendar/DST/duration boundaries. Calculate peak, summary and bins analytically or via exact event transitions without expanding every execution. Do not use coarse time sampling to claim an exact peak or absence of conflict.
- [ ] Explicitly handle offsets that change within a local day, non-hour DST shifts, skipped local dates, repeated local instants and durations spanning offset transitions. Do not reuse a UTC 24-hour pattern across a DST transition unless proven equivalent.
- [ ] Aggregate groups and self-overlap from the same active multiplicities. Precompute job-to-rule membership; update affected rules when a job changes. Preserve overlapping group membership and rule isolation. A global total alone cannot reconstruct per-rule participants.
- [ ] Produce exact per-pixel or per-time-bucket peak values when supported; distinguish trigger density from concurrent execution. If rendering a representative event sample, label it as such and retain exact aggregate peaks.
- [ ] Introduce explicit computation budgets (time, operations, memory and result size) and cooperative cancellation. For genuinely difficult combinations, return explicit incomplete/unknown status for unsupported metrics; never silently revert to the old capped analysis. Dense hourly-duration every-second fixture and the dense benchmark workloads below must complete exactly, not merely return incomplete.
- [ ] Do not introduce a per-second loop across a full year as the general solution (31,536,000 seconds for a non-leap year, per job). Do not precompute large repeated arrays or an unbounded cache. Document complexity and memory scaling.

## 4. Worker, UI and calculation lifecycle

- [ ] Update worker.js request handlers to use the shared analysis module; keep the lightweight next-trigger API separate. Share the same normalization and analysis semantics between main view and overview.
- [ ] Introduce a request revision or cancellation token for changes to jobs, groups, timezone and viewport. Coalesce rapid edits and cancel/deprioritize obsolete jobs in the worker. A stale-result guard alone does not stop wasted CPU in a synchronous worker. Use chunked/cooperative processing, or terminate/restart a worker safely and reject/settle outstanding requests.
- [ ] Ensure main-thread interaction stays responsive during expensive work; remove repeated event filtering per conflict row. Keep previous visuals only if explicitly marked stale while a replacement result is pending.
- [ ] Preserve existing fit/zoom/pan/jump, schedule preview, timeline settings, fullscreen, reset and modal behavior. Fit must remain bounded for sparse/no-future-trigger schedules.
- [ ] For exact analysis + sampled rendering, show a neutral display-detail notice, not an analytical warning. For incomplete analysis, show visible, localized status adjacent to affected metrics. Never present incomplete results as a green/no-conflicts state. Expose retry/narrow range guidance only where it can actually help.
- [ ] Keep chart, Range Navigator, summary, rule tables and detailed participants consistent with their respective window. Main and overview may use different windows; do not imply their peaks must match.
- [ ] Maintain date formats and selected timezone in both languages. Keep fixed dialog headers/footers, body scroll lock, and non-editable initial focus.
- [ ] All changes to UI metrics require English/Chinese descriptions and README updates. No broad redesign.

## 5. Calendar and dialect audit

- [ ] Build a supported syntax/semantics matrix for Linux (five fields, Vixie-style), Spring 5.3+ (six fields) and Quartz (six/seven fields). Check parser and next-occurrence behavior against documented semantics and authoritative test fixtures for the relevant implementations. Do not claim full compatibility where unsupported.
- [ ] Cover macros, numeric and named months/weekdays, ranges, lists, steps, question marks, last day, weekday-nearest, nth/last weekday, optional Quartz year, dialect-specific validation, leap years and impossible dates.
- [ ] Audit IANA offset discovery/dayOffsets() and occurrence ordering: detect skipped/repeated wall-clock instants and non-hour transitions; do not assume a single offset sample is enough. For ambiguous local times, define the theoretical policy and document differences from real scheduler implementations rather than pretending all engines agree.
- [ ] Verify Linux day-of-month/day-of-week OR behavior and Spring/Quartz day rules. Add regression tests for both restricted fields, wildcard/step combinations, and differences in Sunday numbering.
- [ ] Audit supported year limits (Quartz 1970–2099, current timeline bounds through 2399), next() search horizon, viewport clipping and DST-aware local jump input. Document expected behavior for schedules with no future matching date.

## 6. Persistent regression suite

### P0.5 — Independent correctness oracle

- [ ] Add committed tests under tools/cron-lens/tests/; use Node's built-in test runner or an equally lightweight dev-only harness. Tests must run without a browser for engine/model/worker logic.
- [ ] Build an independent bounded brute-force reference for small windows (e.g. enumerate seconds and evaluate a simple independently defined recurrence predicate, then apply independently implemented interval/point logic). Do not call the production aggregation algorithm to derive expected values.
- [ ] Compare optimized analytical results against the oracle across deterministic randomized seeds: mixed modes, durations, timezones, group overlaps, self-overlap, disabled jobs, zero duration, exact boundaries and repeated simultaneous triggers. Assert peak, counts, per-rule episodes, participant multiplicities, chronological details and bins where claimed exact.
- [ ] Test rendering-cap invariance: exact metrics and detail query results must be identical regardless of visual sample budget. Test splitting a window at a boundary; additive trigger counts must agree, peak must be the maximum of subwindow peaks, carry-in and episode stitching must follow defined semantics.
- [ ] Persist previously reproduced failures; add a new regression for every discovered defect. Retain old bulk import, explicit dialect, builder, date and timezone behavior tests.

### Required deterministic fixtures

| Case | Expected |
| --- | --- |
| Every second, 1h duration, UTC, 1-second steady-state window | 3,600 peak; 3,599 carry-in; 1 trigger; exact self-conflict |
| Every second, zero duration, UTC, one ordinary 24h day | 86,400 triggers; single-job peak 1; no self-conflict |
| Every second, 1h duration, UTC, one ordinary 24h day | 86,400 new triggers; 3,599 carry-in; peak 3,600; continuous self-conflict |
| Every second, 1h duration, UTC, 365 days | 31,536,000 triggers; steady-state peak 3,600; no render-dependent truncation of summary |
| Two independent point triggers at identical time | Point count 2; no positive-duration interval |
| Point at start / end of positive-duration execution | At start overlaps; at end does not |
| Two adjacent positive-duration jobs [0,5), [5,10) | No overlap |
| A=[0,10), B=[0,5), C=[5,10) | Count-only peak 2; exact segments A+B, A+C |
| Same-job multiplicity changes while total count stays equal | Distinct participant-aware segments |
| A job belongs to two groups | Separate rule violations; global overlap counted independently |
| Non-reentrant job in a conflicting group | Self and group violations both identified |
| Disabled/invalid job | Excluded from analysis; invalid configuration clearly indicated |
| Start just before window; end exactly at from | No carry-in |
| Trigger exactly at to | Excluded |
| Fractional duration and adjacent events | No floating-point drift or inconsistent boundary behavior |
| Spring numeric weekday 1 / Quartz numeric weekday 1 | Monday / Sunday respectively |
| DST spring-forward gap and fall-back repeated hour | Explicit theoretical policy; no nonexistent instant; repeat valid instants according to documented policy |
| Australia/Lord_Howe half-hour DST and a skipped-date IANA fixture (e.g. Pacific/Apia) | Correct calendar/UTC mapping and ordered deduplicated triggers |
| UTC+05:45 fixed offset | No DST; correct local date and clock |
| Leap day, last weekday, nth weekday, Quartz year 2099 boundary | Match independently verified expectations |
| No future matching trigger | Bounded search, correct empty result |
| Cancellation / rapid edits / timezone changes | No stale result overwrite; no unresolved worker requests |

All exact test fixtures must pass in both dense and sparse paths wherever both are supported.

### P0.6 — Browser and integration tests

- [ ] Add dev-only Playwright tests (Chromium and WebKit, desktop and mobile viewport). Dev dependencies are allowed; never ship them as runtime dependencies. WebKit emulation is not an iPhone Safari hardware test.
- [ ] Cover creating/editing jobs and groups, explicit dialect validation, Cron Builder apply/cancel, schedule list, bulk add/export, timezone change, persistence/reload, reset and existing data migration.
- [ ] Check sampled chart/precise summary consistency, conflict navigation, participant details, partial/incomplete result indicators, cancellation and stale response handling.
- [ ] Test fixed modal header/footer, independent body scrolling, background scroll lock/restore and no automatic input focus. Cover small viewport and fullscreen. Record an explicit real-device iPhone Safari check if available; if unavailable document the limitation, do not claim it passed.
- [ ] Add GitHub Actions workflow scoped to CronLens paths and its test workflow; run unit/property/integration suites on pull requests and relevant pushes, optionally manual dispatch. Report actionable failures and upload browser artifacts on failure. Inspect existing repository workflows to avoid duplicating or breaking Pages deployment.
- [ ] Provide repeatable local commands and document runtime/dev dependency distinction. Ensure tests are checked into the repository rather than only run in a temporary chat session.

## 7. Performance and acceptance

- [ ] Benchmark the old engine first and record environment (CPU, browser/Node version, device or CI runner, viewport, duration, repetitions, cold/warm cache), elapsed time and available memory measurements. Use repeatable scripts; do not invent baseline numbers.
- [ ] Benchmark 1, 10 and 50 jobs, sparse daily/weekly schedules, minute schedules, mixed frequencies and long-running tasks; test windows of 1 second, 1 day, 30 days and 365 days. Include up to 50 groups and shared memberships.
- [ ] Mandatory dense benchmark: every-second job with one-hour duration for 365 days must yield exact summary; test 10 and 50 identical dense jobs (analytical count and peak scale with job count). Include varied-duration and mixed-phase cases. Preserve current supported maximum window (366 days) and job/group limits.
- [ ] Proposed initial targets on a documented reference desktop browser: ordinary 50-job/30-day calculation p95 <= 500 ms; one-job/year dense exact summary <= 2 s; 50 identical dense jobs/year <= 5 s; no analysis-caused main-thread long tasks > 50 ms during editing/panning where practical. These are engineering targets to measure and refine with evidence, not claims already verified or universal device guarantees.
- [ ] Bounded result/visual payload; show memory and time measurements for dense benchmarks. Document limits and fallback behavior for difficult mixed schedules. For uncompleted analysis expose incomplete status, never incorrect exact numbers. A fallback is not a substitute for passing mandatory dense fixtures.
- [ ] CI passes; no regressions in existing features. Verify that changing render budget does not change exact results, and no exactness flag is misleading.
- [ ] Update README with exact semantics, supported dialect scope, architecture, tests, limits and benchmark results. Do not assert fidelity to actual scheduler runtime/misfire behavior.

## 8. Implementation order and resumable delivery

1. Add independent reference tests and reproduce P0.1/P0.2; establish benchmark baseline.
2. Define versioned analysis contract and exact sweep-line/participant semantics; fix P0.2.
3. Implement exact recurrence counting/carry-in and compressed dense analysis; fix P0.1.
4. Integrate worker cancellation, main/overview rendering separation, accurate UI states and detail pagination.
5. Audit calendar/DST/dialect handling and complete regression/property tests.
6. Add browser tests, CI and benchmark reports; fix all regressions.
7. Review acceptance criteria, update docs, verify deployment and clean completed TODO entries.

- [ ] Create tools/cron-lens/PROGRESS.md when implementation begins. Record completed checkboxes, decisions, current failing tests, benchmark results, commit SHA and exact next step after each coherent batch. Commit small independently testable milestones; do not mark a task complete without evidence.
- [ ] Preserve existing user configuration and unrelated repository tools. Work on latest main or a dedicated implementation branch, check for concurrent changes, and avoid overwriting them.
- [ ] Increment CronLens version once for each delivered implementation release; update index.html local asset query versions, app.js worker URL, worker.js engine and any new local imports. A documentation-only TODO commit does not increment the app version.
- [ ] Do not remove unresolved tasks. After all P0 acceptance criteria pass, remove completed entries and clean up PROGRESS.md; retain permanent tests, benchmark scripts/results and documentation. If browser/device or deployment verification cannot be performed, record the outstanding limitation instead of claiming completion.

