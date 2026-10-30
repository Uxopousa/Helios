// podriamos revisar a que esto sea un enum de mavlink commands IDs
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
