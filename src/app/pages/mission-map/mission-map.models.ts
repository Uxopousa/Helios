import { Coordinate } from "../../services/coordinates";

export interface PolygonVertexMovement {
  index: number;
  position: Coordinate;
}

export interface MissionItemPosition extends Coordinate {
  seq: number;
}
