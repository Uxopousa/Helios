import {
  isIntegerInRange,
  isNonNegative,
} from "../../../core/validation/code-validation";
import {
  SPEED_CHANGE_VALUE,
  ChangeSpeedCommandParam,
  MissionCommandID,
  MissionSurveyChanges,
  SpeedType,
} from "../mission-models";

import { MissionCommand } from "./mission-command";
import {
  MissionItemForm,
  MissionItemFormField,
} from "./mission-command-form.models";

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

  override applySurveyChanges(changes: MissionSurveyChanges): this {
    if (changes.speed !== undefined)
      this.params[ChangeSpeedCommandParam.SPEED] = changes.speed;
    return this;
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
      fields: [this.speedField(), this.throttleField()],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;
    if (!this.hasValidSpeedType()) return false;
    return this.hasValidSpeedValues();
  }

  private speedField(): MissionItemFormField {
    return this.formField(ChangeSpeedCommandParam.SPEED, "Velocidad", {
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
    });
  }

  private throttleField(): MissionItemFormField {
    return this.formField(ChangeSpeedCommandParam.THROTTLE, "Acelerador", {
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
    });
  }

  private hasValidSpeedType(): boolean {
    return isIntegerInRange(
      this.params[ChangeSpeedCommandParam.TYPE],
      SpeedType.AIRSPEED,
      SpeedType.DESCENT_SPEED,
    );
  }

  private hasValidSpeedValues(): boolean {
    const speed = this.params[ChangeSpeedCommandParam.SPEED];
    const throttle = this.params[ChangeSpeedCommandParam.THROTTLE];
    if (throttle > MAX_THROTTLE_PERCENT) return false;
    return [speed, throttle].every(
      (value) =>
        isNonNegative(value) ||
        value === SPEED_CHANGE_VALUE.KEEP_CURRENT ||
        value === SPEED_CHANGE_VALUE.VEHICLE_DEFAULT,
    );
  }
}
