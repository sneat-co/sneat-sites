import { fractureWavePath, isoPlanePoints, projectIso, smoothCurvePath, svgEl } from './geometry';
import { KEM_PALETTE, SEMANTIC_STYLES, svgBadge } from './notation';
import { announceStatus, clearGroup, createBaseSvg, makeSvgButton, preserveSvgFocus } from './scene';
import type { SceneHandle, SemanticChannel } from './types';

export type PlaneId = 'intent' | 'reality' | 'evidence' | 'ai-inferred';

interface PlaneMeta {
  id: PlaneId;
  code: string;
  title: string;
  authority: SemanticChannel;
  description: string;
  artifacts: string;
  z: number;
}

const PLANES: PlaneMeta[] = [
  {
    id: 'intent',
    code: 'PLANE A',
    title: 'Authoritative Intent',
    authority: 'structural',
    description: 'Explicit human & organizational specs defining what the system means and guarantees.',
    artifacts: 'SpecsCore features, OpenFlange port contracts, ADRs',
    z: 132,
  },
  {
    id: 'reality',
    code: 'PLANE B',
    title: 'Deterministic Reality',
    authority: 'flow',
    description: 'Compiled code, schemas, SQL migrations, and static symbol dependency graphs.',
    artifacts: 'AST, CodeGrapher SQLite graph, Git revision SHA',
    z: 68,
  },
  {
    id: 'evidence',
    code: 'PLANE C',
    title: 'Verification Evidence',
    authority: 'verified',
    description: 'Deterministic execution outputs proving Reality satisfies Intent.',
    artifacts: 'Rehearse differential replay receipts, test checksums',
    z: 4,
  },
];

const AI_META: PlaneMeta = {
  id: 'ai-inferred',
  code: 'ANNEX X',
  title: 'AI-Inferred Hypotheses',
  authority: 'inferred',
  description: 'Probabilistic drafts, summaries, or candidate refactorings. Never authoritative without promotion.',
  artifacts: 'LLM specs, inferred intent guesses, unverified suggestions',
  z: 70,
};

