import { isNonNegativeInteger } from "../../../core/validation/code-validation";
import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandVideoStopCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.VIDEO_STOP_CAPTURE;

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const { "1": streamId, "2": cameraId } = this.params;
    return (
      isNonNegativeInteger(streamId) &&
      MissionCommand.isValidMavlinkID(cameraId)
    );
  }
}
