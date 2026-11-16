import { Injectable } from "@angular/core";

import {
  hasText,
  isIntegerInRange,
} from "../../core/validation/code-validation";
import { Coordinate } from "../coordinates";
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
  MAVLINK_ID_MAX,
  MAVLINK_ID_MIN,
  MISSION_COMMAND_PARAM_COUNT,
  MISSION_COMMAND_PARAM_INDICES,
  MISSION_SEQUENCE_MAX,
  MISSION_SEQUENCE_START,
  ChangeSpeedCommandParam,
  LocalPoint,
  Mission,
  MissionCommandEditContext,
  MissionCommandID,
  MissionCommandParams,
  MissionItem,
  MissionItemInput,
  MissionSurveyChanges,
  PositionCommandParam,
  YawCommandParam,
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

function hasPositiveSurveyDimensions(
  params: RectangularMissionParams,
): boolean {
  return [
    params.width,
    params.length,
    params.spacing,
    params.altitude,
    params.speed,
  ].every((value) => Number.isFinite(value) && value > MIN_SURVEY_VALUE);
}

function hasValidSurveyCenter(params: Coordinate): boolean {
  return (
    Number.isFinite(params.latitude) &&
    Math.abs(params.latitude) <= MAX_LATITUDE_DEGREES &&
    Number.isFinite(params.longitude) &&
    Math.abs(params.longitude) <= MAX_LONGITUDE_DEGREES
  );
}

function hasValidOrientation(orientation: number): boolean {
  return (
    Number.isFinite(orientation) &&
    orientation >= MIN_ORIENTATION_DEGREES &&
    orientation <= FULL_ROTATION_DEGREES
  );
}

function hasValidRectangularParams(params: RectangularMissionParams): boolean {
  return (
    hasText(params.name) &&
    hasPositiveSurveyDimensions(params) &&
    hasValidSurveyCenter(params) &&
    hasValidOrientation(params.orientation)
  );
}

function hasValidMissionItemShape(item: MissionItem): boolean {
  return (
    !!item &&
    !!item.params &&
    typeof item.params === "object" &&
    !Array.isArray(item.params) &&
    Object.keys(item.params).length === MISSION_COMMAND_PARAM_COUNT
  );
}

function hasValidMissionItemIdentifiers(item: MissionItemInput): boolean {
  return (
    isIntegerInRange(item.seq, MISSION_SEQUENCE_START, MISSION_SEQUENCE_MAX) &&
    isIntegerInRange(item.systemID, MAVLINK_ID_MIN, MAVLINK_ID_MAX) &&
    isIntegerInRange(item.componentID, MAVLINK_ID_MIN, MAVLINK_ID_MAX)
  );
}

