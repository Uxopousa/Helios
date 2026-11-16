import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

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
        this.formField("1", "ID del flujo de vídeo", {
          min: 1,
          integer: true,
          step: 1,
          specialOptions: [{ value: 0, label: "Todos los flujos" }],
          customLabel: "Especificar ID",
        }),
        this.formField("2", "Frecuencia estado", {
          enableLabel: "Solicitar mensajes de estado",
          unit: "Hz",
          min: 0,
          step: "any",
        }),
        this.formField("3", "ID de cámara", {
          min: 1,
          max: 255,
          integer: true,
          step: 1,
          specialOptions: [{ value: 0, label: "Todas las cámaras" }],
          customLabel: "Especificar ID",
        }),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const { "1": streamId, "2": statusFrequency, "3": cameraId } = this.params;
    return (
      isNonNegativeInteger(streamId) &&
      isNonNegative(statusFrequency) &&
      MissionCommand.isValidMavlinkID(cameraId)
    );
  }
}
