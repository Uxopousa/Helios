import { Coordinate } from "./coordinate";
import { MissionCommand } from "./mission-command";

interface BaseMissionItem {
  id: string;
}

interface PositionedMissionItem extends BaseMissionItem {
  coordinate: Coordinate;
  altitudeMeters: number;
}

export interface Waypoint extends PositionedMissionItem {
  command: MissionCommand.WAYPOINT;
}

export interface Takeoff extends PositionedMissionItem {
  command: MissionCommand.TAKEOFF;
}

export interface Land extends PositionedMissionItem {
  command: MissionCommand.LAND;
}

export interface Rtl extends BaseMissionItem {
  command: MissionCommand.RTL;
}

export interface LoiterTime extends PositionedMissionItem {
  command: MissionCommand.LOITER_TIME;
  durationSeconds: number;
}

export interface ChangeSpeed extends BaseMissionItem {
  command: MissionCommand.CHANGE_SPEED;
  speedMps: number;
}

export interface GimbalPitchYaw extends BaseMissionItem {
  command: MissionCommand.GIMBAL_PITCHYAW;
  pitchDegrees: number;
  yawDegrees: number;
}

export interface ImageStartCapture extends BaseMissionItem {
  command: MissionCommand.IMAGE_START_CAPTURE;
  intervalSeconds: number;
  count: number;
}

export interface ImageStopCapture extends BaseMissionItem {
  command: MissionCommand.IMAGE_STOP_CAPTURE;
}

export interface VideoStartCapture extends BaseMissionItem {
  command: MissionCommand.VIDEO_START_CAPTURE;
}

export interface VideoStopCapture extends BaseMissionItem {
  command: MissionCommand.VIDEO_STOP_CAPTURE;
}

export type MissionItem =
  | Waypoint
  | Takeoff
  | Land
  | Rtl
  | LoiterTime
  | ChangeSpeed
  | GimbalPitchYaw
  | ImageStartCapture
  | ImageStopCapture
  | VideoStartCapture
  | VideoStopCapture;
