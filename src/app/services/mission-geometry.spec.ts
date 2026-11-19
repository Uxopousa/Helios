import { describe, expect, it } from "vitest";

import { Coordinate, Coordinates } from "./coordinates";
import {
  distanceBetweenCoordinates,
  isValidSurveyPolygon,
  polygonMissionArea,
  toLocalPoints,
} from "./mission-geometry";

function coordinate(latitude: number, longitude: number): Coordinate {
  return { latitude, longitude };
}

describe("survey polygon geometry", () => {
  it("accepts convex and concave polygons", () => {
    const convexPolygon = [
      coordinate(0, 0),
      coordinate(0, 2),
      coordinate(2, 2),
      coordinate(2, 0),
    ];
    const concavePolygon = [
      coordinate(0, 0),
      coordinate(0, 3),
      coordinate(1, 1),
      coordinate(3, 3),
      coordinate(3, 0),
    ];

    expect(isValidSurveyPolygon(convexPolygon)).toBe(true);
    expect(isValidSurveyPolygon(concavePolygon)).toBe(true);
  });

  it("accepts a polygon whose closing coordinate repeats its first vertex", () => {
    const closedPolygon = [
      coordinate(0, 0),
      coordinate(0, 2),
      coordinate(2, 2),
      coordinate(2, 0),
      coordinate(0, 0),
    ];

    expect(isValidSurveyPolygon(closedPolygon)).toBe(true);
  });

  it("rejects polygons with too few vertices, repeated adjacent vertices, or zero area", () => {
    const tooFewVertices = [coordinate(0, 0), coordinate(0, 1)];
    const repeatedAdjacentVertex = [
      coordinate(0, 0),
      coordinate(0, 1),
      coordinate(0, 1),
      coordinate(1, 0),
    ];
    const zeroAreaPolygon = [
      coordinate(0, 0),
      coordinate(0, 1),
      coordinate(0, 2),
    ];

    expect(isValidSurveyPolygon(tooFewVertices)).toBe(false);
    expect(isValidSurveyPolygon(repeatedAdjacentVertex)).toBe(false);
    expect(isValidSurveyPolygon(zeroAreaPolygon)).toBe(false);
  });

  it("rejects malformed and out-of-range coordinates", () => {
    const malformedPolygon = [
      coordinate(0, 0),
      undefined,
      coordinate(1, 1),
    ] as unknown as Coordinate[];
    const outOfRangePolygon = [
      coordinate(0, 0),
      coordinate(0, 1),
      coordinate(91, 1),
    ];

    expect(isValidSurveyPolygon(malformedPolygon)).toBe(false);
    expect(isValidSurveyPolygon(outOfRangePolygon)).toBe(false);
    expect(Coordinates.isValidCoordinate(undefined)).toBe(false);
  });

  it("rejects crossing, touching, and overlapping non-adjacent edges", () => {
    const crossingPolygon = [
      coordinate(0, 0),
      coordinate(2, 2),
      coordinate(0, 2),
      coordinate(2, 0),
    ];
    const touchingPolygon = [
      coordinate(0, 0),
      coordinate(0, 4),
      coordinate(4, 4),
      coordinate(0, 2),
      coordinate(4, 0),
    ];
    const overlappingPolygon = [
      coordinate(0, 0),
      coordinate(0, 4),
      coordinate(4, 4),
      coordinate(0, 1),
      coordinate(4, 0),
    ];

    expect(isValidSurveyPolygon(crossingPolygon)).toBe(false);
    expect(isValidSurveyPolygon(touchingPolygon)).toBe(false);
    expect(isValidSurveyPolygon(overlappingPolygon)).toBe(false);
  });

  it("rejects adjacent edges that overlap by reversing direction", () => {
    const polygon = [
      coordinate(0, 0),
      coordinate(0, 3),
      coordinate(0, 1),
      coordinate(2, 1),
      coordinate(2, 0),
    ];

    expect(isValidSurveyPolygon(polygon)).toBe(false);
  });

  it("projects coordinates across the antimeridian using the short longitude path", () => {
    const polygon = [
      coordinate(10, 179.9),
      coordinate(10, -179.9),
      coordinate(10.1, -179.9),
      coordinate(10.1, 179.9),
    ];
    const localPoints = toLocalPoints(polygon, polygon[0]);

    expect(isValidSurveyPolygon(polygon)).toBe(true);
    expect(distanceBetweenCoordinates(polygon[0], polygon[1])).toBeLessThan(
      25_000,
    );
    expect(localPoints[1].x).toBeGreaterThan(0);
  });

  it("returns a closed map area at the requested altitude", () => {
    const polygon = [
      coordinate(0, 0),
      coordinate(0, 1),
      coordinate(1, 1),
      coordinate(1, 0),
    ];
    const area = polygonMissionArea(polygon, 30);

    expect(area).toHaveLength(polygon.length + 1);
    expect(area?.[0]).toEqual(area?.at(-1));
    expect(area?.every(({ altitude }) => altitude === 30)).toBe(true);
    expect(polygonMissionArea(polygon, Number.NaN)).toBeUndefined();
  });
});
