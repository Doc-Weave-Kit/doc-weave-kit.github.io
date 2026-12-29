# CronLens P0 · 20261229-31 (unreleased)

Commit IDs refer to the preceding checkpoint. The current checkpoint is the commit containing this entry.

- [x] 1. Oracle, regression fixtures and baseline CSV. 3 expected failures on -30 (2500 vs 3600, merged membership, late points). 5 runs, year peak 2500, RSS high 99 MiB.
  Previous SHA 7b96d09d039e9f19d37f69f0d74c8484de923b8b. Next: Introduce v1 sweep semantics, keep display limits out of rule state.

- [x] 2. v1 participant sweep and independent global/rule paging. node --test tests/sweep.test.js passed, including multiplicity and points. Three legacy worker failures remain until integration.
  Previous SHA 7e07281681a094e209dd4e6d2b6dcdef99a106cb. Next: Connect bounded calendar streams, carry counts and periodic skipping to the sweep.

- [x] 3. UTC slices, counted carry-in, compressed periodic sweeps with net-balance checks, bounded results and explicit budget failures. 10/10 Node tests pass. Exact 50 jobs/year = 1,576,800,000 starts and 180,000 peak. Five annual workload classes completed exactly in local probes.
  Previous SHA 999d518049ddc1b4da1d102f076204a43e3a96af. Next: Replace worker range path, wire pages, task supersession and exact bins to UI.

- [x] 4. Worker and UI now use v1, cancel superseded lanes, page exact details and display localized states. 10 engine/worker tests and 1 request lifecycle test passed. Local browser launcher lacks executable. Browser coverage pending CI.
  Previous SHA c08d3cdecf72d99e46b5392bd6096d211324b225. Next: Audit syntax, calendars, bounded search and randomized equivalence.

- [x] 5. 17 tests passed including 96 deterministic randomized oracle checks (two paths), window stitching, caps, day fields, IANA transitions, upstream Spring and Quartz examples, bulk and builder. Fixed weekday range/step handling, Quartz year and offset days, jump and bounded next search.
  Previous SHA a2a36f06fda6a090d406dba816e178fec5d47df5. Next: Run full benchmark matrix and browser CI, inspect failures and fix any regressions.

- [x] 6a. Node matrix completed exactly for all 60 scenarios, CSV included. Playwright desktop/mobile Chromium and WebKit suite and scoped CI ready for runner verification. No physical iPhone available.
  Previous SHA 4748d32abf1724823a63925ce666593f60301338. Next: Inspect CI job logs for this SHA and resolve any failures before release.

- [x] 6b. First CI failed before browser tests: Playwright 1.56 does not install on ubuntu-latest (26.04). Pin 24.04 and add desktop worker round-trip and long-task probes.
  Previous SHA 0b47542a0872f690d4983173be729224852903ee. Next: Check browser test output and timing from the pinned runner.

- [x] 6c. 19 Node tests passed. Guard periodic skipping at discontinuities and cover 366-day windows. Chromium worker p95 42/7/81 ms on the 30-day mix and 1/50 dense year jobs, no measured edit/navigation long tasks. Scroll assertion raced site smooth scrolling. Set starting position instantly and collect all browser failures.
  Previous SHA 1d25d199fdcde9e122fb82495f6aaa46fc91396f. Next: Verify all four browser/viewport combinations, including scroll restoration.

- [x] 6d. All browser configurations passed edit, migration and navigation. Mobile Chromium also exposed a CSP restriction on the test polling helper. The injected zero budget did not affect an already exact cached overview. Force a new window for the adverse case. Document timings and verify the actual published worker from main CI.
  Previous SHA b60146c41d331a88abdec2690763b737cd599562. Next: Confirm fresh overview shows unknown and all three browser scenarios pass on all targets.

- [x] 6e. Replace eval-based dialog polling with a locator assertion. Keep site CSP intact. Added chart drawing and localized incomplete-state assertions.
  Previous SHA c1f24a7724f5784fe80dd8a7b0b5abcb84a12ed6. Next: Inspect browser CI on this revision.

- [x] 6f. 19 Node tests pass. Localize the overview error when switching language, clear pending chart axes, and align duration icons with rounded milliseconds. Browser verification pending.
  Previous SHA 11f3f319a2c0ccc257a1d7e0139085b76526b579. Next: Review CI on final implementation, then finalize README and deployment.

- [x] 7. Final implementation a2515c1 passed CI 52460790088, 19 Node tests, Chromium and WebKit on desktop and mobile, 12 browser scenarios plus timing. Documented limits and verified all asset versions at -31. No physical iPhone available.
  Previous SHA a2515c158ea6e44b027fcfa3b85949f281027a89. Next: Merge with latest main, verify Pages and the live worker result, then remove P0-only TODO and PROGRESS.
