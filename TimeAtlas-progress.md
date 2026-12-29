# TimeAtlas delivery log

Base 277cb5b / 20261229-59. Follow TimeAtlas-todo.md in order. Each release must refetch every resource, with manual application and verified staging.
- In progress: measure cold, warm, offline and update costs, then separate city metadata, selected art and offline preparation. No astronomy until startup acceptance passes.
- Next: geographic model and references, palette, lunar geometry, sky projection, details and final regression/Pages verification.

## 20261229-60 — startup gate
- Baseline 59, 3 runs per 6/32 cards with tools/time-atlas/tests/bench.py (55 ms + gzip body / 420000 B/s per request). Chromium 6-card median cold 1406 ms, 376596 B core gzip, 848845 B through preparation. Mobile WebKit 390x844 standalone URL, not physical iOS.
- Six selected-first JSON bundles (41461 B gzip together vs 38748 B single, V8 JSON.parse 0.015–0.065 vs 0.326 ms), generic slot, separate metadata, deferred scripts and Latin font subsetting. Release tool validates hashes and versions. Updates reload every asset, first installation can use the same release's HTTP responses.
- Chromium smoke: 6/32 cards usable before completion, 28 verified resources. Forced partial install and reopen, 112 cities offline, group switch, meeting dialog, eviction and corruption recovery, failed then successful full download, explicit apply and cache cleanup passed. Node tests cover zones, preferences, sharing, artwork and release integrity.
- Next: geographic data and offline astronomy. Run node scripts/timeatlas-release.cjs YYYYMMDD-N for each app stage, node --test tools/time-atlas/tests/*.cjs, then browser checks. Final performance and Pages checks pending.
