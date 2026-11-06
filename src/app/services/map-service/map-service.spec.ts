import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { RectangularMissionParams } from "../mission-service/mission-models";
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
});
