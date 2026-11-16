import { GeoCoordinate } from "../coordinates";

export interface MapMissionItem extends GeoCoordinate {
  seq: number;
  number: number;
  kind: "waypoint" | "takeoff" | "land" | "loiter";
  label: string;
  icon: string;
}
