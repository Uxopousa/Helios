import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import {
  MissionCommandID,
  RectangularMissionParams,
} from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MapService } from "./map-service";

describe("MapService: rectangular area", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [MapService] });
  });

  it.each([0, 45, 90])(
    "matches the route corners at %s degrees and closes the polygon",
    (orientation) => {
      const params: RectangularMissionParams = {
        type: "rectangular",
        name: "Survey",
        width: 25,
        length: 40,
        spacing: 10,
        latitude: 42.8,
        longitude: -1.6,
        orientation,
        altitude: 50,
        speed: 5,
      };
      const mapService = TestBed.inject(MapService);
      const missionService = TestBed.inject(MissionService);
      mapService.setMission(missionService.createRectangularMission(params));
      mapService.setRectangularArea(params);

      const area = mapService.area();
      expect(area).toHaveLength(5);
      expect(area[4]).toEqual(area[0]);
      expect(
        new Set(area.slice(0, -1).map((point) => JSON.stringify(point))).size,
      ).toBe(4);
      for (const corner of area.slice(0, -1)) {
        expect(mapService.path()).toContainEqual(corner);
      }
    },
  );

  it("uses the edited boundary when supplied instead of rebuilding the original rectangle", () => {
    const map = TestBed.inject(MapService);
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    map.setMission(mission, RECTANGULAR_MISSION_SEED);
    const original = map.area();
    const edited = original.map((point, index) =>
      index === 0 || index === original.length - 1
        ? { ...point, latitude: point.latitude + 0.0001 }
        : point,
    );
    map.setMission(mission, RECTANGULAR_MISSION_SEED, edited);
    expect(map.area()).toBe(edited);
    expect(map.area()).not.toEqual(original);
  });

  it("keeps mission numbering, excludes non-spatial commands and rejects invalid positions", () => {
    const map = TestBed.inject(MapService);
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    const invalidWaypoint = mission.items.find(
      (item) => item.commandID === MissionCommandID.WAYPOINT,
    )!;
    invalidWaypoint.params["5"] = NaN;
    map.setMission(mission, RECTANGULAR_MISSION_SEED);
    const markers = map.items();
    expect(markers[0]).toMatchObject({
      seq: 0,
      number: 1,
      kind: "takeoff",
      latitude: RECTANGULAR_MISSION_SEED.latitude,
    });
    expect(markers.some((item) => item.seq === 1)).toBe(false);
    expect(markers.some((item) => item.seq === invalidWaypoint.seq)).toBe(
      false,
    );
    expect(markers.some((item) => item.seq === mission.items.length - 1)).toBe(
      false,
    );
    expect(markers[1].number).toBe(4);
    expect(map.path()).toHaveLength(markers.length);
    map.clearPath();
    expect(map.items()).toEqual([]);
    expect(map.path()).toEqual([]);
  });
});
