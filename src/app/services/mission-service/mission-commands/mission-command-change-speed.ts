import {
  isIntegerInRange,
  isNonNegative,
} from "../../../core/validation/code-validation";
import {
  MissionItemForm,
  MissionCommandID,
  SpeedType,
  ChangeSpeedCommandParam,
  SPEED_CHANGE_VALUE,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

const MAX_THROTTLE_PERCENT = 100;

export class MissionCommandChangeSpeed extends MissionCommand {
  override readonly commandID = MissionCommandID.CHANGE_SPEED;

  constructor() {
    super();
    this.params[ChangeSpeedCommandParam.TYPE] = SpeedType.GROUNDSPEED;
    this.params[ChangeSpeedCommandParam.SPEED] =
      SPEED_CHANGE_VALUE.KEEP_CURRENT;
    this.params[ChangeSpeedCommandParam.THROTTLE] =
      SPEED_CHANGE_VALUE.KEEP_CURRENT;
  }

  private static isNonNegativeOrDefault(value: number): boolean {
    return (
      isNonNegative(value) ||
      value === SPEED_CHANGE_VALUE.KEEP_CURRENT ||
      value === SPEED_CHANGE_VALUE.VEHICLE_DEFAULT
    );
  }

  override getIcon(): string {
    return "info";
  }

  override getDescription(): string {
    const speed = this.params[ChangeSpeedCommandParam.SPEED];
    if (speed === SPEED_CHANGE_VALUE.KEEP_CURRENT)
      return "Mantener velocidad actual";
    if (speed === SPEED_CHANGE_VALUE.VEHICLE_DEFAULT)
      return "Velocidad predeterminada";
    return `Velocidad: ${speed} m/s`;
  }

  override getFormValues(): MissionItemForm {
    return {
      description: "La velocidad se configura respecto al suelo.",
      fields: [
        this.formField(ChangeSpeedCommandParam.SPEED, "Velocidad", {
          unit: "m/s",
          min: 0,
          specialOptions: [
            {
              value: SPEED_CHANGE_VALUE.KEEP_CURRENT,
              label: "Mantener velocidad actual",
            },
            {
              value: SPEED_CHANGE_VALUE.VEHICLE_DEFAULT,
              label: "Usar velocidad predeterminada",
            },
          ],
          customLabel: "Definir velocidad",
          step: "any",
        }),
        this.formField(ChangeSpeedCommandParam.THROTTLE, "Acelerador", {
          unit: "%",
          min: 0,
          max: MAX_THROTTLE_PERCENT,
          specialOptions: [
            {
              value: SPEED_CHANGE_VALUE.KEEP_CURRENT,
              label: "Mantener acelerador actual",
            },
            {
              value: SPEED_CHANGE_VALUE.VEHICLE_DEFAULT,
              label: "Usar acelerador predeterminado",
            },
          ],
          customLabel: "Definir acelerador",
          step: "any",
        }),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const {
      [ChangeSpeedCommandParam.TYPE]: speedType,
      [ChangeSpeedCommandParam.SPEED]: speed,
      [ChangeSpeedCommandParam.THROTTLE]: throttle,
    } = this.params;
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
