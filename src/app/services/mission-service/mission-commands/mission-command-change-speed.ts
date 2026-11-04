import {
  isIntegerInRange,
  isNonNegative,
} from "../../../core/validation/code-validation";
import { MissionCommandID, SpeedType } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandChangeSpeed extends MissionCommand {
  override readonly commandID = MissionCommandID.CHANGE_SPEED;

  private static isNonNegativeOrDefault(value: number): boolean {
    const KEEP_CURRENT_VALUE = -1;
    const RESTORE_VEHICLE_DEFAULT = -2;
    return (
      isNonNegative(value) ||
      value === KEEP_CURRENT_VALUE ||
      value === RESTORE_VEHICLE_DEFAULT
    );
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const MAX_THROTTLE_PERCENT = 100;
    const { "1": speedType, "2": speed, "3": throttle } = this.params;
    const hasValidSpeedType = isIntegerInRange(
      speedType,
      SpeedType.AIRSPEED,
      SpeedType.DESCENT_SPEED,
    );
    const hasValidThrottle =
      MissionCommandChangeSpeed.isNonNegativeOrDefault(throttle) &&
      throttle <= MAX_THROTTLE_PERCENT;
    return (
      hasValidSpeedType &&
      MissionCommandChangeSpeed.isNonNegativeOrDefault(speed) &&
      hasValidThrottle
    );
  }
}
