# CronLens

## Version convention

The displayed version in `index.html` uses `YYYYMMDD-N`, where `YYYYMMDD` is the date of the change and `N` is a single monotonically increasing revision number for CronLens. Increment N once for each delivered change, even when the date changes. Never reset N at midnight or on a new date. Example: `20261229-1` → `20261230-2` → `20261230-3`. Do not increment for changes unrelated to CronLens.

## Mutual exclusion groups

Each group allows at most one execution at a time, including repeated runs of the same member job. A job may belong to multiple groups. Ungrouped jobs may overlap without a mutual exclusion violation. Intervals are half-open; zero-duration triggers count at their exact instant. Group conflict counts are per group, so one time interval can violate multiple rules. Job and group settings are stored locally in the browser.

## Cron Builder

The icon beside the expression opens a transactional editor. Linux, Spring and Quartz have separate drafts; Quartz has an optional year and enforces the day-field question-mark rule. Existing macros and mixed field syntax are preserved until changed. Use Custom expression for mixed field tokens, or raw mode for full expressions. The existing engine validates the result and the worker calculates the next five triggers in the selected zone. Apply commits the expression and explicit dialect; Cancel discards the draft. No third-party dependencies.

## Default examples and reset

Reset replaces all jobs and mutual exclusion groups with Data Sync (02:00 daily, 1 hour), Refreshing Cache (every two hours from midnight, 2 minutes), and Daily Report (08:00 daily, instantaneous trigger). All use Quartz. The first two jobs share one mutual exclusion group; the report is independent. Existing saved configurations remain unchanged until reset. The selected timezone and display preferences are retained. When changing the displayed version, update the local asset version query strings in index.html, the worker URL in app.js, and the engine import URL in worker.js to prevent mixed cached releases.

## Time zones and reentry

The Jobs header shows the current schedule time zone and UTC offset with an edit button. Auto (Browser) is the default and follows browser time zone changes on page load, focus and visibility changes. Manual selection persists across reloads; legacy configurations without a time zone mode migrate to Auto, preserving all jobs and groups. The editor includes 54 curated cities and fixed UTC offsets, with Apply/Cancel draft behavior. City schedules use IANA time zones and DST; fixed offsets never change. Previously saved manual IANA zones outside the list are retained. Reentrant is enabled by default for existing and new jobs; disable it to flag overlapping executions of that same job, independent of group membership. Mutual exclusion groups still enforce their own one-execution rule, and a violation of both rules is counted for each rule.

## Bulk job exchange

Use Bulk Add for one job per line, with required name, cron expression and explicit dialect (linux, spring or quartz). Optional fields are duration (default zero) and reentrant (default true). New individual jobs default to Spring. No dialect is inferred. Legacy jobs with Auto or invalid/missing dialects retain their expressions and settings but require a manual selection before scheduling or opening the Cron Builder. Positional: `Name | Cron | quartz | 1h | false`. Named: `Name | Cron | dialect=spring | duration=1h30m | reentrant=false`. Named fields can be in any order but cannot be mixed with positional fields on the same line. Empty optional duration and reentry positional fields use defaults; dialect cannot be empty. Dialect, named keys and booleans ignore case. Blank lines and lines starting with # are ignored; cron # tokens are preserved. Names containing a pipe or beginning with # can use JSON double quotes. Duration supports s, m, h, d and combined distinct units up to 365 days. The entire import is rejected on any invalid line or if it exceeds the remaining 50-job limit. The existing cron engine validates every job. An optional final field declares membership in one or more mutual exclusion groups, e.g. `Name | Cron | quartz | 1h | false | [A] [B]` or `Name | Cron | spring | [A] [B]`. It works with named and positional options, must be last, and can follow omitted options. Trim and deduplicate group names, match case-sensitively, create missing groups and reject ambiguous existing names. Escape literal brackets, pipes and backslashes with a backslash. Preview validates both the 50-job and 50-group limits before adding anything; creation and membership updates are committed together. Export includes group memberships in the same syntax; empty groups are not represented, and colors, enabled state and display settings are not preserved. Unnamed groups receive unique language-independent fallback names for matching and export, while ambiguous referenced group names must be renamed before export. Unnamed existing jobs use their displayed fallback name on export.

## Dialog layout

All eight dialogs share a non-scrolling title bar with a Close icon, an independently scrollable body and a non-scrolling footer. Opening a dialog focuses its non-editable heading, never the first input, so mobile keyboards do not open automatically. Closing without Apply preserves draft cancellation behavior. The shared modal controller locks the document at its current scroll position and restores it when the last dialog closes. Scroll gestures inside the body and nested overflow regions remain available; boundary gestures cannot scroll the parent page. Cron Builder dialect tabs are ordered Spring, Quartz, Linux.

## Date and time display

All displayed calendar dates use English month abbreviations in both languages. Detail timestamps use DD-MMM-YYYY HH:mm:ss. Range labels and axis ticks select from DDMMMYYYY, DDMMMYY and DDMMM according to available text width; full timestamps are used in range labels when they fit. Short ranges retain seconds. Range separators (including cross-year captions) use a right arrow. The native datetime-local input retains its browser-defined presentation and ISO value. All formatting uses the selected schedule time zone.
