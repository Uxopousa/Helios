import {
  isFiniteOrUnset,
  isIntegerInRange,
  isNonNegative,
} from "../../../core/validation/code-validation";
import {
  MissionCommandID,
  PositionCommandParam,
  PrecisionLandMode,
  YawCommandParam,
} from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

export class MissionCommandLand extends MissionCommand {
  override readonly commandID = MissionCommandID.LAND;

  constructor() {
    super();
    this.params[YawCommandParam.YAW] = NaN;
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
        this.formField(1, "Altitud de aborto", {
          unit: "m",
          min: 0,
          specialOptions: [{ value: 0, label: "Usar altitud predeterminada" }],
          customLabel: "Definir altitud",
          step: "any",
        }),
        this.formField(2, "Aterrizaje de precisión", {
          control: "select",
          options: [
            { value: PrecisionLandMode.DISABLED, label: "Deshabilitado" },
            {
              value: PrecisionLandMode.OPPORTUNISTIC,
              label: "Si está disponible",
            },
            { value: PrecisionLandMode.REQUIRED, label: "Obligatorio" },
          ],
        }),
        this.yawField(),
        ...this.positionFields(),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;
    if (!this.hasExplicitPosition()) return false;

    const {
      1: abortAltitude,
      2: landMode,
      [YawCommandParam.YAW]: yaw,
    } = this.params;
    const hasValidLandMode = isIntegerInRange(
      landMode,
      PrecisionLandMode.DISABLED,
      PrecisionLandMode.REQUIRED,
    );
    return (
      isNonNegative(abortAltitude) && hasValidLandMode && isFiniteOrUnset(yaw)
    );
  }
}
