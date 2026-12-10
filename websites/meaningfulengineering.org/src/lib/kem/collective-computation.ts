import { smoothCurvePath, svgEl } from './geometry';
import { KEM_PALETTE, svgBadge } from './notation';
import { announceStatus, clearGroup, createBaseSvg } from './scene';
import type { SceneHandle } from './types';

export type CollectiveScenario = 'shared-hit' | 'local-only' | 'privacy-wall';

interface ScenarioInfo {
  title: string;
  description: string;
  badgeText: string;
  badgeChannel: 'verified' | 'structural' | 'private';
}

const SCENARIOS: Record<CollectiveScenario, ScenarioInfo> = {
  'shared-hit': {
    title: 'Content-Addressed Artifact Reuse (Zero Redundant Computation)',
    description:
      'Org B verifies a public OpenFlange pipe schema or deterministic dependency AST index by matching its sha256 digest in the shared artifact bus — never repeating Org A’s computation.',
    badgeText: 'SHA-256 CACHE HIT',
    badgeChannel: 'verified',
  },
  'local-only': {
    title: 'Local Private Execution (Compute Privately Where Necessary)',
    description:
      'Proprietary business rules, internal clearing balances, and unmerged code remain inside Org A’s sealed workspace; only scrubbed public digests ever leave.',
    badgeText: 'WORKSPACE BOUNDED',
    badgeChannel: 'structural',
  },
  'privacy-wall': {
    title: 'Strict Airgap Enforcement (Credentials & Customer PII Blocked)',
    description:
      'Secrets, private repositories, PII, and unpublished roadmaps cannot enter the shared bus — double-walled airgap rules physically reject non-deterministic or sensitive payloads.',
    badgeText: 'EGRESS BLOCKED',
    badgeChannel: 'private',
  },
};

