import { Coordinate } from "../../services/coordinates";

export interface MissionItemPosition extends Coordinate {
  seq: number;
}
