export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export type SemanticChannel =
  | 'verified'
  | 'structural'
  | 'semantic-break'
  | 'inferred'
  | 'private'
  | 'copper'
  | 'flow';

export interface ChannelStyle {
  id: SemanticChannel;
  stroke: string;
  fillTint: string;
  text: string;
  strokeWidth: number;
  dashArray?: string;
  markerEnd?: string;
  glyph: string;
  badgeLabel: string;
  badgeClass: string;
}

export interface IsoBoxSpec {
  origin: Point3D;
  size: Point3D;
}

export interface IsoFaces {
  top: string;
  left: string;
  right: string;
  outline: string;
  topCenter: Point2D;
  bottomCenter: Point2D;
  corners: {
    topBack: Point2D;
    topRight: Point2D;
    topFront: Point2D;
    topLeft: Point2D;
    botRight: Point2D;
    botFront: Point2D;
    botLeft: Point2D;
  };
}

export interface SceneHandle {
  destroy: () => void;
}
