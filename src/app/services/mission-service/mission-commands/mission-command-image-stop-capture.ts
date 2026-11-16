import {
  MissionItemForm,
  MissionCommandID,
  ImageCaptureCommandParam,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandImageStopCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.IMAGE_STOP_CAPTURE;

  override getIcon(): string {
    return "info";
  }

  override getDescription(): string {
    return "Acción de misión";
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField(ImageCaptureCommandParam.CAMERA_ID, "ID de cámara", {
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

    return MissionCommand.isValidMavlinkID(
      this.params[ImageCaptureCommandParam.CAMERA_ID],
    );
  }
}
