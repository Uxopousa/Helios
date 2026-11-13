import { MissionCommandID } from "./mission-models";

export interface WaypointFileItem {
  INDEX: number;
  CURRENT: number;
  COORD_FRAME: number;
  COMMAND: number;
  PARAMS: number[];
  AUTOCONTINUE: number;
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
  version: 2;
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
  version: 1;
  groundStation: string;
  mission: PlanMission;
  geoFence: {
    version: 2;
    circles: [];
    polygons: [];
  };
  rallyPoints: {
    version: 2;
    points: [];
  };
}
