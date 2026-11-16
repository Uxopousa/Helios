import { isNonNegativeInteger } from "../../../core/validation/code-validation";
import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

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
      fields: [this.streamIdField(1), this.cameraIdField(2)],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const streamId = this.params[1];
    return isNonNegativeInteger(streamId) && this.hasValidMavlinkID(2);
  }
}
