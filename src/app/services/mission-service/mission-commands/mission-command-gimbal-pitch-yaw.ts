import {
  hasValidFlags,
  inRange,
  isFiniteOrUnset,
} from "../../../core/validation/code-validation";
import {
  MissionItemForm,
  MissionCommandID,
  GimbalManagerFlags,
} from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandGimbalPitchYaw extends MissionCommand {
  override readonly commandID = MissionCommandID.GIMBAL_PITCHYAW;

  private readonly validFlagsMask = Object.values(GimbalManagerFlags)
    .filter((value): value is number => typeof value === "number")
    .reduce((mask, flag) => mask | flag, GimbalManagerFlags.NONE);

  constructor() {
    super();
    this.params["1"] = NaN;
    this.params["2"] = NaN;
    this.params["3"] = NaN;
    this.params["4"] = NaN;
  }

  private static isValidAngle(value: number): boolean {
    const MAX_ABSOLUTE_GIMBAL_ANGLE_DEGREES = 180;
    return (
      Number.isNaN(value) ||
      inRange(
        value,
        -MAX_ABSOLUTE_GIMBAL_ANGLE_DEGREES,
        MAX_ABSOLUTE_GIMBAL_ANGLE_DEGREES,
      )
    );
  }

  override getIcon(): string {
    return "info";
  }

  override getDescription(): string {
    return "Acción de misión";
  }

  override getFormValues(): MissionItemForm {
    const referenceOptions = [
      { value: GimbalManagerFlags.YAW_IN_VEHICLE_FRAME, label: "Vehículo" },
      { value: GimbalManagerFlags.YAW_IN_EARTH_FRAME, label: "Norte" },
    ];
    return {
      fields: [
        this.formField("1", "Inclinación", {
          unit: "°",
          min: -180,
          max: 180,
          step: "any",
          allowUnset: true,
        }),
        this.formField("2", "Orientación", {
          unit: "°",
          min: -180,
          max: 180,
          step: "any",
          allowUnset: true,
        }),
        this.formField("3", "Vel. inclinación", {
          unit: "°/s",
          step: "any",
          allowUnset: true,
        }),
        this.formField("4", "Vel. orientación", {
          unit: "°/s",
          step: "any",
          allowUnset: true,
        }),
        this.formField("5", "Opciones del gimbal", {
          control: "flags",
          flagChoice: {
            label: "Referencia de orientación",
            automaticLabel: "Referencia automática",
            options: referenceOptions,
            automaticOnlyFlag: GimbalManagerFlags.YAW_LOCK,
          },
          options: [
            { value: GimbalManagerFlags.RETRACT, label: "Retraer" },
            { value: GimbalManagerFlags.NEUTRAL, label: "Posición neutra" },
            { value: GimbalManagerFlags.ROLL_LOCK, label: "Bloquear alabeo" },
            {
              value: GimbalManagerFlags.PITCH_LOCK,
              label: "Bloquear inclinación",
            },
            {
              value: GimbalManagerFlags.YAW_LOCK,
              label: "Bloquear orientación",
            },
            ...referenceOptions.map((option) => ({ ...option, hidden: true })),
            {
              value: GimbalManagerFlags.ACCEPTS_YAW_IN_EARTH_FRAME,
              label: "Admite orientación relativa a la Tierra (informativo)",
              hidden: true,
            },
            {
              value: GimbalManagerFlags.RC_EXCLUSIVE,
              label: "Control RC exclusivo",
              hidden: true,
            },
            {
              value: GimbalManagerFlags.RC_MIXED,
              label: "Control RC combinado",
              hidden: true,
            },
          ],
        }),
        this.formField("7", "ID del gimbal", {
          min: 1,
          max: 255,
          integer: true,
          step: 1,
          specialOptions: [{ value: 0, label: "Todos los gimbals" }],
          customLabel: "Especificar ID",
        }),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;

    const {
      "1": pitch,
      "2": yaw,
      "3": pitchRate,
      "4": yawRate,
      "5": flags,
      "7": deviceId,
    } = this.params;
    const referenceMask =
      GimbalManagerFlags.YAW_IN_VEHICLE_FRAME |
      GimbalManagerFlags.YAW_IN_EARTH_FRAME;
    const hasConflictingReference = (flags & referenceMask) === referenceMask;
    return (
      MissionCommandGimbalPitchYaw.isValidAngle(pitch) &&
      MissionCommandGimbalPitchYaw.isValidAngle(yaw) &&
      isFiniteOrUnset(pitchRate) &&
      isFiniteOrUnset(yawRate) &&
      hasValidFlags(flags, this.validFlagsMask) &&
      !hasConflictingReference &&
      MissionCommand.isValidMavlinkID(deviceId)
    );
  }
}
