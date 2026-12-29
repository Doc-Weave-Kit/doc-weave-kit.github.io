# TimeAtlas delivery log

Base 277cb5b / 20261229-59. Follow TimeAtlas-todo.md in order. Each release must refetch every resource, with manual application and verified staging.
- In progress: measure cold, warm, offline and update costs, then separate city metadata, selected art and offline preparation. No astronomy until startup acceptance passes.
- Next: geographic model and references, palette, lunar geometry, sky projection, details and final regression/Pages verification.

## 20261229-60 — startup gate
- Baseline 59, 3 runs per 6/32 cards with tools/time-atlas/tests/bench.py (55 ms + gzip body / 420000 B/s per request). Chromium 6-card median cold 1406 ms, 376596 B core gzip, 848845 B through preparation. Mobile WebKit 390x844 standalone URL, not physical iOS.
- Six selected-first JSON bundles (41461 B gzip together vs 38748 B single, V8 JSON.parse 0.015–0.065 vs 0.326 ms), generic slot, separate metadata, deferred scripts and Latin font subsetting. Release tool validates hashes and versions. Updates reload every asset, first installation can use the same release's HTTP responses.
- Chromium smoke: 6/32 cards usable before completion, 28 verified resources. Forced partial install and reopen, 112 cities offline, group switch, meeting dialog, eviction and corruption recovery, failed then successful full download, explicit apply and cache cleanup passed. Node tests cover zones, preferences, sharing, artwork and release integrity.
- Next: geographic data and offline astronomy. Run node scripts/timeatlas-release.cjs YYYYMMDD-N for each app stage, node --test tools/time-atlas/tests/*.cjs, then browser checks. Final performance and Pages checks pending.

## 20261229-61 — geography and ephemeris
112 verified GeoNames references, no coordinates on regional/fixed clocks. SunCalc exceeded lunar tolerances. Bundled Astronomy Engine 2.1.19 after paint and in the offline manifest. DE421 fixtures and DST/polar tests passed (see ASTRONOMY.md). Next: solar colors, lunar disk, observer sky, detail dialog and permission-based observer, then release checks.

## 20261229-62 — solar palette
Visible and near-viewport cards use selected-instant topocentric positions. OKLab interpolation and contrast tests pass across both themes. Chromium 6-card paint, theme and compact toggles checked. Warm V8 probe for six observers and one phase took ~0.24 ms per sample, so no worker. Next: continuous disk then sky visibility.

## 20261229-63 — phase indicator
Selected UTC phase shared across cards. Continuous SVG with observer rotation, eight labels in both languages. Extrema and sector tests, Chromium smoke passed. Next: project sky objects separately from the phase indicator.

## 20261229-64 — sky objects
Observer-specific masked projection, fading, stars and daytime Moon. Eleven Node checks and a Chromium six-card smoke test passed. Next: localized detail dialog, local coordinate opt-in, full regression, benchmark and Pages.

## 20261229-65 — local details
Moon control opens the localized dialog with actual civil times, day length, twilight, polar and approximation states. Location requires explicit permission on a matching home zone and stays in memory. Chromium and mobile WebKit UI scenarios passed including offline shared views and group settings. Chromium verified all 112 offline illustrations, recovery, corrupt staged update, manual activation, 31 resources. Next: verify published bytes, finish performance report and remove completed tracking files.

## 20261229-66 — interrupted WebKit installation
An additional test rejected all six artwork responses, restored service, then closed the only client. WebKit 26.5 reported complete but exposed only six entries after the failed install. Core-first activation on first installation and a second window-side inventory check now preserve all 31. Existing installations still stage the complete release before manual activation. Reproduced and verified WebKit recovery with all origin responses blocked, all 112 city illustrations loaded with zero successful network requests. Chromium rollback, full upgrade from 59, local preferences and offline solar details also passed. First paint now uses only two placeholder strokes, and avoids redundant zone/UTC formatter construction. Recheck Pages and final timings before cleanup.
