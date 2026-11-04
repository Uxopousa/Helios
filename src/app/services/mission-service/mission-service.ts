import { Injectable } from "@angular/core";

import {
  hasText,
  isIntegerInRange,
} from "../../core/validation/code-validation";

import { IMissionCommand } from "./mission-commands/mission-command";
import { MissionCommandChangeSpeed } from "./mission-commands/mission-command-change-speed";
import { MissionCommandGimbalPitchYaw } from "./mission-commands/mission-command-gimbal-pitch-yaw";
import { MissionCommandImageStartCapture } from "./mission-commands/mission-command-image-start-capture";
import { MissionCommandImageStopCapture } from "./mission-commands/mission-command-image-stop-capture";
import { MissionCommandLand } from "./mission-commands/mission-command-land";
import { MissionCommandLoiterTime } from "./mission-commands/mission-command-loiter-time";
import { MissionCommandRtl } from "./mission-commands/mission-command-rtl";
import { MissionCommandTakeoff } from "./mission-commands/mission-command-takeoff";
import { MissionCommandVideoStartCapture } from "./mission-commands/mission-command-video-start-capture";
import { MissionCommandVideoStopCapture } from "./mission-commands/mission-command-video-stop-capture";
import { MissionCommandWaypoint } from "./mission-commands/mission-command-waypoint";
import {
  MAVLINK_ID_MIN,
  MAVLINK_ID_MAX,
  MISSION_SEQUENCE_START,
  MISSION_SEQUENCE_MAX,
  Map3DCoordinate,
  Mission,
  MissionCommandID,
  MissionCommandParams,
  MissionItem,
} from "./mission-models";

@Injectable({ providedIn: "root" })
export class MissionService {
  private readonly commandConstructors: Record<
    MissionCommandID,
    new () => IMissionCommand
  > = {
    [MissionCommandID.WAYPOINT]: MissionCommandWaypoint,
    [MissionCommandID.LOITER_TIME]: MissionCommandLoiterTime,
    [MissionCommandID.RTL]: MissionCommandRtl,
    [MissionCommandID.LAND]: MissionCommandLand,
    [MissionCommandID.TAKEOFF]: MissionCommandTakeoff,
    [MissionCommandID.CHANGE_SPEED]: MissionCommandChangeSpeed,
    [MissionCommandID.GIMBAL_PITCHYAW]: MissionCommandGimbalPitchYaw,
    [MissionCommandID.IMAGE_START_CAPTURE]: MissionCommandImageStartCapture,
    [MissionCommandID.IMAGE_STOP_CAPTURE]: MissionCommandImageStopCapture,
    [MissionCommandID.VIDEO_START_CAPTURE]: MissionCommandVideoStartCapture,
    [MissionCommandID.VIDEO_STOP_CAPTURE]: MissionCommandVideoStopCapture,
  };

  buildMissionCommandFromParams(
    commandID: MissionCommandID,
    params: MissionCommandParams,
  ): IMissionCommand | undefined {
    if (
      typeof commandID !== "number" ||
      !Object.hasOwn(this.commandConstructors, commandID)
    ) {
      return undefined;
    }
    if (!params || typeof params !== "object" || Array.isArray(params))
      return undefined;

    const Command = this.commandConstructors[commandID];
    const command = new Command().buildFromParams(params);
    return command.validateCurrentParams() ? command : undefined;
  }

  buildMissionItem(item: MissionItem): IMissionCommand | undefined {
    if (
      !item ||
      !isIntegerInRange(
        item.seq,
        MISSION_SEQUENCE_START,
        MISSION_SEQUENCE_MAX,
      ) ||
      !isIntegerInRange(item.systemID, MAVLINK_ID_MIN, MAVLINK_ID_MAX) ||
      !isIntegerInRange(item.componentID, MAVLINK_ID_MIN, MAVLINK_ID_MAX)
    ) {
      return undefined;
    }

    const command = this.buildMissionCommandFromParams(
      item.commandID,
      item.params,
    );
    if (!command) return undefined;

    command.seq = item.seq;
    command.systemID = item.systemID;
    command.componentID = item.componentID;
    return command;
  }

  isValidMissionItem(item: MissionItem): boolean {
    return this.buildMissionItem(item) !== undefined;
  }

  isValidMission(mission: Mission): boolean {
    const MINIMUM_MISSION_ITEMS = 2;
    if (
      !mission ||
      !hasText(mission.name) ||
      !Array.isArray(mission.items) ||
      mission.items.length < MINIMUM_MISSION_ITEMS
    )
      return false;

    for (const [index, item] of mission.items.entries()) {
      if (!this.isValidMissionItem(item) || item.seq !== index) return false;
    }

    const startsWithTakeoff =
      mission.items[0].commandID === MissionCommandID.TAKEOFF;
    const endsWithRtl =
      mission.items[mission.items.length - 1].commandID ===
      MissionCommandID.RTL;
    const hasValidIntermediateCommands = mission.items
      .slice(1, -1)
      .every(
        (item) =>
          item.commandID !== MissionCommandID.TAKEOFF &&
          item.commandID !== MissionCommandID.RTL,
      );
    return startsWithTakeoff && endsWithRtl && hasValidIntermediateCommands;
  }

  toMapPosition(item: MissionItem): Map3DCoordinate | undefined {
    if (!this.isValidMissionItem(item)) return undefined;

    const { "5": latitude, "6": longitude, "7": altitude } = item.params;
    switch (item.commandID) {
      case MissionCommandID.WAYPOINT:
      case MissionCommandID.LOITER_TIME:
      case MissionCommandID.LAND:
      case MissionCommandID.TAKEOFF:
        return { latitude, longitude, altitude };
      default:
        return undefined;
    }
  }
}
