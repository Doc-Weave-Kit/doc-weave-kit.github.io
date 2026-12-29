# TimeAtlas illustration progress

Base commit 449b0d4. The live app keeps its previous renderer until the integration commit.

- Catalog metadata assigned for all 25 regional IDs in TODO order. Node loaded 25 regional variants. Fixed clocks retain their minute offsets.
- Next steps are the shared renderer, seven regional families, fixed dial, app integration, visual and functional checks and offline release.
- No known issues so far. Device coverage pending.

## Shared rendering and North America

Previous commit a5625689. Added shared layers, period-aware sky, graduated arc, reusable buildings, trees and boats. Completed zone-pt, zone-mt, zone-ct, zone-et, zone-at, zone-akt, zone-hst, zone-az and zone-nt. Node smoke check passed for nine unique deterministic scenes. Browser review and remaining families pending.

## Europe and East Asia

Previous commit 86680949. Completed zone-uk, zone-wet, zone-cet, zone-eet, zone-cst-cn, zone-hkt, zone-jst and zone-kst. Node checked 17 distinct deterministic scenes. Remaining regions, instrument, visual inspection and integration tests pending.

## South and Southeast Asia, Australia and Oceania

Previous commit 1eb54669. Completed zone-ist-in, zone-sgt, zone-awst, zone-acst, zone-aest, zone-darwin, zone-brisbane and zone-nzst. Node and SVG contact sheet review covered all 25 distinct regional variants. Several sky markers touch buildings or tick marks. Adjust those placements and simplify the eastern and Brisbane bridge backgrounds before release. Fixed dial and integration checks pending.

## Dial and illustration review

Previous commit f6f278dc. Adjusted marker clearance and bridge density after rendering the regional contact sheet. Added the signed 10° per hour dial with an open sector, zero index and side indicators. Checked all 130 distinct render outputs in Node and visually compared nine sample offsets from −12:00 to +14:00. Initial WebKitGTK 390px English expanded and 320px Chinese compact checks passed. Service worker and remaining regression checks pending. Chrome could not reach the local server. No physical iOS device available.

## Integration and regression checks

Previous commit 06d65b11. Integrated the module into the HTML shell and service worker, updated the documentation and added Node tests. Release 20261229-42.

- All four Node suites passed. Compared regional and fixed data with the original catalog (excluding new artwork metadata) and verified the existing 112 city definitions and city drawing code were unchanged.
- WebKitGTK rendered 130 unique deterministic SVGs and measured 1,826 nonempty paths. Reviewed all 25 scenes and nine representative fixed offsets visually. Tested 320, 375, 430 and 1100 CSS pixels, compact and expanded, English/light and Chinese/dark, long home offsets, day, night, dawn, dusk and reduced motion. No layout check failed.
- Verified the meeting preview, group controls, persisted settings and share handling. After service worker control, shut down the HTTP server. Normal and standalone shared navigations reopened from cache dwk-time-atlas-20261229-42 with their regional and fixed cards.
- Physical iOS Safari was unavailable. Local Chromium lacked its executable and the cloud Chrome instance could not access the local preview. No known unresolved implementation issue.
