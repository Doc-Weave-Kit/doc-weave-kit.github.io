# CronLens

## What the timeline measures

CronLens projects theoretical calendar triggers in one selected zone. Each trigger starts an independent execution. Rules report violations without removing or delaying triggers. Scheduler startup, actual history, misfires, calendars of exclusions, queues, dependencies and scheduler-specific DST recovery policies are outside this model.

Instants are integer epoch milliseconds. Convert the entered duration to milliseconds and round once to the nearest integer, with ties rounded up. The accepted range before rounding is 0 through 365 days. Intervals are half-open. A positive run intersects [from, to) exactly when start < to and end > from. Endings precede starts at the same instant. A zero-duration job contributes only at its trigger time, alongside all runs active then.

| UI / 界面 | Meaning |
| --- | --- |
| Triggers / 触发次数 | Starts inside the window, excluding its right endpoint. |
| Executions / 执行次数 | New triggers plus carry-in runs that began before the window and are still active at its start. |
| Peak runs incl. points / 并发峰值（含瞬时） | Maximum simultaneous executions, including instantaneous triggers. The worker also returns the positive-duration peak separately. |
| Overlap episodes + points / 重叠区间 + 瞬时点 | One episode per contiguous period with at least two active executions. Add one point per distinct instant with a point trigger and at least two simultaneous executions, even inside an episode. |
| Rule episodes + points / 各规则冲突区间 + 瞬时点 | Same calculation for each group and non-reentrant job independently. A single time can count for several rules. |
| Participant segments / 参与明细 | Split whenever the set of active jobs or any multiplicity changes. A × 2 means two simultaneous runs of A. A point has its own row. Counts above the table cover all pages. |

For example, A running from 0 to 10, B from 0 to 5 and C from 5 to 10 give one episode with two segments, A+B followed by A+C. The point details and interval details both link to their exact times. Nonzero milliseconds appear as a fractional suffix. A disabled job contributes nothing. Invalid enabled jobs are excluded and flagged. During recalculation the old metrics are cleared. Incomplete results have unknown metrics and cannot establish the absence of conflicts.

## Calendar coverage

| Syntax | Linux (Vixie style) | Spring 5.3+ subset | Quartz subset |
| --- | --- | --- | --- |
| Fields | 5, implicit second 0 | 6, seconds first | 6 or 7, optional year 1970–2099 |
| Sunday / Monday | 0 or 7 / 1 | 0 or 7 / 1 | 1 / 2 |
| Day fields | OR when both restricted. If either starts with `*` (including `*/n`), both predicates must match. | Both predicates match. ? is a wildcard. | Exactly one of day-of-month and day-of-week must be ?. |
| Special days | None | L, L-n, LW, nW, dL, d#n | Same, plus bare weekday L (Saturday) and L-nW |
| Calendar macros | @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly | Same calendar aliases | None |

All three support numbers, English three-letter month and weekday names, lists, ranges and positive steps. Only Quartz supports descending wrap-around ranges, excluding years. Spring wildcard weekday steps start at Monday. Linux uses leading-star flags for day matching. Dialects are explicit, with Spring the default for new jobs. The parser retains some extensions, including single-value step starts and Spring L-nW. It limits steps to the field width, last-day offsets to 30 and weekday ordinals to 1–5. Quartz weekday L/# lists and weekday-nearest lists are restricted. System crontab commands, @reboot, random delays and arbitrary vendor extensions are unsupported. This is a supported subset, not a validator for every scheduler release.

Fixed UTC offsets have no DST. IANA projections use the browser's timezone database. Missing wall times and skipped dates produce no trigger. A repeated wall time yields both valid instants in UTC order, including non-hour offsets. Positive durations use elapsed time across transitions. Jump chooses the first matching instant and reports a gap. The UTC timeline spans 1970 through 2399, clips the viewport at its edges and allows up to 366 days. Schedule preview searches up to one 400-year calendar cycle, or the end of local 2099 for Quartz. No match returns an empty page. Fit falls back to one day when all searches are empty.