function hasValidMissionHeader(mission: Mission): boolean {
  return (
    !!mission &&
    hasText(mission.name) &&
    Array.isArray(mission.items) &&
    mission.items.length >= 2
  );
}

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

  static isValidRectangularParams(params: RectangularMissionParams): boolean {
    if (!hasValidRectangularParams(params)) return false;
    const passCount =
      Math.max(MIN_PASS_INTERVALS, Math.ceil(params.width / params.spacing)) +
      1;
    const itemCount = POINTS_PER_PASS * passCount + ADDITIONAL_MISSION_COMMANDS;
    const maxItemCount = MISSION_SEQUENCE_MAX - MISSION_SEQUENCE_START + 1;
    if (itemCount > maxItemCount) return false;
    if (!params.takeoffPosition) return true;
    return hasValidSurveyCenter(params.takeoffPosition);
  }

  private static finishItemEdit(
    item: MissionItem,
    command: IMissionCommand,
  ): MissionItem | undefined {
    if (!command.validateCurrentParams()) return undefined;
    const unchanged = MISSION_COMMAND_PARAM_INDICES.every((parameter) =>
      Object.is(item.params[parameter], command.params[parameter]),
    );
    if (unchanged) return item;
    return command.toMissionItem();
  }

  private static generateZigzag(
    width: number,
    length: number,
    spacing: number,
  ): LocalPoint[] {
    const halfWidth = width * HALF_DIMENSION_FACTOR;
    const halfLength = length * HALF_DIMENSION_FACTOR;
    const intervals = Math.max(MIN_PASS_INTERVALS, Math.ceil(width / spacing));

    const points: LocalPoint[] = [];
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
    const command = this.instantiateCommand(commandID, params);
    if (!command?.validateCurrentParams()) return undefined;
    return command;
  }

  buildMissionItem(item: MissionItem): IMissionCommand | undefined {
    if (!hasValidMissionItemShape(item)) return undefined;
    const command = this.buildCommandWithMetadata(item);
    if (!command?.validateCurrentParams()) return undefined;
    return command;
  }

  createMissionItem(input: MissionItemInput): MissionItem | undefined {
    const command = this.buildCommandWithMetadata(input);
    if (!command?.validateCurrentParams()) return undefined;
    return command.toMissionItem();
  }

  updateMissionItem(
    item: MissionItem,
    changes: Partial<MissionCommandParams>,
    context: MissionCommandEditContext = {},
  ): MissionItem | undefined {
    if (!hasValidMissionItemShape(item)) return undefined;
    const command = this.buildCommandWithMetadata(item);
    if (!command) return undefined;
    command.applyChanges(changes, context);
    return MissionService.finishItemEdit(item, command);
  }

  updateMissionItemFromSurvey(
    item: MissionItem,
    changes: MissionSurveyChanges,
  ): MissionItem | undefined {
    if (!hasValidMissionItemShape(item)) return undefined;
    const command = this.buildCommandWithMetadata(item);
    if (!command) return undefined;
    command.applySurveyChanges(changes);
    return MissionService.finishItemEdit(item, command);
  }

  isValidMissionItem(item: MissionItem): boolean {
    return this.buildMissionItem(item) !== undefined;
  }

  isValidMission(mission: Mission): boolean {
    if (!hasValidMissionHeader(mission)) return false;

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

  createRectangularMission(
    params: RectangularMissionParams,
  ): Mission | undefined {
    if (!MissionService.isValidRectangularParams(params)) return undefined;

    const points = MissionService.generateZigzag(
      params.width,
      params.length,
      params.spacing,
    );
    const coordinates = toGeoCoordinates(
      rotatePoints(points, params.orientation),
      params,
    );
    const items = this.buildRectangularMissionItems(params, coordinates);
    if (!items) return undefined;

    return { name: params.name.trim(), items };
  }

  private buildRectangularMissionItems(
    params: RectangularMissionParams,
    coordinates: ReturnType<typeof toGeoCoordinates>,
  ): MissionItem[] | undefined {
    const items: MissionItem[] = [];
    const addItem = (
      commandID: MissionCommandID,
      commandParams: Partial<MissionCommandParams> = {},
    ): boolean => {
      const item = this.createMissionItem({
        seq: MISSION_SEQUENCE_START + items.length,
        systemID: DEFAULT_SYSTEM_ID,
        componentID: DEFAULT_COMPONENT_ID,
        commandID,
        params: commandParams,
      });
      if (!item) return false;

      items.push(item);
      return true;
    };

    const takeoffPosition = params.takeoffPosition ?? params;
    if (
      !addItem(MissionCommandID.TAKEOFF, {
        [YawCommandParam.YAW]: NaN,
        [PositionCommandParam.LATITUDE]: takeoffPosition.latitude,
        [PositionCommandParam.LONGITUDE]: takeoffPosition.longitude,
        [PositionCommandParam.ALTITUDE]: params.altitude,
      })
    )
      return undefined;
    if (
      !addItem(MissionCommandID.CHANGE_SPEED, {
        [ChangeSpeedCommandParam.TYPE]: SpeedType.GROUNDSPEED,
        [ChangeSpeedCommandParam.SPEED]: params.speed,
        [ChangeSpeedCommandParam.THROTTLE]: KEEP_CURRENT_THROTTLE,
      })
    )
      return undefined;
    for (const coordinate of coordinates) {
      if (
        !addItem(MissionCommandID.WAYPOINT, {
          [YawCommandParam.YAW]: NaN,
          [PositionCommandParam.LATITUDE]: coordinate.latitude,
          [PositionCommandParam.LONGITUDE]: coordinate.longitude,
          [PositionCommandParam.ALTITUDE]: coordinate.altitude,
        })
      )
        return undefined;
    }
    if (!addItem(MissionCommandID.RTL)) return undefined;

    return items;
  }

  private instantiateCommand(
    commandID: MissionCommandID,
    params: Partial<MissionCommandParams> = {},
  ): IMissionCommand | undefined {
    if (!this.hasCommandConstructor(commandID)) return undefined;
    if (!params || typeof params !== "object" || Array.isArray(params))
      return undefined;
    const Command = this.commandConstructors[commandID];
    const command = new Command();
    return command.buildFromParams({ ...command.params, ...params });
  }

  private buildCommandWithMetadata(
    input: MissionItemInput,
  ): IMissionCommand | undefined {
    if (!input || !hasValidMissionItemIdentifiers(input)) return undefined;
    const command = this.instantiateCommand(input.commandID, input.params);
    if (!command) return undefined;
    command.seq = input.seq;
    command.systemID = input.systemID;
    command.componentID = input.componentID;
    return command;
  }

  private hasCommandConstructor(
    commandID: number,
  ): commandID is MissionCommandID {
    return (
      Number.isInteger(commandID) &&
      Object.hasOwn(this.commandConstructors, commandID)
    );
  }
}
