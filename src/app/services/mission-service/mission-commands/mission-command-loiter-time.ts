import { isNonNegative } from "../../../core/validation/code-validation";
import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandLoiterTime extends MissionCommand {
  override readonly commandID = MissionCommandID.LOITER_TIME;

  constructor() {
    super();
    this.params["1"] = 10;
    this.params["4"] = NaN;
  }

  override getIcon(): string {
    return "location_on";
  }

  override getDescription(): string {
    return `Espera: ${this.params["1"]} s`;
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField("1", "Duración de la espera", {
          unit: "s",
          min: 0,
          step: "any",
        }),
        this.formField("2", "Orientación requerida", {
          control: "select",
          options: [
            { value: 0, label: "No" },
            { value: 1, label: "Sí" },
          ],
        }),
        this.formField("3", "Radio de espera", { unit: "m", step: "any" }),
        this.formField("4", "Trayectoria de salida", {
          control: "select",
          allowUnset: true,
          options: [
            { value: 0, label: "Desde el centro" },
            { value: 1, label: "Desde el punto de salida" },
          ],
        }),
        ...this.positionFields(),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const HEADING_NOT_REQUIRED = 0;
    const HEADING_REQUIRED = 1;
    const CENTER_TRACK_EXIT = 0;
    const EXIT_POINT_TRACK = 1;
    const {
      "1": duration,
      "2": headingRequired,
      "3": radius,
      "4": exitLocation,
    } = this.params;
    const hasValidHeading =
      headingRequired === HEADING_NOT_REQUIRED ||
      headingRequired === HEADING_REQUIRED;
    const hasValidExitLocation =
      exitLocation === CENTER_TRACK_EXIT ||
      exitLocation === EXIT_POINT_TRACK ||
      Number.isNaN(exitLocation);
    return (
      this.hasExplicitPosition() &&
      isNonNegative(duration) &&
      hasValidHeading &&
      Number.isFinite(radius) &&
      hasValidExitLocation
    );
  }
}
