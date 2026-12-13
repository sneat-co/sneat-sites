# Public daily GitHub report

Storage and first run approval, 13 December 2026

> May I launch a public daily PainSpotter report? Your storage rule requires approval of the layout. I propose one Cloudflare KV record, `painspotter-public/daily:github:v1`, separate from personal Riposter watches. At 08:35 UTC, scan public issues and comments in `cli/cli`, `microsoft/vscode` and `docker/compose`. Use Cloudflare Workers AI embeddings on short public excerpts to group similar reports. Publish only source links, dates, counts and topic labels, e.g. “Account switching · 3 issues · cli/cli#12459”. Keep up to 60 references from the last 7 days and 12 groups, all embedded. No raw text, author names, vectors, credentials or new indexes. A run uses one read and one write at either scale, a report view at most one read (100,000 uncached views = 100,000 reads). Cap AI at a few small batches per run using the existing plan, no upgrades. Allow a first run for verification?

> Approve the public report and first run

The Worker samples one page each of the 50 newest issues and comments per repository without credentials. It excludes pull requests, bot accounts, template text and old reports, then selects the most recent matching excerpt per issue, alternating repositories up to 60 issues. The English-language filters are deliberately conservative. A comment on an older issue can qualify using its own creation date.

Cloudflare Workers AI embeds eligible excerpts in up to three batches of 20 using BGE small English 1.5. Every pair in a group must reach 0.78 cosine similarity and share a topic from a fixed vocabulary. This pilot threshold favours precision and can miss related reports. Labels describe topics, not a confirmed common cause. Groups have at most ten references so they can be opened in the existing review tool. Repeated signals rank first, with at most one isolated lead per remaining topic.

KV holds the generation date and groups of topic labels with compact source references and creation dates. Counts are derived. The record expires after seven days, and serving filters expired references independently. Failed source or embedding requests leave the preceding snapshot intact. A successful empty scan produces an empty report. The API only reads the snapshot. There is no public refresh route.

The one-time operator script uses the same refresh function with Cloudflare REST adapters and the deployer's account ID and API token from the environment. It skips an existing snapshot. Never pass Cloudflare credentials to GitHub or include provider response bodies in logs.
