import { svgEl } from './geometry';
import type { ChannelStyle, SemanticChannel } from './types';

export const KEM_PALETTE = {
  paper: '#F6F4EE',
  card: '#FCFBF8',
  inset: '#EFECE3',
  ink: '#1C1E21',
  slate: '#4A525D',
  muted: '#5A6370',
  rule: '#D8D2C5',
  ruleStrong: '#BDB5A3',
  copper: '#B84A1E',
  copperDark: '#943915',
  verified: '#1F6B4E',
  structural: '#245A7A',
  inferred: '#8C5A12',
  private: '#3B4148',
} as const;

/** Unified semantic visual channels: always color + stroke geometry + marker + label. */
export const SEMANTIC_STYLES: Record<SemanticChannel, ChannelStyle> = {
  verified: {
    id: 'verified',
    stroke: KEM_PALETTE.verified,
    fillTint: 'rgba(31, 107, 78, 0.11)',
    text: '#144D37',
    strokeWidth: 2,
    markerEnd: 'url(#kem-arrow-verified)',
    glyph: '✓',
    badgeLabel: 'VERIFIED',
    badgeClass: 'kem-badge--verified',
  },
  structural: {
    id: 'structural',
    stroke: KEM_PALETTE.structural,
    fillTint: 'rgba(36, 90, 122, 0.10)',
    text: '#19425A',
    strokeWidth: 1.75,
    markerEnd: 'url(#kem-arrow-structural)',
    glyph: '□',
    badgeLabel: 'STRUCTURAL',
    badgeClass: 'kem-badge--structural',
  },
  'semantic-break': {
    id: 'semantic-break',
    stroke: KEM_PALETTE.copper,
    fillTint: 'rgba(184, 74, 30, 0.12)',
    text: '#822F0E',
    strokeWidth: 2.25,
    dashArray: '6 4',
    markerEnd: 'url(#kem-arrow-copper)',
    glyph: '⚠',
    badgeLabel: 'SEMANTIC BREAK',
    badgeClass: 'kem-badge--break',
  },
  inferred: {
    id: 'inferred',
    stroke: KEM_PALETTE.inferred,
    fillTint: 'rgba(140, 90, 18, 0.10)',
    text: '#6A4209',
    strokeWidth: 1.75,
    dashArray: '2 4',
    markerEnd: 'url(#kem-arrow-inferred)',
    glyph: '◌',
    badgeLabel: 'AI-INFERRED',
    badgeClass: 'kem-badge--inferred',
  },
  private: {
    id: 'private',
    stroke: KEM_PALETTE.private,
    fillTint: 'url(#kem-hatch-private)',
    text: KEM_PALETTE.ink,
    strokeWidth: 1.85,
    glyph: '⊘',
    badgeLabel: 'PRIVATE',
    badgeClass: 'kem-badge--private',
  },
  copper: {
    id: 'copper',
    stroke: KEM_PALETTE.copper,
    fillTint: 'rgba(184, 74, 30, 0.10)',
    text: '#822F0E',
    strokeWidth: 2,
    markerEnd: 'url(#kem-arrow-copper)',
    glyph: '◆',
    badgeLabel: 'ACTIVE SIGNAL',
    badgeClass: 'kem-badge--break',
  },
  flow: {
    id: 'flow',
    stroke: KEM_PALETTE.ink,
    fillTint: 'rgba(28, 30, 33, 0.06)',
    text: KEM_PALETTE.ink,
    strokeWidth: 1.75,
    dashArray: '7 5',
    markerEnd: 'url(#kem-arrow-ink)',
    glyph: '→',
    badgeLabel: 'DATA FLOW',
    badgeClass: '',
  },
};

function createArrowMarker(id: string, color: string): SVGMarkerElement {
  const marker = svgEl('marker', {
    id,
    viewBox: '0 0 10 10',
    refX: 8.5,
    refY: 5,
    markerWidth: 6.5,
    markerHeight: 6.5,
    orient: 'auto-start-reverse',
  });
  marker.appendChild(
    svgEl('path', {
      d: 'M 1 1.5 L 9 5 L 1 8.5 L 2.8 5 Z',
      fill: color,
    })
  );
  return marker;
}

/** Shared architectural <defs>: drafting grid, private cross-hatch, and semantic arrowheads. */
export function createKemDefs(idPrefix = 'kem'): SVGDefsElement {
  const defs = svgEl('defs');

  // Drafting fine grid
  const grid = svgEl('pattern', {
    id: `${idPrefix}-drafting-grid`,
    width: 24,
    height: 24,
    patternUnits: 'userSpaceOnUse',
  });
  grid.appendChild(
    svgEl('path', {
      d: 'M 24 0 L 0 0 0 24',
      fill: 'none',
      stroke: 'rgba(28, 30, 33, 0.06)',
      'stroke-width': 0.8,
    })
  );
  defs.appendChild(grid);

  // Diagonal hatch pattern for private/airgapped workspaces
  const hatch = svgEl('pattern', {
    id: 'kem-hatch-private',
    width: 8,
    height: 8,
    patternTransform: 'rotate(45 0 0)',
    patternUnits: 'userSpaceOnUse',
  });
  hatch.appendChild(
    svgEl('rect', {
      width: 8,
      height: 8,
      fill: 'rgba(59, 65, 72, 0.05)',
    })
  );
  hatch.appendChild(
    svgEl('line', {
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 8,
      stroke: 'rgba(59, 65, 72, 0.24)',
      'stroke-width': 1.5,
    })
  );
  defs.appendChild(hatch);

  defs.appendChild(createArrowMarker('kem-arrow-ink', KEM_PALETTE.ink));
  defs.appendChild(createArrowMarker('kem-arrow-verified', KEM_PALETTE.verified));
  defs.appendChild(createArrowMarker('kem-arrow-structural', KEM_PALETTE.structural));
  defs.appendChild(createArrowMarker('kem-arrow-copper', KEM_PALETTE.copper));
  defs.appendChild(createArrowMarker('kem-arrow-inferred', KEM_PALETTE.inferred));

  return defs;
}

/** Render a crisp SVG status pill (always icon/glyph + text, never color alone). */
export function svgBadge(
  x: number,
  y: number,
  channel: SemanticChannel,
  customText?: string,
  width = 118
): SVGGElement {
  const st = SEMANTIC_STYLES[channel];
  const label = `${st.glyph} ${customText ?? st.badgeLabel}`;
  const g = svgEl('g', { transform: `translate(${x}, ${y})` });
  g.appendChild(
    svgEl('rect', {
      x: 0,
      y: 0,
      width,
      height: 22,
      rx: 3,
      fill: KEM_PALETTE.card,
      stroke: st.stroke,
      'stroke-width': 1.25,
      'stroke-dasharray': st.dashArray,
    })
  );
  g.appendChild(
    svgEl(
      'text',
      {
        x: 8,
        y: 14.5,
        fill: st.text,
        'font-family': 'var(--font-mono)',
        'font-size': 10,
        'font-weight': 600,
        'letter-spacing': '0.04em',
      },
      label
    )
  );
  return g;
}
