# TimeAtlas — Time Zone Illustration Upgrade

Status: planned; no implementation has started.

## Objective

Replace the generic globe illustration introduced for regional time zones and fixed UTC offsets with distinct, reusable SVG illustration systems. Preserve the existing TimeAtlas visual language, city artwork, clock semantics, layout, and offline behavior.

## Design constraints

- Use original, lightweight, dependency-free SVG line art with consistent stroke weights, masks, perspective, and spacing.
- Regional illustrations depict representative scenery, not precise political borders, timezone boundaries, or exclusive claims about a region.
- Fixed UTC illustrations are abstract instruments, not geographic or solar-time maps.
- Keep existing card typography and information space; support compact and expanded cards, day/night palettes, reduced motion, and narrow screens.
- Do not change IDs, IANA rules, DST handling, share payloads, groups, meeting calculations, or user data.
- Avoid duplicating 105 complete SVG assets. Keep reusable templates and deterministic variants in code.

## Phase 1 — Shared illustration architecture and priority regions

- [ ] Introduce a dedicated illustration module (suggested: `zone-art.js`) with a stable rendering entry point, separate from clock calculations and catalog data.
- [ ] Add explicit `artFamily` and `artVariant` metadata to regional clock definitions in `zones.js`. Keep fixed UTC metadata generated from `fixedOffset`.
- [ ] Define shared layers: foreground line art, background terrain, optional sky/lighting, and an understated time-band motif. Reuse the existing SVG helper and card theme conventions where practical.
- [ ] Implement North America, Europe, East Asia, and a separate fixed UTC instrument template.
- [ ] Preserve the existing city artwork path in `sky()`; route only regional/fixed clocks to the new module. Provide a safe fallback for unknown art families.

## Phase 2 — Remaining regional families

- [ ] Implement South Asia (domes, towers, greenery), Southeast Asia (tropical greenery and modern waterfront), Australia (open horizon, coastal and inland variants), and Oceania (mountains and ocean).
- [ ] Give every existing regional clock an explicit family/variant. Use the following as the complete catalog checklist; every clock must have a distinct silhouette or composition, not merely a changed label.

| Clock ID | Family | Variant / design direction |
| --- | --- | --- |
| zone-pt | North America | Pacific coast, coastal hills, modern skyline |
| zone-mt | North America | Rocky mountain ridges, conifers |
| zone-ct | North America | Open plains, low skyline, road |
| zone-et | North America | Dense eastern skyline, river or bridge |
| zone-at | North America | Atlantic harbor, lighthouse, waves |
| zone-akt | North America | High mountain peaks, sparse settlement |
| zone-hst | North America | Volcanic island, palms, ocean waves |
| zone-az | North America | Desert mesas, cactus, open horizon |
| zone-nt | North America | Rugged Atlantic headland, fishing harbor |
| zone-uk | Europe | Clock tower, riverside bridge |
| zone-wet | Europe | Atlantic coast, tiled roofs, waterfront |
| zone-cet | Europe | Layered pitched roofs, arches, river |
| zone-eet | Europe | Tall spires, domes, layered skyline |
| zone-cst-cn | East Asia | Modern towers, distant mountains |
| zone-hkt | East Asia | Dense high-rise harbor, hills |
| zone-jst | East Asia | Mountain silhouette, compact urban skyline |
| zone-kst | East Asia | Modern skyline, river and layered ridges |
| zone-sgt | Southeast Asia | Tropical gardens, waterfront towers |
| zone-ist-in | South Asia | Domed architecture, towers, tropical trees |
| zone-awst | Australia | Open coastal horizon, scattered buildings |
| zone-acst | Australia | Low city profile, hills and dry landscape |
| zone-aest | Australia | Distinct harbor composition, bridge and sails |
| zone-darwin | Australia | Tropical coastal landscape, palms |
| zone-brisbane | Australia | River bend, bridge, subtropical greenery |
| zone-nzst | Oceania | Mountain ridges, fjord or coastal water |

## Phase 3 — Refine variants and fixed UTC instrument

- [ ] Refine all 25 regional silhouettes so neighboring zones remain recognizably different while sharing family-level visual components.
- [ ] Design a dedicated fixed-offset instrument using a globe or circular dial, meridians, ticks, reference zero, and an offset indicator.
- [ ] Map the signed offset continuously across the full supported range (UTC−12:00 through UTC+14:00, 15-minute increments); avoid clipping, duplicate geometry from rounding, or misleading geographic claims. Make negative, zero, and positive values clearly distinguishable.
- [ ] Use a restrained abstract day/night motif where appropriate. Do not imply that a fixed UTC offset determines actual daylight or a physical location.
- [ ] Retain readable contrast in light/dark and day/night states. Keep compact-mode artwork subdued under text.
- [ ] Check representative offsets: −12:00, −08:00, −03:30, 00:00, +05:30, +05:45, +09:00, +12:45, +14:00. Verify all 105 generated variants.

## Phase 4 — Regression, release, and cleanup

- [ ] Test all 25 regional IDs and 105 fixed offsets render valid deterministic SVG without missing paths, invalid numbers, duplicate DOM IDs, or external dependencies.
- [ ] Compare all regional variants visually (including PT/ET, MT/CT, CET/EET, CST/HKT/JST/KST, and all Australian variants). Reject variants that differ only in the text label.
- [ ] Test compact/expanded cards, small mobile widths, home clock with long relative-time label, English/Chinese, light/dark, and day/night. Use actual Safari/iOS and Chrome browser checks if available; clearly record anything not verified.
- [ ] Confirm no regression in existing city illustrations, DST, fixed offset conversion, meeting planning, grouping, saved preferences, and sharing.
- [ ] Update documentation and add the new module to the HTML script order and Service Worker cache manifest. Bump matching release/cache versions when implementation is deployed.
- [ ] Track progress in root-level `TimeAtlas-progress.md` during implementation. Record completed families/clock IDs, test results, known issues, and the latest commit. Commit after each family or coherent batch so work can resume safely.
- [ ] Remove this TODO and the progress file only after all required implementation and acceptance checks are complete; retain unresolved work rather than claiming completion.

## Acceptance criteria

1. City, regional timezone, and fixed UTC cards are visually distinguishable.
2. Each regional clock has meaningful visual differentiation within its family.
3. Fixed UTC offsets communicate sign and magnitude without geographical misrepresentation.
4. Artwork feels consistent with TimeAtlas, with no information occlusion, excessive asset growth, or additional network requests.
5. Existing clock calculations and storage behavior remain unchanged; all new resources work offline.

Out of scope: actual timezone boundary maps, additional timezone catalog entries, new scheduling features, and changes to existing city illustrations.
