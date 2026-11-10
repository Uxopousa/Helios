import { isNonNegativeInteger } from "../../../core/validation/code-validation";
import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandVideoStopCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.VIDEO_STOP_CAPTURE;

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField("1", "ID del flujo de vídeo", {
          min: 0,
          integer: true,
          step: 1,
          hint: "0: todos los flujos.",
        }),
        this.formField("2", "ID de cámara", {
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

    const { "1": streamId, "2": cameraId } = this.params;
    return (
      isNonNegativeInteger(streamId) &&
      MissionCommand.isValidMavlinkID(cameraId)
    );
  }
}