Reference checks use [crontab(5)](https://man7.org/linux/man-pages/man5/crontab.5.html), [Cronie day matching](https://github.com/cronie-crond/cronie/blob/master/src/cron.c), [Spring CronExpression](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/scheduling/support/CronExpression.html), [Spring fixtures](https://github.com/spring-projects/spring-framework/blob/main/spring-context/src/test/java/org/springframework/scheduling/support/CronExpressionTests.java), the [Quartz tutorial](https://www.quartz-scheduler.org/documentation/quartz-2.3.0/tutorials/crontrigger.html) and [Quartz fixtures](https://github.com/quartz-scheduler/quartz/blob/main/quartz/src/test/java/org/quartz/CronExpressionTest.java).

## Analysis and resource limits

- `engine.js` parses each expression and reuses sorted local seconds of day. UTC days are split into constant-offset slices. Hourly probes bracket changes and binary search resolves the transition second. This assumes no two offset changes within a probe hour. Each slice intersects the applicable local dates. Binary searches count starts and carry-in. Preview APIs alone request the first N occurrences.
- `schedule-analysis.js` accepts v1 range requests with revision, from, to, zone, jobs (durations in ms), mutexGroups, bins, renderLimit, pageSize and independent global/constraints offsets. Exact responses include triggerCount, carryInCount, executionCount, perJob, activePeak, peakConcurrency, global, rules, constraints, render and diagnostics. Rows carry sorted [jobId, multiplicity] pairs. Diagnostics list invalid IDs, work, timing and display omissions. Incomplete, cancelled and error responses omit numerical results.
- At t the active count for a job is the number of starts in (t-duration, t]. A bounded merge over start, shifted-end and point streams updates affected rules. Regular runs of times form arithmetic progressions. Within a bucket, skip repeated cycles only when every contributing stream covers the cycles, has no internal block break, and each job has zero net change per cycle. Observe the initial and repeating cycles before multiplying counts. Preserve open rows and replay the requested page. Irregular schedules fall back to exact transitions.
- For J jobs, D days, S distinct visited transition instants, B buckets and R rules, calendar storage scales with J × D plus local clock arrays (at most 86,400 values per distinct clock). Traversal costs include O(J × D × log 86400), O((S+B) × J) cursor inspections, affected rule updates, bounded detail sorting and O(J × B × log 86400) track projection. Caches, pages and streams are bounded. No year-long per-second array is created.
- Up to 50 jobs, 50 groups, 2,048 buckets, 100 rows per page (UI 50), 2,500 individual executions across all tracks. Above that display limit the timeline marks occupied buckets. The concurrency chart retains exact bucket peaks. Amber and red backgrounds indicate buckets containing overlaps or rule violations. The navigator computes its own window up to four times the main span. Its peak may differ.
- The worker limits one analysis to 200,000 recurrence blocks, 40 million work units and an eight-second time budget checked periodically. Very irregular combinations may exceed a budget. Narrow the range if this happens. Main, overview and preview requests run independently. Replacing pending work terminates the obsolete worker and rejects its promise. Paging recalculates the same window with different detail offsets.

## Development and regression checks

No runtime dependencies or backend. From the repository root, use Node 24 for model/worker tests and Python 3.12 with Playwright for local browser tests.

```sh
node --test tools/cron-lens/tests/*.test.js
node tools/cron-lens/tests/benchmark.js
python -m pip install playwright==1.56.0
python -m playwright install --with-deps chromium webkit
python tools/cron-lens/tests/browser.py
```

The Node suite includes a separately implemented brute-force oracle, deterministic seeds, sparse and compressed paths, cap invariance, window stitching, calendar fixtures and request cancellation. Browser tests start a loopback server, exercise Chromium and WebKit at 1440 × 900 and 390 × 844, and include a 375 × 480 modal check. Mobile emulation does not verify iPhone hardware. A physical Safari device was unavailable. See [benchmark results and limitations](tests/BENCHMARKS.md). The scoped [CI workflow](../../.github/workflows/cronlens.yml) uploads failure traces and checks the published page and dense worker fixture on main pushes. Pages deployment stays independent.

## Version convention

The displayed version in `index.html` uses `YYYYMMDD-N`, where `YYYYMMDD` is the date of the change and `N` is a single monotonically increasing revision number for CronLens. Increment N once for each delivered change, even when the date changes. Never reset N at midnight or on a new date. Example: `20261229-1` → `20261230-2` → `20261230-3`. Do not increment for changes unrelated to CronLens.

## Mutual exclusion groups

Each group allows at most one execution at a time, including repeated runs of the same member job. A job may belong to multiple groups. Ungrouped jobs may overlap without a mutual exclusion violation. Intervals are half-open; zero-duration triggers count at their exact instant. Group conflict counts are per group, so one time interval can violate multiple rules. Job and group settings are stored locally in the browser.

## Cron Builder

The icon beside the expression opens a transactional editor. Linux, Spring and Quartz have separate drafts; Quartz has an optional year and enforces the day-field question-mark rule. Existing macros and mixed field syntax are preserved until changed. Use Custom expression for mixed field tokens, or raw mode for full expressions. The existing engine validates the result and the worker calculates the next five triggers in the selected zone. Apply commits the expression and explicit dialect; Cancel discards the draft. No third-party dependencies.

## Default examples and reset

Reset replaces all jobs and mutual exclusion groups with Data Sync (02:00 daily, 1 hour), Refreshing Cache (every two hours from midnight, 2 minutes), and Daily Report (08:00 daily, instantaneous trigger). All use Quartz. The first two jobs share one mutual exclusion group; the report is independent. Existing saved configurations remain unchanged until reset. The selected timezone and display preferences are retained. When changing the displayed version, update the local asset version query strings in index.html, the worker URL in app.js, and the engine import URL in worker.js to prevent mixed cached releases.

## Time zones and reentry

The Jobs header shows the current schedule time zone and UTC offset with an edit button. Auto (Browser) is the default and follows browser time zone changes on page load, focus and visibility changes. Manual selection persists across reloads; legacy configurations without a time zone mode migrate to Auto, preserving all jobs and groups. The editor includes 54 curated cities and fixed UTC offsets, with Apply/Cancel draft behavior. City schedules use IANA time zones and DST; fixed offsets never change. Previously saved manual IANA zones outside the list are retained. Reentrant is enabled by default for existing and new jobs; disable it to flag overlapping executions of that same job, independent of group membership. Mutual exclusion groups still enforce their own one-execution rule, and a violation of both rules is counted for each rule.

## Bulk job exchange

Use Bulk Add for one job per line, with required name, cron expression and explicit dialect (linux, spring or quartz). Optional fields are duration (default zero) and reentrant (default true). New individual jobs default to Spring. No dialect is inferred. Legacy jobs with Auto or invalid/missing dialects retain their expressions and settings but require a manual selection before scheduling or opening the Cron Builder. Positional: `Name | Cron | quartz | 1h | false`. Named: `Name | Cron | dialect=spring | duration=1h30m | reentrant=false`. Named fields can be in any order but cannot be mixed with positional fields on the same line. Empty optional duration and reentry positional fields use defaults; dialect cannot be empty. Dialect, named keys and booleans ignore case. Blank lines and lines starting with # are ignored; cron # tokens are preserved. Names containing a pipe or beginning with # can use JSON double quotes. Duration supports s, m, h, d and combined distinct units up to 365 days. The entire import is rejected on any invalid line or if it exceeds the remaining 50-job limit. The existing cron engine validates every job. An optional final field declares membership in one or more mutual exclusion groups, e.g. `Name | Cron | quartz | 1h | false | [A] [B]` or `Name | Cron | spring | [A] [B]`. It works with named and positional options, must be last, and can follow omitted options. Trim and deduplicate group names, match case-sensitively, create missing groups and reject ambiguous existing names. Escape literal brackets, pipes and backslashes with a backslash. Preview validates both the 50-job and 50-group limits before adding anything; creation and membership updates are committed together. Export includes group memberships in the same syntax; empty groups are not represented, and colors, enabled state and display settings are not preserved. Unnamed groups receive unique language-independent fallback names for matching and export, while ambiguous referenced group names must be renamed before export. Unnamed existing jobs use their displayed fallback name on export.

## Dialog layout

All eight dialogs share a non-scrolling title bar with a Close icon, an independently scrollable body and a non-scrolling footer. Opening a dialog focuses its non-editable heading, never the first input, so mobile keyboards do not open automatically. Closing without Apply preserves draft cancellation behavior. The shared modal controller locks the document at its current scroll position and restores it when the last dialog closes. Scroll gestures inside the body and nested overflow regions remain available; boundary gestures cannot scroll the parent page. Cron Builder dialect tabs are ordered Spring, Quartz, Linux.

## Date and time display

All displayed calendar dates use English month abbreviations in both languages. Detail timestamps use DD-MMM-YYYY HH:mm:ss. Range labels and axis ticks select from DDMMMYYYY, DDMMMYY and DDMMM according to available text width; full timestamps are used in range labels when they fit. Short ranges retain seconds. Range separators (including cross-year captions) use a right arrow. The native datetime-local input retains its browser-defined presentation and ISO value. All formatting uses the selected schedule time zone.
