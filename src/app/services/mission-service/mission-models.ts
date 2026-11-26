import { Coordinate } from "../coordinates";

export const COORDINATE_INPUT_STEP = 0.00001;
export const MISSION_COMMAND_PARAM_COUNT = 7;
export const MAVLINK_ID_MIN = 0;
export const MAVLINK_ID_MAX = 255;
export const DEFAULT_SYSTEM_ID = 1;
export const DEFAULT_COMPONENT_ID = 1;
export const MISSION_SEQUENCE_START = 0;
export const MISSION_SEQUENCE_MAX = 65535;
export const MISSION_FRAME_MISSION = 2;
export const MISSION_FRAME_GLOBAL_RELATIVE_ALT = 3;

export const MISSION_COMMAND_PARAM_INDICES = [1, 2, 3, 4, 5, 6, 7] as const;
export type MissionCommandParamIndex =
  (typeof MISSION_COMMAND_PARAM_INDICES)[number];
export type MissionCommandParams = Record<MissionCommandParamIndex, number>;

export enum PositionCommandParam {
  LATITUDE = 5,
  LONGITUDE = 6,
  ALTITUDE = 7,
}

export enum YawCommandParam {
  YAW = 4,
}

export enum ChangeSpeedCommandParam {
  TYPE = 1,
  SPEED = 2,
  THROTTLE = 3,
}

export enum ImageCaptureCommandParam {
  CAMERA_ID = 1,
  INTERVAL = 2,
  COUNT = 3,
  SEQUENCE = 4,
}

export const SPEED_CHANGE_VALUE = {
  KEEP_CURRENT: -1,
  VEHICLE_DEFAULT: -2,
} as const;

export const PHOTO_CAPTURE_SINGLE_IMAGE_COUNT = 1;
export const PHOTO_CAPTURE_CONTINUOUS_COUNT = 0;
export const PHOTO_CAPTURE_FIRST_SEQUENCE = 1;
export const PHOTO_CAPTURE_UNUSED_SEQUENCE = 0;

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

export const SpeedType = {
  AIRSPEED: 0,
  GROUNDSPEED: 1,
  CLIMB_SPEED: 2,
  DESCENT_SPEED: 3,
} as const;
export type SpeedType = (typeof SpeedType)[keyof typeof SpeedType];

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

export type MissionItemInput = Omit<MissionItem, "params"> & {
  params?: Partial<MissionCommandParams>;
};

export interface MissionCommandEditContext {
  nextCaptureSequence?: () => number;
}

export interface MissionSurveyChanges {
  altitude?: number;
  speed?: number;
  takeoffPosition?: Coordinate;
}

export interface Mission {
  name: string;
  items: MissionItem[];
}

export interface LocalPoint {
  x: number;
  y: number;
}

export type MissionTemplate = "circular" | "rectangular" | "polygon" | "blank";

export interface SurveySettings {
  orientation: number;
  altitude: number;
  spacing: number;
  speed: number;
}

export type SurveySweepSettings = Pick<
  SurveySettings,
  "orientation" | "spacing"
>;

export interface MissionBaseParams {
  name: string;
}

export interface BlankMissionParams extends MissionBaseParams {
  type: "blank";
}

export interface CircularMissionParams extends MissionBaseParams {
  type: "circular";
  radius: number;
}

export interface RectangularSurveyParams extends SurveySettings {
  takeoffPosition?: Coordinate;
  width: number;
  length: number;
  latitude: number;
  longitude: number;
}

export interface RectangularMissionParams
  extends MissionBaseParams, RectangularSurveyParams {
  type: "rectangular";
}

export interface PolygonMissionParams
  extends MissionBaseParams, SurveySettings {
  type: "polygon";
  takeoffPosition: Coordinate;
  vertices: readonly Coordinate[];
}

export type MissionParams =
  | BlankMissionParams
  | CircularMissionParams
  | RectangularMissionParams
  | PolygonMissionParams;
