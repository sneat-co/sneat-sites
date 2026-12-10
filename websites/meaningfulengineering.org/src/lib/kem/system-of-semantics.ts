import { smoothCurvePath, svgEl } from './geometry';
import { KEM_PALETTE, SEMANTIC_STYLES, svgBadge } from './notation';
import { announceStatus, clearGroup, createBaseSvg, makeSvgButton, preserveSvgFocus } from './scene';
import type { SceneHandle, SemanticChannel } from './types';

interface FederatedNode {
  id: string;
  name: string;
  role: string;
  owner: string;
  uriPrefix: string;
  channel: SemanticChannel;
  x: number;
  y: number;
  linksTo: string[];
}

const FEDERATED_NODES: FederatedNode[] = [
  {
    id: 'meaninggraph',
    name: 'MeaningGraph',
    role: 'Domain vocabulary & logical DataModels (formerly ModelSpec)',
    owner: 'Domain & Data Teams',
    uriPrefix: 'meaninggraph.io/domain/...',
    channel: 'structural',
    x: 350,
    y: 78,
    linksTo: ['openflange', 'specscore'],
  },
  {
    id: 'specscore',
    name: 'SpecsCore',
    role: 'Human-authored specs, features, ADRs & acceptance criteria',
    owner: 'Product & Engineering Repo',
    uriPrefix: 'specscore.md/spec/...',
    channel: 'structural',
    x: 562,
    y: 146,
    linksTo: ['rehearse', 'codegrapher'],
  },
  {
    id: 'openflange',
    name: 'OpenFlange',
    role: 'Composable pipe ports, schemas, & behavioral guarantees',
    owner: 'Service / Pipeline Maintainers',
    uriPrefix: 'openflange.org/pipe/v0.1/...',
    channel: 'copper',
    x: 138,
    y: 146,
    linksTo: ['rehearse', 'meaninggraph'],
  },
  {
    id: 'codegrapher',
    name: 'CodeGrapher',
    role: 'Deterministic symbol, edge, & blast-radius SQLite index',
    owner: 'Local Checkout / CI',
    uriPrefix: 'ingr://repo/symbol/...',
    channel: 'flow',
    x: 562,
    y: 286,
    linksTo: ['rehearse', 'openflange'],
  },
  {
    id: 'rehearse',
    name: 'Rehearse',
    role: 'Differential behavioral verification & acceptance receipts',
    owner: 'CI / Verification Harness',
    uriPrefix: 'rehearse://receipt/sha256:...',
    channel: 'verified',
    x: 350,
    y: 344,
    linksTo: ['specscore'],
  },
  {
    id: 'gitrepo',
    name: 'Git / Local Repo',
    role: 'Immutable revision-pinned source files & lockfiles',
    owner: 'Sovereign Organization',
    uriPrefix: 'git+https://host/org/repo@sha',
    channel: 'private',
    x: 138,
    y: 286,
    linksTo: ['specscore', 'codegrapher', 'openflange'],
  },
];

