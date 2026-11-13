import {
  WaypointFileItem,
  PlanSimpleItem,
  PlanFile,
} from "./mission-export-models";
import {
  Mission,
  MissionCommandID,
  MissionItem,
  MISSION_FRAME_GLOBAL_RELATIVE_ALT,
  MISSION_FRAME_MISSION,
  PositionCommandParam,
  ChangeSpeedCommandParam,
  SpeedType,
} from "./mission-models";

// Perfil provisional hasta confirmar el vehículo y firmware de destino.
const PLAN_FIRMWARE_PX4 = 12;
const PLAN_VEHICLE_QUADROTOR = 2;
const PLAN_DEFAULT_CRUISE_SPEED_METERS_PER_SECOND = 15;
const PLAN_DEFAULT_HOVER_SPEED_METERS_PER_SECOND = 5;
const PLAN_ALTITUDE_MODE_RELATIVE = 1;
// Es una referencia provisional para la planificación, no una altitud medida.
const PLAN_PROVISIONAL_HOME_ALTITUDE_AMSL = 0;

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

const waypointsFileVersion: string = "110";
const headerWaypointsFile: string = "QGC WPL " + waypointsFileVersion;
export function exportWaypointsFile(mission: Mission): string {
  let waypoints: string = headerWaypointsFile + "\n";
  mission.items.forEach((item) => {
    const row: WaypointFileItem = {
      INDEX: item.seq,
      CURRENT: item.seq === 0 ? 1 : 0,
      COORD_FRAME: getMissionItemFrame(item),
      COMMAND: item.commandID,
      PARAMS: [
        item.params["1"],
        item.params["2"],
        item.params["3"],
        item.params["4"],
        item.params["5"],
        item.params["6"],
        item.params["7"],
      ],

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
      params: [
        item.params["1"],
        item.params["2"],
        item.params["3"],
        item.params["4"],
        item.params["5"],
        item.params["6"],
        item.params["7"],
      ],
      autoContinue: true,
    };
    if (frame === MISSION_FRAME_GLOBAL_RELATIVE_ALT) {
      planItem.Altitude = item.params[PositionCommandParam.ALTITUDE];
      planItem.AltitudeMode = PLAN_ALTITUDE_MODE_RELATIVE;
      planItem.AMSLAltAboveTerrain = Number.NaN;
    }
    return planItem;
  });

  const plan: PlanFile = {
    fileType: "Plan",
    version: 1,
    groundStation: "Helios",
    geoFence: {
      version: 2,
      circles: [],
      polygons: [],
    },
    rallyPoints: {
      version: 2,
      points: [],
    },
    mission: {
      version: 2,
      firmwareType: PLAN_FIRMWARE_PX4,
      vehicleType: PLAN_VEHICLE_QUADROTOR,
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
