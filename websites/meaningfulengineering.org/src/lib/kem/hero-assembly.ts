import {
  add3D,
  easeInOutCubic,
  isoBoxFaces,
  isoPlanePoints,
  lerp,
  projectIso,
  scale3D,
  smoothCurvePath,
  svgEl,
} from './geometry';
import { KEM_PALETTE, SEMANTIC_STYLES, svgBadge } from './notation';
import {
  announceStatus,
  clearGroup,
  createBaseSvg,
  makeSvgButton,
  observeElementVisibility,
  onReducedMotionChange,
  prefersReducedMotion,
  preserveSvgFocus,
} from './scene';
import type { Point3D, SceneHandle, SemanticChannel } from './types';

export interface HeroComponentSpec {
  id: 'intent' | 'contract' | 'kernel' | 'evidence' | 'external';
  code: string;
  name: string;
  responsibility: string;
  authority: SemanticChannel;
  authorityText: string;
  invariant: string;
  failureIfDecoupled: string;
  assembledOrigin: Point3D;
  explodedDelta: Point3D;
  size: Point3D;
  topFill: string;
  leftFill: string;
  rightFill: string;
}

export interface HeroStageSpec {
  step: number;
  code: string;
  title: string;
  summary: string;
  defaultExplode: number;
  showResponsibilities: boolean;
  showConnections: boolean;
  showFlow: boolean;
  showPulse: boolean;
  showExternalBridge: boolean;
}

export const HERO_COMPONENTS: HeroComponentSpec[] = [
  {
    id: 'intent',
    code: 'M1',
    name: 'Authoritative Intent',
    responsibility: 'Declares why a capability exists, its domain constraints, and human acceptance criteria.',
    authority: 'structural',
    authorityText: 'Authoritative human / spec record (SpecsCore)',
    invariant: 'specscore://tx-feed/settlement-completeness#v1',
    failureIfDecoupled: 'Engineers optimize syntax locally while violating unstated domain guarantees.',
    assembledOrigin: { x: -105, y: -95, z: 26 },
    explodedDelta: { x: -56, y: -42, z: 34 },
    size: { x: 86, y: 66, z: 36 },
    topFill: '#EFECE3',
    leftFill: '#E1DDD1',
    rightFill: '#CFC9B9',
  },
  {
    id: 'contract',
    code: 'M2',
    name: 'Interface Contract',
    responsibility: 'Binds schema shapes, nullability, units, and behavioral guarantees at service ports.',
    authority: 'copper',
    authorityText: 'Machine-readable flange & boundary guarantee (OpenFlange)',
    invariant: 'openflange.org/pipe/v0.1 :: amount_cents + lifecycle_completeness',
    failureIfDecoupled: 'Structural JSON checks pass green while downstream business totals silently break.',
    assembledOrigin: { x: -12, y: -52, z: 40 },
    explodedDelta: { x: 8, y: -62, z: 62 },
    size: { x: 74, y: 58, z: 24 },
    topFill: '#F7E7DF',
    leftFill: '#ECCAB9',
    rightFill: '#DFB19A',
  },
  {
    id: 'kernel',
    code: 'M3',
    name: 'Deterministic Core',
    responsibility: 'Executes pure transformations and records static/runtime dependency topology (CodeGrapher).',
    authority: 'structural',
    authorityText: 'Compiled runtime + deterministic AST symbol index',
    invariant: 'ingr://tx-feed-producer/filter -> clearing-ledger/aggregate',
    failureIfDecoupled: 'AI coding agents edit isolated functions blind to cross-repo blast radius.',
    assembledOrigin: { x: -46, y: 20, z: 10 },
    explodedDelta: { x: -44, y: 42, z: 18 },
    size: { x: 98, y: 74, z: 42 },
    topFill: '#E3ECF1',
    leftFill: '#CEDEE7',
    rightFill: '#B6CDD9',
  },
  {
    id: 'evidence',
    code: 'M4',
    name: 'Verification Ledger',
    responsibility: 'Replays before/after behavioral fixtures and stamps signed deterministic evidence (Rehearse).',
    authority: 'verified',
    authorityText: 'Deterministic differential verification proof',
    invariant: 'rehearse://baseline(EUR 500.00) vs proposed(EUR 400.00) -> DELTA -EUR 100.00',
    failureIfDecoupled: 'Only mocked unit tests pass; semantic regressions surface later in production invoices.',
    assembledOrigin: { x: 64, y: 22, z: 12 },
    explodedDelta: { x: 64, y: 46, z: 42 },
    size: { x: 84, y: 66, z: 32 },
    topFill: '#E1EFE8',
    leftFill: '#C8E1D5',
    rightFill: '#AFD1C1',
  },
  {
    id: 'external',
    code: 'EXT',
    name: 'External Downstream System',
    responsibility: 'Independent consumer ledger relying on semantic invariants across organizational boundaries.',
    authority: 'verified',
    authorityText: 'Federated external system linked by URI',
    invariant: 'ext://clearing-partner/settlement-batch#expect-all-events',
    failureIfDecoupled: 'Upstream changes silently under-report partner fees by EUR 100.00 per batch.',
    assembledOrigin: { x: 132, y: -84, z: 14 },
    explodedDelta: { x: 46, y: -36, z: 26 },
    size: { x: 68, y: 64, z: 34 },
    topFill: '#FCFBF8',
    leftFill: '#EAE6DB',
    rightFill: '#D8D2C5',
  },
];

