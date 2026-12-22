import {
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
  MissionCommandParams,
  MISSION_FRAME_GLOBAL_RELATIVE_ALT,
  MISSION_FRAME_MISSION,
  MISSION_SEQUENCE_START,
  MISSION_COMMAND_PARAM_INDICES,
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
const WAYPOINTS_AUTOCONTINUE_ENABLED = 1;

function getOrderedParams(params: MissionCommandParams): number[] {
  return MISSION_COMMAND_PARAM_INDICES.map((parameter) => params[parameter]);
}

export function missionItemFrame(commandID: MissionCommandID): number {
  switch (commandID) {
    case MissionCommandID.WAYPOINT:
    case MissionCommandID.LOITER_TIME:
    case MissionCommandID.TAKEOFF:
    case MissionCommandID.LAND:
      return MISSION_FRAME_GLOBAL_RELATIVE_ALT;
    default:
      return MISSION_FRAME_MISSION;
  }
}

function getPlanningSpeed(mission: Mission): number | undefined {
  const speedCommand = mission.items.find(
    (item) => item.commandID === MissionCommandID.CHANGE_SPEED,
  );
  if (!speedCommand) return undefined;
  if (
    speedCommand.params[ChangeSpeedCommandParam.TYPE] !== SpeedType.GROUNDSPEED
  )
    return undefined;

  const speed = speedCommand.params[ChangeSpeedCommandParam.SPEED];
  if (!Number.isFinite(speed) || speed <= 0) return undefined;
  return speed;
}

export function exportWaypointsFile(mission: Mission): string {
  const lines = [WAYPOINTS_FILE_HEADER];
  for (const item of mission.items) {
    const line = [
      item.seq,
      item.seq === MISSION_SEQUENCE_START ? 1 : 0,
      missionItemFrame(item.commandID),
      item.commandID,
      ...getOrderedParams(item.params),
      WAYPOINTS_AUTOCONTINUE_ENABLED,
    ].join("\t");
    lines.push(line);
  }
  return lines.join("\n") + "\n";
}

export function exportPlanFile(mission: Mission): string {
  const takeoff = mission.items[0];
  if (!takeoff || takeoff.commandID !== MissionCommandID.TAKEOFF) {
    throw new Error("The mission must start with a takeoff to export a plan.");
  }

  const planningSpeed = getPlanningSpeed(mission);

  const items = mission.items.map((item): PlanSimpleItem => {
    const frame = missionItemFrame(item.commandID);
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
