import { fractureWavePath, svgEl } from './geometry';
import { KEM_PALETTE, SEMANTIC_STYLES, svgBadge } from './notation';
import {
  announceStatus,
  clearGroup,
  createBaseSvg,
  observeElementVisibility,
  onReducedMotionChange,
  prefersReducedMotion,
} from './scene';
import type { SceneHandle } from './types';

export type BankingMode = 'baseline' | 'proposed';

export interface BankingMetrics {
  mode: BankingMode;
  title: string;
  eventsTotal: number;
  settledEvents: number;
  zeroValueEvents: number;
  clearingFeePerEventEur: number;
  totalEur: number;
  deltaEur: number;
  structuralPassed: boolean;
  semanticPassed: boolean;
  codeGrapherNote: string;
  rehearseVerdict: string;
}

export const BANKING_SCENARIOS: Record<BankingMode, BankingMetrics> = {
  baseline: {
    mode: 'baseline',
    title: 'Current Behavior (Unfiltered Batch Stream)',
    eventsTotal: 1000,
    settledEvents: 800,
    zeroValueEvents: 200,
    clearingFeePerEventEur: 0.5,
    totalEur: 500,
    deltaEur: 0,
    structuralPassed: true,
    semanticPassed: true,
    codeGrapherNote:
      'CodeGrapher links tx-feed-producer/emit.go -> clearing-ledger/aggregate.go (count_all_lifecycle_events) and audit-recon/summary.sql.',
    rehearseVerdict:
      'PASS · 1,000 events emitted · EUR 500.00 clearing allocation matches expected lifecycle reconciliation baseline.',
  },
  proposed: {
    mode: 'proposed',
    title: 'Proposed Optimization (Filter Zero-Value Events)',
    eventsTotal: 800,
    settledEvents: 800,
    zeroValueEvents: 0,
    clearingFeePerEventEur: 0.5,
    totalEur: 400,
    deltaEur: -100,
    structuralPassed: true,
    semanticPassed: false,
    codeGrapherNote:
      'CodeGrapher flags 2 downstream consumers bound to count(events): clearing-ledger/aggregate.go loses 200 EUR 0.50 clearing units.',
    rehearseVerdict:
      'FAIL · Structural schema PASS, but Semantic Guarantee FRACTURED: 800 events -> EUR 400.00 (-EUR 100.00 silent break).',
  },
};

