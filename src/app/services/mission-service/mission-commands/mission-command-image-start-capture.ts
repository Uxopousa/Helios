import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import {
  MissionItemForm,
  MissionCommandID,
  ImageCaptureCommandParam,
  PHOTO_CAPTURE_SINGLE_IMAGE_COUNT,
  PHOTO_CAPTURE_CONTINUOUS_COUNT,
  PHOTO_CAPTURE_FIRST_SEQUENCE,
  PHOTO_CAPTURE_UNUSED_SEQUENCE,
  MAVLINK_ID_MAX,
  MAVLINK_ID_MIN,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandImageStartCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.IMAGE_START_CAPTURE;

  constructor() {
    super();
    this.params[ImageCaptureCommandParam.COUNT] =
      PHOTO_CAPTURE_SINGLE_IMAGE_COUNT;
    this.params[ImageCaptureCommandParam.SEQUENCE] =
      PHOTO_CAPTURE_FIRST_SEQUENCE;
  }

  private static hasValidCaptureSequence(
    imageCount: number,
    sequenceNumber: number,
  ): boolean {
    return imageCount === PHOTO_CAPTURE_SINGLE_IMAGE_COUNT
      ? sequenceNumber >= PHOTO_CAPTURE_FIRST_SEQUENCE
      : sequenceNumber === PHOTO_CAPTURE_UNUSED_SEQUENCE;
  }

  override getIcon(): string {
    return "info";
  }

  override getDescription(): string {
    return "Acción de misión";
  }

  override getFormValues(): MissionItemForm {
    return {
      fields: [
        this.formField(ImageCaptureCommandParam.CAMERA_ID, "ID de cámara", {
          min: 1,
          max: MAVLINK_ID_MAX,
          integer: true,
          step: 1,
          specialOptions: [
            { value: MAVLINK_ID_MIN, label: "Todas las cámaras" },
          ],
          customLabel: "Especificar ID",
        }),
        this.formField(
          ImageCaptureCommandParam.INTERVAL,
          "Intervalo entre fotos",
          {
            unit: "s",
            min: 0,
            step: "any",
          },
        ),
        this.formField(ImageCaptureCommandParam.COUNT, "Número de fotos", {
          min: 1,
          integer: true,
          step: 1,
          specialOptions: [
            {
              value: PHOTO_CAPTURE_CONTINUOUS_COUNT,
              label: "Captura continua",
            },
          ],
          customLabel: "Definir cantidad",
        }),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const {
      [ImageCaptureCommandParam.CAMERA_ID]: cameraId,
      [ImageCaptureCommandParam.INTERVAL]: interval,
      [ImageCaptureCommandParam.COUNT]: imageCount,
      [ImageCaptureCommandParam.SEQUENCE]: sequenceNumber,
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
