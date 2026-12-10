import { smoothCurvePath, svgEl } from './geometry';
import { KEM_PALETTE, SEMANTIC_STYLES, svgBadge } from './notation';
import { announceStatus, clearGroup, createBaseSvg, makeSvgButton, preserveSvgFocus } from './scene';
import type { SceneHandle, SemanticChannel } from './types';

interface DesireStage {
  step: number;
  name: string;
  zone: string;
  channel: SemanticChannel;
  summary: string;
  microNote: string;
}

const DESIRE_STAGES: DesireStage[] = [
  {
    step: 1,
    name: 'Desire',
    zone: 'Signal Origin',
    channel: 'copper',
    summary: 'Raw dissatisfaction, friction, or micro-ambition noticed by a user, operator, or builder.',
    microNote: 'A 1-line friction note enters the signal log without needing a 10-page PRD.',
  },
  {
    step: 2,
    name: 'Exploration',
    zone: 'Signal Origin',
    channel: 'inferred',
    summary: 'Cluster sightings, inspect workarounds, and articulate competing problem hypotheses.',
    microNote: 'Small independent ideas link upward to a larger theme instead of getting lost in chat.',
  },
  {
    step: 3,
    name: 'Demand Validation',
    zone: 'Evidence Gate',
    channel: 'structural',
    summary: 'Verify real human willingness to rely on a change before writing irreversible production code.',
    microNote: 'Evidence separates real recurring pain from one-off feature requests.',
  },
  {
    step: 4,
    name: 'Intent',
    zone: 'Specification',
    channel: 'structural',
    summary: 'Commit authoritative SpecsCore requirements, acceptance criteria, and contract invariants.',
    microNote: 'Even small changes inherit explicit semantic guarantees.',
  },
  {
    step: 5,
    name: 'Implementation',
    zone: 'Execution',
    channel: 'flow',
    summary: 'Build in isolated worktrees guided by static symbol graphs (CodeGrapher) rather than blind edits.',
    microNote: 'Bounded scope keeps edits reversible and inspectable.',
  },
  {
    step: 6,
    name: 'Verification',
    zone: 'Assurance',
    channel: 'verified',
    summary: 'Prove technical & semantic compatibility deterministically via differential Rehearse runs.',
    microNote: 'Catches silent semantic breaks before users do.',
  },
  {
    step: 7,
    name: 'Outcome',
    zone: 'Real World',
    channel: 'verified',
    summary: 'Measure whether shipped change actually reduced friction and created real value.',
    microNote: 'Deployment is not completion; observed outcome is.',
  },
  {
    step: 8,
    name: 'Learning',
    zone: 'Compounding Loop',
    channel: 'copper',
    summary: 'Feed outcomes, surprises, and residual pain back into future Desires and shared knowledge.',
    microNote: 'Small wins accumulate into architectural insight.',
  },
];

