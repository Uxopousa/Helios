import { isNonNegative } from "../../../core/validation/code-validation";
import {
  MissionCommandID,
  MissionSurveyChanges,
  PositionCommandParam,
} from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

const DEFAULT_LOITER_DURATION_SECONDS = 10;
const HEADING_NOT_REQUIRED = 0;
const HEADING_REQUIRED = 1;
const CENTER_TRACK_EXIT = 0;
const EXIT_POINT_TRACK = 1;

export class MissionCommandLoiterTime extends MissionCommand {
  override readonly commandID = MissionCommandID.LOITER_TIME;

  constructor() {
    super();
    this.params[1] = DEFAULT_LOITER_DURATION_SECONDS;
    this.params[4] = NaN;
  }

  override applySurveyChanges(changes: MissionSurveyChanges): this {
    if (changes.altitude !== undefined)
      this.params[PositionCommandParam.ALTITUDE] = changes.altitude;
    return this;
  }

  override getIcon(): string {
    return "location_on";
  }

  override getDescription(): string {
    return `Espera: ${this.params[1]} s`;
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField(1, "Duración de la espera", {
          unit: "s",
          min: 0,
          step: "any",
        }),
        this.formField(2, "Orientación requerida", {
          control: "select",
          options: [
            { value: HEADING_NOT_REQUIRED, label: "No" },
            { value: HEADING_REQUIRED, label: "Sí" },
          ],
        }),
        this.formField(3, "Radio de espera", { unit: "m", step: "any" }),
        this.formField(4, "Trayectoria de salida", {
          control: "select",
          allowUnset: true,
          options: [
            { value: CENTER_TRACK_EXIT, label: "Desde el centro" },
            { value: EXIT_POINT_TRACK, label: "Desde el punto de salida" },
          ],
        }),
        ...this.positionFields(),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;
    if (!this.hasExplicitPosition()) return false;
    return (
      isNonNegative(this.params[1]) &&
      Number.isFinite(this.params[3]) &&
      this.hasValidHeadingRequirement() &&
      this.hasValidExitLocation()
    );
  }

  private hasValidHeadingRequirement(): boolean {
    const heading = this.params[2];
    return heading === HEADING_NOT_REQUIRED || heading === HEADING_REQUIRED;
  }

  private hasValidExitLocation(): boolean {
    const exit = this.params[4];
    if (Number.isNaN(exit)) return true;
    return exit === CENTER_TRACK_EXIT || exit === EXIT_POINT_TRACK;
  }
}