export const HERO_STAGES: HeroStageSpec[] = [
  {
    step: 1,
    code: '01',
    title: 'Exploded Components',
    summary: 'Five distinct architectural responsibilities rendered in separation before coupling.',
    defaultExplode: 1,
    showResponsibilities: false,
    showConnections: false,
    showFlow: false,
    showPulse: false,
    showExternalBridge: false,
  },
  {
    step: 2,
    code: '02',
    title: 'Assigned Responsibilities',
    summary: 'Each module declares explicit ownership: intent, port contract, core graph, ledger, external consumer.',
    defaultExplode: 0.85,
    showResponsibilities: true,
    showConnections: false,
    showFlow: false,
    showPulse: false,
    showExternalBridge: false,
  },
  {
    step: 3,
    code: '03',
    title: 'Structural & Semantic Links',
    summary: 'Solid steel lines bind syntax and calls; dashed copper lines expose semantic guarantees.',
    defaultExplode: 0.65,
    showResponsibilities: true,
    showConnections: true,
    showFlow: false,
    showPulse: false,
    showExternalBridge: false,
  },
  {
    step: 4,
    code: '04',
    title: 'Mechanical Assembly',
    summary: 'Modules converge into a single verifiable system datum without losing boundary identity.',
    defaultExplode: 0,
    showResponsibilities: true,
    showConnections: true,
    showFlow: false,
    showPulse: false,
    showExternalBridge: false,
  },
  {
    step: 5,
    code: '05',
    title: 'Live Information Flow',
    summary: 'Events and semantic signals traverse from Intent and Contract through Deterministic Core to Evidence.',
    defaultExplode: 0,
    showResponsibilities: true,
    showConnections: true,
    showFlow: true,
    showPulse: false,
    showExternalBridge: false,
  },
  {
    step: 6,
    code: '06',
    title: 'Verification Pulse',
    summary: 'Differential rehearsal radiates deterministic proof back across Contract and Intent.',
    defaultExplode: 0,
    showResponsibilities: true,
    showConnections: true,
    showFlow: true,
    showPulse: true,
    showExternalBridge: false,
  },
  {
    step: 7,
    code: '07',
    title: 'External System Coupling',
    summary: 'Verified meaning bridges cleanly across organizational boundaries via open URIs.',
    defaultExplode: 0,
    showResponsibilities: true,
    showConnections: true,
    showFlow: true,
    showPulse: true,
    showExternalBridge: true,
  },
];

