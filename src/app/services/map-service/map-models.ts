import { GeoCoordinate } from "../mission-service/mission-models";

export interface MapMissionItem extends GeoCoordinate {
  seq: number;
  number: number;
  kind: "waypoint" | "takeoff" | "land" | "loiter";
  label: string;
  icon: string;
}
