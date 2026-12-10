# DESIGN.md — Kinetic Engineering Minimalism (KEM §29)

This document records the visual architecture, typography, color & semantic notation system, homepage composition selection, and motion/accessibility rules for **meaningfulengineering.org**.

---

## 1. Aesthetic Thesis: Kinetic Engineering Minimalism

Meaningful Engineering treats software and system architecture as an exact engineering discipline rather than disposable SaaS marketing. The site is styled as a **living architectural engineering monograph**:

- **Tactile Drafting Surface**: Warm drafting paper (`#F6F4EE`), elevated paper cards (`#FCFBF8`), and recessed blueprint insets (`#EFECE3`) replace sterile white/dark-mode neon gradients.
- **Architectural Precision**: Hairline `1px` rules (`#DDD7CA`), faint architectural coordinate grids (`rgba(28, 30, 33, 0.045)`), numbered technical plates (`PLATE 01`, `PLATE 02`, ...), and orthographic/axonometric SVG engineering assemblies.
- **Kinetic Proof, Never Decorative Motion**: Motion demonstrates assembly, data flow, verification waves, and semantic fractures. Every diagram remains inspectable when paused or under `prefers-reduced-motion: reduce`.

---

## 2. Homepage Composition Exploration (3 Candidates)

Before implementing `/`, three distinct homepage compositions were evaluated:

### Composition A — *Blueprint Monograph* (CHOSEN)
- **Layout**: Asymmetric 12-column editorial-technical hero above the fold (`5fr` left monograph thesis, principle thesis badge, and direct links to `/manifesto/` and `/case-studies/transaction-feed/`; `7fr` right framed engineering plate housing the 7-stage interactive *Hero Assembly* with Play/Pause, Replay, Step 1–7 scrubbing, Explode/Assemble slider, and Component Inspector), followed by rhythmic alternating monograph plates (Why Now, Intent / Reality / Evidence alignment, live Banking Feed preview, Conceptual Map, Collective Computation, and Open Attribution).
- **Why Chosen**:
  1. Immediately signals both **intellectual seriousness** (editorial serif + warm drafting paper) and **mechanical rigor** (interactive axonometric system diagram right beside the opening claim).
  2. Never reads like a commercial SaaS sales funnel; respects the *"Founded by Sneat Co. Open to everyone"* neutral stewardship posture.
  3. Preserves breathing room and reading hierarchy while placing working, inspectable proof above the fold.

### Composition B — *Split Manifesto Scroll* (Rejected)
- **Layout**: Long-form centered prose columns stacking manifesto statements vertically, deferring interactive diagrams below the second or third viewport.
- **Why Rejected**: Readers judge the site purely as an essay or philosophical blog before encountering concrete systems tooling, structural-vs-semantic verification, or the banking feed demonstration.

### Composition C — *Diagnostic Control Room* (Rejected)
- **Layout**: Dense multi-pane dark telemetry dashboard packing 4 simultaneous live widgets and status matrices into the hero viewport.
- **Why Rejected**: Visually mimics a commercial observability vendor pitch or monitoring dashboard, overwhelming first-time readers and undermining the calm, monograph-like authority required for an open engineering standard.

---

## 3. Color System & Contrast Discipline

| Token | Value | Role |
|---|---|---|
| `--kem-paper` | `#F6F4EE` | Primary warm drafting paper canvas |
| `--kem-card` | `#FCFBF8` | Elevated plate and card surface |
| `--kem-inset` | `#EFECE3` | Recessed blueprint / schematic surface |
| `--kem-ink` | `#1C1E21` | Primary graphite ink (body, headings, primary strokes) |
| `--kem-slate` | `#4A525D` | Secondary body prose, table captions, technical notes |
| `--kem-muted` | `#5B6470` | Hairline labels and plate numbers (>= 4.5:1 AA on `#F6F4EE`) |
| `--kem-rule` | `#D8D2C5` | Crisp `1px` architectural divider lines |
| `--kem-copper` | `#B84A1E` | Signature drafting copper accent (CTAs, active markers, fractures) |
| `--kem-copper-dark` | `#943915` | High-contrast hover and small-text copper variant |

