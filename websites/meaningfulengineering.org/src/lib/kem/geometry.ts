import type { IsoBoxSpec, IsoFaces, Point2D, Point3D } from './types';

const COS30 = 0.8660254;
const SIN30 = 0.5;

export interface ProjectionConfig {
  originX: number;
  originY: number;
  scale?: number;
}

/** Orthographic axonometric projection (+X right-down, +Y left-down, +Z up). */
export function projectIso(p: Point3D, cfg: ProjectionConfig): Point2D {
  const s = cfg.scale ?? 1;
  return {
    x: cfg.originX + (p.x - p.y) * COS30 * s,
    y: cfg.originY + (p.x + p.y) * SIN30 * s - p.z * s,
  };
}

export function pts(points: Point2D[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerp3D(a: Point3D, b: Point3D, t: number): Point3D {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

export function add3D(a: Point3D, b: Point3D): Point3D {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scale3D(a: Point3D, factor: number): Point3D {
  return { x: a.x * factor, y: a.y * factor, z: a.z * factor };
}

export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

/** Build isometric top, left, and right faces + outer silhouette path for a box. */
export function isoBoxFaces(box: IsoBoxSpec, cfg: ProjectionConfig): IsoFaces {
  const { x, y, z } = box.origin;
  const { x: dx, y: dy, z: dz } = box.size;

  const topBack = projectIso({ x, y, z: z + dz }, cfg);
  const topRight = projectIso({ x: x + dx, y, z: z + dz }, cfg);
  const topFront = projectIso({ x: x + dx, y: y + dy, z: z + dz }, cfg);
  const topLeft = projectIso({ x, y: y + dy, z: z + dz }, cfg);

  const botRight = projectIso({ x: x + dx, y, z }, cfg);
  const botFront = projectIso({ x: x + dx, y: y + dy, z }, cfg);
  const botLeft = projectIso({ x, y: y + dy, z }, cfg);

  const topCenter = projectIso({ x: x + dx * 0.5, y: y + dy * 0.5, z: z + dz }, cfg);
  const bottomCenter = projectIso({ x: x + dx * 0.5, y: y + dy * 0.5, z }, cfg);

  return {
    top: pts([topBack, topRight, topFront, topLeft]),
    left: pts([topLeft, topFront, botFront, botLeft]),
    right: pts([topFront, topRight, botRight, botFront]),
    outline: [
      `M ${topBack.x.toFixed(1)} ${topBack.y.toFixed(1)}`,
      `L ${topRight.x.toFixed(1)} ${topRight.y.toFixed(1)}`,
      `L ${botRight.x.toFixed(1)} ${botRight.y.toFixed(1)}`,
      `L ${botFront.x.toFixed(1)} ${botFront.y.toFixed(1)}`,
      `L ${botLeft.x.toFixed(1)} ${botLeft.y.toFixed(1)}`,
      `L ${topLeft.x.toFixed(1)} ${topLeft.y.toFixed(1)}`,
      'Z',
    ].join(' '),
    topCenter,
    bottomCenter,
    corners: {
      topBack,
      topRight,
      topFront,
      topLeft,
      botRight,
      botFront,
      botLeft,
    },
  };
}

/** Isometric datum plane quadrilateral at height z. */
export function isoPlanePoints(
  x: number,
  y: number,
  dx: number,
  dy: number,
  z: number,
  cfg: ProjectionConfig
): string {
  return pts([
    projectIso({ x, y, z }, cfg),
    projectIso({ x: x + dx, y, z }, cfg),
    projectIso({ x: x + dx, y: y + dy, z }, cfg),
    projectIso({ x, y: y + dy, z }, cfg),
  ]);
}

/** Orthogonal-feel curved SVG spline between two 2D points. */
export function smoothCurvePath(a: Point2D, b: Point2D, arcLift = 0): string {
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5 - arcLift;
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** Jagged semantic fracture line between two points to encode broken contracts without color alone. */
export function fractureWavePath(a: Point2D, b: Point2D, amplitude = 5, teeth = 5): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const parts: string[] = [`M ${a.x.toFixed(1)} ${a.y.toFixed(1)}`];
  for (let i = 1; i < teeth; i++) {
    const t = i / teeth;
    const sign = i % 2 === 0 ? -1 : 1;
    const px = a.x + dx * t + nx * amplitude * sign;
    const py = a.y + dy * t + ny * amplitude * sign;
    parts.push(`L ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  parts.push(`L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  return parts.join(' ');
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | undefined> = {},
  textContent?: string
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined) {
      el.setAttribute(k, String(v));
    }
  }
  if (textContent !== undefined) {
    el.textContent = textContent;
  }
  return el;
}
