import {
  Mission,
  MissionItem,
  MissionCommandID,
  PrecisionLandMode,
  NavTakeoffFlags,
  SpeedType,
} from "./mission-models";

export function isValidMissionItem(item: MissionItem): boolean {
  if (
    !item ||
    !isCount(item.seq) ||
    item.seq > 65535 ||
    item.systemID !== 1 ||
    item.componentID !== 0 ||
    !Array.isArray(item.params) ||
    item.params.length !== 7
  ) {
    return false;
  }

  const p = item.params;
  // Array.from también permite comprobar los huecos de un array disperso.
  if (!Array.from(p).every((value) => typeof value === "number")) {
    return false;
  }

  // Criterio de la aplicación: posición explícita; no se resuelven valores
  // opcionales mediante el estado del vehículo. Véase ParamsByCommand.
  const positioned = () =>
    inRange(p[4], -90, 90) && inRange(p[5], -180, 180) && Number.isFinite(p[6]);

  switch (item.commandID) {
    case MissionCommandID.WAYPOINT:
      return (
        positioned() &&
        inRange(p[0], 0) &&
        inRange(p[1], 0) &&
        Number.isFinite(p[2]) &&
        isFiniteOrUnset(p[3])
      );

    case MissionCommandID.LOITER_TIME:
      return (
        positioned() &&
        inRange(p[0], 0) &&
        (p[1] === 0 || p[1] === 1) &&
        Number.isFinite(p[2]) &&
        (p[3] === 0 || p[3] === 1 || Number.isNaN(p[3]))
      );

    case MissionCommandID.LAND:
      return (
        positioned() &&
        inRange(p[0], 0) &&
        Number.isInteger(p[1]) &&
        item.params[1] >= PrecisionLandMode.DISABLED &&
        item.params[1] <= PrecisionLandMode.REQUIRED &&
        isFiniteOrUnset(p[3])
      );

    case MissionCommandID.TAKEOFF:
      return (
        positioned() &&
        Number.isFinite(p[0]) &&
        hasValidFlags(p[2], NavTakeoffFlags.HORIZONTAL_POSITION_NOT_REQUIRED) &&
        isFiniteOrUnset(p[3])
      );

    case MissionCommandID.CHANGE_SPEED:
      return (
        Number.isInteger(p[0]) &&
        item.params[0] >= SpeedType.AIRSPEED &&
        item.params[0] <= SpeedType.DESCENT_SPEED &&
        isSpeed(p[1]) &&
        isSpeed(p[2]) &&
        p[2] <= 100
      );

    case MissionCommandID.GIMBAL_PITCHYAW:
      return (
        isGimbalAngle(p[0]) &&
        isGimbalAngle(p[1]) &&
        isFiniteOrUnset(p[2]) &&
        isFiniteOrUnset(p[3]) &&
        hasValidFlags(p[4], 1023) &&
        isCount(p[6]) &&
        p[6] <= 255
      );

    case MissionCommandID.IMAGE_START_CAPTURE:
      return (
        isCount(p[0]) &&
        p[0] <= 255 &&
        inRange(p[1], 0) &&
        isCount(p[2]) &&
        isCount(p[3]) &&
        (p[2] === 1 ? p[3] >= 1 : p[3] === 0)
      );

    case MissionCommandID.IMAGE_STOP_CAPTURE:
      return isCount(p[0]) && p[0] <= 255;

    case MissionCommandID.VIDEO_START_CAPTURE:
      return isCount(p[0]) && inRange(p[1], 0) && isCount(p[2]) && p[2] <= 255;

    case MissionCommandID.VIDEO_STOP_CAPTURE:
      return isCount(p[0]) && isCount(p[1]) && p[1] <= 255;

    case MissionCommandID.RTL:
      return true;

    default:
      return false;
  }
}

/**
 * Reglas obligatorias de la aplicación: TAKEOFF inicial y RTL final,
 * sin TAKEOFF ni RTL intermedios. No son requisitos generales de MAVLink.
 * Además, los seq deben coincidir con el orden de los ítems desde cero.
 */
export function isValidMission(mission: Mission): boolean {
  if (
    !mission ||
    !hasText(mission.name) ||
    !Array.isArray(mission.items) ||
    mission.items.length < 2 ||
    // Array.from convierte los huecos en undefined para que se rechacen.
    !Array.from(mission.items).every((item) => isValidMissionItem(item))
  ) {
    return false;
  }

  return (
    mission.items.every((item, index) => item.seq === index) &&
    mission.items[0].commandID === MissionCommandID.TAKEOFF &&
    mission.items[mission.items.length - 1].commandID ===
      MissionCommandID.RTL &&
    mission.items
      .slice(1, -1)
      .every(
        (item) =>
          item.commandID !== MissionCommandID.TAKEOFF &&
          item.commandID !== MissionCommandID.RTL,
      )
  );
}

const hasText = (value: string): boolean =>
  typeof value === "string" && value.trim() !== "";

const inRange = (value: number, min: number, max = Infinity): boolean =>
  Number.isFinite(value) && value >= min && value <= max;

const isCount = (value: number): boolean =>
  Number.isInteger(value) && value >= 0;

const isFiniteOrUnset = (value: number): boolean =>
  Number.isFinite(value) || Number.isNaN(value);

function isSpeed(value: number): boolean {
  return inRange(value, 0) || value === -1 || value === -2;
}

function isGimbalAngle(value: number): boolean {
  return Number.isNaN(value) || inRange(value, -180, 180);
}

function hasValidFlags(value: number, mask: number): boolean {
  return isCount(value) && value <= mask && (value & mask) === value;
}
