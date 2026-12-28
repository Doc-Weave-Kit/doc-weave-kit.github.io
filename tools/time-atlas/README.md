# TimeAtlas offline releases
TimeAtlas runs locally with IANA time zones provided by the browser. After the first successful online visit, its service worker caches the complete app shell and city illustrations. It handles only TimeAtlas navigations and its explicitly listed static resources; shared links retain their URL and standalone mode. It does not cache other organization pages. Browser storage eviction, private browsing, and platform restrictions may remove or prevent offline data; settings export is a separate backup.

## Release procedure
- Change the release identifier in index.html (time-atlas-version) and sw.js (VERSION).
- Bump query versions for changed resources in index.html and mirror exact URLs in sw.js ASSETS. Include all manifest icons and shared assets; no third-party requests.
- Publish HTML, assets, and worker in the same commit. The worker verifies the HTML release marker and downloads all assets before installation succeeds. Never reuse a release identifier for changed resources.
- An existing version stays active during downloads. A waiting worker can be applied from the update notice or Settings. A failed installation deletes only the incomplete new cache. Existing controlled tabs reload when the new worker activates.
- Test online first installation, airplane-mode reopen and refresh (both normal and shared standalone URL), update waiting/apply, failed asset download, and settings export/import in real Safari and Chromium.

## Settings backups
JSON schema version 2, local only. Only the current backup schema is supported. Version 2 includes all named groups and their independent settings, notes, contacts, work schedules and visual preferences. Includes home city, ordered other cities, ruler step, clock format, DST, relative offset, compact cards and collapsed ruler. Does not include the selected instant or the organization-wide theme and language. Invalid versions, city IDs, duplicates, or malformed values are rejected before confirmation. Import replaces only TimeAtlas preferences after validation and successful local storage write.

## City groups and work schedules
Groups retain independent city order and settings. New groups start with the home city; duplicate copies the current configuration. Work status is opt-in. Default workdays are Monday–Friday, 09:00–17:00, contact hours 07:00–22:00. An earlier end denotes an overnight interval; overnight work belongs to the local calendar day on which the shift starts. Extra days off are local dates. Contacts and notes are stored locally.

## Meeting search and sharing
Choose a preferred local date and time in the home city, resolving DST ambiguity explicitly. Evaluate the preferred time and alternatives every 15 minutes within six elapsed hours on each side, including across midnight. Work costs 0, contact hours outside work cost 1, rest/day off costs 4 per participant-minute. Each side ranks by total cost, worst participant cost, distance to preferred time, then outside-work minutes. Return up to two alternatives per side. Candidates must start at least 30 minutes after actual current time, rechecked at result rendering and action time. Early/late labels attribute outside-work minutes to the nearer work boundary; days off are reported separately as rest. Shared links contain only city IDs, timezone options, and optional UTC instant/duration. A shared session never persists into the recipient's settings; exit via My groups. ICS events use UTC and escape and fold text. Browser-local shares include their actual IANA timezone.

## Clock changes and motion
Enable Upcoming DST / clock changes in Settings to show IANA UTC-offset changes up to 14 days ahead, based on real time rather than the selected ruler instant. The next transition is searched in six-hour intervals and located to minute resolution; results are cached for an hour per zone. The label is neutral because not every civil offset change is seasonal DST. Enable Animate illustrations for slow cloud movement and subtle star twinkling. Both options are saved independently per group. Motion respects prefers-reduced-motion, and skyline animations pause in background tabs. Sort uses FLIP animation from the existing visual position, with stable layout hit testing and cancellation on rapid gestures. No external APIs.

## Compact controls and reset
Groups are hidden on load and can be shown from the toolbar; City details and Plan meeting have dedicated toolbar buttons. Manage groups lists every group, with independent switch, rename, duplicate and delete actions. Backup and Offline & updates start collapsed when Settings opens. Reset is scoped to the selected items of the active group; deleting other groups is separately confirmed and excluded from Select all. Clock-change alerts and skyline motion default to on, including a one-time opt-in migration of pre-release groups; later explicit settings and imported configurations are preserved. Cloud motion is 16 seconds per leg, and stars twinkle over 3.6–6 seconds.

## Dialog and mobile controls
All modal dialogs have a static autofocus heading and share the same open helper, avoiding automatic input focus and native picker popups. Date, time and datetime-local inputs use constrained intrinsic widths and WebKit editor styles. Toolbar buttons are square; work status appears below the clock on the left. Change Home City is available from the home card's pencil action, not Settings.

## Fixed-time shares
Links carrying an instant open a read-only viewer; the time ruler, city modification actions and configuration tools are unavailable. Meeting links retain their original duration, show local end times, and export exactly that interval. Forwarding preserves the original payload. Group-only links remain interactive in a temporary session. This is a UI integrity feature, not cryptographic authentication of the URL. Compact cards now default to on, including a one-time migration for existing groups; later explicit preferences are preserved.

Meeting options include an SVG schedule for each city. All rows use the same elapsed-time window (six hours before and after the meeting), with local 24-hour tick labels and a vertically aligned meeting outline. Schedule colors use the same work/contact/rest/day-off rules as recommendation scoring, including overnight work and DST.
