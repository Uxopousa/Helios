import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandImageStartCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.IMAGE_START_CAPTURE;

  constructor() {
    super();
    this.params["3"] = 1;
    this.params["4"] = 1;
  }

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

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField("1", "ID de cámara", {
          min: 1,
          max: 255,
          integer: true,
          step: 1,
          specialOptions: [{ value: 0, label: "Todas las cámaras" }],
          customLabel: "Especificar ID",
        }),
        this.formField("2", "Intervalo entre fotos", {
          unit: "s",
          min: 0,
          step: "any",
        }),
        this.formField("3", "Número de fotos", {
          min: 1,
          integer: true,
          step: 1,
          specialOptions: [{ value: 0, label: "Captura continua" }],
          customLabel: "Definir cantidad",
        }),
        this.formField("4", "Número de secuencia", {
          min: 0,
          integer: true,
          step: 1,
        }),
      ],
    };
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
