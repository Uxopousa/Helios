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

  }
}
