import { ImageCaptureCommandParam, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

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
      fields: [this.cameraIdField(ImageCaptureCommandParam.CAMERA_ID)],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    return this.hasValidMavlinkID(ImageCaptureCommandParam.CAMERA_ID);
  }
}
