import {
  hasValidFlags,
  isFiniteOrUnset,
} from "../../../core/validation/code-validation";
import {
  MissionItemForm,
  MissionCommandID,
  PositionCommandParam,
  NavTakeoffFlags,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandTakeoff extends MissionCommand {
  override readonly commandID = MissionCommandID.TAKEOFF;

  override getIcon(): string {
    return "flight_takeoff";
  }

  override getDescription(): string {
    return `Altitud: ${this.params[PositionCommandParam.ALTITUDE]} m`;
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [this.yawField(), ...this.positionFields()],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const { "1": pitch, "3": flags, "4": yaw } = this.params;
    return (
      this.hasExplicitPosition() &&
      Number.isFinite(pitch) &&
      hasValidFlags(flags, NavTakeoffFlags.HORIZONTAL_POSITION_NOT_REQUIRED) &&
      isFiniteOrUnset(yaw)
    );
  }
}
