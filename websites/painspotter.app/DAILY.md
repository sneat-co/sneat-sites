# Public GitHub report

## Storage approval, 13 December 2026

> May I add one operator-only settings record for PainSpotter’s existing public report? Your storage rule requires approval, and this would use PainSpotter’s Cloudflare backend for settings writes instead of a new Sneat Go write endpoint. Sneat Go would verify Riposter operator access. The Cloudflare Durable Object `public-github` would hold one `settings` record and one wake-up time. Example only — `owner/repo`, Mon–Fri at 09:10 UTC, paused, revision, last run and status. Up to 3 public repos, matching the existing scan budget. A settings view reads one record. Saving reads and writes it once and sets or clears the wake-up. A run uses up to 3 settings reads and 2 writes plus the existing single report read/write. Public views still use one report read each, even at 100k views. No polling, history, text or credentials stored. Production starts empty and off. Is that the scope you want?

> Yes, one shared public report managed by operators

This supersedes the initial fixed schedule and example repositories. The original approval for the public snapshot and first run on 13 December 2026 was “Approve the public report and first run”. There is no bootstrap command or preset in the current version.

## Operator controls

Open `/daily/settings/` and sign in with a Google account that has Riposter operator access. Each read and write goes through the same-origin `/api/daily/settings` Worker endpoint. The Worker verifies the Firebase bearer token and operator role through the Sneat Go Riposter session endpoint. It forwards only the validated settings to the Durable Object. The sign-in session lasts for the current page. No browser token is used for GitHub or stored with the settings.

- GET returns an empty disabled plan until the first save. It never writes a record or schedules a run.
- PUT accepts a revision, up to three public repositories, days (0 for Sunday through 6 for Saturday), a UTC time in 24-hour HH:MM format and a boolean enabled flag. GitHub must confirm public visibility and issue support. Incomplete plans can be saved with harvesting off.
- PUT with just the current revision and enabled set to false pauses without calling GitHub. Removing all repositories also requires harvesting to be off. A stale revision yields HTTP 409.
- The next occurrence is calculated from the selected days and time. One Durable Object alarm wakes the scanner, which claims at most one run per UTC date and schedules the following occurrence before fetching data. An edit or pause during a scan invalidates the pending publication. A failed scan leaves the previous report intact. A pause does not retract already published results.

## Public report

The scanner takes one page each of up to 50 issues and comments per selected repository without credentials. It rejects redirects, excludes pull requests, bot accounts and old reports, and chooses the most recent matching excerpt per issue, alternating across repositories up to 60 issues. The conservative English filters can miss relevant reports. A new comment on an older issue can qualify using its own creation date.

Cloudflare Workers AI embeds eligible excerpts in up to three batches of 20 using BGE small English 1.5. Every pair in a group must reach 0.78 cosine similarity and share a topic from a fixed vocabulary. Labels describe topics and cannot establish a common cause. Groups have at most ten references so they can be opened in the existing review tool. Repeated signals rank first, with at most one isolated lead per remaining topic.

Cloudflare KV `painspotter-public/daily:github:v1` holds the generation date and up to 12 groups of topic labels with compact source references and creation dates. Counts are derived. Publication validates every reference against the repositories used for that scan. The snapshot expires after seven days. The read-only `/api/daily` endpoint reads only the snapshot and independently filters expired references. A successful empty scan produces an empty report. The API exposes no public refresh route.
