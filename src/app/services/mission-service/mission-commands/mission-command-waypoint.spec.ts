import { describe, expect, it } from "vitest";

import { MissionCommandID, MissionItem } from "../mission-models";
import { MissionService } from "../mission-service";

const waypoint: MissionItem = {
  seq: 2,
  systemID: 1,
  componentID: 1,
  commandID: MissionCommandID.WAYPOINT,
  params: {
    "1": 2.5,
    "2": 3,
    "3": -4,
    "4": 45,
    "5": 42.5,
    "6": -1.5,
    "7": -10,
  },
};

describe("Waypoint form through the command factory", () => {
  const service = new MissionService();

  it("describes every parameter using the current values and validation limits", () => {
    const command = service.buildMissionItem(waypoint)!;
    expect(command.getFormValues()).toEqual({
      fields: [
        {
          parameter: "1",
          label: "Tiempo de espera",
          value: 2.5,
          unit: "s",
          min: 0,
          step: "any",
        },
        {
          parameter: "2",
          label: "Radio de aceptación",
          value: 3,
          unit: "m",
          min: 0,
          step: "any",
        },
        {
          parameter: "3",
          label: "Radio de paso",
          value: -4,
          unit: "m",
          step: "any",
        },
        {
          parameter: "4",
          label: "Orientación",
          value: 45,
          unit: "°",
          step: "any",
          allowUnset: true,
        },
        {
          parameter: "5",
          label: "Latitud",
          value: 42.5,
          unit: "°",
          min: -90,
          max: 90,
          step: 0.00001,
        },
        {
          parameter: "6",
          label: "Longitud",
          value: -1.5,
          unit: "°",
          min: -180,
          max: 180,
          step: 0.00001,
        },
        {
          parameter: "7",
          label: "Altitud",
          value: -10,
          unit: "m",
          step: "any",
        },
      ],
    });
    expect(command.validateCurrentParams()).toBe(true);
  });

  it("keeps form snapshots separate from the command and the source item", () => {
    const command = service.buildMissionItem(waypoint)!;
    const form = command.getFormValues();
    form.fields[0].value = 99;
    form.fields.pop();
    expect(command.params).toEqual(waypoint.params);
    command.params["7"] = 75;
    expect(command.getFormValues().fields.at(-1)!.value).toBe(75);
    expect(waypoint.params["7"]).toBe(-10);
  });

  it("preserves unspecified orientation and exposes that it can be unset", () => {
    const command = service.buildMissionItem({
      ...waypoint,
      params: { ...waypoint.params, "4": NaN },
    })!;
    const yaw = command
      .getFormValues()
      .fields.find((field) => field.parameter === "4")!;
    expect(yaw.allowUnset).toBe(true);
    expect(yaw.value).toBeNaN();
    expect(command.validateCurrentParams()).toBe(true);
  });

  it("describes RTL without editable parameters", () => {
    const command = service.buildMissionItem({
      ...waypoint,
      commandID: MissionCommandID.RTL,
    })!;
    expect(command.getFormValues().fields).toEqual([]);
    expect(command.getFormValues().description).toBeTruthy();
  });
});