export function mountHeroAssembly(container: HTMLElement): SceneHandle {
  const stageEl = container.querySelector<HTMLElement>('[data-kem-stage]');
  const inspectorEl = container.querySelector<HTMLElement>('[data-kem-inspector]');
  const liveEl = container.querySelector<HTMLElement>('[data-kem-live]');
  const playBtn = container.querySelector<HTMLButtonElement>('[data-hero-play]');
  const replayBtn = container.querySelector<HTMLButtonElement>('[data-hero-replay]');
  const explodeSlider = container.querySelector<HTMLInputElement>('[data-hero-explode]');
  const explodeLabel = container.querySelector<HTMLElement>('[data-hero-explode-val]');
  const stepBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-hero-step]'));

  if (!stageEl) {
    return { destroy: () => {} };
  }

  const reducedInitial = prefersReducedMotion();
  let currentStageIdx = reducedInitial ? 6 : 0; // Start stage 1 for kinetic tour, or stage 7 static when reduced-motion
  let manualExplode: number | null = null;
  let currentExplode = HERO_STAGES[currentStageIdx].defaultExplode;
  let selectedId: HeroComponentSpec['id'] = 'contract';
  let isPlaying = !reducedInitial;
  let isVisible = true;
  let stageElapsed = 0;
  let pulsePhase = 0;
  let lastTs = 0;
  let rafId = 0;

  const { svg, root } = createBaseSvg(740, 490, '7-stage kinetic engineering assembly diagram', 'hero', true);
  stageEl.innerHTML = '';
  stageEl.appendChild(svg);

  const proj = { originX: 344, originY: 274, scale: 0.9 };

  function renderInspector() {
    if (!inspectorEl) return;
    const comp = HERO_COMPONENTS.find((c) => c.id === selectedId) ?? HERO_COMPONENTS[1];
    const st = SEMANTIC_STYLES[comp.authority];
    const stage = HERO_STAGES[currentStageIdx];
    inspectorEl.innerHTML = `
      <div>
        <div class="kem-inspector-meta">STAGE ${stage.code}/07 · ${stage.title.toUpperCase()} · COMPONENT ${comp.code}</div>
        <div class="kem-inspector-title">${comp.name}</div>
        <p class="kem-inspector-body">${comp.responsibility} <strong>Invariant:</strong> <code>${comp.invariant}</code></p>
        <p class="kem-inspector-body" style="margin-top:4px;"><strong>If decoupled:</strong> ${comp.failureIfDecoupled}</p>
      </div>
      <span class="kem-badge ${st.badgeClass}">${st.glyph} ${comp.authorityText.split(' (')[0]}</span>
    `;
  }

  function syncControlUi() {
    const stage = HERO_STAGES[currentStageIdx];
    stepBtns.forEach((btn, idx) => {
      const active = idx === currentStageIdx;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
    });
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', String(isPlaying));
      playBtn.textContent = isPlaying ? '❚❚ Pause' : '▶ Play';
    }
    if (explodeSlider) {
      const pct = Math.round(currentExplode * 100);
      explodeSlider.value = String(pct);
      if (explodeLabel) explodeLabel.textContent = `${pct}%`;
    }
    const subEl = container.querySelector<HTMLElement>('[data-kem-plate-sub]');
    if (subEl) {
      subEl.textContent = `Stage ${stage.code}/07 — ${stage.title}`;
    }
  }

  function drawScene() {
    clearGroup(root);
    const stage = HERO_STAGES[currentStageIdx];
    const explode = currentExplode;

    // 1. Datum coordinate base grid plate
    const datum = svgEl('polygon', {
      points: isoPlanePoints(-140, -135, 345, 270, 0, proj),
      fill: KEM_PALETTE.inset,
      stroke: KEM_PALETTE.ruleStrong,
      'stroke-width': 1.25,
      'stroke-dasharray': '5 4',
    });
    root.appendChild(datum);

    // Axis ticks on datum
    const axisOrigin = projectIso({ x: -136, y: 128, z: 0 }, proj);
    const axisX = projectIso({ x: 185, y: 128, z: 0 }, proj);
    const axisY = projectIso({ x: -136, y: -125, z: 0 }, proj);
    root.appendChild(
      svgEl('line', {
        x1: axisOrigin.x,
        y1: axisOrigin.y,
        x2: axisX.x,
        y2: axisX.y,
        stroke: KEM_PALETTE.ruleStrong,
        'stroke-width': 1,
      })
    );
    root.appendChild(
      svgEl('line', {
        x1: axisOrigin.x,
        y1: axisOrigin.y,
        x2: axisY.x,
        y2: axisY.y,
        stroke: KEM_PALETTE.ruleStrong,
        'stroke-width': 1,
      })
    );

    // Compute live 3D origins + 2D faces
    const computed = HERO_COMPONENTS.map((comp) => {
      const pos = add3D(comp.assembledOrigin, scale3D(comp.explodedDelta, easeInOutCubic(explode)));
      const faces = isoBoxFaces({ origin: pos, size: comp.size }, proj);
      const center = projectIso(
        {
          x: pos.x + comp.size.x * 0.5,
          y: pos.y + comp.size.y * 0.5,
          z: pos.z + comp.size.z * 0.5,
        },
        proj
      );
      const shadowOrigin = { x: pos.x, y: pos.y, z: 0 };
      const shadowPoly = isoPlanePoints(
        shadowOrigin.x,
        shadowOrigin.y,
        comp.size.x,
        comp.size.y,
        0,
        proj
      );
      return { comp, pos, faces, center, shadowPoly };
    });

    // Drop shadows on datum
    for (const item of computed) {
      root.appendChild(
        svgEl('polygon', {
          points: item.shadowPoly,
          fill: 'rgba(28, 30, 33, 0.06)',
          stroke: 'rgba(28, 30, 33, 0.14)',
          'stroke-width': 0.8,
          'stroke-dasharray': '2 2',
        })
      );
    }

    const byId = Object.fromEntries(computed.map((c) => [c.comp.id, c])) as Record<
      HeroComponentSpec['id'],
      (typeof computed)[number]
    >;

    // Painter's depth order (back to front: x + y ascending, then z)
    const sorted = [...computed].sort((a, b) => {
      const da = a.pos.x + a.pos.y + a.pos.z * 0.15;
      const db = b.pos.x + b.pos.y + b.pos.z * 0.15;
      return da - db;
    });

    // Helper to draw directed connection paths
    const drawLink = (
      from: (typeof computed)[number],
      to: (typeof computed)[number],
      channel: SemanticChannel,
      lift: number,
      animateDot: boolean,
      phaseOffset: number
    ) => {
      const st = SEMANTIC_STYLES[channel];
      const d = smoothCurvePath(from.faces.topCenter, to.faces.topCenter, lift);
      root.appendChild(
        svgEl('path', {
          d,
          fill: 'none',
          stroke: st.stroke,
          'stroke-width': st.strokeWidth,
          'stroke-dasharray': st.dashArray,
          'marker-end': st.markerEnd,
          class: animateDot && !prefersReducedMotion() ? 'kem-flow-animated' : undefined,
        })
      );
      if (animateDot && !prefersReducedMotion()) {
        const t = (pulsePhase + phaseOffset) % 1;
        const p0 = from.faces.topCenter;
        const p2 = to.faces.topCenter;
        const p1 = { x: (p0.x + p2.x) * 0.5, y: (p0.y + p2.y) * 0.5 - lift };
        const qx = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x;
        const qy = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y;
        root.appendChild(
          svgEl('circle', {
            cx: qx.toFixed(1),
            cy: qy.toFixed(1),
            r: 4,
            fill: st.stroke,
            stroke: KEM_PALETTE.card,
            'stroke-width': 1.4,
          })
        );
      }
    };

    // Draw Verification Pulse under upper faces when stage >= 6
    if (stage.showPulse) {
      const evCenter = byId.evidence.faces.topCenter;
      const r1 = prefersReducedMotion() ? 42 : 24 + ((pulsePhase * 42) % 42);
      const r2 = prefersReducedMotion() ? 66 : 24 + (((pulsePhase + 0.5) * 42) % 42);
      for (const r of [r1, r2]) {
        const alpha = prefersReducedMotion() ? 0.35 : Math.max(0.12, 1 - (r - 24) / 42);
        root.appendChild(
          svgEl('ellipse', {
            cx: evCenter.x,
            cy: evCenter.y,
            rx: r * 1.35,
            ry: r * 0.78,
            fill: 'none',
            stroke: KEM_PALETTE.verified,
            'stroke-width': 1.6,
            'stroke-dasharray': '4 3',
            opacity: alpha.toFixed(2),
          })
        );
      }
    }

    // Draw components in painter's order
    for (const item of sorted) {
      const { comp, faces } = item;
      const isSelected = comp.id === selectedId;
      const g = svgEl('g');

      g.appendChild(
        svgEl('polygon', {
          points: faces.left,
          fill: comp.leftFill,
          stroke: isSelected ? KEM_PALETTE.copper : KEM_PALETTE.ink,
          'stroke-width': isSelected ? 2 : 1.2,
          'stroke-linejoin': 'round',
        })
      );
      g.appendChild(
        svgEl('polygon', {
          points: faces.right,
          fill: comp.rightFill,
          stroke: isSelected ? KEM_PALETTE.copper : KEM_PALETTE.ink,
          'stroke-width': isSelected ? 2 : 1.2,
          'stroke-linejoin': 'round',
        })
      );
      g.appendChild(
        svgEl('polygon', {
          points: faces.top,
          fill: comp.topFill,
          stroke: isSelected ? KEM_PALETTE.copper : KEM_PALETTE.ink,
          'stroke-width': isSelected ? 2.2 : 1.35,
          'stroke-linejoin': 'round',
        })
      );

      // Structural surface detail per module so they aren't uniform cubes
      if (comp.id === 'contract') {
        g.appendChild(
          svgEl('ellipse', {
            cx: faces.topCenter.x,
            cy: faces.topCenter.y,
            rx: 15,
            ry: 8.5,
            fill: 'none',
            stroke: KEM_PALETTE.copper,
            'stroke-width': 1.5,
            'stroke-dasharray': '3 2',
          })
        );
      } else if (comp.id === 'kernel') {
        const c = faces.topCenter;
        g.appendChild(
          svgEl('line', {
            x1: c.x - 18,
            y1: c.y,
            x2: c.x + 18,
            y2: c.y,
            stroke: KEM_PALETTE.structural,
            'stroke-width': 1.6,
          })
        );
        g.appendChild(
          svgEl('line', {
            x1: c.x,
            y1: c.y - 10,
            x2: c.x,
            y2: c.y + 10,
            stroke: KEM_PALETTE.structural,
            'stroke-width': 1.6,
          })
        );
      } else if (comp.id === 'evidence') {
        g.appendChild(
          svgEl(
            'text',
            {
              x: faces.topCenter.x,
              y: faces.topCenter.y + 4,
              'text-anchor': 'middle',
              fill: KEM_PALETTE.verified,
              'font-family': 'var(--font-mono)',
              'font-size': 12,
              'font-weight': 700,
            },
            stage.showPulse ? '✓ PROOF' : 'LEDGER'
          )
        );
      }

      // Component code stamp on top face
      g.appendChild(
        svgEl(
          'text',
          {
            x: faces.corners.topLeft.x + 14,
            y: faces.topCenter.y + 2,
            fill: KEM_PALETTE.ink,
            'font-family': 'var(--font-mono)',
            'font-size': 10.5,
            'font-weight': 700,
          },
          comp.code
        )
      );

      // Stage >= 2 responsibility leader labels
      if (stage.showResponsibilities) {
        const isBottom = comp.id === 'kernel' || comp.id === 'evidence';
        const labelX = faces.topCenter.x;
        const labelY = isBottom
          ? faces.corners.botFront.y + 20
          : faces.corners.topBack.y - 12;
        const anchor = 'middle';

        g.appendChild(
          svgEl('line', {
            x1: faces.topCenter.x,
            y1: isBottom ? faces.corners.botFront.y : faces.topCenter.y - 6,
            x2: labelX,
            y2: isBottom ? labelY - 10 : labelY + 4,
            stroke: isSelected ? KEM_PALETTE.copper : KEM_PALETTE.slate,
            'stroke-width': 1,
            'stroke-dasharray': '2 2',
          })
        );
        g.appendChild(
          svgEl(
            'text',
            {
              x: labelX,
              y: labelY,
              'text-anchor': anchor,
              fill: isSelected ? KEM_PALETTE.copperDark : KEM_PALETTE.ink,
              'font-family': 'var(--font-sans)',
              'font-size': 11.5,
              'font-weight': isSelected ? 700 : 600,
            },
            comp.name
          )
        );
      }

      makeSvgButton(g, `Inspect ${comp.name} (${comp.code})`, isSelected, () => {
        selectedId = comp.id;
        renderInspector();
        preserveSvgFocus(svg, drawScene);
        announceStatus(liveEl, `Inspecting ${comp.name}: ${comp.responsibility}`);
      }, comp.id);

      root.appendChild(g);
    }

    // Connections drawn cleanly over faces
    if (stage.showConnections) {
      drawLink(byId.intent, byId.contract, 'structural', 28, stage.showFlow, 0);
      drawLink(byId.contract, byId.kernel, 'copper', 22, stage.showFlow, 0.25);
      drawLink(byId.kernel, byId.evidence, 'verified', 24, stage.showFlow, 0.55);
      drawLink(byId.evidence, byId.intent, 'verified', 58, stage.showPulse, 0.8);
    }

    if (stage.showExternalBridge) {
      drawLink(byId.contract, byId.external, 'verified', 36, stage.showFlow, 0.4);
      root.appendChild(svgBadge(456, 36, 'verified', 'URI COUPLED', 112));
    }

    // Stage plate caption bar inside SVG
    root.appendChild(
      svgEl(
        'text',
        {
          x: 24,
          y: 36,
          fill: KEM_PALETTE.ink,
          'font-family': 'var(--font-mono)',
          'font-size': 11,
          'font-weight': 600,
        },
        `STAGE ${stage.code} · ${stage.title.toUpperCase()}`
      )
    );
    root.appendChild(
      svgEl(
        'text',
        {
          x: 24,
          y: 54,
          fill: KEM_PALETTE.slate,
          'font-family': 'var(--font-sans)',
          'font-size': 11.5,
        },
        stage.summary
      )
    );

    // Legend strip bottom-left (shape + text, never color alone)
    root.appendChild(svgBadge(22, 398, 'structural', 'STRUCTURAL CALL', 132));
    root.appendChild(svgBadge(162, 398, 'copper', 'SEMANTIC GUARANTEE', 148));
    root.appendChild(svgBadge(318, 398, 'verified', 'REHEARSE PROOF', 132));
  }

  function setStage(idx: number, resetManual = true) {
    currentStageIdx = ((idx % HERO_STAGES.length) + HERO_STAGES.length) % HERO_STAGES.length;
    stageElapsed = 0;
    if (resetManual) {
      manualExplode = null;
    }
    syncControlUi();
    renderInspector();
    const stage = HERO_STAGES[currentStageIdx];
    announceStatus(liveEl, `Stage ${stage.step} of 7: ${stage.title}. ${stage.summary}`);
  }

  // Event bindings
  stepBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      isPlaying = false;
      setStage(idx);
      currentExplode = HERO_STAGES[currentStageIdx].defaultExplode;
      syncControlUi();
      drawScene();
    });
  });

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (prefersReducedMotion()) {
        isPlaying = false;
        setStage((currentStageIdx + 1) % HERO_STAGES.length);
        currentExplode = HERO_STAGES[currentStageIdx].defaultExplode;
        syncControlUi();
        drawScene();
        return;
      }
      isPlaying = !isPlaying;
      syncControlUi();
      announceStatus(liveEl, isPlaying ? 'Hero assembly playback resumed.' : 'Hero assembly paused.');
    });
  }

  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      manualExplode = null;
      setStage(0);
      currentExplode = HERO_STAGES[0].defaultExplode;
      isPlaying = !prefersReducedMotion();
      syncControlUi();
      drawScene();
    });
  }

  if (explodeSlider) {
    explodeSlider.addEventListener('input', () => {
      const val = Number(explodeSlider.value) / 100;
      manualExplode = val;
      currentExplode = val;
      isPlaying = false;
      syncControlUi();
      drawScene();
    });
  }

  function tick(ts: number) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;

    if (isVisible && isPlaying && !prefersReducedMotion()) {
      pulsePhase = (pulsePhase + dt * 0.45) % 1;
      stageElapsed += dt;
      if (stageElapsed >= 3.2) {
        setStage((currentStageIdx + 1) % HERO_STAGES.length, false);
      }
      const targetExplode = manualExplode ?? HERO_STAGES[currentStageIdx].defaultExplode;
      currentExplode = lerp(currentExplode, targetExplode, Math.min(1, dt * 4.5));
      if (!(document.activeElement && svg.contains(document.activeElement))) {
        drawScene();
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  const stopVisibility = observeElementVisibility(container, (visible) => {
    isVisible = visible;
  });
  const stopMotionWatch = onReducedMotionChange((reduced) => {
    if (reduced) {
      isPlaying = false;
      currentExplode = HERO_STAGES[currentStageIdx].defaultExplode;
    }
    syncControlUi();
    drawScene();
  });

  syncControlUi();
  renderInspector();
  drawScene();
  rafId = requestAnimationFrame(tick);

  return {
    destroy: () => {
      cancelAnimationFrame(rafId);
      stopVisibility();
      stopMotionWatch();
    },
  };
}
