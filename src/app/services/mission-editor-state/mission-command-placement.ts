import { MissionCommandID } from "../mission-service/mission-models";

export const MISSION_COMMAND_PLACEMENT: Record<
  MissionCommandID,
  "map" | "list" | "fixed"
> = {
  [MissionCommandID.WAYPOINT]: "map",
  [MissionCommandID.LOITER_TIME]: "map",
  [MissionCommandID.LAND]: "map",
  [MissionCommandID.TAKEOFF]: "fixed",
  [MissionCommandID.RTL]: "fixed",
  [MissionCommandID.CHANGE_SPEED]: "list",
  [MissionCommandID.GIMBAL_PITCHYAW]: "list",
  [MissionCommandID.IMAGE_START_CAPTURE]: "list",
  [MissionCommandID.IMAGE_STOP_CAPTURE]: "list",
  [MissionCommandID.VIDEO_START_CAPTURE]: "list",
  [MissionCommandID.VIDEO_STOP_CAPTURE]: "list",
};
