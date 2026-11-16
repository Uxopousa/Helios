import {
  isFiniteOrUnset,
  isNonNegative,
} from "../../../core/validation/code-validation";
import {
  MissionCommandID,
  MissionItemForm,
  PositionCommandParam,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandWaypoint extends MissionCommand {
  override readonly commandID = MissionCommandID.WAYPOINT;

  override getIcon(): string {
    return "location_on";
  }

  override getDescription(): string {
    return `Altitud: ${this.params[PositionCommandParam.ALTITUDE]} m`;
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField("1", "Tiempo de espera", {
          unit: "s",
          min: 0,
          step: "any",
        }),
        this.formField("2", "Radio de aceptación", {
          unit: "m",
          min: 0,
          step: "any",
        }),
        this.formField("3", "Radio de paso", { unit: "m", step: "any" }),
        this.yawField(),
        ...this.positionFields(),
      ],
    };
  }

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
