import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandImageStopCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.IMAGE_STOP_CAPTURE;

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    return MissionCommand.isValidMavlinkID(this.params["1"]);
  }
}
