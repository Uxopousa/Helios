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
          min: 0,
          specialOptions: [
            { value: -1, label: "Mantener velocidad actual" },
            { value: -2, label: "Usar velocidad predeterminada" },
          ],
          customLabel: "Definir velocidad",
          step: "any",
        }),
        this.formField("3", "Acelerador", {
          unit: "%",
          min: 0,
          max: 100,
          specialOptions: [
            { value: -1, label: "Mantener acelerador actual" },
            { value: -2, label: "Usar acelerador predeterminado" },
          ],
          customLabel: "Definir acelerador",
          step: "any",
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
