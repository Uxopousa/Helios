import { MissionCommandID } from "./mission-command";

interface BaseMissionCommand {
  seq: number;
  systemID: number;
  componentID: number;
  commandID: MissionCommandID;
  //function toMapPosition() -> 3DMapPosition
}

export interface WaypointMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.WAYPOINT;
}

export interface TakeoffMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.TAKEOFF;
}

export interface LandMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.LAND;
}

export interface RtlMissionComand extends BaseMissionCommand {
  command: MissionCommandID.RTL;
}

export interface LoiterMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.LOITER_TIME;
  durationSeconds: number;
}

export interface ChangeSpeedMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.CHANGE_SPEED;
  speedMps: number;
}

export interface GimbalPitchYawMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.GIMBAL_PITCHYAW;
  pitchDegrees: number;
  yawDegrees: number;
}

export interface ImageStartCaptureMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.IMAGE_START_CAPTURE;
  intervalSeconds: number;
  count: number;
}

export interface ImageStopCaptureMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.IMAGE_STOP_CAPTURE;
}

export interface VideoStartCaptureMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.VIDEO_START_CAPTURE;
}

export interface VideoStopCaptureMissionCommand extends BaseMissionCommand {
  command: MissionCommandID.VIDEO_STOP_CAPTURE;
}

export type MissionItemCommands =
  | WaypointMissionCommand
  | TakeoffMissionCommand
  | LandMissionCommand
  | RtlMissionComand
  | LoiterMissionCommand
  | ChangeSpeedMissionCommand
  | GimbalPitchYawMissionCommand
  | ImageStartCaptureMissionCommand
  | ImageStopCaptureMissionCommand
  | VideoStartCaptureMissionCommand
  | VideoStopCaptureMissionCommand;
