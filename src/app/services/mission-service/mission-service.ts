import { Injectable } from "@angular/core";

export enum MissionCommandIdentifier {
  WAYPOINT = 16,
  LOITER_TIME = 19,
  RTL = 20,
  LAND = 21,
  TAKEOFF = 22,
  CHANGE_SPEED = 178,

  GIMBAL_PITCHYAW = 1000,
  IMAGE_START_CAPTURE = 2000,
  IMAGE_STOP_CAPTURE = 2001,
  VIDEO_START_CAPTURE = 2500,
  VIDEO_STOP_CAPTURE = 2501,
}

export type MissionCommandParams = [
  param1: number,
  param2: number,
  param3: number,
  param4: number,
  param5: number,
  param6: number,
  param7: number,
];

export enum SpeedType {
  AIRSPEED = 0,
  GROUNDSPEED = 1,
  CLIMB_SPEED = 2,
  DESCENT_SPEED = 3,
}

export enum PrecisionLandMode {
  DISABLED = 0,
  OPPORTUNISTIC = 1,
  REQUIRED = 2,
}

export enum NavTakeoffFlags {
  NONE = 0,
  HORIZONTAL_POSITION_NOT_REQUIRED = 1,
}

export enum GimbalManagerFlags {
  NONE = 0,
  RETRACT = 1,
  NEUTRAL = 2,
  ROLL_LOCK = 4,
  PITCH_LOCK = 8,
  YAW_LOCK = 16,
  YAW_IN_VEHICLE_FRAME = 32,
  YAW_IN_EARTH_FRAME = 64,
  ACCEPTS_YAW_IN_EARTH_FRAME = 128,
  RC_EXCLUSIVE = 256,
  RC_MIXED = 512,
}

type ReplaceParams<T extends number[], Overrides> = {
  [K in keyof T]: K extends keyof Overrides ? Overrides[K] : T[K];
};

type ParamsWith<
  T extends Partial<Record<"0" | "1" | "2" | "3" | "4" | "5" | "6", number>>,
> = ReplaceParams<MissionCommandParams, T>;

type ParamsByCommand = {
  [MissionCommandIdentifier.WAYPOINT]: MissionCommandParams;
  [MissionCommandIdentifier.LOITER_TIME]: ParamsWith<{
    "1": 0 | 1;
  }>;
  [MissionCommandIdentifier.RTL]: MissionCommandParams;
  [MissionCommandIdentifier.LAND]: ParamsWith<{
    "1": PrecisionLandMode;
  }>;
  [MissionCommandIdentifier.TAKEOFF]: ParamsWith<{
    // Bitmask: flags may be combined with |. NONE means no flags.
    "2": NavTakeoffFlags;
  }>;
  [MissionCommandIdentifier.CHANGE_SPEED]: ParamsWith<{
    "0": SpeedType;
  }>;
  [MissionCommandIdentifier.GIMBAL_PITCHYAW]: ParamsWith<{
    // Bitmask: flags may be combined with |. NONE means no flags.
    "4": GimbalManagerFlags;
  }>;
  [MissionCommandIdentifier.IMAGE_START_CAPTURE]: MissionCommandParams;
  [MissionCommandIdentifier.IMAGE_STOP_CAPTURE]: MissionCommandParams;
  [MissionCommandIdentifier.VIDEO_START_CAPTURE]: MissionCommandParams;
  [MissionCommandIdentifier.VIDEO_STOP_CAPTURE]: MissionCommandParams;
};

export type MissionCommandItem = {
  [K in keyof ParamsByCommand]: {
    command: K;
    params: ParamsByCommand[K];
  };
}[keyof ParamsByCommand];

// Internal representation: latitude/longitude are degrees, altitude is metres.
// Convert coordinates when serializing MISSION_ITEM_INT.
export type MissionItem = MissionCommandItem & {
  sequencePosition: number;
  systemId: 1;
  componentId: 0;
};

