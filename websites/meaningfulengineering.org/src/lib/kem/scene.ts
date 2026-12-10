import { svgEl } from './geometry';
import { createKemDefs, KEM_PALETTE } from './notation';

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Observe reduced-motion preference changes cleanly. */
export function onReducedMotionChange(cb: (reduced: boolean) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const handler = () => cb(mq.matches);
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}

/** Pause continuous offscreen kinetic loops automatically when scrolled out of view. */
export function observeElementVisibility(
  el: Element,
  onVisibilityChange: (visible: boolean) => void
): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onVisibilityChange(true);
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        onVisibilityChange(entry.isIntersecting);
      }
    },
    { threshold: 0.08 }
  );
  observer.observe(el);
  return () => observer.disconnect();
}

/** Create base SVG viewport with architectural drafting grid and shared defs. */
export function createBaseSvg(
  viewBoxWidth: number,
  viewBoxHeight: number,
  ariaLabel: string,
  defsIdPrefix = 'kem',
  interactive = false
): { svg: SVGSVGElement; root: SVGGElement } {
  const svg = svgEl('svg', {
    viewBox: `0 0 ${viewBoxWidth} ${viewBoxHeight}`,
    role: interactive ? 'group' : 'img',
    'aria-label': ariaLabel,
    xmlns: 'http://www.w3.org/2000/svg',
  });

  svg.appendChild(createKemDefs(defsIdPrefix));

  // Drafting paper background + grid
  svg.appendChild(
    svgEl('rect', {
      x: 0,
      y: 0,
      width: viewBoxWidth,
      height: viewBoxHeight,
      fill: KEM_PALETTE.card,
    })
  );
  svg.appendChild(
    svgEl('rect', {
      x: 0,
      y: 0,
      width: viewBoxWidth,
      height: viewBoxHeight,
      fill: `url(#${defsIdPrefix}-drafting-grid)`,
    })
  );

  const root = svgEl('g');
  svg.appendChild(root);
  return { svg, root };
}

/** Re-render an SVG scene while preserving keyboard focus on the activated node. */
export function preserveSvgFocus(svg: SVGSVGElement, redraw: () => void): void {
  const active = document.activeElement;
  const focusedNodeId =
    active instanceof Element && svg.contains(active) ? active.getAttribute('data-kem-node-id') : null;
  redraw();
  if (focusedNodeId) {
    const next = svg.querySelector<SVGElement>(`[data-kem-node-id="${focusedNodeId}"]`);
    next?.focus();
  }
}

/** Make an SVG group behave as an accessible keyboard button. */
export function makeSvgButton(
  g: SVGGElement,
  label: string,
  selected: boolean,
  onActivate: () => void,
  nodeId?: string
): void {
  g.classList.add('kem-node-btn');
  if (nodeId) {
    g.setAttribute('data-kem-node-id', nodeId);
  }
  g.setAttribute('tabindex', '0');
  g.setAttribute('role', 'button');
  g.setAttribute('aria-label', label);
  g.setAttribute('aria-pressed', String(selected));
  g.addEventListener('click', (e) => {
    e.stopPropagation();
    onActivate();
  });
  g.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate();
    }
  });
}

/** Clear an SVG group cleanly before re-rendering declarative geometry. */
export function clearGroup(g: SVGGElement): void {
  while (g.firstChild) {
    g.removeChild(g.firstChild);
  }
}

export function announceStatus(liveEl: HTMLElement | null, message: string): void {
  if (liveEl) {
    liveEl.textContent = message;
  }
}
