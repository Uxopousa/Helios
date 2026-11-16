import { isNonNegativeInteger } from "../../../core/validation/code-validation";
import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandVideoStopCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.VIDEO_STOP_CAPTURE;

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
        this.formField("2", "ID de cámara", {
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

    const { "1": streamId, "2": cameraId } = this.params;
    return (
      isNonNegativeInteger(streamId) &&
      MissionCommand.isValidMavlinkID(cameraId)
    );
  }
}
