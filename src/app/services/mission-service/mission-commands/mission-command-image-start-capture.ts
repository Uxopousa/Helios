import {
  isNonNegative,
  isNonNegativeInteger,
} from "../../../core/validation/code-validation";
import {
  PHOTO_CAPTURE_CONTINUOUS_COUNT,
  PHOTO_CAPTURE_FIRST_SEQUENCE,
  PHOTO_CAPTURE_SINGLE_IMAGE_COUNT,
  PHOTO_CAPTURE_UNUSED_SEQUENCE,
  ImageCaptureCommandParam,
  MissionCommandEditContext,
  MissionCommandID,
  MissionCommandParams,
} from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

export class MissionCommandImageStartCapture extends MissionCommand {
  override readonly commandID = MissionCommandID.IMAGE_START_CAPTURE;

  constructor() {
    super();
    this.params[ImageCaptureCommandParam.COUNT] =
      PHOTO_CAPTURE_SINGLE_IMAGE_COUNT;
    this.params[ImageCaptureCommandParam.SEQUENCE] =
      PHOTO_CAPTURE_FIRST_SEQUENCE;
  }

  override applyChanges(
    changes: Partial<MissionCommandParams>,
    context: MissionCommandEditContext = {},
  ): this {
    const previousCount = this.params[ImageCaptureCommandParam.COUNT];
    const previousSequence = this.params[ImageCaptureCommandParam.SEQUENCE];
    super.applyChanges(changes);

    this.params[ImageCaptureCommandParam.SEQUENCE] =
      this.captureSequenceAfterEdit(previousCount, previousSequence, context);
    return this;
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
        this.cameraIdField(ImageCaptureCommandParam.CAMERA_ID),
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
    if (!this.hasValidMavlinkID(ImageCaptureCommandParam.CAMERA_ID))
      return false;
    return this.hasValidCaptureTiming() && this.hasValidCaptureSequence();
  }

  private captureSequenceAfterEdit(
    previousCount: number,
    previousSequence: number,
    context: MissionCommandEditContext,
  ): number {
    if (
      this.params[ImageCaptureCommandParam.COUNT] !==
      PHOTO_CAPTURE_SINGLE_IMAGE_COUNT
    )
      return PHOTO_CAPTURE_UNUSED_SEQUENCE;
    if (
      previousCount === PHOTO_CAPTURE_SINGLE_IMAGE_COUNT &&
      previousSequence >= PHOTO_CAPTURE_FIRST_SEQUENCE
    )
      return previousSequence;
    return context.nextCaptureSequence?.() ?? PHOTO_CAPTURE_FIRST_SEQUENCE;
  }

  private hasValidCaptureTiming(): boolean {
    return (
      isNonNegative(this.params[ImageCaptureCommandParam.INTERVAL]) &&
      isNonNegativeInteger(this.params[ImageCaptureCommandParam.COUNT])
    );
  }

  private hasValidCaptureSequence(): boolean {
    const sequence = this.params[ImageCaptureCommandParam.SEQUENCE];
    if (!isNonNegativeInteger(sequence)) return false;
    if (
      this.params[ImageCaptureCommandParam.COUNT] ===
      PHOTO_CAPTURE_SINGLE_IMAGE_COUNT
    )
      return sequence >= PHOTO_CAPTURE_FIRST_SEQUENCE;
    return sequence === PHOTO_CAPTURE_UNUSED_SEQUENCE;
  }
}