export interface Mission {
  id: string;
  name: string;
  items: MissionItem[];
}
@Injectable({ providedIn: "root" })
export class MissionService {
  isValidMissionItem(item: MissionItem): boolean {
    if (
      !item ||
      !this.isCount(item.sequencePosition) ||
      item.sequencePosition > 65535 ||
      item.systemId !== 1 ||
      item.componentId !== 0 ||
      !Array.isArray(item.params) ||
      item.params.length !== 7
    ) {
      return false;
    }

    const p = item.params;
    // Array.from also checks missing entries in sparse arrays.
    if (!Array.from(p).every((value) => typeof value === "number")) {
      return false;
    }

    const positioned = () =>
      this.inRange(p[4], -90, 90) &&
      this.inRange(p[5], -180, 180) &&
      Number.isFinite(p[6]);

    switch (item.command) {
      case MissionCommandIdentifier.WAYPOINT:
        return (
          positioned() &&
          this.inRange(p[0], 0) &&
          this.inRange(p[1], 0) &&
          Number.isFinite(p[2]) &&
          this.isFiniteOrUnset(p[3])
        );

      case MissionCommandIdentifier.LOITER_TIME:
        return (
          positioned() &&
          this.inRange(p[0], 0) &&
          (p[1] === 0 || p[1] === 1) &&
          Number.isFinite(p[2]) &&
          (p[3] === 0 || p[3] === 1 || Number.isNaN(p[3]))
        );

      case MissionCommandIdentifier.LAND:
        return (
          positioned() &&
          this.inRange(p[0], 0) &&
          Number.isInteger(p[1]) &&
          item.params[1] >= PrecisionLandMode.DISABLED &&
          item.params[1] <= PrecisionLandMode.REQUIRED &&
          this.isFiniteOrUnset(p[3])
        );

      case MissionCommandIdentifier.TAKEOFF:
        return (
          positioned() &&
          Number.isFinite(p[0]) &&
          this.hasValidFlags(
            p[2],
            NavTakeoffFlags.HORIZONTAL_POSITION_NOT_REQUIRED,
          ) &&
          this.isFiniteOrUnset(p[3])
        );

      case MissionCommandIdentifier.CHANGE_SPEED:
        return (
          Number.isInteger(p[0]) &&
          item.params[0] >= SpeedType.AIRSPEED &&
          item.params[0] <= SpeedType.DESCENT_SPEED &&
          this.isSpeed(p[1]) &&
          this.isSpeed(p[2]) &&
          p[2] <= 100
        );

      case MissionCommandIdentifier.GIMBAL_PITCHYAW:
        return (
          this.isGimbalAngle(p[0]) &&
          this.isGimbalAngle(p[1]) &&
          this.isFiniteOrUnset(p[2]) &&
          this.isFiniteOrUnset(p[3]) &&
          this.hasValidFlags(p[4], 1023) &&
          this.isCount(p[6]) &&
          p[6] <= 255
        );

      case MissionCommandIdentifier.IMAGE_START_CAPTURE:
        return (
          this.isCount(p[0]) &&
          p[0] <= 255 &&
          this.inRange(p[1], 0) &&
          this.isCount(p[2]) &&
          this.isCount(p[3]) &&
          (p[2] === 1 ? p[3] >= 1 : p[3] === 0)
        );

      case MissionCommandIdentifier.IMAGE_STOP_CAPTURE:
        return this.isCount(p[0]) && p[0] <= 255;

      case MissionCommandIdentifier.VIDEO_START_CAPTURE:
        return (
          this.isCount(p[0]) &&
          this.inRange(p[1], 0) &&
          this.isCount(p[2]) &&
          p[2] <= 255
        );

      case MissionCommandIdentifier.VIDEO_STOP_CAPTURE:
        return this.isCount(p[0]) && this.isCount(p[1]) && p[1] <= 255;

      case MissionCommandIdentifier.RTL:
        return true;

      default:
        return false;
    }
  }

  isValidMission(mission: Mission): boolean {
    if (
      !mission ||
      !this.hasText(mission.id) ||
      !this.hasText(mission.name) ||
      !Array.isArray(mission.items) ||
      mission.items.length < 2 ||
      !mission.items.every((item) => this.isValidMissionItem(item))
    ) {
      return false;
    }

    return (
      mission.items.every((item, index) => item.sequencePosition === index) &&
      mission.items[0].command === MissionCommandIdentifier.TAKEOFF &&
      mission.items[mission.items.length - 1].command ===
        MissionCommandIdentifier.RTL &&
      mission.items
        .slice(1, -1)
        .every(
          (item) =>
            item.command !== MissionCommandIdentifier.TAKEOFF &&
            item.command !== MissionCommandIdentifier.RTL,
        )
    );
  }

  private readonly hasText = (value: string): boolean =>
    typeof value === "string" && value.trim() !== "";

  private readonly inRange = (
    value: number,
    min: number,
    max = Infinity,
  ): boolean => Number.isFinite(value) && value >= min && value <= max;

  private readonly isCount = (value: number): boolean =>
    Number.isInteger(value) && value >= 0;

  private readonly isFiniteOrUnset = (value: number): boolean =>
    Number.isFinite(value) || Number.isNaN(value);

  private isSpeed(value: number): boolean {
    return this.inRange(value, 0) || value === -1 || value === -2;
  }

  private isGimbalAngle(value: number): boolean {
    return Number.isNaN(value) || this.inRange(value, -180, 180);
  }

  private hasValidFlags(value: number, mask: number): boolean {
    return this.isCount(value) && value <= mask && (value & mask) === value;
  }
}
