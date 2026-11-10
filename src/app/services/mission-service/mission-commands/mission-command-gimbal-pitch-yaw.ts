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

  override getFormValues(): MissionItemForm {
    const referenceOptions = [
      {
        value: GimbalManagerFlags.YAW_IN_VEHICLE_FRAME,
        label: "Orientación relativa al vehículo",
      },
      {
        value: GimbalManagerFlags.YAW_IN_EARTH_FRAME,
        label: "Orientación relativa a la Tierra",
      },
    ];
    return {
      fields: [
        this.formField("1", "Inclinación del gimbal", {
          unit: "°",
          min: -180,
          max: 180,
          step: "any",
          allowUnset: true,
        }),
        this.formField("2", "Orientación del gimbal", {
          unit: "°",
          min: -180,
          max: 180,
          step: "any",
          allowUnset: true,
        }),
        this.formField("3", "Velocidad de inclinación", {
          unit: "°/s",
          step: "any",
          allowUnset: true,
        }),
        this.formField("4", "Velocidad de orientación", {
          unit: "°/s",
          step: "any",
          allowUnset: true,
        }),
        this.formField("5", "Opciones del gimbal", {
          control: "flags",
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
            ...referenceOptions,
            {
              value: GimbalManagerFlags.ACCEPTS_YAW_IN_EARTH_FRAME,
              label: "Admite orientación relativa a la Tierra (informativo)",
            },
            {
              value: GimbalManagerFlags.RC_EXCLUSIVE,
              label: "Control RC exclusivo",
            },
            {
              value: GimbalManagerFlags.RC_MIXED,
              label: "Control RC combinado",
            },
          ],
        }),
        this.formField("7", "ID del gimbal", {
          min: 0,
          max: 255,
          integer: true,
          step: 1,
          hint: "0: todos los gimbals.",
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
    return (
      MissionCommandGimbalPitchYaw.isValidAngle(pitch) &&
      MissionCommandGimbalPitchYaw.isValidAngle(yaw) &&
      isFiniteOrUnset(pitchRate) &&
      isFiniteOrUnset(yawRate) &&
      hasValidFlags(flags, this.validFlagsMask) &&
      MissionCommand.isValidMavlinkID(deviceId)
    );
  }
}
