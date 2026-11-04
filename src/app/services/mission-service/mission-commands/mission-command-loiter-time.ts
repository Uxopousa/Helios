import { isNonNegative } from "../../../core/validation/code-validation";
import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandLoiterTime extends MissionCommand {
  override readonly commandID = MissionCommandID.LOITER_TIME;

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const HEADING_NOT_REQUIRED = 0;
    const HEADING_REQUIRED = 1;
    const CENTER_TRACK_EXIT = 0;
    const EXIT_POINT_TRACK = 1;
    const {
      "1": duration,
      "2": headingRequired,
      "3": radius,
      "4": exitLocation,
    } = this.params;
    const hasValidHeading =
      headingRequired === HEADING_NOT_REQUIRED ||
      headingRequired === HEADING_REQUIRED;
    const hasValidExitLocation =
      exitLocation === CENTER_TRACK_EXIT ||
      exitLocation === EXIT_POINT_TRACK ||
      Number.isNaN(exitLocation);
    return (
      this.hasExplicitPosition() &&
      isNonNegative(duration) &&
      hasValidHeading &&
      Number.isFinite(radius) &&
      hasValidExitLocation
    );
  }
}