export function mountIntentRealityEvidence(container: HTMLElement): SceneHandle {
  const stageEl = container.querySelector<HTMLElement>('[data-kem-stage]');
  const inspectorEl = container.querySelector<HTMLElement>('[data-kem-inspector]');
  const liveEl = container.querySelector<HTMLElement>('[data-kem-live]');
  const alignedBtn = container.querySelector<HTMLButtonElement>('[data-ire-state="aligned"]');
  const driftBtn = container.querySelector<HTMLButtonElement>('[data-ire-state="drift"]');

  if (!stageEl) return { destroy: () => {} };

  let state: 'aligned' | 'drift' = 'aligned';
  let selected: PlaneId = 'intent';

  const { svg, root } = createBaseSvg(
    700,
    370,
    '3-plane axonometric alignment of Authoritative Intent, Deterministic Reality, Verification Evidence, and separated AI-Inferred Annex',
    'ire',
    true
  );
  stageEl.innerHTML = '';
  stageEl.appendChild(svg);

  const proj = { originX: 225, originY: 235, scale: 0.92 };

  function syncUi() {
    if (alignedBtn) {
      alignedBtn.setAttribute('aria-pressed', String(state === 'aligned'));
      alignedBtn.classList.toggle('is-active', state === 'aligned');
    }
    if (driftBtn) {
      driftBtn.setAttribute('aria-pressed', String(state === 'drift'));
      driftBtn.classList.toggle('is-active', state === 'drift');
      driftBtn.classList.toggle('is-copper', state === 'drift');
    }
  }

  function renderInspector() {
    if (!inspectorEl) return;
    const item = [...PLANES, AI_META].find((p) => p.id === selected) ?? PLANES[0];
    const st = SEMANTIC_STYLES[item.authority];
    inspectorEl.innerHTML = `
      <div>
        <div class="kem-inspector-meta">${item.code} · STATE: ${state === 'aligned' ? 'ALIGNED' : 'SILENT DRIFT'}</div>
        <div class="kem-inspector-title">${item.title}</div>
        <p class="kem-inspector-body">${item.description} <strong>Artifacts:</strong> ${item.artifacts}</p>
      </div>
      <span class="kem-badge ${st.badgeClass}">${st.glyph} ${st.badgeLabel}</span>
    `;
  }

  function drawScene() {
    clearGroup(root);
    const isDrift = state === 'drift';

    // Alignment plumb lines through stacked planes
    const anchorPts = PLANES.map((p) => {
      const shiftX = p.id === 'reality' && isDrift ? 32 : 0;
      return projectIso({ x: 75 + shiftX, y: 65, z: p.z }, proj);
    });

    for (let i = 0; i < anchorPts.length - 1; i++) {
      const a = anchorPts[i];
      const b = anchorPts[i + 1];
      if (isDrift) {
        root.appendChild(
          svgEl('path', {
            d: fractureWavePath(a, b, 4, 6),
            fill: 'none',
            stroke: KEM_PALETTE.copper,
            'stroke-width': 2,
          })
        );
      } else {
        root.appendChild(
          svgEl('line', {
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            stroke: KEM_PALETTE.verified,
            'stroke-width': 2,
            'stroke-dasharray': '4 3',
          })
        );
      }
    }

    // Draw 3 planes bottom-to-top
    const ordered = [...PLANES].sort((a, b) => a.z - b.z);
    for (const p of ordered) {
      const shiftX = p.id === 'reality' && isDrift ? 32 : 0;
      const isSelected = selected === p.id;
      const st = SEMANTIC_STYLES[p.authority];
      const poly = isoPlanePoints(-55 + shiftX, -55, 220, 155, p.z, proj);
      const labelPt = projectIso({ x: -42 + shiftX, y: 82, z: p.z }, proj);
      const centerPt = projectIso({ x: 75 + shiftX, y: 65, z: p.z }, proj);

      const g = svgEl('g');
      g.appendChild(
        svgEl('polygon', {
          points: poly,
          fill:
            p.id === 'evidence'
              ? 'rgba(31, 107, 78, 0.08)'
              : p.id === 'reality' && isDrift
                ? 'rgba(184, 74, 30, 0.09)'
                : KEM_PALETTE.card,
          stroke: isSelected ? KEM_PALETTE.copper : isDrift && p.id === 'reality' ? KEM_PALETTE.copper : st.stroke,
          'stroke-width': isSelected ? 2.4 : 1.6,
          'stroke-dasharray': p.id === 'reality' && isDrift ? '6 4' : undefined,
        })
      );

      g.appendChild(
        svgEl('circle', {
          cx: centerPt.x,
          cy: centerPt.y,
          r: 5,
          fill: isDrift && p.id === 'reality' ? KEM_PALETTE.copper : st.stroke,
        })
      );

      g.appendChild(
        svgEl(
          'text',
          {
            x: labelPt.x,
            y: labelPt.y - 6,
            fill: KEM_PALETTE.ink,
            'font-family': 'var(--font-mono)',
            'font-size': 10.5,
            'font-weight': 700,
          },
          `${p.code}: ${p.title.toUpperCase()}`
        )
      );

      makeSvgButton(g, `Select ${p.title}`, isSelected, () => {
        selected = p.id;
        renderInspector();
        preserveSvgFocus(svg, drawScene);
        announceStatus(liveEl, `Selected ${p.title}: ${p.description}`);
      }, p.id);

      root.appendChild(g);
    }

    // Fenced-off AI-Inferred Annex on the right (explicit dashed separation wall)
    root.appendChild(
      svgEl('line', {
        x1: 428,
        y1: 28,
        x2: 428,
        y2: 342,
        stroke: KEM_PALETTE.inferred,
        'stroke-width': 1.5,
        'stroke-dasharray': '3 4',
      })
    );
    root.appendChild(
      svgEl(
        'text',
        {
          x: 428,
          y: 24,
          'text-anchor': 'middle',
          fill: KEM_PALETTE.inferred,
          'font-family': 'var(--font-mono)',
          'font-size': 9.5,
          'font-weight': 600,
        },
        'AUTHORITY BOUNDARY'
      )
    );

    const aiSelected = selected === 'ai-inferred';
    const aiG = svgEl('g');
    aiG.appendChild(
      svgEl('rect', {
        x: 454,
        y: 88,
        width: 218,
        height: 170,
        rx: 6,
        fill: 'rgba(140, 90, 18, 0.06)',
        stroke: aiSelected ? KEM_PALETTE.copper : KEM_PALETTE.inferred,
        'stroke-width': aiSelected ? 2.2 : 1.75,
        'stroke-dasharray': '2 4',
      })
    );
    aiG.appendChild(svgBadge(468, 102, 'inferred', 'AI-INFERRED ANNEX', 162));
    aiG.appendChild(
      svgEl(
        'text',
        { x: 468, y: 148, fill: KEM_PALETTE.ink, 'font-family': 'var(--font-sans)', 'font-size': 12.5, 'font-weight': 600 },
        'Probabilistic Hypotheses'
      )
    );
    aiG.appendChild(
      svgEl(
        'text',
        { x: 468, y: 168, fill: KEM_PALETTE.slate, 'font-family': 'var(--font-sans)', 'font-size': 11 },
        'Drafted specs, explanations,'
      )
    );
    aiG.appendChild(
      svgEl(
        'text',
        { x: 468, y: 184, fill: KEM_PALETTE.slate, 'font-family': 'var(--font-sans)', 'font-size': 11 },
        'and suggested optimizations.'
      )
    );
    aiG.appendChild(
      svgEl(
        'text',
        { x: 468, y: 216, fill: '#6A4209', 'font-family': 'var(--font-mono)', 'font-size': 10, 'font-weight': 600 },
        'RULE: Must pass deterministic'
      )
    );
    aiG.appendChild(
      svgEl(
        'text',
        { x: 468, y: 232, fill: '#6A4209', 'font-family': 'var(--font-mono)', 'font-size': 10, 'font-weight': 600 },
        'check or human sign-off.'
      )
    );
    makeSvgButton(aiG, 'Select AI-Inferred Hypotheses annex', aiSelected, () => {
      selected = 'ai-inferred';
      renderInspector();
      preserveSvgFocus(svg, drawScene);
      announceStatus(liveEl, `Selected AI-Inferred Annex: ${AI_META.description}`);
    }, 'ai-inferred');
    root.appendChild(aiG);

    // Dotted Promotion Gate Arrow from AI Annex to Authoritative Intent
    const intentTarget = projectIso({ x: 145, y: 10, z: 132 }, proj);
    root.appendChild(
      svgEl('path', {
        d: smoothCurvePath({ x: 454, y: 126 }, intentTarget, 22),
        fill: 'none',
        stroke: KEM_PALETTE.inferred,
        'stroke-width': 1.75,
        'stroke-dasharray': '2 4',
        'marker-end': 'url(#kem-arrow-inferred)',
      })
    );
    root.appendChild(svgBadge(356, 54, 'inferred', 'PROMOTION GATE', 132));

    // Current Alignment Verdict Badge
    root.appendChild(
      svgBadge(
        24,
        26,
        isDrift ? 'semantic-break' : 'verified',
        isDrift ? 'SILENT REALITY DRIFT' : '3-PLANE ALIGNMENT OK',
        186
      )
    );
  }

  alignedBtn?.addEventListener('click', () => {
    state = 'aligned';
    syncUi();
    renderInspector();
    drawScene();
    announceStatus(liveEl, 'Showing aligned Intent, Reality, and Verification Evidence.');
  });

  driftBtn?.addEventListener('click', () => {
    state = 'drift';
    syncUi();
    renderInspector();
    drawScene();
    announceStatus(liveEl, 'Showing silent Reality drift detected between Intent and Evidence.');
  });

  syncUi();
  renderInspector();
  drawScene();

  return { destroy: () => {} };
}
