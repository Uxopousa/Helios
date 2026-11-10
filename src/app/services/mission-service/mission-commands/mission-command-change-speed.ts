import {
  isIntegerInRange,
  isNonNegative,
} from "../../../core/validation/code-validation";
import {
  MissionItemForm,
  MissionCommandID,
  SpeedType,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandChangeSpeed extends MissionCommand {
  override readonly commandID = MissionCommandID.CHANGE_SPEED;

  constructor() {
    super();
    this.params["1"] = SpeedType.GROUNDSPEED;
    this.params["2"] = -1;
    this.params["3"] = -1;
  }

  private static isNonNegativeOrDefault(value: number): boolean {
    const KEEP_CURRENT_VALUE = -1;
    const RESTORE_VEHICLE_DEFAULT = -2;
    return (
      isNonNegative(value) ||
      value === KEEP_CURRENT_VALUE ||
      value === RESTORE_VEHICLE_DEFAULT
    );
  }

  override getFormValues(): MissionItemForm {
    return {
      description: "La velocidad se configura respecto al suelo.",
      fields: [
        this.formField("2", "Velocidad", {
          unit: "m/s",
          min: -2,
          step: "any",
          hint: "-1: mantener la actual. -2: usar la predeterminada.",
        }),
        this.formField("3", "Acelerador", {
          unit: "%",
          min: -2,
          max: 100,
          step: "any",
          hint: "-1: mantener el actual. -2: usar el predeterminado.",
        }),
      ],
    };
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
