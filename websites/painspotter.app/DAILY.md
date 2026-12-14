# Public GitHub report

## Storage approval, 13 December 2026

> May I extend the existing `public-github` Durable Object for this rollout? Your storage rule requires approval. The `settings` record would embed up to 100 explicit public repos or overrides, 10 organizations with page cursors, exclusions, priorities, schedule overrides, bounded batch progress and daily usage. Example only — `acme`, page 2, `acme/docs` paused, `acme/app` high priority, weekdays at 09:00 UTC, 60 AI inputs/day. Large orgs rotate through pages without a permanent inventory. To group across batches, a private `candidates` record would keep up to 60 public IDs, dates, topic codes and short-lived numeric embeddings for up to 24 hours. No text, usernames or keys. Same public KV report and single alarm. A view uses one settings read, a save up to two reads and two writes, and each scheduled batch up to five reads and four writes including publication. At 1 or 100 repos, cap at 96 batches a day, 1–300 AI inputs/day and one read per public view. Optional GitHub App credentials would use Worker secrets only. No configuration or credentials will be created.

> Approve the bounded settings and 24-hour AI cache

Earlier approvals on 13 December 2026 were “Yes, one shared public report managed by operators” and “Approve the public report and first run”. The operator must explicitly select sources and a daily limit. Recurring scans also require a schedule. No deployment creates settings, schedules a scan or runs a bootstrap.

## Operator controls

Open `/daily/settings/` and use a Google account with Riposter operator access. The Worker verifies the Firebase bearer token with the Sneat Go Riposter session endpoint on each GET and PUT to `/api/daily/settings`. The browser retains the session only in memory. The token never goes to GitHub or storage.

- A first GET returns an empty disabled plan and writes nothing. A PUT supplies the current revision, repositories and organizations, default UTC days (0 for Sunday through 6 for Saturday), a 24-hour time, a daily AI input limit and an enabled flag. Paused plans may be incomplete. Each source has a name, pause state, priority, and optional days and time. A stale revision yields HTTP 409.
- A pause needs just the revision and the enabled flag set to false. It cancels the alarm and invalidates outstanding work without contacting GitHub. All edits clear cached vectors. Previous publications remain until replaced or expired.
- A direct repository wins over its organization, including when paused. Remove the direct entry to restore organization coverage. Direct entries keep their own schedule when an organization is paused.
- Up to five new sources are checked immediately. Larger imports defer verification to the scanner to protect GitHub quota. Public repositories with issues enabled are eligible. Organization discovery requests public repositories in creation order, one page of 100 at a time. It keeps a page number and offset and rechecks the list on subsequent passes. GitHub changes during a pass can shift page boundaries. A later pass picks up newly eligible sources.
- A schedule starts a pass. Four repositories can be attempted every 15 minutes. A batch checks at most one organization page. Priority advances work by up to two time slots, while age prevents starvation. Pending work may continue after midnight. A missed or unavailable source can be checked again on a later pass. A batch can still publish from its successful sources.
- The daily limit counts short excerpts sent for embedding. The coordinator spreads the remaining budget across outstanding batches, reserves before provider calls and releases unused capacity on finalization. A cancelled or interrupted batch can retain its reservation for that UTC day. When exhausted, outstanding work waits until the next UTC day. A single alarm handles both pacing and cache expiry.
- When Scoutios defers admission, scheduled scans retry the affected source at the next allowed time, respecting the collector's retry delay. Organization scans resume at the first deferred repository. Completed embeddings can still contribute to the report. An embedding request rejected at admission releases those unused inputs.

## Scan now and progress

Save at least one active source and a daily AI limit. Choose **Save while off** to leave scheduling disabled. **Scan now** publishes one batch to the shared public report, even when scheduling is off. It checks up to four repositories by priority, including at most one organization page. Paused sources and individual overrides still apply. The run leaves the operator's schedule unchanged. It can delay the next batch to respect the shared 15-minute interval or daily limits. With scheduling off it leaves no alarm or candidate cache.

The same operator check protects both methods of `/api/daily/scan`. POST accepts only the saved revision. One manual batch reuses the same accounting and records as a scheduled batch. GET joins the active batch without starting one and returns 204 while idle. The settings page checks a known scheduled start once and can reconnect on request. Streams contain transient progress followed by the validated report on successful publication. Closing the page disconnects the observer. It does not cancel the batch. Neither live events nor browser tokens are stored. No automatic POST retries are made. Provider failures or concurrent edits can leave the previous report visible. Cloudflare KV may take a short time to reflect a publication outside the inline preview.

## Optional discovery authorization

With no secrets, all GitHub requests are anonymous. The Worker supports three optional server-only bindings, `GITHUB_APP_ID` (client ID or numeric app ID), `GITHUB_INSTALLATION_ID` and `GITHUB_PRIVATE_KEY` (PKCS#8 PEM). It requests a short-lived installation token restricted to read-only metadata and rejects broader permissions. It never uses installation credentials to read issue or comment content. Metadata authorization can raise the discovery allowance. Public issue reads remain subject to GitHub's shared anonymous quota. There is no provisioned app, private access, or key entry on the page.

## Scoutios collection

Scheduled and manual report scans use the shared Scoutios collector for anonymous issue and comment samples. Scoutios rounds the upstream cutoff down to the minute to share equivalent samples. PainSpotter verifies both pages and applies the exact seven-day window by creation time. It selects at most one excerpt per thread before requesting embeddings. A failed sample cannot contribute to recognition for that repository.

The browser evidence preview reads directly from GitHub, and operator metadata discovery uses separate requests from PainSpotter. The evidence preview can suggest one possible WorthyThoughts quote from the public issue or comment text it has already loaded. Matching runs in the browser, and opening the WorthyThoughts topics page sends no quote.

The browser and Worker use the library snapshot in `public/scoutios/`, pinned to Scoutios commit `d30086f6486253269371f586e79aa53224eb5eab`. Update the JavaScript files, their declarations and `SHA256SUMS` together from the Scoutios release. `pnpm check` verifies the checksums in the built assets.

Deploy `scoutios-collector` in the same Cloudflare account before landing a PainSpotter change requiring the service binding. Changes under this site deploy automatically from `main`.

## AI and publication

The scanner samples up to 50 issues and 50 comments per repository. It skips pull requests, bot accounts and out-of-window entries. A new comment on an older issue can qualify. It takes one matching excerpt per issue, alternating repositories. The English filters can miss relevant reports.

The Scoutios collector uses Workers AI to embed eligible excerpts in groups of up to 20 using BGE small English 1.5. The private candidate cache in PainSpotter combines batches for up to 60 issues and expires at midnight UTC. Every pair of reports in a group must reach 0.78 cosine similarity and share a topic from a fixed vocabulary. Group labels describe topics. They cannot establish a common cause.

Cloudflare KV `painspotter-public/daily:github:v1` holds the generation date and up to 12 topic groups with up to 60 compact source references and creation dates. Each group links at most ten issues for the review tool. Counts come from those links. Publication validates every reference against scanned sources. The public endpoint reads only the snapshot, which expires after seven days. It filters expired references independently and never exposes private cache fields.
