export const MISSION_COMMAND_PARAM_COUNT = 7;
export const MAVLINK_ID_MIN = 0;
export const MAVLINK_ID_MAX = 255;
export const MISSION_SEQUENCE_START = 0;
export const MISSION_SEQUENCE_MAX = 65535;
export const MISSION_FRAME_GLOBAL_RELATIVE_ALT = 3;

export type MissionCommandParams = Record<
  `${1 | 2 | 3 | 4 | 5 | 6 | 7}`,
  number
>;

export enum MissionCommandID {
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

export interface MissionItem {
  seq: number;
  systemID: number;
  componentID: number;
  commandID: MissionCommandID;
  params: MissionCommandParams;
}

export interface Mission {
  name: string;
  items: MissionItem[];
}

export interface Map3DCoordinate {
  latitude: number;
  longitude: number;
  altitude: number;
}