export function mountCollectiveComputation(container: HTMLElement): SceneHandle {
  const stageEl = container.querySelector<HTMLElement>('[data-kem-stage]');
  const inspectorEl = container.querySelector<HTMLElement>('[data-kem-inspector]');
  const liveEl = container.querySelector<HTMLElement>('[data-kem-live]');
  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-cc-scenario]'));

  if (!stageEl) return { destroy: () => {} };

  let scenario: CollectiveScenario = 'shared-hit';

  const { svg, root } = createBaseSvg(
    740,
    360,
    'Independent organizations and agents sharing content-addressed artifacts while isolating private workspaces',
    'cc'
  );
  stageEl.innerHTML = '';
  stageEl.appendChild(svg);

  function syncUi() {
    buttons.forEach((btn) => {
      const s = btn.getAttribute('data-cc-scenario');
      const active = s === scenario;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
    });
  }

  function renderInspector() {
    if (!inspectorEl) return;
    const info = SCENARIOS[scenario];
    const badgeClass =
      info.badgeChannel === 'verified'
        ? 'kem-badge--verified'
        : info.badgeChannel === 'structural'
          ? 'kem-badge--structural'
          : 'kem-badge--private';
    inspectorEl.innerHTML = `
      <div>
        <div class="kem-inspector-meta">COLLECTIVE COMPUTATION PROTOCOL · ${info.badgeText}</div>
        <div class="kem-inspector-title">${info.title}</div>
        <p class="kem-inspector-body">${info.description}</p>
      </div>
      <span class="kem-badge ${badgeClass}">${info.badgeText}</span>
    `;
  }

  function drawWorkspace(x: number, title: string, lines: string[], blocked: boolean) {
    root.appendChild(
      svgEl('rect', {
        x,
        y: 52,
        width: 210,
        height: 274,
        rx: 6,
        fill: KEM_PALETTE.card,
      })
    );
    root.appendChild(
      svgEl('rect', {
        x: x + 1,
        y: 53,
        width: 208,
        height: 38,
        rx: 5,
        fill: 'url(#kem-hatch-private)',
      })
    );
    root.appendChild(
      svgEl('line', {
        x1: x,
        y1: 91,
        x2: x + 210,
        y2: 91,
        stroke: KEM_PALETTE.private,
        'stroke-width': 1.8,
      })
    );
    root.appendChild(
      svgEl('rect', {
        x,
        y: 52,
        width: 210,
        height: 274,
        rx: 6,
        fill: 'none',
        stroke: KEM_PALETTE.private,
        'stroke-width': 1.8,
      })
    );
    root.appendChild(svgBadge(x + 18, 60, 'private', 'PRIVATE WORKSPACE', 174));
    root.appendChild(
      svgEl(
        'text',
        { x: x + 18, y: 118, fill: KEM_PALETTE.ink, 'font-family': 'var(--font-sans)', 'font-size': 13, 'font-weight': 700 },
        title
      )
    );
    lines.forEach((line, idx) => {
      root.appendChild(
        svgEl(
          'text',
          { x: x + 18, y: 144 + idx * 22, fill: KEM_PALETTE.slate, 'font-family': 'var(--font-mono)', 'font-size': 10.5 },
          line
        )
      );
    });

    if (blocked) {
      root.appendChild(svgBadge(x + 18, 266, 'semantic-break', 'PII / SECRETS SEALED', 174));
    }
  }

  function drawScene() {
    clearGroup(root);

    // Left & right private workspaces
    drawWorkspace(
      24,
      'Org A / Node 1',
      ['• Proprietary code', '• Private customer data', '• API secrets & keys', '• Local Rehearse runs'],
      scenario === 'privacy-wall'
    );
    drawWorkspace(
      506,
      'Org B / Agent Node',
      ['• Independent repo', '• Local CI & tools', '• Verifies sha256 sigs', '• Zero vendor lock-in'],
      scenario === 'privacy-wall'
    );

    // Central Shared Content-Addressed Artifact Bus
    const busStroke = scenario === 'shared-hit' ? KEM_PALETTE.verified : KEM_PALETTE.structural;
    root.appendChild(
      svgEl('rect', {
        x: 268,
        y: 52,
        width: 204,
        height: 274,
        rx: 6,
        fill: KEM_PALETTE.card,
      })
    );
    root.appendChild(
      svgEl('rect', {
        x: 269,
        y: 53,
        width: 202,
        height: 38,
        rx: 5,
        fill: KEM_PALETTE.inset,
      })
    );
    root.appendChild(
      svgEl('line', {
        x1: 268,
        y1: 91,
        x2: 472,
        y2: 91,
        stroke: busStroke,
        'stroke-width': 1.8,
      })
    );
    root.appendChild(
      svgEl('rect', {
        x: 268,
        y: 52,
        width: 204,
        height: 274,
        rx: 6,
        fill: 'none',
        stroke: busStroke,
        'stroke-width': 1.8,
      })
    );
    root.appendChild(svgBadge(284, 60, 'verified', 'SHARED ARTIFACT BUS', 172));
    root.appendChild(
      svgEl(
        'text',
        { x: 370, y: 114, 'text-anchor': 'middle', fill: KEM_PALETTE.ink, 'font-family': 'var(--font-mono)', 'font-size': 10.5, 'font-weight': 700 },
        'sha256:9f84...c10a'
      )
    );

    const artifacts = [
      '01 · Public AST / ABI index',
      '02 · OpenFlange port specs',
      '03 · Portable conformance',
      '04 · Deterministic fixtures',
      '05 · Signed license tags',
    ];
    artifacts.forEach((art, idx) => {
      root.appendChild(
        svgEl('rect', {
          x: 282,
          y: 132 + idx * 34,
          width: 176,
          height: 26,
          rx: 3,
          fill: KEM_PALETTE.card,
          stroke: KEM_PALETTE.ruleStrong,
          'stroke-width': 1,
        })
      );
      root.appendChild(
        svgEl(
          'text',
          { x: 290, y: 149 + idx * 34, fill: KEM_PALETTE.ink, 'font-family': 'var(--font-mono)', 'font-size': 10 },
          art
        )
      );
    });

    // Exchange / Block arrows across boundary walls
    if (scenario === 'shared-hit') {
      root.appendChild(
        svgEl('path', {
          d: smoothCurvePath({ x: 234, y: 178 }, { x: 268, y: 178 }, 0),
          fill: 'none',
          stroke: KEM_PALETTE.verified,
          'stroke-width': 2.2,
          'marker-end': 'url(#kem-arrow-verified)',
        })
      );
      root.appendChild(
        svgEl('path', {
          d: smoothCurvePath({ x: 472, y: 178 }, { x: 506, y: 178 }, 0),
          fill: 'none',
          stroke: KEM_PALETTE.verified,
          'stroke-width': 2.2,
          'marker-end': 'url(#kem-arrow-verified)',
        })
      );
    } else if (scenario === 'privacy-wall') {
      // Blocked X gate icons on both boundaries
      for (const bx of [251, 489]) {
        root.appendChild(
          svgEl('circle', {
            cx: bx,
            cy: 190,
            r: 12,
            fill: KEM_PALETTE.card,
            stroke: KEM_PALETTE.copper,
            'stroke-width': 2,
          })
        );
        root.appendChild(
          svgEl(
            'text',
            { x: bx, y: 194, 'text-anchor': 'middle', fill: KEM_PALETTE.copper, 'font-family': 'var(--font-mono)', 'font-size': 12, 'font-weight': 700 },
            '⊘'
          )
        );
      }
    } else {
      // Local computation loop inside Org A
      root.appendChild(
        svgEl('path', {
          d: 'M 206 238 C 228 238, 228 286, 206 286',
          fill: 'none',
          stroke: KEM_PALETTE.structural,
          'stroke-width': 2,
          'marker-end': 'url(#kem-arrow-structural)',
        })
      );
    }
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-cc-scenario') as CollectiveScenario | null;
      if (!next) return;
      scenario = next;
      syncUi();
      renderInspector();
      drawScene();
      announceStatus(liveEl, SCENARIOS[scenario].title);
    });
  });

  syncUi();
  renderInspector();
  drawScene();
  return { destroy: () => {} };
}
