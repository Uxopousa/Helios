import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandImageStartCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.IMAGE_START_CAPTURE;

  private static hasValidCaptureSequence(
    imageCount: number,
    sequenceNumber: number,
  ): boolean {
    const SINGLE_IMAGE_COUNT = 1;
    const FIRST_SINGLE_CAPTURE_SEQUENCE = 1;
    const UNUSED_SEQUENCE_FOR_MULTIPLE_IMAGES = 0;
    return imageCount === SINGLE_IMAGE_COUNT
      ? sequenceNumber >= FIRST_SINGLE_CAPTURE_SEQUENCE
      : sequenceNumber === UNUSED_SEQUENCE_FOR_MULTIPLE_IMAGES;
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const {
      "1": cameraId,
      "2": interval,
      "3": imageCount,
      "4": sequenceNumber,
    } = this.params;
    return (
      MissionCommand.isValidMavlinkID(cameraId) &&
      isNonNegative(interval) &&
      isNonNegativeInteger(imageCount) &&
      isNonNegativeInteger(sequenceNumber) &&
      MissionCommandImageStartCapture.hasValidCaptureSequence(
        imageCount,
        sequenceNumber,
      )
    );
  }
}