export function mountDesireLifecycle(container: HTMLElement): SceneHandle {
  const stageEl = container.querySelector<HTMLElement>('[data-kem-stage]');
  const inspectorEl = container.querySelector<HTMLElement>('[data-kem-inspector]');
  const liveEl = container.querySelector<HTMLElement>('[data-kem-live]');
  const standardBtn = container.querySelector<HTMLButtonElement>('[data-ddd-mode="standard"]');
  const microBtn = container.querySelector<HTMLButtonElement>('[data-ddd-mode="micro"]');
  if (!stageEl) return { destroy: () => {} };

  let activeStep = 1;
  let mode: 'standard' | 'micro' = 'micro';

  const { svg, root } = createBaseSvg(
    860,
    360,
    'Expanding trajectory from Desire through Exploration, Demand Validation, Intent, Implementation, Verification, Outcome, and Learning',
    'ddd',
    true
  );
  stageEl.innerHTML = '';
  stageEl.appendChild(svg);

  function syncButtons() {
    if (standardBtn) {
      standardBtn.setAttribute('aria-pressed', String(mode === 'standard'));
      standardBtn.classList.toggle('is-active', mode === 'standard');
    }
    if (microBtn) {
      microBtn.setAttribute('aria-pressed', String(mode === 'micro'));
      microBtn.classList.toggle('is-active', mode === 'micro');
      microBtn.classList.toggle('is-copper', mode === 'micro');
    }
  }

  function renderInspector() {
    if (!inspectorEl) return;
    const item = DESIRE_STAGES.find((s) => s.step === activeStep) ?? DESIRE_STAGES[0];
    const st = SEMANTIC_STYLES[item.channel];
    inspectorEl.innerHTML = `
      <div>
        <div class="kem-inspector-meta">STAGE 0${item.step}/08 · ${item.zone.toUpperCase()} · ${mode === 'micro' ? 'MICRO-IDEA CONTRIBUTION' : 'FULL LIFECYCLE'}</div>
        <div class="kem-inspector-title">${item.name}</div>
        <p class="kem-inspector-body">${mode === 'micro' ? item.microNote : item.summary}</p>
      </div>
      <span class="kem-badge ${st.badgeClass}">${st.glyph} ${item.zone.toUpperCase()}</span>
    `;
  }

  function drawScene() {
    clearGroup(root);

    // Expanding trajectory coordinates (rising stepped arc across viewport)
    const points = DESIRE_STAGES.map((_, idx) => {
      const x = 62 + idx * 105;
      const y = 266 - idx * 21;
      return { x, y };
    });

    // Overhead Learning -> Desire continuous return arc
    root.appendChild(
      svgEl('path', {
        d: `M ${points[7].x} ${points[7].y - 24} C ${points[7].x - 40} 36, ${points[0].x + 30} 36, ${points[0].x} ${points[0].y - 28}`,
        fill: 'none',
        stroke: KEM_PALETTE.copper,
        'stroke-width': 1.75,
        'stroke-dasharray': '6 4',
        'marker-end': 'url(#kem-arrow-copper)',
      })
    );
    root.appendChild(svgBadge(325, 42, 'copper', 'CONTINUOUS LEARNING RETURN', 210));

    // Micro-idea contribution feed-in node when mode === 'micro'
    if (mode === 'micro') {
      root.appendChild(
        svgEl('rect', {
          x: 24,
          y: 296,
          width: 170,
          height: 44,
          rx: 4,
          fill: 'rgba(184, 74, 30, 0.08)',
          stroke: KEM_PALETTE.copper,
          'stroke-width': 1.4,
          'stroke-dasharray': '4 3',
        })
      );
      root.appendChild(
        svgEl(
          'text',
          { x: 34, y: 314, fill: KEM_PALETTE.copperDark, 'font-family': 'var(--font-mono)', 'font-size': 9.5, 'font-weight': 700 },
          'SMALL IDEA / SIGNAL'
        )
      );
      root.appendChild(
        svgEl(
          'text',
          { x: 34, y: 329, fill: KEM_PALETTE.slate, 'font-family': 'var(--font-sans)', 'font-size': 10.5 },
          'Feeds bigger trajectory'
        )
      );
      root.appendChild(
        svgEl('path', {
          d: smoothCurvePath({ x: 112, y: 296 }, { x: points[1].x, y: points[1].y + 24 }, -8),
          fill: 'none',
          stroke: KEM_PALETTE.copper,
          'stroke-width': 1.6,
          'marker-end': 'url(#kem-arrow-copper)',
        })
      );
    }

    // Forward links
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const st = SEMANTIC_STYLES[DESIRE_STAGES[i + 1].channel];
      root.appendChild(
        svgEl('line', {
          x1: a.x + 46,
          y1: a.y,
          x2: b.x - 46,
          y2: b.y,
          stroke: st.stroke,
          'stroke-width': 1.8,
          'stroke-dasharray': st.dashArray,
          'marker-end': st.markerEnd,
        })
      );
    }

    // Stations (growing gently in height to encode expanding trajectory)
    DESIRE_STAGES.forEach((stage, idx) => {
      const pt = points[idx];
      const isSelected = stage.step === activeStep;
      const st = SEMANTIC_STYLES[stage.channel];
      const boxW = 92;
      const boxH = 44 + idx * 3;
      const x = pt.x - boxW / 2;
      const y = pt.y - boxH / 2;

      const g = svgEl('g');
      g.appendChild(
        svgEl('rect', {
          x,
          y,
          width: boxW,
          height: boxH,
          rx: 5,
          fill: isSelected ? KEM_PALETTE.card : KEM_PALETTE.inset,
          stroke: isSelected ? KEM_PALETTE.copper : st.stroke,
          'stroke-width': isSelected ? 2.4 : 1.5,
          'stroke-dasharray': stage.channel === 'inferred' ? '2 3' : undefined,
        })
      );
      g.appendChild(
        svgEl(
          'text',
          {
            x: pt.x,
            y: y + 16,
            'text-anchor': 'middle',
            fill: KEM_PALETTE.muted,
            'font-family': 'var(--font-mono)',
            'font-size': 9.5,
            'font-weight': 700,
          },
          `0${stage.step}`
        )
      );
      g.appendChild(
        svgEl(
          'text',
          {
            x: pt.x,
            y: y + 32,
            'text-anchor': 'middle',
            fill: KEM_PALETTE.ink,
            'font-family': 'var(--font-sans)',
            'font-size': stage.name.split(' ')[0].length >= 12 ? 9.6 : 10.5,
            'font-weight': 700,
          },
          stage.name.split(' ')[0]
        )
      );
      if (stage.name.includes(' ')) {
        g.appendChild(
          svgEl(
            'text',
            {
              x: pt.x,
              y: y + 44,
              'text-anchor': 'middle',
              fill: KEM_PALETTE.ink,
              'font-family': 'var(--font-sans)',
              'font-size': 10,
              'font-weight': 600,
            },
            stage.name.split(' ')[1]
          )
        );
      }

      makeSvgButton(g, `Inspect stage ${stage.step}: ${stage.name}`, isSelected, () => {
        activeStep = stage.step;
        renderInspector();
        preserveSvgFocus(svg, drawScene);
        announceStatus(liveEl, `Stage ${stage.step} of 8: ${stage.name}. ${stage.summary}`);
      }, `stage-${stage.step}`);

      root.appendChild(g);
    });
  }

  standardBtn?.addEventListener('click', () => {
    mode = 'standard';
    syncButtons();
    renderInspector();
    drawScene();
  });
  microBtn?.addEventListener('click', () => {
    mode = 'micro';
    syncButtons();
    renderInspector();
    drawScene();
  });

  syncButtons();
  renderInspector();
  drawScene();
  return { destroy: () => {} };
}
