import { describe, expect, it } from "vitest";

import { exportPlanFile, exportWaypointsFile } from "./mission-export";
import type { PlanFile } from "./mission-export-models";
import { importMissionFile } from "./mission-import";
import { MissionCommandID, PositionCommandParam } from "./mission-models";
import { MissionService } from "./mission-service";

describe("mission file import", () => {
  const missionService = new MissionService();
  const mission = missionService.createBlankMission(
    "Example",
    { latitude: 42.81, longitude: -1.54 },
    60,
  )!;

  it("restores a mission exported as .plan", () => {
    const imported = importMissionFile("Example.plan", exportPlanFile(mission));

    expect(imported).toEqual(mission);
    expect(missionService.isValidMission(imported!)).toBe(true);
  });

  it("restores a mission exported as .waypoints", () => {
    const imported = importMissionFile(
      "Example.waypoints",
      exportWaypointsFile(mission),
    );

    expect(imported).toEqual(mission);
    expect(missionService.isValidMission(imported!)).toBe(true);
  });

  it("preserves unset command parameters across both formats", () => {
    const landing = missionService.createMissionItem({
      seq: 1,
      systemID: 1,
      componentID: 1,
      commandID: MissionCommandID.LAND,
      params: {
        [PositionCommandParam.LATITUDE]: 42.82,
        [PositionCommandParam.LONGITUDE]: -1.55,
        [PositionCommandParam.ALTITUDE]: 0,
      },
    });
    expect(landing).toBeDefined();
    if (!landing) return;
    const withLanding = {
      ...mission,
      items: [mission.items[0], landing, { ...mission.items[1], seq: 2 }],
    };

    expect(
      importMissionFile("Example.plan", exportPlanFile(withLanding)),
    ).toEqual(withLanding);
    expect(
      importMissionFile("Example.waypoints", exportWaypointsFile(withLanding)),
    ).toEqual(withLanding);
  });

  it("rejects an unsupported coordinate frame", () => {
    const plan = JSON.parse(exportPlanFile(mission)) as PlanFile;
    plan.mission.items[0].frame = 0;

    expect(
      importMissionFile("Example.plan", JSON.stringify(plan)),
    ).toBeUndefined();
  });

  it("rejects malformed content", () => {
    expect(importMissionFile("Example.plan", "{")).toBeUndefined();
    expect(
      importMissionFile("Example.txt", exportPlanFile(mission)),
    ).toBeUndefined();
  });
});
