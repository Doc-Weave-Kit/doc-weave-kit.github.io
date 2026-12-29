# TimeAtlas release measurements

Compared [20261229-59](https://github.com/Doc-Weave-Kit/doc-weave-kit.github.io/tree/277cb5b7929966b8f5f1fc2a546fe0e484510afb/tools/time-atlas) with [20261229-66](https://github.com/Doc-Weave-Kit/doc-weave-kit.github.io/tree/537b16667298a77bb62e30e0dc8f127730df95fd/tools/time-atlas). Tests ran on a shared Linux host with Chromium 158.0.8127.0 and Playwright WebKit 26.5. WebKit used a 390 × 844 touch viewport and the standalone start URL. These are browser-engine tests. Physical iPhone Safari, installed PWA lifecycle, OS suspension, device GPS and storage pressure were not exercised.

The default shell shrank 43.8% by gzip size. The six-card cold median fell 58.5% on Chromium and 14.1% on WebKit. The WebKit timing ranges overlap. Offline reopen of six cards was slower in both engines, and WebKit full preparation took longer at both card counts. An upgrade refreshes every resource and transferred 18.6% fewer compressed bytes.

## Clock and offline timings

Each cell gives the old and new median in milliseconds over three fresh contexts. The six defaults use Shanghai as home. The large case restores the first 32 physical cities from preferences. Cold and warm measure navigation to the second animation frame after the first populated clock. Warm reloads in the same page. Offline reopens in a new page within the same context. Full preparation measures from cold navigation until the offline status is ready. Add measures from saving an additional Almaty clock to its illustrated card and next frame, including polling overhead.

| Engine | Cards | Cold | Warm | Offline | Full preparation | Offline add |
|---|---:|---:|---:|---:|---:|---:|
| Chromium | 6 | 1158 → 481 | 294 → 132 | 240 → 336 | 2403 → 1412 | 47 → 157 |
| Chromium | 32 | 1375 → 540 | 242 → 333 | 496 → 422 | 2642 → 1900 | 212 → 292 |
| WebKit | 6 | 2506 → 2153 | 1204 → 1184 | 2251 → 2636 | 2940 → 3695 | 874 → 671 |
| WebKit | 32 | 3095 → 3056 | 3793 → 3058 | 3108 → 2273 | 3135 → 4645 | 1791 → 1950 |

Timing spread was substantial. Cold ranges in ms follow.

- Chromium 6 cards, 1124–1438 → 394–482
- Chromium 32 cards, 1245–1385 → 456–548
- WebKit 6 cards, 1941–2797 → 2002–3049
- WebKit 32 cards, 3030–5566 → 2678–4007

Chromium CDP cumulative main-thread times sampled just after the clock probe follow. Script time includes initialization and any callbacks already run. The compile counter does not isolate parsing. WebKit did not expose these counters.

- 6 cards, script 58.78 → 80.86 ms, V8 compile 0.23 → 0.26 ms
- 32 cards, script 117.69 → 91.04 ms, V8 compile 0.35 → 0.28 ms

## Response bodies and cache

Sizes are bytes, raw and gzip level 6. The local server gzips all responses for repeatability. HTTP headers, TLS, browser storage overhead and CDN compression are excluded. The clock shell includes the HTML, two stylesheets, all initial scripts and both modern fonts, with the manifest added in WebKit. This fixed set avoids counting prefetches that happened to start before a paint. The old Chromium loader sometimes requested pwa.js just after the clock probe. Requests through ready include duplicates and the worker script.

| Scenario | Requests or entries | Raw bytes | Gzip bytes |
|---|---:|---:|---:|
| Chromium clock shell | 16 → 16 | 744954 → 419001 | 378409 → 212706 |
| WebKit clock shell | 17 → 17 | 745301 → 419368 | 378600 → 212904 |
| Chromium through ready, 6 cards | 39 → 33 | 1583921 → 823834 | 848845 → 391206 |
| Chromium through ready, 32 cards | 39 → 33 | 1583921 → 823834 | 848845 → 391206 |
| WebKit through ready, 6 cards | 40 → 56 | 1584268 → 1457321 | 849036 → 679618 |
| WebKit through ready, 32 cards | 40 → 57 | 1584268 → 1468651 | 849036 → 682090 |
| CacheStorage inventory | 22 → 31 | 836345 → 778372 | 469341 → 379343 |
| Full release update | 23 → 32 | 838967 → 786064 | 470436 → 382948 |

The cache gzip column is the sum of the individually compressed bodies. The old update is a version-only fixture with the old layout. The new one was an actual local 59 → 66 upgrade. Each transfer includes sw.js. No unchanged resource is borrowed from a previous release. Hashes check the bytes, even for files with matching filenames. The first visit can use HTTP cache responses from the same release. WebKit requested more duplicate resources than Chromium. More requests and verification can extend full preparation despite fewer bytes. All warm and offline app resources came from the installed release. A browser may independently probe sw.js for updates. In the 32-card Chromium offline timing runs, requests reaching the server were solely for that worker check. Recovery was also tested with the origin entirely unavailable.

- Chromium 6 cards. Warm requests / raw / gzip 0 → 1, 0 → 7692, 0 → 3605. Offline 0 → 0, 0 → 0, 0 → 0.
- Chromium 32 cards. Warm requests / raw / gzip 0 → 1, 0 → 7692, 0 → 3605. Offline 1 → 1, 2622 → 7692, 1095 → 3605.
- WebKit 6 cards. Warm requests / raw / gzip 1 → 2, 2622 → 15384, 1095 → 7210. Offline 0 → 0, 0 → 0, 0 → 0.
- WebKit 32 cards. Warm requests / raw / gzip 1 → 2, 2622 → 15384, 1095 → 7210. Offline 0 → 0, 0 → 0, 0 → 0.

## Loading decisions

The city catalog fell from 234451 to 22981 bytes before compression, including coordinates. The original paths, masks and details are stored in six JSON bundles. Together they cost 41461 bytes in a Node gzip comparison with 38748 for a single JSON bundle. Parsing a single region took 0.015–0.065 ms vs 0.326 ms for the full set in a 2000-iteration V8 microbenchmark. The active selection loads first with two concurrent requests and a four-bundle decoded cache. The worker fills the rest with up to three concurrent requests and never parses the SVG geometry. The three local fonts fell from 300004 to 155876 bytes by preserving UI glyphs, Latin input, combining accents and variable axes. Unsupported user text can use system fallback.

## Verification

- The Node suite covers catalog completeness, DST gaps, folds and fractional transitions, settings, shares, all 130 non-geographic clocks, 26 independent ephemeris cases, color contrast, phase geometry and sky projection. See [astronomy reference results](ASTRONOMY.md).
- On first installation only, the verified core can activate while illustrations and astronomy are pending. The page checks the worker’s complete URL inventory against CacheStorage before reporting ready. Browser eviction can still remove data later.
- Forced missing artwork, reconnect, close and relaunch with all origin responses blocked. Checked the generic illustration, card dimensions before and after replacement, all 112 city illustrations and offline astronomy. Tested switching groups, the meeting dialog, manual cache deletion, corruption and recovery. A failed update retained the active release. Successful activation required the update control in an open tab, preserved settings and removed the superseded cache.
- Tested bilingual 12/24-hour details, keyboard navigation, theme and compact changes, drag, reorder, removal, preferences after reload, read-only shared views and simulated geolocation. Location is optional, scoped to the home clock and held only in memory.
- Verified the published sw.js byte for byte and compared the directory entry and all 31 resources on GitHub Pages with the generated SHA-256 manifest.

## Reproduction

Use a checkout of 277cb5b named baseline alongside the current checkout. In the current repository, with Python 3.12, Playwright 1.62, WebKit and Chromium installed, run the commands below. CHROMIUM may point to a headless executable. The benchmark applies 55 ms plus a transfer time at 420000 compressed bytes per second independently to each response, with no CPU emulation or aggregate bandwidth cap. Chromium uses Playwright offline mode. WebKit rejects TimeAtlas app paths because its offline emulation can bypass service worker navigation. The recovery test rejects every origin path.

```sh
node scripts/timeatlas-release.cjs
node --test tools/time-atlas/tests/*.cjs
python tools/time-atlas/tests/bench.py ../baseline 3
python tools/time-atlas/tests/bench.py . 3
python tools/time-atlas/tests/acceptance.py .
python tools/time-atlas/tests/recovery.py .
python tools/time-atlas/tests/ui.py .
python tools/time-atlas/tests/live.py
```