export function mountSystemOfSemantics(container: HTMLElement): SceneHandle {
  const stageEl = container.querySelector<HTMLElement>('[data-kem-stage]');
  const inspectorEl = container.querySelector<HTMLElement>('[data-kem-inspector]');
  const liveEl = container.querySelector<HTMLElement>('[data-kem-live]');
  if (!stageEl) return { destroy: () => {} };

  let activeId = 'openflange';

  const { svg, root } = createBaseSvg(
    700,
    410,
    'Federated system of semantics constellation linking MeaningGraph, SpecsCore, OpenFlange, CodeGrapher, Rehearse, and Git without a central database',
    'sos',
    true
  );
  stageEl.innerHTML = '';
  stageEl.appendChild(svg);

  function renderInspector() {
    if (!inspectorEl) return;
    const node = FEDERATED_NODES.find((n) => n.id === activeId) ?? FEDERATED_NODES[0];
    const st = SEMANTIC_STYLES[node.channel];
    const targets = node.linksTo
      .map((tid) => FEDERATED_NODES.find((n) => n.id === tid)?.name)
      .filter(Boolean)
      .join(', ');

    inspectorEl.innerHTML = `
      <div>
        <div class="kem-inspector-meta">SOVEREIGN NODE · OWNER: ${node.owner.toUpperCase()}</div>
        <div class="kem-inspector-title">${node.name} — <code>${node.uriPrefix}</code></div>
        <p class="kem-inspector-body">${node.role}. <strong>Outbound URI links:</strong> ${targets}.</p>
      </div>
      <span class="kem-badge ${st.badgeClass}">${st.glyph} FEDERATED URI</span>
    `;
  }

  function drawScene() {
    clearGroup(root);

    // Explicit Empty Center: NO CENTRAL DATABASE
    root.appendChild(
      svgEl('circle', {
        cx: 350,
        cy: 210,
        r: 72,
        fill: 'url(#kem-hatch-private)',
        stroke: KEM_PALETTE.ruleStrong,
        'stroke-width': 1.5,
        'stroke-dasharray': '5 4',
      })
    );
    root.appendChild(
      svgEl(
        'text',
        {
          x: 350,
          y: 204,
          'text-anchor': 'middle',
          fill: KEM_PALETTE.ink,
          'font-family': 'var(--font-mono)',
          'font-size': 10.5,
          'font-weight': 700,
        },
        'NO CENTRAL'
      )
    );
    root.appendChild(
      svgEl(
        'text',
        {
          x: 350,
          y: 220,
          'text-anchor': 'middle',
          fill: KEM_PALETTE.ink,
          'font-family': 'var(--font-mono)',
          'font-size': 10.5,
          'font-weight': 700,
        },
        'DATABASE'
      )
    );
    root.appendChild(
      svgEl(
        'text',
        {
          x: 350,
          y: 236,
          'text-anchor': 'middle',
          fill: KEM_PALETTE.muted,
          'font-family': 'var(--font-sans)',
          'font-size': 10,
        },
        'URI-linked federation'
      )
    );

    // Draw URI Links
    const byId = Object.fromEntries(FEDERATED_NODES.map((n) => [n.id, n]));
    for (const src of FEDERATED_NODES) {
      for (const dstId of src.linksTo) {
        const dst = byId[dstId];
        const highlighted = src.id === activeId || dst.id === activeId;
        const st = SEMANTIC_STYLES[src.channel];
        root.appendChild(
          svgEl('path', {
            d: smoothCurvePath({ x: src.x, y: src.y }, { x: dst.x, y: dst.y }, 16),
            fill: 'none',
            stroke: highlighted ? st.stroke : KEM_PALETTE.ruleStrong,
            'stroke-width': highlighted ? 2.1 : 1.1,
            'stroke-dasharray': highlighted ? '5 3' : '2 3',
            opacity: highlighted ? 1 : 0.55,
            'marker-end': highlighted ? st.markerEnd : undefined,
          })
        );
      }
    }

    // Draw Sovereign Nodes
    for (const node of FEDERATED_NODES) {
      const isSelected = node.id === activeId;
      const st = SEMANTIC_STYLES[node.channel];
      const w = 166;
      const h = 62;
      const x = node.x - w / 2;
      const y = node.y - h / 2;

      const g = svgEl('g');
      g.appendChild(
        svgEl('rect', {
          x,
          y,
          width: w,
          height: h,
          rx: 6,
          fill: isSelected ? KEM_PALETTE.card : KEM_PALETTE.inset,
          stroke: isSelected ? KEM_PALETTE.copper : st.stroke,
          'stroke-width': isSelected ? 2.4 : 1.5,
        })
      );
      g.appendChild(
        svgEl(
          'text',
          {
            x: node.x,
            y: y + 23,
            'text-anchor': 'middle',
            fill: KEM_PALETTE.ink,
            'font-family': 'var(--font-sans)',
            'font-size': 13,
            'font-weight': 700,
          },
          node.name
        )
      );
      g.appendChild(
        svgEl(
          'text',
          {
            x: node.x,
            y: y + 41,
            'text-anchor': 'middle',
            fill: KEM_PALETTE.slate,
            'font-family': 'var(--font-mono)',
            'font-size': 9.5,
          },
          node.uriPrefix
        )
      );

      makeSvgButton(g, `Inspect ${node.name} federated node`, isSelected, () => {
        activeId = node.id;
        renderInspector();
        preserveSvgFocus(svg, drawScene);
        announceStatus(liveEl, `Inspecting ${node.name}: ${node.role}`);
      }, node.id);

      root.appendChild(g);
    }

    root.appendChild(svgBadge(22, 22, 'verified', 'INDEPENDENTLY USEFUL', 176));
  }

  renderInspector();
  drawScene();
  return { destroy: () => {} };
}
