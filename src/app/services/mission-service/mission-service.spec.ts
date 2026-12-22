import { describe, expect, it } from "vitest";

import { exportPlanFile } from "./mission-export";
import type { PlanFile } from "./mission-export-models";
import {
  MissionCommandID,
  PositionCommandParam,
  ChangeSpeedCommandParam,
} from "./mission-models";
import { MissionService } from "./mission-service";

describe("mission service", () => {
  const service = new MissionService();

  it("requires an explicit takeoff for a rectangular survey", () => {
    const params = {
      type: "rectangular" as const,
      name: "Survey",
      latitude: 42.81,
      longitude: -1.54,
      width: 100,
      length: 100,
      orientation: 0,
      spacing: 20,
      altitude: 60,
      speed: 8,
    };

    expect(service.createRectangularMission(params)).toBeUndefined();
    expect(
      service.createRectangularMission({
        ...params,
        takeoffPosition: { latitude: 42.81, longitude: -1.54 },
      }),
    ).toBeDefined();
  });

  it("uses the first speed command for planning metadata even after a waypoint", () => {
    const mission = service.createBlankMission(
      "Example",
      { latitude: 42.81, longitude: -1.54 },
      60,
    )!;
    const waypoint = service.createMissionItem({
      seq: 1,
      systemID: 1,
      componentID: 1,
      commandID: MissionCommandID.WAYPOINT,
      params: {
        [PositionCommandParam.LATITUDE]: 42.82,
        [PositionCommandParam.LONGITUDE]: -1.55,
        [PositionCommandParam.ALTITUDE]: 60,
      },
    })!;
    const speed = service.createMissionItem({
      seq: 2,
      systemID: 1,
      componentID: 1,
      commandID: MissionCommandID.CHANGE_SPEED,
      params: { [ChangeSpeedCommandParam.SPEED]: 8 },
    })!;
    mission.items.splice(1, 0, waypoint, speed);
    mission.items[3] = { ...mission.items[3], seq: 3 };

    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;
    expect(plan.mission.cruiseSpeed).toBe(8);
  });
});
