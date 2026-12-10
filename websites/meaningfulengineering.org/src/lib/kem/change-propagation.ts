import { fractureWavePath, svgEl } from './geometry';
import { KEM_PALETTE, SEMANTIC_STYLES, svgBadge } from './notation';
import { announceStatus, clearGroup, createBaseSvg, makeSvgButton, preserveSvgFocus } from './scene';
import type { SceneHandle, SemanticChannel } from './types';

interface PropagationLevel {
  level: number;
  name: string;
  question: string;
  exampleStatus: string;
  channel: SemanticChannel;
  detail: string;
  width: number;
}

const LEVELS: PropagationLevel[] = [
  {
    level: 1,
    name: 'Structural',
    question: 'Do syntax, types, and serialized JSON fields match?',
    exampleStatus: 'PASS · Schema & Go types valid',
    channel: 'verified',
    detail: 'Dropping amount_cents == 0 events leaves every emitted TransactionEvent record syntactically valid.',
    width: 196,
  },
  {
    level: 2,
    name: 'Contractual',
    question: 'Are wire headers, required properties, and field bounds satisfied?',
    exampleStatus: 'PASS · amount_cents >= 0 holds',
    channel: 'structural',
    detail: 'Producer-side port schemas validate individual record shapes without inspecting omitted batch cardinality.',
    width: 306,
  },
  {
    level: 3,
    name: 'Behavioural',
    question: 'Do filtering, batching, ordering, and omission counts preserve invariants?',
    exampleStatus: 'DRIFT · 200 zero-value records omitted',
    channel: 'copper',
    detail: 'Emitted batch cardinality shifts silently from 1,000 events down to 800 events.',
    width: 422,
  },
  {
    level: 4,
    name: 'Semantic',
    question: 'Does the stream still mean "complete transaction lifecycle"?',
    exampleStatus: 'BREAK · Reconciliation meaning invalidated',
    channel: 'semantic-break',
    detail: 'Downstream clearing expects every transaction marker; omitted €0 markers break audit completeness.',
    width: 544,
  },
  {
    level: 5,
    name: 'Business Consequence',
    question: 'What happens to invoices, partner settlements, and compliance?',
    exampleStatus: 'LOSS · -EUR 100.00 / batch billing error',
    channel: 'semantic-break',
    detail: 'Partner clearing invoices fall short by EUR 100.00 per batch despite 100% green structural tests.',
    width: 668,
  },
];

export function mountChangePropagation(container: HTMLElement): SceneHandle {
  const stageEl = container.querySelector<HTMLElement>('[data-kem-stage]');
  const inspectorEl = container.querySelector<HTMLElement>('[data-kem-inspector]');
  const liveEl = container.querySelector<HTMLElement>('[data-kem-live]');
  const levelBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-prop-level]'));
  if (!stageEl) return { destroy: () => {} };

  let activeLevel = 4;

  const { svg, root } = createBaseSvg(
    740,
    380,
    '5-level semantic change blast radius from Structural through Contractual, Behavioural, Semantic, to Business Consequence',
    'prop',
    true
  );
  stageEl.innerHTML = '';
  stageEl.appendChild(svg);

  function syncUi() {
    levelBtns.forEach((btn) => {
      const lv = Number(btn.getAttribute('data-prop-level'));
      const active = lv === activeLevel;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-copper', active && lv >= 3);
    });
  }

  function renderInspector() {
    if (!inspectorEl) return;
    const item = LEVELS.find((l) => l.level === activeLevel) ?? LEVELS[3];
    const st = SEMANTIC_STYLES[item.channel];
    inspectorEl.innerHTML = `
      <div>
        <div class="kem-inspector-meta">LEVEL 0${item.level}/05 · ${item.name.toUpperCase()} BLAST LAYER · ${item.exampleStatus}</div>
        <div class="kem-inspector-title">${item.question}</div>
        <p class="kem-inspector-body">${item.detail}</p>
      </div>
      <span class="kem-badge ${st.badgeClass}">${st.glyph} ${item.exampleStatus.split(' · ')[0]}</span>
    `;
  }

  function drawScene() {
    clearGroup(root);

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
        'SINGLE CODE EDIT: "drop events where amount_cents == 0"'
      )
    );
    root.appendChild(svgBadge(526, 20, 'semantic-break', 'BLAST RADIUS: L1 → L5', 184));

    const centerX = 370;
    const startY = 66;
    const rowH = 54;

    LEVELS.forEach((lv, idx) => {
      const y = startY + idx * (rowH + 6);
      const x = centerX - lv.width / 2;
      const isSelected = lv.level === activeLevel;
      const st = SEMANTIC_STYLES[lv.channel];

      const g = svgEl('g');
      g.appendChild(
        svgEl('rect', {
          x,
          y,
          width: lv.width,
          height: rowH,
          rx: 5,
          fill: isSelected ? KEM_PALETTE.card : lv.level >= 4 ? 'rgba(184, 74, 30, 0.06)' : KEM_PALETTE.inset,
          stroke: isSelected ? KEM_PALETTE.copper : st.stroke,
          'stroke-width': isSelected ? 2.4 : 1.5,
          'stroke-dasharray': lv.channel === 'semantic-break' ? '6 4' : undefined,
        })
      );

      g.appendChild(
        svgEl(
          'text',
          {
            x: x + 12,
            y: y + 21,
            fill: KEM_PALETTE.ink,
            'font-family': 'var(--font-sans)',
            'font-size': 12.5,
            'font-weight': 700,
          },
          `L${lv.level} · ${lv.name}`
        )
      );

      g.appendChild(
        svgEl(
          'text',
          {
            x: x + 12,
            y: y + 39,
            fill: st.text,
            'font-family': 'var(--font-mono)',
            'font-size': 10,
            'font-weight': 600,
          },
          lv.exampleStatus
        )
      );

      if (lv.level >= 4) {
        g.appendChild(
          svgEl('path', {
            d: fractureWavePath({ x: x + lv.width - 78, y: y + 27 }, { x: x + lv.width - 14, y: y + 27 }, 4, 6),
            fill: 'none',
            stroke: KEM_PALETTE.copper,
            'stroke-width': 1.8,
          })
        );
      }

      makeSvgButton(g, `Inspect Level ${lv.level}: ${lv.name}`, isSelected, () => {
        activeLevel = lv.level;
        syncUi();
        renderInspector();
        preserveSvgFocus(svg, drawScene);
        announceStatus(liveEl, `Level ${lv.level} (${lv.name}): ${lv.exampleStatus}. ${lv.detail}`);
      }, `level-${lv.level}`);

      root.appendChild(g);
    });
  }

  levelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeLevel = Number(btn.getAttribute('data-prop-level')) || 1;
      syncUi();
      renderInspector();
      drawScene();
    });
  });

  syncUi();
  renderInspector();
  drawScene();
  return { destroy: () => {} };
}
