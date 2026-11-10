import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandImageStopCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.IMAGE_STOP_CAPTURE;

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField("1", "ID de cámara", {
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

    return MissionCommand.isValidMavlinkID(this.params["1"]);
  }
}
