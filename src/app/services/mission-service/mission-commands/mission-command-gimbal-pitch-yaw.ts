import {
  hasValidFlags,
  inRange,
  isFiniteOrUnset,
} from "../../../core/validation/code-validation";
import { MissionCommandID, GimbalManagerFlags } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandGimbalPitchYaw extends MissionCommand {
  override readonly commandID = MissionCommandID.GIMBAL_PITCHYAW;

  private readonly validFlagsMask = Object.values(GimbalManagerFlags)
    .filter((value): value is number => typeof value === "number")
    .reduce((mask, flag) => mask | flag, GimbalManagerFlags.NONE);

  private static isValidAngle(value: number): boolean {
    const MAX_ABSOLUTE_GIMBAL_ANGLE_DEGREES = 180;
    return (
      Number.isNaN(value) ||
      inRange(
        value,
        -MAX_ABSOLUTE_GIMBAL_ANGLE_DEGREES,
        MAX_ABSOLUTE_GIMBAL_ANGLE_DEGREES,
      )
    );
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const {
      "1": pitch,
      "2": yaw,
      "3": pitchRate,
      "4": yawRate,
      "5": flags,
      "7": deviceId,
    } = this.params;
    return (
      MissionCommandGimbalPitchYaw.isValidAngle(pitch) &&
      MissionCommandGimbalPitchYaw.isValidAngle(yaw) &&
      isFiniteOrUnset(pitchRate) &&
      isFiniteOrUnset(yawRate) &&
      hasValidFlags(flags, this.validFlagsMask) &&
      MissionCommand.isValidMavlinkID(deviceId)
    );
  }
}
