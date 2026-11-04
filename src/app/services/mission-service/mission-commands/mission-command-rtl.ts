import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandRtl extends MissionCommand {
  override readonly commandID = MissionCommandID.RTL;

  override validateCurrentParams(): boolean {
    return this.hasNumericParams();
  }
}
