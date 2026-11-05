import { describe, expect, it, vi } from "vitest";

import {
  Mission,
  MissionCommandID,
  RectangularMissionParams,
  SpeedType,
} from "./mission-models";
import { MissionService } from "./mission-service";

const params: RectangularMissionParams = {
  type: "rectangular",
  name: "Survey de prueba",
  width: 20,
  length: 40,
  spacing: 10,
  latitude: 0,
  longitude: 0,
  orientation: 0,
  altitude: 50,
  speed: 5,
};

function waypoints(mission: Mission) {
  return mission.items.filter(
    (item) => item.commandID === MissionCommandID.WAYPOINT,
  );
}

// En el ecuador, para estas distancias pequeñas, recuperamos los metros locales.
function localPositions(mission: Mission) {
  const metersPerDegree = (6_371_008.8 * Math.PI) / 180;
  return waypoints(mission).map((item) => ({
    x: item.params["6"] * metersPerDegree,
    y: item.params["5"] * metersPerDegree,
  }));
}

describe("MissionService: misión rectangular", () => {
  const service = new MissionService();

  it("genera una misión válida con despegue, velocidad, pasadas y retorno", () => {
    const mission = service.createRectangularMission(params);
    expect(service.isValidMission(mission)).toBe(true);
    expect(mission.name).toBe(params.name);
    expect(
      mission.items.every(
        (item) => item.systemID === 1 && item.componentID === 1,
      ),
    ).toBe(true);
    expect(mission.items.map((item) => item.seq)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    expect(mission.items[0].commandID).toBe(MissionCommandID.TAKEOFF);
    expect(mission.items[1].commandID).toBe(MissionCommandID.CHANGE_SPEED);
    expect(mission.items[1].params["1"]).toBe(SpeedType.GROUNDSPEED);
    expect(mission.items[1].params["2"]).toBe(params.speed);
    expect(mission.items.at(-1)?.commandID).toBe(MissionCommandID.RTL);
    expect(
      waypoints(mission).every((item) => item.params["7"] === params.altitude),
    ).toBe(true);
  });

  it("recorre ambos bordes y alterna el sentido de las tres pasadas", () => {
    const points = localPositions(service.createRectangularMission(params));
    const expected = [
      [-10, -20],
      [-10, 20],
      [0, 20],
      [0, -20],
      [10, -20],
      [10, 20],
    ];
    expect(points).toHaveLength(expected.length);
    points.forEach((point, index) => {
      expect(point.x).toBeCloseTo(expected[index][0], 4);
      expect(point.y).toBeCloseTo(expected[index][1], 4);
    });
  });

  it("gira 90 grados en sentido horario", () => {
    const points = localPositions(
      service.createRectangularMission({ ...params, orientation: 90 }),
    );
    expect(points[0].x).toBeCloseTo(-20, 4);
    expect(points[0].y).toBeCloseTo(10, 4);
    expect(points[1].x).toBeCloseTo(20, 4);
    expect(points[1].y).toBeCloseTo(10, 4);
  });

  it("ajusta la separación cuando el ancho no es divisible", () => {
    const points = localPositions(
      service.createRectangularMission({ ...params, width: 25 }),
    );
    expect(points).toHaveLength(8);
    expect(points[0].x).toBeCloseTo(-12.5, 4);
    expect(points[6].x).toBeCloseTo(12.5, 4);
    expect(points[2].x - points[0].x).toBeCloseTo(25 / 3, 4);
  });

  it("genera dos pasadas si la separación supera el ancho", () => {
    expect(
      waypoints(service.createRectangularMission({ ...params, spacing: 100 })),
    ).toHaveLength(4);
  });

  it("sitúa el recorrido alrededor del centro indicado y normaliza el antimeridiano", () => {
    const mission = service.createRectangularMission({
      ...params,
      latitude: 42.8,
      longitude: 179.99999,
    });
    expect(service.isValidMission(mission)).toBe(true);
    const points = waypoints(mission);
    expect(points[0].params["5"]).toBeLessThan(42.8);
    expect(points[1].params["5"]).toBeGreaterThan(42.8);
    expect(points.some((item) => item.params["6"] < -179)).toBe(true);
    expect(mission.items[0].params["6"]).toBe(179.99999);
  });

  it.each([
    { width: 0 },
    { length: -1 },
    { spacing: 0 },
    { spacing: Number.NaN },
    { altitude: Number.POSITIVE_INFINITY },
    { speed: 0 },
    { latitude: 91 },
    { longitude: 181 },
    { orientation: 361 },
    { name: " " },
  ])("rechaza parámetros inválidos: %j", (invalid) => {
    expect(() =>
      service.createRectangularMission({ ...params, ...invalid }),
    ).toThrow();
  });

  it("interrumpe la generación si la factory rechaza un ítem", () => {
    const failingService = new MissionService();
    vi.spyOn(failingService, "buildMissionItem").mockReturnValueOnce(undefined);

    expect(() => failingService.createRectangularMission(params)).toThrow(
      "Failed to build a mission item.",
    );
  });

  it("rechaza demasiadas pasadas antes de construir el recorrido", () => {
    expect(() =>
      service.createRectangularMission({
        ...params,
        spacing: Number.MIN_VALUE,
      }),
    ).toThrow("too many points");
  });
});
