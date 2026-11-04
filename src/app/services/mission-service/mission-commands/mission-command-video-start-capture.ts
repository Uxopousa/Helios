import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandVideoStartCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.VIDEO_START_CAPTURE;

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
