# CronLens

## Version convention

The displayed version in `index.html` uses `YYYYMMDD-N`, where `YYYYMMDD` is the date of the change and `N` is a single monotonically increasing revision number for CronLens. Increment N once for each delivered change, even when the date changes. Never reset N at midnight or on a new date. Example: `20261229-1` → `20261230-2` → `20261230-3`. Do not increment for changes unrelated to CronLens.

## Mutual exclusion groups

Each group allows at most one execution at a time, including repeated runs of the same member job. A job may belong to multiple groups. Ungrouped jobs may overlap without a mutual exclusion violation. Intervals are half-open; zero-duration triggers count at their exact instant. Group conflict counts are per group, so one time interval can violate multiple rules. Job and group settings are stored locally in the browser.

## Cron Builder

The icon beside the expression opens a transactional editor. Linux, Spring and Quartz have separate drafts; Quartz has an optional year and enforces the day-field question-mark rule. Existing macros and mixed field syntax are preserved until changed. Use Custom expression for mixed field tokens, or raw mode for full expressions. The existing engine validates the result and the worker calculates the next five triggers in the selected zone. Apply commits the expression and explicit dialect; Cancel discards the draft. No third-party dependencies.
