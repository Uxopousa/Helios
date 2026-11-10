import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandVideoStartCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.VIDEO_START_CAPTURE;

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField("1", "ID del flujo de vídeo", {
          min: 0,
          integer: true,
          step: 1,
          hint: "0: todos los flujos.",
        }),
        this.formField("2", "Frecuencia del estado de captura", {
          unit: "Hz",
          min: 0,
          step: "any",
          hint: "0: no enviar mensajes de estado.",
        }),
        this.formField("3", "ID de cámara", {
          min: 0,
          max: 255,
          integer: true,
          step: 1,
          hint: "0: todas las cámaras.",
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
