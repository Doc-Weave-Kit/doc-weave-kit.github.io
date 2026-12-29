# TimeAtlas — Sunrise and Sunset Card Display

Status: planned only. Scope: the existing TimeAtlas application under `tools/time-atlas/`. Implement the following P0 task without reopening completed astronomy or startup optimization work.

## P0 — Display sunrise and sunset on city cards

### Layout and visual design

- [ ] Place sunrise and sunset in the existing vertical space between the main clock text and the moon-phase button, aligned with the left side of the clock. Do not place them underneath the city name or in the skyline's right-hand area.
- [ ] In normal card mode, display two vertically stacked rows, sunrise above sunset. In compact mode, display the two events side by side in one compact row. Use small, distinct SVG sunrise/sunset icons followed by their times; no emoji, external images, or redundant visible event labels. Provide localized accessible labels and tooltips.
- [ ] Reuse the card's foreground colors, typography and theme tokens; keep the text subordinate to the main clock. Use tabular numerals, consistent icon dimensions and spacing, and sufficient contrast across all astronomical palettes.
- [ ] Use existing free space rather than increasing normal card height. Reserve stable geometry while astronomy loads, during clock/ruler dragging, and when the selected date changes. Do not overlap home-city labels, work status, relative-time offset, shared-meeting end time, skyline, moon phase, landmark labels or card action buttons. Test narrow mobile cards, long city names, 12-hour AM/PM and both languages; adjust compact layout gracefully if necessary.
- [ ] Preserve the existing moon-phase button, its Sun & Moon details action, the existing city illustration, normal/compact appearance and all meeting functions.

### Display settings

- [ ] Add a dedicated Settings accordion named Astronomy (天文信息), following the same styling and accessibility as existing accordion sections. It must be collapsed by default each time Settings opens, not automatically expanded or focused.
- [ ] Add a checkbox named Show Sunrise & Sunset (显示日出与日落), enabled by default. Turning it off hides the card event display without disabling the astronomy engine, dynamic sky colors, moon phase or detail dialog. Turning it on shows current data immediately without requiring reload.
- [ ] Persist a boolean such as `showSolar` per group using the existing validated configuration system in `planner.js`. Include it in defaults, snapshots, group migration/validation, switching and duplication, appearance reset, settings backup export/import, and relevant shared-view defaults. Existing groups and backups without the new property must default to true without losing any previous preferences. Reject malformed explicit values consistently with existing validation. Do not persist shared-view preferences to the user's own groups.

### Astronomy and interaction

- [ ] Reuse the existing locally bundled `AtlasAstro.solar(date, site)` API and existing observer/location selection logic. Do not add a second astronomy engine, network API, annual tables, or new third-party dependencies.
- [ ] Use the selected instant's actual local civil date in the city, not the device date. Use the same solar event and actual civil time convention as the existing Sun & Moon detail dialog, including its DST-off distinction; expose the distinction in accessible help/tooltip if necessary. Honor 12/24-hour display and Chinese/English ordering. Keep date and event calculations consistent across midnight, DST transitions and date-line zones.
- [ ] Use existing city coordinates or the explicitly authorized home observer. For clocks without coordinates or unsupported dates, do not fabricate times; hide the event contents or show an appropriate unavailable state without causing ruler-driven layout changes. For polar day/night or a missing crossing, show a dash for missing events and localized explanatory tooltips/accessibility labels; retain valid single events.
- [ ] Handle deferred astronomy initialization and incomplete offline preparation gracefully: clocks remain immediately usable, no broken icons or false event times, and data appears automatically after the existing astronomy-ready event. Ensure no layout shift when data arrives.
- [ ] Reuse the existing visible-card scheduling and bounded astronomy cache. Recompute event data only when observer, local date or relevant configuration changes; reformat when language/clock format changes. Avoid synchronous repeated event searches at every animation frame or unnecessary DOM recreation. Turning the option off should avoid unnecessary card solar-event calculations. Ensure toggling back on, changing observer, switching groups, and returning to visible cards refresh stale data.

### Testing and release

- [ ] Add automated coverage for old/new configuration migration, snapshot/validation/reset, backup round trip and group switching. Test enabled/disabled states, default-collapsed settings, card event formatting, date/observer changes, no-coordinate and polar cases, and delayed engine readiness.
- [ ] Validate normal and compact layouts at mobile and desktop widths in both languages and hour formats; verify stable geometry during rapid ruler movement, long names, home offset, work status and shared meeting mode. Check keyboard and screen-reader labels.
- [ ] Verify no regression in startup-first loading, full offline preparation, adding previously unselected cities offline, cached resource integrity, and existing astronomy detail dialog. Test against the current application, not a superseded pre-astronomy revision.
- [ ] Use the latest main branch as the base. Increment the application version with every application-code commit. Run the existing release generator `node scripts/timeatlas-release.cjs <next-version>` and its verification mode (without an argument) to synchronize index metadata, footer-derived version, asset URLs, web manifest, Service Worker VERSION and SHA-256 resource hashes. Do not merely replace version strings in sw.js or reuse hashes for changed content. Commit the related changes atomically and preserve concurrent changes.
- [ ] Record progress in root `TimeAtlas-progress.md` if needed for resumability. Run relevant tests and verify GitHub Pages deployment and offline/update behavior. Report actual test results and any unverified physical-device behavior. Remove completed TODO items and progress file only after verification.

## Suggested implementation order

1. Inspect current card DOM/CSS, existing astronomy APIs, settings and group configuration.
2. Implement and test the persisted setting and collapsed accordion.
3. Add the fixed-geometry solar display and cached data binding.
4. Verify responsive layout, accessibility, offline behavior and regressions.
5. Generate the next release, commit, verify deployment, and clean completed trackers.

Do not implement unrelated enhancements as part of this task.
