import { Injectable } from "@angular/core";

import {
  hasText,
  isIntegerInRange,
} from "../../core/validation/code-validation";
import { rotatePoints, toGeoCoordinates } from "../mission-geometry";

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
  DEFAULT_COMPONENT_ID,
  DEFAULT_SYSTEM_ID,
  LocalPoint,
  MAVLINK_ID_MIN,
  MAVLINK_ID_MAX,
  MISSION_COMMAND_PARAM_COUNT,
  MISSION_SEQUENCE_START,
  MISSION_SEQUENCE_MAX,
  Mission,
  MissionCommandID,
  PositionCommandParam,
  ChangeSpeedCommandParam,
  MissionCommandParams,
  MissionItem,
  RectangularMissionParams,
  SpeedType,
} from "./mission-models";

const MAX_LATITUDE_DEGREES = 90;
const MAX_LONGITUDE_DEGREES = 180;
const FULL_ROTATION_DEGREES = 360;
const MIN_ORIENTATION_DEGREES = 0;
const MIN_SURVEY_VALUE = 0;
const HALF_DIMENSION_FACTOR = 0.5;
const MIN_PASS_INTERVALS = 1;
const POINTS_PER_PASS = 2;
const ADDITIONAL_MISSION_COMMANDS = 3;
const KEEP_CURRENT_THROTTLE = -1;
const DEFAULT_COMMAND_PARAM = 0;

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

  private static generateZigzag(
    width: number,
    length: number,
    spacing: number,
  ): LocalPoint[] {
    const points: LocalPoint[] = [];
    const halfWidth = width * HALF_DIMENSION_FACTOR;
    const halfLength = length * HALF_DIMENSION_FACTOR;
    const intervals = Math.max(MIN_PASS_INTERVALS, Math.ceil(width / spacing));

    const passCount = intervals + 1;
    const itemCount = POINTS_PER_PASS * passCount + ADDITIONAL_MISSION_COMMANDS;
    const maxItemCount = MISSION_SEQUENCE_MAX - MISSION_SEQUENCE_START + 1;
    if (itemCount > maxItemCount) {
      throw new Error("The spacing generates too many points for a mission.");
    }
    const separation = width / intervals;
    for (let i = 0; i <= intervals; i++) {
      const x = -halfWidth + i * separation;
      const upwards = i % 2 === 0;
      points.push(
        { x, y: upwards ? -halfLength : halfLength },
        { x, y: upwards ? halfLength : -halfLength },
      );
    }
    return points;
  }

  buildMissionCommandFromParams(
    commandID: MissionCommandID,
    params: Partial<MissionCommandParams> = {},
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
    const command = new Command();
    command.buildFromParams({ ...command.params, ...params });
    return command.validateCurrentParams() ? command : undefined;
  }

  buildMissionItem(item: MissionItem): IMissionCommand | undefined {
    if (
      !item ||
      !item.params ||
      typeof item.params !== "object" ||
      Array.isArray(item.params) ||
      Object.keys(item.params).length !== MISSION_COMMAND_PARAM_COUNT ||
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

  createRectangularMission(params: RectangularMissionParams): Mission {
    const positiveValues = [
      params.width,
      params.length,
      params.spacing,
      params.altitude,
      params.speed,
    ];
    if (
      !hasText(params.name) ||
      !positiveValues.every(
        (value) => Number.isFinite(value) && value > MIN_SURVEY_VALUE,
      ) ||
      !Number.isFinite(params.latitude) ||
      Math.abs(params.latitude) > MAX_LATITUDE_DEGREES ||
      !Number.isFinite(params.longitude) ||
      Math.abs(params.longitude) > MAX_LONGITUDE_DEGREES ||
      !Number.isFinite(params.orientation) ||
      params.orientation < MIN_ORIENTATION_DEGREES ||
      params.orientation > FULL_ROTATION_DEGREES
    ) {
      throw new Error("Invalid rectangular mission parameters.");
    }

    const points = MissionService.generateZigzag(
      params.width,
      params.length,
      params.spacing,
    );
    const rotatedPoints = rotatePoints(points, params.orientation);
    const coordinates = toGeoCoordinates(rotatedPoints, params);
    const items: MissionItem[] = [];
    const addItem = (
      commandID: MissionCommandID,
      commandParams: Partial<MissionCommandParams> = {},
    ): void => {
      const item = this.buildMissionItem({
        seq: MISSION_SEQUENCE_START + items.length,
        systemID: DEFAULT_SYSTEM_ID,
        componentID: DEFAULT_COMPONENT_ID,
        commandID,
        params: {
          "1": DEFAULT_COMMAND_PARAM,
          "2": DEFAULT_COMMAND_PARAM,
          "3": DEFAULT_COMMAND_PARAM,
          "4": DEFAULT_COMMAND_PARAM,
          "5": DEFAULT_COMMAND_PARAM,
          "6": DEFAULT_COMMAND_PARAM,
          "7": DEFAULT_COMMAND_PARAM,
          ...commandParams,
        },
      });
      if (!item) {
        throw new Error("Failed to build a mission item.");
      }
      items.push(item);
    };

    const takeoffPosition = params.takeoffPosition ?? params;
    addItem(MissionCommandID.TAKEOFF, {
      [PositionCommandParam.LATITUDE]: takeoffPosition.latitude,
      [PositionCommandParam.LONGITUDE]: takeoffPosition.longitude,
      [PositionCommandParam.ALTITUDE]: params.altitude,
    });
    addItem(MissionCommandID.CHANGE_SPEED, {
      [ChangeSpeedCommandParam.TYPE]: SpeedType.GROUNDSPEED,
      [ChangeSpeedCommandParam.SPEED]: params.speed,
      [ChangeSpeedCommandParam.THROTTLE]: KEEP_CURRENT_THROTTLE,
    });
    for (const coordinate of coordinates) {
      addItem(MissionCommandID.WAYPOINT, {
        [PositionCommandParam.LATITUDE]: coordinate.latitude,
        [PositionCommandParam.LONGITUDE]: coordinate.longitude,
        [PositionCommandParam.ALTITUDE]: coordinate.altitude,
      });
    }
    addItem(MissionCommandID.RTL);

    const mission: Mission = { name: params.name.trim(), items };
    if (!this.isValidMission(mission)) {
      throw new Error("Failed to generate a valid mission.");
    }
    return mission;
  }
}
