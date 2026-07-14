# ToGethered public site — design QA

## Source visual truth

- Product brief: people are the hero; the app quietly enables the moment.
- Canonical marketing assets: “Making it effortless to get together.” and “Less coordination. More together.”
- Art-direction reference: the five selected, credited Pexels photographs in `public/assets/photos/`.
- Ecosystem reference: Eventius, RSVP.express, GameBoard.live and Sneat landing conventions reviewed before implementation.

The brief explicitly permits a unique visual system, so this QA checks fidelity to the people-first art direction and product positioning rather than pixel parity with an existing mock.

Responsive defect source: `/tmp/codex-remote-attachments/019f623a-33f0-73d0-b403-b8aaf093ac47/2D053807-E8F7-40AF-8F14-5235D0AE4541/1-Pasted-Image-1.jpg`.

## Review rounds

### Round 1 — implementation review

- Desktop: 1280 × 720
- Mobile: 390 × 844
- Reviewed: homepage hero, activity selector, alternate activity imagery, How it works, Moments, and mobile navigation.
- Interaction checks: activity content/image/link changes together; mobile menu exposes navigation and reports expanded state.
- Technical checks: no horizontal overflow at either viewport; no browser console errors; images load with intrinsic dimensions.

Fixes applied:

- Kept active activity controls on an accessible ink surface while retaining per-activity accent borders.
- Repositioned inner-page hero photography to keep people within the initial crop.
- Optimised all five stock images for fast delivery without stretching or invented UI.

### Round 2 — activity-card overflow correction

- Source viewport: 1280 × 708, activities grid scrolled into view.
- Browser-rendered implementation: `/private/tmp/togethered-qa/activity-cards-1280-fixed.png`.
- Combined source-versus-implementation comparison: `/private/tmp/togethered-qa/activity-cards-source-vs-fixed.png`.
- Primary interaction state: static activity listing; all five activity links remain present.
- Console: no errors or warnings.

Findings and comparison history:

- **P1 — activity titles clipped outside their cards.** The source screenshot showed the global display-heading scale forcing the basketball, watersports and board-games titles beyond their card bounds.
  - Fix: added a card-specific fluid title scale, zero-minimum grid tracks, zero-minimum card/copy widths and emergency wrapping protection.
  - Post-fix evidence: at 1280 px, all three headings remain inside 333 px content boxes and the document has no horizontal overflow.
- **P2 — the tight three-column range produced cramped word breaks.** The first fix technically contained headings at 921 px but made long activity names visually dense.
  - Fix: changed the activity grid to two columns at 1080 px, retaining three columns above that and one column at 640 px.
  - Post-fix evidence: 921 px renders two balanced columns with complete words and no clipping.

Responsive verification widths: 1280, 1100, 1081, 1080, 1024, 921, 920, 768, 641, 640 and 390 px. Every width passed document, card and heading overflow checks.

Required fidelity surfaces:

- **Fonts and typography:** Manrope, weight and hierarchy remain unchanged; only activity-card heading size and wrapping were scoped for legibility.
- **Spacing and layout rhythm:** card padding, image height, radii and gaps remain unchanged; responsive columns now transition 3 → 2 → 1 without track expansion.
- **Colours and visual tokens:** unchanged from the approved warm editorial system.
- **Image quality and asset fidelity:** original stock imagery, crops and intrinsic dimensions remain intact.
- **Copy and content:** all activity names, descriptions and calls to action remain unchanged and visible.

Focused comparison was required because the defect concerned title wrapping and card boundaries; the combined comparison confirms the correction without altering surrounding art direction.

## Final result

final result: passed
