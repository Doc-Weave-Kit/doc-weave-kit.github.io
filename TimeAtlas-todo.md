# TimeAtlas — Astronomical Daylight and Moon Rendering

Status: planned only; no application changes are authorized by this document creation.
Scope: `tools/time-atlas/`. Preserve the existing clock, meeting planner, preferences, sharing, bilingual UI and offline PWA behavior. Implement in the following order; keep a progress file during implementation, commit tested stages, and remove completed TODO entries and the progress file when finished.

## P0 — Geographic data and offline astronomy engine

- [ ] Add verified WGS84 latitude/longitude to every physical city in the catalog, retaining stable IDs and existing IANA zones. Document the coordinate source/license; validate latitude/longitude ranges, duplicates and missing coordinates. Store compact numeric data, not a remote lookup or daily tables.
- [ ] Keep region-only clocks (e.g. Eastern Time) and fixed UTC offsets geographically undefined unless a reference city is explicitly selected. Use the existing clock-hour palette for these clocks and disclose that it is approximate.
- [ ] For the current-location clock, use permission-based coordinates where available; keep location local, never send it to an astronomy API. Fall back to a known selected city or the existing non-geographic palette if location is unavailable. No silent guessing.
- [ ] Evaluate a pinned, locally bundled SunCalc version against Astronomy Engine or another independently verified ephemeris. Select the smallest implementation that passes the accuracy tests; document version, license, algorithm, supported date range, conventions and compressed size. No CDN or runtime network requests. Vendor the exact version and license.
- [ ] Introduce an astronomy adapter independent of DOM/UI and the clock engine. Expose solar altitude/azimuth at a UTC instant, sunrise/sunset, civil dawn/dusk, solar noon and day length for a local civil date; expose geocentric lunar phase angle/illumination, topocentric lunar altitude/azimuth and orientation where supported. Distinguish missing, always-above and always-below horizon events.
- [ ] Standard sunrise/sunset convention: solar center geometric altitude approximately -0.833 degrees with standard horizon/refraction assumptions. Civil twilight uses -6 degrees. Do not apply refraction twice. Distinguish geometric and apparent altitude. State that actual visibility depends on terrain, elevation and atmosphere.
- [ ] Compute events within the city's actual local-day interval converted to UTC, not a fixed 24-hour window or the device's local zone. Handle DST folds/gaps, date line, non-hour offsets, leap days and polar cases. Preserve current clock DST preference semantics and make clear if a synthetic clock mode differs from real local civil time.
- [ ] Test against independently sourced reference values at equatorial, mid/high-latitude and polar sites, both hemispheres, solstices/equinoxes, DST transitions and date-line zones. Proposed acceptance target for standard sunrise/sunset: <=2 minutes for ordinary non-grazing events under the same assumptions; lunar illumination <=1 percentage point and phase-angle error <=1 degree against a reference. Quantify high-latitude exceptions and reject unsupported dates rather than claiming false precision. Record reference provenance, tolerances and results.

## P1 — Continuous sky palette

- [ ] Retain four recognizable design palettes: dawn, day, dusk, night. Use actual solar altitude and rising/setting direction (not local clock hour) to select and blend palettes. Suggested visual anchors: -12 degrees full night; -6 degrees twilight blend; near horizon strongest dawn/dusk; +6 degrees full day. Separate physical event thresholds from visual styling thresholds.
- [ ] Interpolate colors continuously between anchors, including background, skyline, sun/moon/stars and foreground tokens. Prefer perceptually smooth interpolation (e.g. OKLab, precomputed small color lookup if necessary). Keep text contrast readable throughout transitions; validate light/dark appearance and compact mode.
- [ ] For drag/ruler updates use the selected instant directly with requestAnimationFrame coalescing; avoid repeatedly restarting CSS transitions or rebuilding cards. For discrete jumps and ordinary clock updates use a short 120–240 ms transition if appropriate. Respect prefers-reduced-motion.
- [ ] Determine morning/evening from actual solar movement; handle solar transit and polar cases without abrupt palette jumps. Distinguish polar twilight from full night or full day. Maintain stable card geometry and avoid layout shifts.

