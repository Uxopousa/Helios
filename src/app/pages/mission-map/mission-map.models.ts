import { Coordinate } from "../../services/coordinates";

export type RectangleDrawingEvent =
  | { phase: "start"; start: Coordinate }
  | { phase: "preview" | "complete"; start: Coordinate; end: Coordinate };

export interface PolygonVertexMovement {
  index: number;
  position: Coordinate;
}

export interface MissionItemPosition extends Coordinate {
  seq: number;
}
