import {
  isFiniteOrUnset,
  isIntegerInRange,
  isNonNegative,
} from "../../../core/validation/code-validation";
import { MissionCommandID, PrecisionLandMode } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandLand extends MissionCommand {
  override readonly commandID = MissionCommandID.LAND;

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const { "1": abortAltitude, "2": landMode, "4": yaw } = this.params;
    const hasValidLandMode = isIntegerInRange(
      landMode,
      PrecisionLandMode.DISABLED,
      PrecisionLandMode.REQUIRED,
    );
    return (
      this.hasExplicitPosition() &&
      isNonNegative(abortAltitude) &&
      hasValidLandMode &&
      isFiniteOrUnset(yaw)
    );
  }
}
