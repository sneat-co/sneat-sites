# sneat.family — long-term SEO strategy

**Status:** Draft, phase 1 started 2026-12-13
**Owner:** founder · **Site:** `websites/sneat.family` (Astro → Cloudflare)
**Related:** `sneat-specs/spec/decisions/0004-sneat-family-domain-and-positioning.md`

> **Parent strategy:** [Ecosystem SEO strategy](https://github.com/sneat-co/backstage/blob/main/spec/ideas/ecosystem-seo.md). Its section 10 lists every product SEO strategy and the precedence rules. Cross-site rules come from the parent and win over this document: links between our sites and owner pages, AI-crawler access and llms.txt, structured data naming Sneat Co. as creator and publisher, with no founder name, link or Person markup (founder ruling 2026-12-14), tools (free tools plus DataForSEO; no SEO subscription) and the Monday weekly review. This document owns sneat.family's keywords, pages and content (family-framed searches). The parent adopts this document's family-frame owner rule (section 2, "Domain ownership"). Founder ruling 2026-12-14: "sneat.app should have SEO on landings". That amends ADR 0004: sneat.app's landing pages now carry SEO for the Sneat app as a whole, while family-framed searches stay with sneat.family (parent Open Question 14 has the proposed split). Reconciled 2026-12-14.

## 1. The bet

sneat.family is the family operating system: calendar and children's
activities, shared contacts, money (household budget, and who owes whom), and
household admin (assets, documents, renewals). SEO is built as **pillars**, one
per family job, each with its own hub page, all linking into the connected
family space. Positioning stays as decision 0004 sets it: a connected family
system, not a calendar utility or a budgeting tool.

| Pillar | Product today | SEO phase |
|---|---|---|
| Calendar & kids' activities | live (`now`) | **1: entry point** |
| Shared family contacts | live (`now`) | 2 |
| Family money: budget, bills, who owes whom | Budgetus + Debtus, treated as ready (founder 2026-12-13); a page describes a feature only once it is live in the product (parent rule 8), so check live before each page ships | **1: pages built** |
| Household admin: assets and renewals | Assetus, treated as ready (founder 2026-12-13; same live check, parent rule 8); documents `soon` | **1: page built** |

**Why calendar goes first.** General "family calendar app" searches belong to
listicles (ClickUp, Care.com, Mommy Poppins) and big brands (Cozi, Skylight,
TimeTree, FamCal); a new domain will not outrank them for years. What none of
them answer well is the **weekly routine of children's activities**: swimming
on Tuesdays, football on Monday and Thursday, piano on Saturday. One lesson gets
cancelled, one starts later for a match, and the rest of the term stays as it
was. Sneat's calendar was built around exactly that: a recurring activity has
slots on chosen weekdays, one occurrence can have its time changed or be
cancelled and the change undone, the whole series can be edited, and each
activity belongs to a family member. So search enters through **recurring kids'
activities**, a long-tail parent problem we answer better than anyone, and
widens pillar by pillar as each capability is live.

The calendar is the first **search entry point**, not the brand story: search
pages lead with the calendar problem, then show how it connects to children,
contacts and the rest.

## 2. Keyword research

### Method and limits (read before trusting any tier)

- No keyword-volume tool was used for this draft. DataForSEO was approved by
  the founder on 2026-12-13 for volumes and ranks (ecosystem plan task 14);
  until its account exists, volumes are estimates, and the tiers are re-checked
  with it. Tiers below come from SERP inspection (who ranks, what intent the
  page answers) and a third-party hint (an estimate, source: Exploding Topics,
  ~2.9K/month for "family shared calendar", trending up).
- The search tool returned **US** results; the site writes en-GB and prices in
  EUR. UK, Ireland and EU English SERPs must be checked separately.
- **Every volume is an estimate to validate** in Google Search Console (after
  verification) and Google Keyword Planner. Re-tier after 8 weeks of GSC data.

Difficulty: **H** = listicles/big brands own page one; **M** = mixed, some
forum/app-store results; **L** = thin or off-target results (a real opening).

### Cluster A: recurring kids' activities (primary, phase 1)

| Keyword | Intent | Est. volume | Difficulty | Target page |
|---|---|---|---|---|
| kids activity schedule app | find a tool | mid | M | `/recurring-kids-activities/` |
| calendar for kids activities | find a tool | mid | M | `/recurring-kids-activities/` |
| app to track kids after-school activities | find a tool | low | L–M | `/recurring-kids-activities/` |
| weekly schedule for kids classes / weekly kids timetable | plan | mid | M | `/recurring-kids-activities/` |
| recurring events calendar app family | find a tool | low | L | `/calendar/` |
| cancel one occurrence of a recurring event (family calendar) | how-to | low | L | guide (phase 2) |
| how to organise kids' extracurricular activities | how-to | mid | M | guide (phase 2) |
| kids club and lessons organiser | find a tool | low | L | `/recurring-kids-activities/` |
| who's doing pick-up app / school run rota | find a tool | low | L–M | guide (phase 2) |

Why it is winnable: the "recurring + kids' classes" query today returns
tutoring and booking platforms (Preply, Outschool, TakeLessons) that answer the
*teacher's* problem. The *parent's* version of the same query has no good page.

### Cluster B: family calendar (secondary, compounding)

| Keyword | Intent | Est. volume | Difficulty | Target page |
|---|---|---|---|---|
| family calendar app | find a tool | high | H | `/calendar/` |
| shared family calendar | find a tool | high | H | `/calendar/` |
| best family calendar app | compare | high | H | none now (listicle-owned) |
| family organiser app (UK spelling) | find a tool | mid | M | homepage |
| family planner app | find a tool | mid | M | homepage |
| co-parenting calendar / two-household calendar | find a tool | mid | M | `/families/parents/` + guide (phase 2) |
| family calendar for grandparents | find a tool | low | L | `/families/elderly-parents/` |
| Cozi alternative / TimeTree alternative | switch | low–mid | M | factual comparison (phase 3, see §6) |

### Cluster C: shared family contacts (phase 2, live today)

| Keyword | Intent | Est. volume | Difficulty | Target page |
|---|---|---|---|---|
| shared family address book / family contacts app | find a tool | low–mid | L–M | `/contacts/` (phase 2) |
| emergency contacts list for family / babysitter | plan | mid | M | guide + `/contacts/` |
| keep track of kids' friends' parents / coaches contacts | how-to | low | L | guide |
| contacts for elderly parent's carers | plan | low | L | `/families/elderly-parents/` |

### Cluster D: family money, budget, bills and debts (phase 1)

| Keyword | Product status | Plan |
|---|---|---|
| family budget app / shared household budget | Budgetus | `/budget/` (built) |
| household bills tracker / monthly bills organiser | Budgetus (bills, regular monthly commitments) | `/budget/` (built) |
| track money lent to family and friends / who owes whom app / IOU tracker | Debtus | `/debts/` (built) |
| split expenses with family / between parents | Splitus (sneat.money) | family-framed page only; generic terms stay on sneat.money |

### Cluster E: household admin (phase 1 for assets and renewals)

| Keyword | Product status | Plan |
|---|---|---|
| household inventory app / home asset tracker / family asset tracker | Assetus | `/assets/` (built) |
| car tax and insurance renewal / passport expiry tracker | Assetus renewals list | `/assets/` now; spoke guide in phase 2 |
| family document organiser | `soon` | page when documents ship |

No pages for features that are not live: thin "coming soon" pages rank badly
and contradict the honesty rule in `capabilities.ts`.

### Domain ownership (avoid competing with ourselves)

| Domain | Owns |
|---|---|
| sneat.family | every **family-framed** term: family calendar, kids' activities, family contacts, family budget, family debts, household admin |
| assetus.app | **general** asset terms (inventory for anyone, any space type); sneat.family takes the family-framed ones |
| calendarius.app | **general** calendar terms for life and work (recurring events calendar, personal/work scheduling). Calendarius is not family-specific, so it does not compete; family pages link to it as the engine, and it links to sneat.family for families |
| sneat.money | **generic** money terms (Debtus, Splitus, ReQuoter): debts, splitting bills, quotes. Family-framed money terms belong to sneat.family |
| sneat.app | landing pages: searches for the Sneat app as a whole; app routes stay noindex (founder 2026-12-14, amending decision 0004; split confirmed by the founder on 2026-12-14, parent's Open Question 14) |

Rule of thumb: if the query contains "family", "kids", "parents", "household"
or a family role, it belongs to sneat.family; the same task without a family
frame belongs to the product's own domain.

This rule is adopted by the parent
([section 3](https://github.com/sneat-co/backstage/blob/main/spec/ideas/ecosystem-seo.md)
and section 10) for the whole Sneat apps cluster.

## 3. Site architecture

Hub-and-spoke, few pages, each owning one intent (pages were folded on
2026-12-10; keep the count low).

URLs do not repeat the domain's word: `/calendar/`, not `/family-calendar/`
(the `/family-*/` paths of 2026-12-13 301 to the short ones). "family" is
already in the hostname, which search engines read; the page title and H1
carry the full phrase.

```
/                                   brand + "family organiser" terms
├── /calendar/                      HUB: family calendar app, shared family calendar
│   ├── /recurring-kids-activities/ SPOKE: kids' classes, weekly timetable (phase 1)
│   ├── /families/parents/          SPOKE: two homes, co-parenting (exists)
│   └── /families/elderly-parents/  SPOKE: grandparents (exists)
├── /families/children-and-activities/  people view of a child's activities (exists; links to the spoke)
├── /contacts/                      HUB, phase 2: shared family address book, emergency contacts
├── /assets/                        HUB: home inventory, cars, documents, renewals (built)
├── /budget/                        HUB: household bills, monthly commitments (built)
│   └── /debts/                     SPOKE: who owes whom (built)
└── /guides/…                       phase 2: how-to articles feeding the spokes
```

Every spoke links up to the hub; the hub links to every spoke; the homepage
and footer link to the hub.

## 4. Roadmap

### Phase 1: foundation and entry pages (now, December 2026)

1. `/calendar/` hub and `/recurring-kids-activities/` spoke, with
   keyword-bearing titles, FAQPage + BreadcrumbList JSON-LD, and links from the
   footer, homepage, features and children pages. **Done in this change.**
2. `llms.txt` lists both pages. **Done in this change.**
   Structured data names Sneat Co. as creator and publisher, with no founder name, link or
   Person markup (founder ruling 2026-12-14, parent section 10).
3. Google Search Console: sneat.family added by the founder (confirmed
   2026-12-13). Make sure the submitted sitemap is `sitemap-index.xml` (not
   `/sitemap.xml`, which is a 404). Bing Webmaster Tools: still to add (it can
   import the site from Search Console).
4. Homepage `<title>` now carries search terms: `Family calendar, budget,
   bills and assets in one connected place | sneat.family` (no "organiser":
   ADR 0004 rejects that framing); the brand line stays the
   on-page headline and OG title. **Done.**
5. `/assets/`, `/budget/`, `/debts/` hubs (founder
   2026-12-13: treat Assetus, Budgetus and Debtus as ready for landing
   materials). **Done in this change.**

### Phase 2: guides that earn links (January to March 2027)

One article a fortnight, each answering one parent problem, with a real worked
example and a link to its spoke. Starting set:

- How to keep track of kids' after-school activities (without a spreadsheet)
- What to do when one lesson is cancelled: managing a weekly timetable
- A weekly school-run and pick-up rota that two parents can share
- Free printable weekly activity planner (PDF + "do it in Sneat" CTA): the most
  linkable asset in this niche
- Two homes, one calendar: co-parenting schedules that work

### Phase 3: widen (from April 2027)

- Cluster C (contacts) hub `/contacts/` in phase 2, since contacts are live.
- Spokes under assets (car renewals, passport expiry) and budget (cost of kids' activities) as guides show demand in GSC.
- Factual comparison pages ("Sneat and Cozi: which suits recurring activities")
  if decision 0004 allows them; no attacking competitors.
- Localisation: the language switcher exists; the first non-English locale
  should be chosen from GSC impressions by country.

### Off-page (ongoing)

Listing, account creation and outreach are done by the founder, not by agents
(parent rules). Agents prepare the material only.

- Product directories: AlternativeTo, Product Hunt, G2/Capterra (family
  category), app-store listings linking back to sneat.family.
- Parent communities and club newsletters: offer the printable planner.
- Sports clubs via Sneat Club (sneat.club): every club that invites parents to
  RSVP is a natural link and referral source.

## 5. Measurement

| Metric | Source | Phase 1 target (by end of March 2027) |
|---|---|---|
| Indexed pages | GSC | all sitemap pages indexed |
| Impressions for cluster A terms | GSC | growing month on month; first page-one long-tail term |
| Clicks to sign-up (`*_create_account` events) from SEO landings | GA4 | tracked per landing |
| Referring domains | GSC links / Ahrefs free | 10+ |

Review this document quarterly as an extra check; re-tier keywords from real
GSC data. The Monday ecosystem weekly review (backstage `seo/weekly-review.md`,
notes in `seo/reviews/`) covers sneat.family too.

## 6. Product gaps search exposes

Parents searching this niche expect these; each is a ranking and conversion gap:

- **Import / subscribe to calendar feeds** (club and school ICS feeds, Google
  Calendar sync). Not supported today; the pages make no such claim.
- **Term dates and holiday skips** for a weekly class. Not verified in the UI;
  not claimed.
- **Series end date** (a 10-week course). Not verified; not claimed.
- **Move one occurrence to another day** (a lesson swapped from Tuesday to
  Thursday this week only). Today one occurrence can only have its time changed
  or be cancelled; moving the day means editing the whole series.
- **Fortnightly repeats** and **series edits from a given date**. Not supported.

## 7. Claims verified against the UI (2026-12-13)

Grep these labels in `sneat-co/calendarius/frontend/libs/extensions/calendarius/ui/src/lib/components`
before writing new calendar copy:

| Claim | UI evidence |
|---|---|
| Weekly on any weekdays, monthly, yearly | `happening-slot-form.component.ts` `repeatsOptions` |
| Cancel one occurrence, undo it | `slot-context-menu.component.html` "Cancel 1 on", "Revoke cancellation"; shown as "canceled" in `day-slot-item` |
| Change one occurrence's time, undo it | "Adjust time for", "Cancel time adjustment" |
| Change the whole series' day or time | "Edit series" / "Change date or time" |
| Assign to a family member, filter by person | "Assign to member"; `calendar-filter/contacts-filter` |
| Invitation replies the family can see | `src/data/capabilities.ts` `rsvp` (founder-confirmed 2026-12-10) |

## 8. Decisions needed

1. Bing Webmaster Tools: import the site from Search Console (founder access needed).

Decided: decision 0004 was amended on 2026-12-13 (sneat-co/sneat-specs#54):
the calendar is the search entry point and the brand narrative is unchanged.
