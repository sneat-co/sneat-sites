# ToGethered public site — design QA

## Source visual truth

- Product brief: people are the hero; the app quietly enables the moment.
- Canonical marketing assets: “Making it effortless to get together.” and “Less coordination. More together.”
- Art-direction reference: the five selected, credited Pexels photographs in `public/assets/photos/`.
- Ecosystem reference: Eventius, RSVP.express, GameBoard.live and Sneat landing conventions reviewed before implementation.

The brief explicitly permits a unique visual system, so this QA checks fidelity to the people-first art direction and product positioning rather than pixel parity with an existing mock.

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

## Final result

Passed — no open P0, P1 or P2 design issues.
