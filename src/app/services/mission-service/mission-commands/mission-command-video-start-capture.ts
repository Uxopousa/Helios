import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

export class MissionCommandVideoStartCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.VIDEO_START_CAPTURE;

  override getIcon(): string {
    return "info";
  }

  override getDescription(): string {
    return "Acción de misión";
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.streamIdField(1),
        this.formField(2, "Frecuencia estado", {
          enableLabel: "Solicitar mensajes de estado",
          unit: "Hz",
          min: 0,
          step: "any",
        }),
        this.cameraIdField(3),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const { 1: streamId, 2: statusFrequency } = this.params;
    return (
      isNonNegativeInteger(streamId) &&
      isNonNegative(statusFrequency) &&
      this.hasValidMavlinkID(3)
    );
  }
}
