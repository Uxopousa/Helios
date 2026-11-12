import { describe, expect, it, vi } from "vitest";

import {
  Mission,
  MissionCommandID,
  MissionItem,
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

  it("uses independent takeoff coordinates without moving the survey waypoints", () => {
    const centered = service.createRectangularMission(params);
    const custom = service.createRectangularMission({
      ...params,
      takeoffPosition: { latitude: 42, longitude: -1 },
    });
    expect(custom.items[0].params).toMatchObject({
      "5": 42,
      "6": -1,
      "7": params.altitude,
    });
    expect(custom.items.slice(1)).toEqual(centered.items.slice(1));
    expect(service.isValidMission(custom)).toBe(true);
  });

  it.each([
    { latitude: 91, longitude: 0 },
    { latitude: 0, longitude: -181 },
    { latitude: NaN, longitude: 0 },
    { latitude: 0, longitude: Infinity },
  ])("rejects invalid takeoff coordinates %j", (takeoffPosition) => {
    expect(() =>
      service.createRectangularMission({ ...params, takeoffPosition }),
    ).toThrow();
  });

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

describe("MissionService: construcción unificada de comandos", () => {
  const service = new MissionService();

  it("completa parámetros parciales sin modificar los datos proporcionados", () => {
    const position = { "5": 42.5, "6": -1.5, "7": 60 } as const;
    const command = service.buildMissionCommandFromParams(
      MissionCommandID.WAYPOINT,
      position,
    )!;
    expect(command.params).toEqual({
      "1": 0,
      "2": 0,
      "3": 0,
      "4": 0,
      ...position,
    });
    expect(position).toEqual({ "5": 42.5, "6": -1.5, "7": 60 });
    command.params["1"] = 30;
    expect(
      service.buildMissionCommandFromParams(MissionCommandID.WAYPOINT)!.params[
        "1"
      ],
    ).toBe(0);
    expect(
      service.buildMissionCommandFromParams(MissionCommandID.WAYPOINT, {
        "5": 91,
      }),
    ).toBeUndefined();
  });

  it.each([
    undefined,
    {},
    { "1": 0 },
    { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": undefined },
    { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "8": 0 },
  ])(
    "rechaza parámetros incompletos o mal formados al cargar un item: %j",
    (invalidParams) => {
      const item = {
        seq: 0,
        systemID: 1,
        componentID: 1,
        commandID: MissionCommandID.RTL,
        params: invalidParams,
      } as unknown as MissionItem;
      expect(service.buildMissionItem(item)).toBeUndefined();
      expect(service.isValidMissionItem(item)).toBe(false);
    },
  );

  it("conserva los identificadores y parámetros completos de un item cargado", () => {
    const item: MissionItem = {
      seq: 5,
      systemID: 2,
      componentID: 3,
      commandID: MissionCommandID.IMAGE_START_CAPTURE,
      params: { "1": 7, "2": 2, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0 },
    };
    const command = service.buildMissionItem(item)!;
    expect({
      seq: command.seq,
      systemID: command.systemID,
      componentID: command.componentID,
      params: command.params,
    }).toEqual({ seq: 5, systemID: 2, componentID: 3, params: item.params });
    command.params["2"] = 5;
    expect(item.params["2"]).toBe(2);
  });
});