## P2 — Lunar phase SVG

- [ ] Calculate phase from the selected UTC instant, not the device's current date or a rounded lunar calendar day. Share geocentric phase across all cities for the same instant.
- [ ] Provide eight named phases in English and Chinese, but generate a continuous illuminated disk using SVG geometry and phase/illumination values rather than eight fixed assets. Validate new/full/quarter and waxing/waning boundaries. No NaN or degenerate SVG at extrema.
- [ ] Use observer-specific bright-limb orientation relative to the local sky when supported, including southern hemisphere rotation; do not just flip a northern hemisphere icon. Document coordinate conventions. Separate an always-available phase indicator from a moon shown in the sky.

## P3 — Sky objects and local visibility

- [ ] Compute observer-specific solar/lunar altitude and azimuth. Show/hide objects according to horizon and visual twilight rules; allow a daytime moon. Fade stars and sky objects smoothly without implying weather or terrain-aware visibility.
- [ ] Map positions into the existing stylized skyline with a documented projection, avoiding false compass/orientation claims and overlaps with clocks/text. Preserve city artwork identity, compact illustration opacity and existing settings. Avoid extra bitmap assets.
- [ ] Handle no moonrise/moonset, polar day/night, near-horizon refraction, rapid jumps and changes in location.

## P4 — City astronomy details

- [ ] Provide localized sunrise, sunset, daylight duration, moon phase and illumination in an optional detail view or stable-width area; no new mandatory row that causes layout shifts.
- [ ] Use the city's local date/time and existing date/time conventions; clearly label polar cases, unavailable coordinates and unsupported dates. Do not change meeting availability/work/rest semantics.
- [ ] Add accessibility labels, keyboard support and reduced-motion behavior. Test sharing, standalone PWA, normal/compact cards, city add/remove/reorder and settings persistence.

## Cross-cutting loading and performance requirements

- [ ] Measure baseline and final cold-cache, warm-cache, offline and update loads (request count, raw/compressed bytes, first render, interaction latency and cache footprint); include six default cities and a large city selection. Do not report unmeasured size or speed as achieved.
- [ ] Keep coordinates compact; do not ship annual sunrise/sunset or moon tables. Render usable clocks immediately; load/initialize astronomy after the critical shell if possible. Treat the astronomy engine and coordinates as required offline assets if the full feature is advertised as offline-ready.
- [ ] Cache local-date solar events by coordinates, time zone, civil date and model version; share lunar phase by UTC instant/minute; use per-observer position caches with bounded LRU or equivalent. Never persist an unbounded per-minute/year cache. Include location, DST/model settings in invalidation.
- [ ] Calculate only selected/visible cards first, coalesce drag events to animation frames, use minute-level samples/interpolation if verified against error tolerances; defer nonvisible cards. Benchmark before introducing a worker; if needed use one reusable worker with batched requests and generation IDs to discard stale results. Maintain synchronous fallback and CSP compatibility.
- [ ] Consider splitting city catalog metadata from detailed SVG artwork, loading selected illustrations first, reusing common art and avoiding whole-catalog parsing on first paint. Preserve offline access after explicit full offline preparation. Keep performance refactoring separate from astronomy correctness changes unless necessary.
- [ ] Preserve atomic Service Worker releases and manual update activation. Evaluate content-versioned immutable assets and reuse of unchanged verified resources from the previous release cache; never expose mixed-version shell/resources. Validate installation failure rollback and old-cache cleanup. Do not mark offline-ready until required assets are cached.
- [ ] Every application code commit must increment the release version and synchronize index.html metadata/footer/static references, sw.js VERSION and asset URLs. If adopting content-addressed resources, keep per-asset identities and shell release manifest consistent and explicitly test them. Verify GitHub Pages deployment and report what is not tested.

## Exit criteria

All selected stages pass reference accuracy tests, regression tests, mobile interaction and offline/update scenarios; document measured payload and runtime cost; no remote runtime astronomy dependency, no breaking existing clock or meeting functionality, no false claims about weather/visibility, and no stale cache behavior. Only implement stages explicitly authorized by the user.