---

## 4. Semantic Visual Notation (Never Color Alone)

Every semantic state across diagrams, badges, and tables pairs **Color + Stroke Geometry + Marker Glyph + Explicit Text Label**:

| Semantic Channel | Color | SVG Stroke / Pattern | Marker / Text Badge |
|---|---|---|---|
| **Verified / Aligned** | Deep Pine (`#1F6B4E`) | Solid `2px` line + crisp diamond node | `[✓ VERIFIED]` |
| **Structural / Mechanical** | Blueprint Steel (`#245A7A`) | Solid `1.6px` line + square orthographic tick | `[□ STRUCTURAL]` |
| **Semantic Break / Drift** | Signal Copper (`#B84A1E`) | Dashed/jagged fracture wave (`6 4`) + X anchor | `[⚠ SEMANTIC BREAK]` |
| **AI-Inferred / Hypothesis** | Ochre Amber (`#8C5A12`) | Dotted stroke (`2 3`) + open circle node | `[◌ AI-INFERRED]` |
| **Private / Airgapped** | Charcoal (`#3B4148`) | Double solid border + 45° diagonal hatch pattern | `[⊘ PRIVATE]` |

---

## 5. Typography Scale

- **Display / Editorial Serif**: `'Newsreader Variable', 'Newsreader', Georgia, 'Times New Roman', serif` — headings (`h1`–`h2`), manifesto principles, pull quotes.
- **Technical Sans**: `'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif` — body copy (`16px`–`17px`, line-height `1.62`), navigation, UI controls, dense comparison tables.
- **Technical Monospace**: `'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace` — URI links, plate indices, invariant identifiers, numerical ledgers (`EUR 500.00`, `1,000 events`), status badges.

---

## 6. Reusable Illustration Engine (`src/lib/kem/`)

All 7 site illustrations share a modular pipeline in `src/lib/kem/` while expressing **7 distinct geometric topologies**:

1. `geometry.ts` — Orthographic-axonometric projection (`30°` isometric basis), depth-sorted prism faces, cubic easing, exploded vector interpolation, leader lines, dimension ticks, and fracture waves.
2. `notation.ts` — Shared SVG `<defs>` patterns (architectural grids, diagonal privacy hatch, arrowheads) and semantic channel style descriptors.
3. `scene.ts` — Responsive SVG wrapper, `IntersectionObserver` offscreen pause controller, `prefers-reduced-motion` watcher, keyboard navigation, and `aria-live` state announcements.
4. **7 Scene Compositions**:
   - `hero-assembly.ts` — 5-component modular axonometric assembly across 7 kinetic stages
   - `banking-feed.ts` — Left-to-right dataflow pipeline with live structural-pass vs semantic-fracture toggle
   - `intent-reality-evidence.ts` — 3 stacked horizontal planes + separated AI-Inferred annex
   - `system-of-semantics.ts` — 6-node federated radial constellation around an explicitly empty `NO CENTRAL DATABASE` core
   - `desire-lifecycle.ts` — 8-station rising stepped viaduct with continuous feedback arc
   - `collective-computation.ts` — Twin hatched private enclosures flanking a shared `sha256` artifact bus
   - `change-propagation.ts` — 5-tier semantic blast-radius cascade (Structural → Business Consequence)

---

## 7. Motion, Accessibility & Brand Discipline

- **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` suppresses CSS transitions and continuous kinetic loops; JS diagrams default to clear static assembled states while preserving full click/keyboard inspection and stage stepping.
- **Offscreen Pause**: An `IntersectionObserver` pauses continuous SVG animation timers whenever a plate scrolls outside the viewport.
- **Keyboard & Screen Reader Parity**: Every control and interactive diagram node supports `Tab`, `Enter`/`Space`, arrow-key step selection where grouped, `aria-pressed` toggles, `aria-label`, and `aria-live="polite"` status updates.
- **Brand & Attribution Discipline**: Zero standalone `"Sneat"` strings anywhere; always use `Sneat Co.`, `Sneat Semantics`, `Sneat Dev`, `Sneat Cockpit`, or `Sneat Workbench`. No independent legal foundation is claimed.
