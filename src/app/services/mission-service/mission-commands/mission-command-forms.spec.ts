import { describe, expect, it } from "vitest";

import {
  GimbalManagerFlags,
  MissionCommandID,
  MissionCommandParams,
} from "../mission-models";
import { MissionService } from "../mission-service";

import { MissionCommandGimbalPitchYaw } from "./mission-command-gimbal-pitch-yaw";

const params: MissionCommandParams = {
  "1": 0,
  "2": 0,
  "3": 0,
  "4": 0,
  "5": 0,
  "6": 0,
  "7": 0,
};

const definitions: [MissionCommandID, string[]][] = [
  [MissionCommandID.WAYPOINT, ["1", "2", "3", "4", "5", "6", "7"]],
  [MissionCommandID.TAKEOFF, ["4", "5", "6", "7"]],
  [MissionCommandID.LAND, ["1", "2", "4", "5", "6", "7"]],
  [MissionCommandID.LOITER_TIME, ["1", "2", "3", "4", "5", "6", "7"]],
  [MissionCommandID.RTL, []],
  [MissionCommandID.CHANGE_SPEED, ["2", "3"]],
  [MissionCommandID.GIMBAL_PITCHYAW, ["1", "2", "3", "4", "5", "7"]],
  [MissionCommandID.IMAGE_START_CAPTURE, ["1", "2", "3"]],
  [MissionCommandID.IMAGE_STOP_CAPTURE, ["1"]],
  [MissionCommandID.VIDEO_START_CAPTURE, ["1", "2", "3"]],
  [MissionCommandID.VIDEO_STOP_CAPTURE, ["1", "2"]],
];

describe("Command forms through the existing factory", () => {
  const service = new MissionService();

  it.each([
    GimbalManagerFlags.NONE,
    GimbalManagerFlags.PITCH_LOCK | GimbalManagerFlags.RC_MIXED,
  ])(
    "rejects conflicting gimbal references alongside flags %i",
    (otherFlags) => {
      const flags =
        GimbalManagerFlags.YAW_IN_VEHICLE_FRAME |
        GimbalManagerFlags.YAW_IN_EARTH_FRAME |
        otherFlags;
      const command = new MissionCommandGimbalPitchYaw();
      command.params["5"] = flags;
      expect(command.validateCurrentParams()).toBe(false);
      expect(
        service.buildMissionCommandFromParams(
          MissionCommandID.GIMBAL_PITCHYAW,
          {
            "5": flags,
          },
        ),
      ).toBeUndefined();
      const item = { ...command };
      expect(service.buildMissionItem(item)).toBeUndefined();
      expect(service.isValidMissionItem(item)).toBe(false);
    },
  );

  it.each([
    GimbalManagerFlags.NONE,
    GimbalManagerFlags.YAW_LOCK,
    GimbalManagerFlags.YAW_IN_VEHICLE_FRAME,
    GimbalManagerFlags.YAW_IN_EARTH_FRAME,
  ])("preserves valid gimbal reference %i and unrelated flags", (reference) => {
    const flags =
      reference |
      GimbalManagerFlags.PITCH_LOCK |
      GimbalManagerFlags.ACCEPTS_YAW_IN_EARTH_FRAME;
    const command = service.buildMissionCommandFromParams(
      MissionCommandID.GIMBAL_PITCHYAW,
      { "5": flags },
    )!;
    expect(command.validateCurrentParams()).toBe(true);
    expect(command.params["5"]).toBe(flags);
    expect(service.buildMissionItem({ ...command })!.params["5"]).toBe(flags);
  });

  it.each(definitions)(
    "creates a valid default command %s through the factory",
    (commandID) => {
      const command = service.buildMissionCommandFromParams(commandID)!;
      expect(command.commandID).toBe(commandID);
      expect(command.validateCurrentParams()).toBe(true);
    },
  );

  it("uses ground speed and starts single-photo capture with a valid sequence", () => {
    expect(
      service.buildMissionCommandFromParams(MissionCommandID.CHANGE_SPEED)!
        .params,
    ).toMatchObject({ "1": 1, "2": -1, "3": -1 });
    expect(
      service.buildMissionCommandFromParams(
        MissionCommandID.IMAGE_START_CAPTURE,
      )!.params,
    ).toMatchObject({ "3": 1, "4": 1 });
    expect(
      service.buildMissionCommandFromParams(-1 as MissionCommandID),
    ).toBeUndefined();
  });

  it.each(definitions)(
    "exposes the used parameters of command %s",
    (commandID, expected) => {
      const command = service.buildMissionCommandFromParams(commandID, params)!;
      const form = command.getFormValues();
      expect(form.fields.map((field) => field.parameter)).toEqual(expected);
      expect(new Set(form.fields.map((field) => field.parameter)).size).toBe(
        expected.length,
      );
      expect(
        form.fields.every(
          (field) =>
            field.label.length > 0 &&
            Object.is(field.value, command.params[field.parameter]),
        ),
      ).toBe(true);
      expect(command.validateCurrentParams()).toBe(true);
    },
  );

  it.each([
    MissionCommandID.TAKEOFF,
    MissionCommandID.LAND,
    MissionCommandID.LOITER_TIME,
  ])("shares the position fields for command %s", (commandID) => {
    const waypoint = service
      .buildMissionCommandFromParams(MissionCommandID.WAYPOINT, params)!
      .getFormValues();
    const form = service
      .buildMissionCommandFromParams(commandID, params)!
      .getFormValues();
    expect(
      form.fields.filter((field) => ["5", "6", "7"].includes(field.parameter)),
    ).toEqual(
      waypoint.fields.filter((field) =>
        ["5", "6", "7"].includes(field.parameter),
      ),
    );
  });
});
