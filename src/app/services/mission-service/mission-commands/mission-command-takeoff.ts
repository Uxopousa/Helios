import {
  hasValidFlags,
  isFiniteOrUnset,
} from "../../../core/validation/code-validation";
import {
  MissionCommandID,
  MissionSurveyChanges,
  NavTakeoffFlags,
  PositionCommandParam,
  YawCommandParam,
} from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

export class MissionCommandTakeoff extends MissionCommand {
  override readonly commandID = MissionCommandID.TAKEOFF;

  override applySurveyChanges(changes: MissionSurveyChanges): this {
    if (changes.altitude !== undefined)
      this.params[PositionCommandParam.ALTITUDE] = changes.altitude;
    if (changes.takeoffPosition) {
      this.params[PositionCommandParam.LATITUDE] =
        changes.takeoffPosition.latitude;
      this.params[PositionCommandParam.LONGITUDE] =
        changes.takeoffPosition.longitude;
    }
    return this;
  }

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
    if (!this.hasExplicitPosition()) return false;

    const { 1: pitch, 3: flags, [YawCommandParam.YAW]: yaw } = this.params;
    return (
      Number.isFinite(pitch) &&
      hasValidFlags(flags, NavTakeoffFlags.HORIZONTAL_POSITION_NOT_REQUIRED) &&
      isFiniteOrUnset(yaw)
    );
  }
}