export function mountBankingFeed(container: HTMLElement): SceneHandle {
  const stageEl = container.querySelector<HTMLElement>('[data-kem-stage]');
  const inspectorEl = container.querySelector<HTMLElement>('[data-kem-inspector]');
  const liveEl = container.querySelector<HTMLElement>('[data-kem-live]');
  const baselineBtn = container.querySelector<HTMLButtonElement>('[data-banking-mode="baseline"]');
  const proposedBtn = container.querySelector<HTMLButtonElement>('[data-banking-mode="proposed"]');

  if (!stageEl) return { destroy: () => {} };

  let mode: BankingMode = 'proposed';
  let visible = true;
  let phase = 0;
  let rafId = 0;
  let lastTs = 0;

  const { svg, root } = createBaseSvg(
    740,
    380,
    'Banking transaction feed structural pass versus semantic break diagram',
    'bank'
  );
  stageEl.innerHTML = '';
  stageEl.appendChild(svg);

  function syncButtons() {
    if (baselineBtn) {
      baselineBtn.setAttribute('aria-pressed', String(mode === 'baseline'));
      baselineBtn.classList.toggle('is-active', mode === 'baseline');
    }
    if (proposedBtn) {
      proposedBtn.setAttribute('aria-pressed', String(mode === 'proposed'));
      proposedBtn.classList.toggle('is-active', mode === 'proposed');
      proposedBtn.classList.toggle('is-copper', mode === 'proposed');
    }
  }

  function renderInspector() {
    if (!inspectorEl) return;
    const m = BANKING_SCENARIOS[mode];
    const semClass = m.semanticPassed ? 'kem-badge--verified' : 'kem-badge--break';
    const semText = m.semanticPassed
      ? '✓ SEMANTIC ALIGNED · EUR 500.00'
      : '⚠ SEMANTIC BREAK · -EUR 100.00';

    inspectorEl.innerHTML = `
      <div>
        <div class="kem-inspector-meta">REHEARSE DIFFERENTIAL READOUT · ${m.eventsTotal.toLocaleString('en-US')} EVENTS → EUR ${m.totalEur.toFixed(2)}</div>
        <div class="kem-inspector-title">${m.title}</div>
        <p class="kem-inspector-body">${m.codeGrapherNote}</p>
        <p class="kem-inspector-body" style="margin-top:4px;"><strong>Verdict:</strong> ${m.rehearseVerdict}</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
        <span class="kem-badge kem-badge--verified">✓ STRUCTURAL SCHEMA: VALID</span>
        <span class="kem-badge ${semClass}">${semText}</span>
      </div>
    `;
  }

  function drawBox(
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    lines: string[],
    accentStroke: string,
    fill = KEM_PALETTE.card,
    dashed = false
  ) {
    const g = svgEl('g');
    g.appendChild(
      svgEl('rect', {
        x,
        y,
        width: w,
        height: h,
        rx: 5,
        fill,
      })
    );
    g.appendChild(
      svgEl('rect', {
        x: x + 1,
        y: y + 1,
        width: w - 2,
        height: 24,
        rx: 4,
        fill: KEM_PALETTE.inset,
      })
    );
    g.appendChild(
      svgEl('line', {
        x1: x,
        y1: y + 25,
        x2: x + w,
        y2: y + 25,
        stroke: accentStroke,
        'stroke-width': 1.5,
      })
    );
    g.appendChild(
      svgEl('rect', {
        x,
        y,
        width: w,
        height: h,
        rx: 5,
        fill: 'none',
        stroke: accentStroke,
        'stroke-width': 1.6,
        'stroke-dasharray': dashed ? '5 4' : undefined,
      })
    );
    g.appendChild(
      svgEl(
        'text',
        {
          x: x + 10,
          y: y + 16,
          fill: KEM_PALETTE.ink,
          'font-family': 'var(--font-mono)',
          'font-size': 10.5,
          'font-weight': 700,
        },
        title
      )
    );
    lines.forEach((line, idx) => {
      g.appendChild(
        svgEl(
          'text',
          {
            x: x + 10,
            y: y + 43 + idx * 17,
            fill: idx === lines.length - 1 && dashed ? KEM_PALETTE.copperDark : KEM_PALETTE.slate,
            'font-family': idx === 0 ? 'var(--font-sans)' : 'var(--font-mono)',
            'font-size': 10.5,
            'font-weight': idx === 0 ? 600 : 500,
          },
          line
        )
      );
    });
    root.appendChild(g);
  }

  function drawScene() {
    clearGroup(root);
    const m = BANKING_SCENARIOS[mode];
    const isBroken = mode === 'proposed';

    // Top banner status
    root.appendChild(
      svgEl(
        'text',
        {
          x: 24,
          y: 36,
          fill: KEM_PALETTE.ink,
          'font-family': 'var(--font-mono)',
          'font-size': 11,
          'font-weight': 700,
        },
        isBroken
          ? 'MODE: PROPOSED OPTIMIZATION (FILTER amount_cents == 0)'
          : 'MODE: CURRENT BASELINE (PRESERVE ALL LIFECYCLE EVENTS)'
      )
    );
    root.appendChild(svgBadge(526, 20, 'verified', 'SCHEMA: 200 OK', 120));
    root.appendChild(
      svgBadge(
        526,
        46,
        isBroken ? 'semantic-break' : 'verified',
        isBroken ? 'BREAK: -EUR 100.00' : 'LEDGER: EUR 500.00',
        186
      )
    );

    // 1. Upstream Bank Producer
    drawBox(
      24,
      86,
      154,
      118,
      '01 · PRODUCER',
      ['tx-feed-producer', '800 settled (> €0)', '200 zero-value (€0)', isBroken ? 'Filter drops 200!' : 'All 1,000 emitted'],
      isBroken ? KEM_PALETTE.copper : KEM_PALETTE.structural
    );

    // 2. Wire Schema / OpenFlange Port
    drawBox(
      214,
      86,
      154,
      118,
      '02 · WIRE CONTRACT',
      ['TransactionEvent[]', 'amount_cents >= 0', `Emitted: ${m.eventsTotal}`, 'JSON Schema: PASS'],
      KEM_PALETTE.verified
    );

    // 3. CodeGrapher Dependency Discovery
    drawBox(
      404,
      86,
      146,
      118,
      '03 · CODEGRAPHER',
      ['Call + SQL edges', '2 consumers bound', 'to event count()', isBroken ? '⚠ Hidden coupling' : '✓ Trace verified'],
      KEM_PALETTE.structural
    );

    // 4. Clearing Ledger Consumer
    drawBox(
      574,
      86,
      142,
      118,
      '04 · FEE & REPORTING',
      [
        'Sum: €51,000 (same)',
        `${m.eventsTotal} × €0.50/event`,
        `Fee: EUR ${m.totalEur.toFixed(2)}`,
        isBroken ? 'Delta: -EUR 100.00' : 'Delta: EUR 0.00',
      ],
      isBroken ? KEM_PALETTE.copper : KEM_PALETTE.verified,
      isBroken ? 'rgba(184, 74, 30, 0.06)' : KEM_PALETTE.card,
      isBroken
    );

    // Flow connectors between stations
    const arrows = [
      { x1: 178, x2: 214, y: 144, ch: isBroken ? ('semantic-break' as const) : ('flow' as const) },
      { x1: 368, x2: 404, y: 144, ch: 'structural' as const },
      { x1: 550, x2: 574, y: 144, ch: isBroken ? ('semantic-break' as const) : ('verified' as const) },
    ];
    for (const ar of arrows) {
      const st = SEMANTIC_STYLES[ar.ch];
      root.appendChild(
        svgEl('line', {
          x1: ar.x1,
          y1: ar.y,
          x2: ar.x2,
          y2: ar.y,
          stroke: st.stroke,
          'stroke-width': st.strokeWidth,
          'stroke-dasharray': st.dashArray,
          'marker-end': st.markerEnd,
        })
      );
    }

    // Animated event packets confined strictly to connector gaps (disabled in reduced motion)
    if (!prefersReducedMotion()) {
      const p = phase;
      const gapSpans = [
        { x1: 180, x2: 208 },
        { x1: 370, x2: 398 },
        { x1: 552, x2: 568 },
      ];
      for (const span of gapSpans) {
        const packetX = span.x1 + p * (span.x2 - span.x1);
        root.appendChild(
          svgEl('circle', {
            cx: packetX.toFixed(1),
            cy: 144,
            r: 3.8,
            fill: isBroken ? KEM_PALETTE.copper : KEM_PALETTE.verified,
            stroke: KEM_PALETTE.card,
            'stroke-width': 1.2,
          })
        );
      }
    }

    // 5. Lower Split Proof Plate: Structural Check vs Guarantee / Expectation Fracture
    root.appendChild(
      svgEl('rect', {
        x: 24,
        y: 230,
        width: 336,
        height: 122,
        rx: 5,
        fill: KEM_PALETTE.inset,
        stroke: KEM_PALETTE.verified,
        'stroke-width': 1.5,
      })
    );
    root.appendChild(svgBadge(36, 242, 'verified', 'STRUCTURAL CHECK: GREEN', 184));
    root.appendChild(
      svgEl(
        'text',
        { x: 36, y: 284, fill: KEM_PALETTE.ink, 'font-family': 'var(--font-sans)', 'font-size': 12, 'font-weight': 600 },
        'Payload types, array structure, and unit tests pass.'
      )
    );
    root.appendChild(
      svgEl(
        'text',
        { x: 36, y: 304, fill: KEM_PALETTE.slate, 'font-family': 'var(--font-mono)', 'font-size': 9.8 },
        `schema: ${m.eventsTotal}/${m.eventsTotal} valid · isolated Go tests: 2/2`
      )
    );
    root.appendChild(
      svgEl(
        'text',
        { x: 36, y: 326, fill: KEM_PALETTE.muted, 'font-family': 'var(--font-sans)', 'font-size': 11 },
        'Structural validators inspect element shape, not omitted records.'
      )
    );

    // Right panel: Rehearse Semantic / Guarantee Check
    root.appendChild(
      svgEl('rect', {
        x: 380,
        y: 230,
        width: 336,
        height: 122,
        rx: 5,
        fill: isBroken ? 'rgba(184, 74, 30, 0.08)' : KEM_PALETTE.inset,
        stroke: isBroken ? KEM_PALETTE.copper : KEM_PALETTE.verified,
        'stroke-width': isBroken ? 1.8 : 1.5,
        'stroke-dasharray': isBroken ? '6 4' : undefined,
      })
    );
    root.appendChild(
      svgBadge(
        392,
        242,
        isBroken ? 'semantic-break' : 'verified',
        isBroken ? 'GUARANTEE FRACTURED' : 'GUARANTEE VERIFIED',
        178
      )
    );

    if (isBroken) {
      root.appendChild(
        svgEl('path', {
          d: fractureWavePath({ x: 582, y: 253 }, { x: 702, y: 253 }, 4.5, 8),
          fill: 'none',
          stroke: KEM_PALETTE.copper,
          'stroke-width': 2,
        })
      );
    }

    root.appendChild(
      svgEl(
        'text',
        { x: 392, y: 284, fill: KEM_PALETTE.ink, 'font-family': 'var(--font-sans)', 'font-size': 11.2, 'font-weight': 600 },
        isBroken
          ? '200 zero-value events dropped -> -EUR 100.00 fee'
          : 'All 1,000 billable events preserved -> EUR 500.00'
      )
    );
    root.appendChild(
      svgEl(
        'text',
        { x: 392, y: 306, fill: isBroken ? KEM_PALETTE.copperDark : KEM_PALETTE.verified, 'font-family': 'var(--font-mono)', 'font-size': 9.8, 'font-weight': 700 },
        `rehearse: ${m.eventsTotal} ev -> EUR ${m.totalEur.toFixed(2)} (${m.deltaEur === 0 ? 'delta EUR 0.00' : 'delta -EUR 100.00'})`
      )
    );
    root.appendChild(
      svgEl(
        'text',
        { x: 392, y: 328, fill: KEM_PALETTE.slate, 'font-family': 'var(--font-sans)', 'font-size': 11 },
        isBroken
          ? 'Caught pre-merge via Go demo + Rehearse differential run (CodeGrapher flow check separate).'
          : 'Differential baseline confirmed deterministic across fixtures.'
      )
    );
  }

  function setMode(next: BankingMode) {
    mode = next;
    syncButtons();
    renderInspector();
    drawScene();
    const m = BANKING_SCENARIOS[mode];
    announceStatus(liveEl, `${m.title}: ${m.eventsTotal} events, EUR ${m.totalEur.toFixed(2)}. ${m.rehearseVerdict}`);
  }

  baselineBtn?.addEventListener('click', () => setMode('baseline'));
  proposedBtn?.addEventListener('click', () => setMode('proposed'));

  function tick(ts: number) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (visible && !prefersReducedMotion()) {
      phase = (phase + dt * 0.42) % 1;
      if (!(document.activeElement && svg.contains(document.activeElement))) {
        drawScene();
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  const stopVis = observeElementVisibility(container, (v) => {
    visible = v;
  });
  const stopMotion = onReducedMotionChange(() => drawScene());

  syncButtons();
  renderInspector();
  drawScene();
  rafId = requestAnimationFrame(tick);

  return {
    destroy: () => {
      cancelAnimationFrame(rafId);
      stopVis();
      stopMotion();
    },
  };
}
