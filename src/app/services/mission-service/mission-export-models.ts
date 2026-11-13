import { MissionCommandID } from "./mission-models";

export const PLAN_FILE_VERSION = 1;
export const PLAN_MISSION_VERSION = 2;
export const PLAN_GEOFENCE_VERSION = 2;
export const PLAN_RALLY_POINTS_VERSION = 2;

export interface WaypointFileItem {
  INDEX: number;
  CURRENT: 0 | 1;
  COORD_FRAME: number;
  COMMAND: MissionCommandID;
  PARAMS: number[];
  AUTOCONTINUE: 0 | 1;
}

export interface PlanSimpleItem {
  type: "SimpleItem";
  command: MissionCommandID;
  doJumpId: number;
  frame: number;
  params: number[];
  autoContinue: boolean;
  Altitude?: number;
  AltitudeMode?: number;
  AMSLAltAboveTerrain?: number | null;
}
export interface PlanMission {
  version: typeof PLAN_MISSION_VERSION;
  firmwareType: number;
  vehicleType: number;
  cruiseSpeed: number;
  hoverSpeed: number;
  globalPlanAltitudeMode: number;
  plannedHomePosition: [number, number, number];
  items: PlanSimpleItem[];
}
export interface PlanFile {
  fileType: "Plan";
  version: typeof PLAN_FILE_VERSION;
  groundStation: string;
  mission: PlanMission;
  geoFence: {
    version: typeof PLAN_GEOFENCE_VERSION;
    circles: [];
    polygons: [];
  };
  rallyPoints: {
    version: typeof PLAN_RALLY_POINTS_VERSION;
    points: [];
  };
}
