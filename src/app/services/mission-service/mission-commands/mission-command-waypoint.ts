import {
  isFiniteOrUnset,
  isNonNegative,
} from "../../../core/validation/code-validation";
import {
  MissionCommandID,
  MissionSurveyChanges,
  PositionCommandParam,
  YawCommandParam,
} from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

export class MissionCommandWaypoint extends MissionCommand {
  override readonly commandID = MissionCommandID.WAYPOINT;

  override applySurveyChanges(changes: MissionSurveyChanges): this {
    if (changes.altitude !== undefined)
      this.params[PositionCommandParam.ALTITUDE] = changes.altitude;
    return this;
  }

  override getIcon(): string {
    return "location_on";
  }

  override getDescription(): string {
    return `Altitud: ${this.params[PositionCommandParam.ALTITUDE]} m`;
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField(1, "Tiempo de espera", {
          unit: "s",
          min: 0,
          step: "any",
        }),
        this.formField(2, "Radio de aceptación", {
          unit: "m",
          min: 0,
          step: "any",
        }),
        this.formField(3, "Radio de paso", { unit: "m", step: "any" }),
        this.yawField(),
        ...this.positionFields(),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;
    if (!this.hasExplicitPosition()) return false;
    const {
      1: holdTime,
      2: acceptanceRadius,
      3: passRadius,
      [YawCommandParam.YAW]: yaw,
    } = this.params;
    return (
      isNonNegative(holdTime) &&
      isNonNegative(acceptanceRadius) &&
      Number.isFinite(passRadius) &&
      isFiniteOrUnset(yaw)
    );
  }
}
