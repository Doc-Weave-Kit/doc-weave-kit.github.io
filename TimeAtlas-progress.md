# TimeAtlas sunrise and sunset

- Base 0532c07, release 20261229-67. Implemented per-group settings, localized card rows and visible-card event reuse. The astronomy engine is unchanged.
- Verified release generation, configuration tests, Chromium layout and interaction tests, offline recovery on Chromium and WebKit, and a local 66 → 67 Service Worker upgrade. All six normal cards retained their heights at 390 px.
- After publishing, run python tools/time-atlas/tests/live.py and verify the 31 resources and entry point before removing both trackers.
