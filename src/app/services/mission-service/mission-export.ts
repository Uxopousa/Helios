import {
  WaypointFileItem,
  PlanSimpleItem,
  PlanFile,
  PLAN_FILE_VERSION,
  PLAN_MISSION_VERSION,
  PLAN_GEOFENCE_VERSION,
  PLAN_RALLY_POINTS_VERSION,
} from "./mission-export-models";
import {
  Mission,
  MissionCommandID,
  MissionItem,
  MissionCommandParams,
  MISSION_FRAME_GLOBAL_RELATIVE_ALT,
  MISSION_FRAME_MISSION,
  MISSION_SEQUENCE_START,
  PositionCommandParam,
  ChangeSpeedCommandParam,
  SpeedType,
} from "./mission-models";

const PLAN_PROVISIONAL_FIRMWARE_PX4 = 12;
const PLAN_PROVISIONAL_VEHICLE_QUADROTOR = 2;
const PLAN_DEFAULT_CRUISE_SPEED_METERS_PER_SECOND = 15;
const PLAN_DEFAULT_HOVER_SPEED_METERS_PER_SECOND = 5;
const PLAN_ALTITUDE_MODE_RELATIVE = 1;
const PLAN_PROVISIONAL_HOME_ALTITUDE_AMSL = 0;
const PLAN_UNKNOWN_ALTITUDE_AMSL = Number.NaN;
const WAYPOINTS_FILE_HEADER = "QGC WPL 110";

function getOrderedParams(params: MissionCommandParams): number[] {
  return Object.values(params);
}

function getMissionItemFrame(item: MissionItem): number {
  switch (item.commandID) {
    case MissionCommandID.WAYPOINT:
    case MissionCommandID.LOITER_TIME:
    case MissionCommandID.TAKEOFF:
    case MissionCommandID.LAND:
      return MISSION_FRAME_GLOBAL_RELATIVE_ALT;
    default:
      return MISSION_FRAME_MISSION;
  }
}

export function exportWaypointsFile(mission: Mission): string {
  let waypoints = WAYPOINTS_FILE_HEADER + "\n";
  mission.items.forEach((item) => {
    const row: WaypointFileItem = {
      INDEX: item.seq,
      CURRENT: item.seq === MISSION_SEQUENCE_START ? 1 : 0,
      COORD_FRAME: getMissionItemFrame(item),
      COMMAND: item.commandID,
      PARAMS: getOrderedParams(item.params),
      AUTOCONTINUE: 1,
    };
    const line = [
      row.INDEX,
      row.CURRENT,
      row.COORD_FRAME,
      row.COMMAND,
      ...row.PARAMS,
      row.AUTOCONTINUE,
    ].join("\t");
    waypoints += line + "\n";
  });
  return waypoints;
}

export function exportPlanFile(mission: Mission): string {
  const takeoff = mission.items[0];
  if (!takeoff || takeoff.commandID !== MissionCommandID.TAKEOFF) {
    throw new Error("The mission must start with a takeoff to export a plan.");
  }

  const initialSpeedCommand = mission.items[1];
  const initialSpeed =
    initialSpeedCommand?.commandID === MissionCommandID.CHANGE_SPEED &&
    initialSpeedCommand.params[ChangeSpeedCommandParam.TYPE] ===
      Number(SpeedType.GROUNDSPEED)
      ? initialSpeedCommand.params[ChangeSpeedCommandParam.SPEED]
      : undefined;
  const planningSpeed =
    initialSpeed !== undefined &&
    Number.isFinite(initialSpeed) &&
    initialSpeed > 0
      ? initialSpeed
      : undefined;

  const items = mission.items.map((item): PlanSimpleItem => {
    const frame = getMissionItemFrame(item);
    const planItem: PlanSimpleItem = {
      type: "SimpleItem",
      command: item.commandID,
      doJumpId: item.seq + 1,
      frame,
      params: getOrderedParams(item.params),
      autoContinue: true,
    };
    if (frame === MISSION_FRAME_GLOBAL_RELATIVE_ALT) {
      planItem.Altitude = item.params[PositionCommandParam.ALTITUDE];
      planItem.AltitudeMode = PLAN_ALTITUDE_MODE_RELATIVE;
      planItem.AMSLAltAboveTerrain = PLAN_UNKNOWN_ALTITUDE_AMSL;
    }
    return planItem;
  });

  const plan: PlanFile = {
    fileType: "Plan",
    version: PLAN_FILE_VERSION,
    groundStation: "Helios",
    geoFence: {
      version: PLAN_GEOFENCE_VERSION,
      circles: [],
      polygons: [],
    },
    rallyPoints: {
      version: PLAN_RALLY_POINTS_VERSION,
      points: [],
    },
    mission: {
      version: PLAN_MISSION_VERSION,
      firmwareType: PLAN_PROVISIONAL_FIRMWARE_PX4,
      vehicleType: PLAN_PROVISIONAL_VEHICLE_QUADROTOR,
      cruiseSpeed: planningSpeed ?? PLAN_DEFAULT_CRUISE_SPEED_METERS_PER_SECOND,
      hoverSpeed: planningSpeed ?? PLAN_DEFAULT_HOVER_SPEED_METERS_PER_SECOND,
      globalPlanAltitudeMode: PLAN_ALTITUDE_MODE_RELATIVE,
      plannedHomePosition: [
        takeoff.params[PositionCommandParam.LATITUDE],
        takeoff.params[PositionCommandParam.LONGITUDE],
        PLAN_PROVISIONAL_HOME_ALTITUDE_AMSL,
      ],
      items,
    },
  };
  return JSON.stringify(plan, undefined, 2);
}
