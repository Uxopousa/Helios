import {
  isFiniteOrUnset,
  isNonNegative,
} from "../../../core/validation/code-validation";
import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandWaypoint extends MissionCommand {
  override readonly commandID = MissionCommandID.WAYPOINT;

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;
    const {
      "1": holdTime,
      "2": acceptanceRadius,
      "3": passRadius,
      "4": yaw,
    } = this.params;
    return (
      this.hasExplicitPosition() &&
      isNonNegative(holdTime) &&
      isNonNegative(acceptanceRadius) &&
      Number.isFinite(passRadius) &&
      isFiniteOrUnset(yaw)
    );
  }
}
