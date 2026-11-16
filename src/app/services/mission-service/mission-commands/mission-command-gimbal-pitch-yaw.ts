import {
  hasValidFlags,
  inRange,
  isFiniteOrUnset,
} from "../../../core/validation/code-validation";
import { GimbalManagerFlags, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";
import {
  MissionItemForm,
  MissionItemFormField,
  MissionItemFormOption,
} from "./mission-command-form.models";

const MAX_ABSOLUTE_ANGLE_DEGREES = 180;
const GIMBAL_PARAM = {
  PITCH: 1,
  YAW: 2,
  PITCH_RATE: 3,
  YAW_RATE: 4,
  FLAGS: 5,
  DEVICE_ID: 7,
} as const;
const GIMBAL_REFERENCE_OPTIONS: readonly MissionItemFormOption[] = [
  { value: GimbalManagerFlags.YAW_IN_VEHICLE_FRAME, label: "Vehículo" },
  { value: GimbalManagerFlags.YAW_IN_EARTH_FRAME, label: "Norte" },
];
const GIMBAL_FLAG_OPTIONS: readonly MissionItemFormOption[] = [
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
  ...GIMBAL_REFERENCE_OPTIONS.map((option) => ({ ...option, hidden: true })),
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
];
const GIMBAL_VALID_FLAGS_MASK = Object.values(
  GimbalManagerFlags,
).reduce<number>(
  (mask, flag) => (typeof flag === "number" ? mask | flag : mask),
  GimbalManagerFlags.NONE,
);
const GIMBAL_REFERENCE_MASK =
  GimbalManagerFlags.YAW_IN_VEHICLE_FRAME |
  GimbalManagerFlags.YAW_IN_EARTH_FRAME;

export class MissionCommandGimbalPitchYaw extends MissionCommand {
  override readonly commandID = MissionCommandID.GIMBAL_PITCHYAW;

  constructor() {
    super();
    this.params[GIMBAL_PARAM.PITCH] = NaN;
    this.params[GIMBAL_PARAM.YAW] = NaN;
    this.params[GIMBAL_PARAM.PITCH_RATE] = NaN;
    this.params[GIMBAL_PARAM.YAW_RATE] = NaN;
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
        ...this.angleFields(),
        ...this.angularRateFields(),
        this.flagsField(),
        this.deviceIdField(
          GIMBAL_PARAM.DEVICE_ID,
          "ID del gimbal",
          "Todos los gimbals",
        ),
      ],
    };
  }

  override validateCurrentParams(): boolean {
    if (!this.hasNumericParams()) return false;
    if (!this.hasValidAngles()) return false;
    return (
      this.hasValidAngularRates() &&
      this.hasValidReferenceFlags() &&
      this.hasValidMavlinkID(GIMBAL_PARAM.DEVICE_ID)
    );
  }

  private angleFields(): MissionItemFormField[] {
    return [
      this.formField(GIMBAL_PARAM.PITCH, "Inclinación", {
        unit: "°",
        min: -MAX_ABSOLUTE_ANGLE_DEGREES,
        max: MAX_ABSOLUTE_ANGLE_DEGREES,
        step: "any",
        allowUnset: true,
      }),
      this.formField(GIMBAL_PARAM.YAW, "Orientación", {
        unit: "°",
        min: -MAX_ABSOLUTE_ANGLE_DEGREES,
        max: MAX_ABSOLUTE_ANGLE_DEGREES,
        step: "any",
        allowUnset: true,
      }),
    ];
  }

  private angularRateFields(): MissionItemFormField[] {
    return [
      this.formField(GIMBAL_PARAM.PITCH_RATE, "Vel. inclinación", {
        unit: "°/s",
        step: "any",
        allowUnset: true,
      }),
      this.formField(GIMBAL_PARAM.YAW_RATE, "Vel. orientación", {
        unit: "°/s",
        step: "any",
        allowUnset: true,
      }),
    ];
  }

  private flagsField(): MissionItemFormField {
    return this.formField(GIMBAL_PARAM.FLAGS, "Opciones del gimbal", {
      control: "flags",
      flagChoice: {
        label: "Referencia de orientación",
        automaticLabel: "Referencia automática",
        options: GIMBAL_REFERENCE_OPTIONS,
        automaticOnlyFlag: GimbalManagerFlags.YAW_LOCK,
      },
      options: GIMBAL_FLAG_OPTIONS,
    });
  }

  private hasValidAngles(): boolean {
    return [
      this.params[GIMBAL_PARAM.PITCH],
      this.params[GIMBAL_PARAM.YAW],
    ].every(
      (angle) =>
        Number.isNaN(angle) ||
        inRange(angle, -MAX_ABSOLUTE_ANGLE_DEGREES, MAX_ABSOLUTE_ANGLE_DEGREES),
    );
  }

  private hasValidAngularRates(): boolean {
    return (
      isFiniteOrUnset(this.params[GIMBAL_PARAM.PITCH_RATE]) &&
      isFiniteOrUnset(this.params[GIMBAL_PARAM.YAW_RATE])
    );
  }

  private hasValidReferenceFlags(): boolean {
    const flags = this.params[GIMBAL_PARAM.FLAGS];
    if (!hasValidFlags(flags, GIMBAL_VALID_FLAGS_MASK)) return false;
    return (flags & GIMBAL_REFERENCE_MASK) !== GIMBAL_REFERENCE_MASK;
  }
}
