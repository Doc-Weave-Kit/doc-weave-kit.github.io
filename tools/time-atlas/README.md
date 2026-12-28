# TimeAtlas offline releases
TimeAtlas runs locally with IANA time zones provided by the browser. After the first successful online visit, its service worker caches the complete app shell and city illustrations. It handles only TimeAtlas navigations and its explicitly listed static resources; shared links retain their URL and standalone mode. It does not cache other organization pages. Browser storage eviction, private browsing, and platform restrictions may remove or prevent offline data; settings export is a separate backup.

## Release procedure
- Change the release identifier in index.html (time-atlas-version) and sw.js (VERSION).
- Bump query versions for changed resources in index.html and mirror exact URLs in sw.js ASSETS. Include all manifest icons and shared assets; no third-party requests.
- Publish HTML, assets, and worker in the same commit. The worker verifies the HTML release marker and downloads all assets before installation succeeds. Never reuse a release identifier for changed resources.
- An existing version stays active during downloads. A waiting worker can be applied from the update notice or Settings. A failed installation deletes only the incomplete new cache. Existing controlled tabs reload when the new worker activates.
- Test online first installation, airplane-mode reopen and refresh (both normal and shared standalone URL), update waiting/apply, failed asset download, and settings export/import in real Safari and Chromium.

## Settings backups
JSON schema version 2, local only. Version 1 backups migrate to a single Default group. Version 2 includes all named groups and their independent settings, notes, contacts, work schedules and visual preferences. Includes home city, ordered other cities, ruler step, clock format, DST, relative offset, compact cards and collapsed ruler. Does not include the selected instant or the organization-wide theme and language. Invalid versions, city IDs, duplicates, or malformed values are rejected before confirmation. Import replaces only TimeAtlas preferences after validation and successful local storage write.

## City groups and work schedules
Groups retain independent city order and settings. New groups start with the home city; duplicate copies the current configuration. Work status is opt-in. Default workdays are Monday–Friday, 09:00–17:00, contact hours 07:00–22:00. An earlier end denotes an overnight interval; overnight work belongs to the local calendar day on which the shift starts. Extra days off are local dates. Contacts and notes are stored locally.
