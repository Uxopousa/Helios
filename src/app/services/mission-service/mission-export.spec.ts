import { describe, expect, it } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";

import { exportPlanFile, exportWaypointsFile } from "./mission-export";
import { PlanFile } from "./mission-export-models";
import {
  ChangeSpeedCommandParam,
  MissionCommandID,
  SPEED_CHANGE_VALUE,
  SpeedType,
} from "./mission-models";
import { MissionService } from "./mission-service";

describe("Mission export file structure", () => {
  const service = new MissionService();

  it("includes empty geofence and rally point sections for QGroundControl", () => {
    const mission = service.createRectangularMission(RECTANGULAR_MISSION_SEED);

    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;

    expect(plan.version).toBe(1);
    expect(plan.mission.version).toBe(2);
    expect(plan.geoFence).toEqual({ version: 2, circles: [], polygons: [] });
    expect(plan.rallyPoints).toEqual({ version: 2, points: [] });
  });

  it("preserves all seven parameters in protocol order in both formats", () => {
    const mission = service.createRectangularMission(RECTANGULAR_MISSION_SEED);
    mission.items[2].params = {
      "1": 1,
      "2": 2,
      "3": 3,
      "4": 4,
      "5": 46,
      "6": -1,
      "7": 50,
    };
    const original = structuredClone(mission);

    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;
    const waypoints = exportWaypointsFile(mission).trim().split("\n");
    const waypointParams = waypoints[3].split("\t").slice(4, 11).map(Number);

    expect(plan.mission.items[2].params).toEqual([1, 2, 3, 4, 46, -1, 50]);
    expect(waypointParams).toEqual([1, 2, 3, 4, 46, -1, 50]);
    expect(waypoints[0]).toBe("QGC WPL 110");
    expect(waypoints[1].split("\t")[1]).toBe("1");
    expect(waypoints[3].split("\t")[1]).toBe("0");
    expect(mission).toEqual(original);
  });
});

describe("Plan export planning speeds", () => {
  const service = new MissionService();

  it("uses the edited initial speed and preserves later speed changes", () => {
    const mission = service.createRectangularMission({
      ...RECTANGULAR_MISSION_SEED,
      speed: 8,
    });
    mission.items[1].params[ChangeSpeedCommandParam.SPEED] = 7.5;
    const laterSpeed = structuredClone(mission.items[1]);
    laterSpeed.params[ChangeSpeedCommandParam.SPEED] = 3;
    mission.items.splice(-1, 0, laterSpeed);
    mission.items = mission.items.map((item, seq) => ({ ...item, seq }));
    const original = structuredClone(mission);

    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;

    expect(plan.mission.hoverSpeed).toBe(7.5);
    expect(plan.mission.cruiseSpeed).toBe(7.5);
    expect(
      plan.mission.items
        .filter((item) => item.command === MissionCommandID.CHANGE_SPEED)
        .map((item) => item.params[1]),
    ).toEqual([7.5, 3]);
    expect(mission).toEqual(original);
  });

  it.each([
    SPEED_CHANGE_VALUE.KEEP_CURRENT,
    SPEED_CHANGE_VALUE.VEHICLE_DEFAULT,
    0,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ])("uses fallback planning speeds for initial value %s", (speed) => {
    const mission = service.createRectangularMission(RECTANGULAR_MISSION_SEED);
    mission.items[1].params[ChangeSpeedCommandParam.SPEED] = speed;

    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;

    expect(plan.mission.hoverSpeed).toBe(5);
    expect(plan.mission.cruiseSpeed).toBe(15);
  });

  it("does not use a later speed change when the initial command is absent", () => {
    const mission = service.createRectangularMission({
      ...RECTANGULAR_MISSION_SEED,
      speed: 9,
    });
    const initialSpeed = mission.items.splice(1, 1)[0];
    mission.items.splice(-1, 0, initialSpeed);
    mission.items = mission.items.map((item, seq) => ({ ...item, seq }));

    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;

    expect(plan.mission.hoverSpeed).toBe(5);
    expect(plan.mission.cruiseSpeed).toBe(15);
    expect(plan.mission.items.at(-2)?.params[1]).toBe(9);
  });

  it("does not treat another speed type as ground speed", () => {
    const mission = service.createRectangularMission(RECTANGULAR_MISSION_SEED);
    mission.items[1].params[ChangeSpeedCommandParam.TYPE] = SpeedType.AIRSPEED;
    mission.items[1].params[ChangeSpeedCommandParam.SPEED] = 12;

    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;

    expect(plan.mission.hoverSpeed).toBe(5);
    expect(plan.mission.cruiseSpeed).toBe(15);
  });
});
