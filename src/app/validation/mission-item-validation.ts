import { MissionCommand } from "app/models/mission-command";
import { MissionItem } from "app/models/mission-item";

export function isValidId(id: string): boolean {
  return id.trim() !== "";
}
export function isValidNumber(number: number): boolean {
  return Number.isFinite(number);
}
export function isValidLatitude(latitude: number): boolean {
  return latitude >= -90 && latitude <= 90;
}
export function isValidLongitude(longitude: number): boolean {
  return longitude >= -180 && longitude <= 180;
}
export function isValidChangedSpeed(newSpeed: number): boolean {
  return isValidNumber(newSpeed) && newSpeed > 0;
}
export function isValidDuration(duration: number): boolean {
  return isValidNumber(duration) && duration > 0;
}
export function isValidCount(count: number): boolean {
  return Number.isInteger(count) && count >= 0;
}
export function isValidGimbal(gimbal: number): boolean {
  return isValidNumber(gimbal);
}
export function isValidMissionItem(missionItem: MissionItem): boolean {
  if (!isValidId(missionItem.id)) {
    return false;
  }

  if ("coordinate" in missionItem) {
    if (
      !isValidLatitude(missionItem.coordinate.latitude) ||
      !isValidLongitude(missionItem.coordinate.longitude) ||
      !isValidNumber(missionItem.altitudeMeters)
    ) {
      return false;
    }
  }

  switch (missionItem.command) {
    case MissionCommand.WAYPOINT:
    case MissionCommand.TAKEOFF:
    case MissionCommand.LAND:
      return true;

    case MissionCommand.LOITER_TIME:
      return isValidDuration(missionItem.durationSeconds);

    case MissionCommand.CHANGE_SPEED:
      return isValidChangedSpeed(missionItem.speedMps);

    case MissionCommand.GIMBAL_PITCHYAW:
      return (
        isValidGimbal(missionItem.pitchDegrees) &&
        isValidGimbal(missionItem.yawDegrees)
      );

    case MissionCommand.IMAGE_START_CAPTURE:
      return (
        isValidNumber(missionItem.intervalSeconds) &&
        missionItem.intervalSeconds > 0 &&
        isValidCount(missionItem.count)
      );

    case MissionCommand.RTL:
    case MissionCommand.IMAGE_STOP_CAPTURE:
    case MissionCommand.VIDEO_START_CAPTURE:
    case MissionCommand.VIDEO_STOP_CAPTURE:
      return true;

    default:
      return false;
  }
}
