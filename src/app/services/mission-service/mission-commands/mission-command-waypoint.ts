import {
  isFiniteOrUnset,
  isNonNegative,
} from "../../../core/validation/code-validation";
import {
  COORDINATE_INPUT_STEP,
  MissionCommandID,
  MissionItemForm,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandWaypoint extends MissionCommand {
  override readonly commandID = MissionCommandID.WAYPOINT;

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        {
          parameter: "1",
          label: "Tiempo de espera",
          value: this.params["1"],
          unit: "s",
          min: 0,
          step: "any",
        },
        {
          parameter: "2",
          label: "Radio de aceptación",
          value: this.params["2"],
          unit: "m",
          min: 0,
          step: "any",
        },
        {
          parameter: "3",
          label: "Radio de paso",
          value: this.params["3"],
          unit: "m",
          step: "any",
        },
        {
          parameter: "4",
          label: "Orientación",
          value: this.params["4"],
          unit: "°",
          step: "any",
          allowUnset: true,
        },
        {
          parameter: "5",
          label: "Latitud",
          value: this.params["5"],
          unit: "°",
          min: -90,
          max: 90,
          step: COORDINATE_INPUT_STEP,
        },
        {
          parameter: "6",
          label: "Longitud",
          value: this.params["6"],
          unit: "°",
          min: -180,
          max: 180,
          step: COORDINATE_INPUT_STEP,
        },
        {
          parameter: "7",
          label: "Altitud",
          value: this.params["7"],
          unit: "m",
          step: "any",
        },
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
