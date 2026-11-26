import { describe, expect, it } from "vitest";

import type { Coordinate } from "./coordinates";
import { toLocalPoints } from "./mission-geometry";
import { generatePolygonTransects } from "./polygon-survey-geometry";

function coordinate(latitude: number, longitude: number): Coordinate {
  return { latitude, longitude };
}

function flattenTransects(groups: ReturnType<typeof generatePolygonTransects>) {
  return groups?.flat() ?? [];
}

describe("polygon survey transects", () => {
  const square = [
    coordinate(0, 0),
    coordinate(0, 0.001),
    coordinate(0.001, 0.001),
    coordinate(0.001, 0),
  ];

  it("generates north-south transects at zero degrees and east-west at 90", () => {
    const northSouth = flattenTransects(
      generatePolygonTransects(square, 20, 0),
    );
    const eastWest = flattenTransects(generatePolygonTransects(square, 20, 90));

    expect(northSouth.length).toBeGreaterThan(1);
    expect(eastWest.length).toBeGreaterThan(1);
    expect(
      northSouth.every(({ start, end }) => Math.abs(start.x - end.x) < 1e-8),
    ).toBe(true);
    expect(
      eastWest.every(({ start, end }) => Math.abs(start.y - end.y) < 1e-8),
    ).toBe(true);
  });

  it("clips a concave sweep into separate interior fragments", () => {
    const concavePolygon = [
      coordinate(0, 0),
      coordinate(0, 0.003),
      coordinate(0.001, 0.003),
      coordinate(0.001, 0.001),
      coordinate(0.002, 0.001),
      coordinate(0.002, 0.003),
      coordinate(0.003, 0.003),
      coordinate(0.003, 0),
    ];
    const groups = generatePolygonTransects(concavePolygon, 40, 0);

    expect(groups?.some((group) => group.length === 2)).toBe(true);
  });

  it("keeps a scanline coincident with a polygon edge as one fragment", () => {
    const localPolygon = toLocalPoints(square, square[0]);
    const minX = Math.min(...localPolygon.map(({ x }) => x));
    const maxX = Math.max(...localPolygon.map(({ x }) => x));
    const minY = Math.min(...localPolygon.map(({ y }) => y));
    const maxY = Math.max(...localPolygon.map(({ y }) => y));
    const centerX = (minX + maxX) / 2;
    const diagonal = Math.hypot(maxX - minX, maxY - minY);
    const firstScanX = centerX - (diagonal * 1.5) / 2;
    const spacing = (minX - firstScanX) / 2;
    const groups = generatePolygonTransects(square, spacing, 0);
    const edgeFragments = flattenTransects(groups).filter(
      ({ start, end }) =>
        Math.abs(start.x - minX) < 1e-6 &&
        Math.abs(end.x - minX) < 1e-6 &&
        Math.abs(Math.abs(end.y - start.y) - (maxY - minY)) < 1e-6,
    );

    expect(edgeFragments).toHaveLength(1);
  });

  it("uses one center transect when the requested spacing leaves fewer than two", () => {
    const groups = generatePolygonTransects(square, 1_000, 0);

    expect(groups).toHaveLength(1);
    expect(flattenTransects(groups)).toHaveLength(1);
  });

  it("bounds the transect count when the requested spacing is extremely small", () => {
    const groups = generatePolygonTransects(square, 1e-9, 0);

    expect(groups).toBeDefined();
    expect(flattenTransects(groups).length).toBeLessThanOrEqual(1_000);
  });

  it("accepts a closed polygon and rejects invalid spacing or geometry", () => {
    const closedSquare = [...square, square[0]];

    expect(generatePolygonTransects(closedSquare, 20, 0)).toBeDefined();
    expect(generatePolygonTransects(square, 0, 0)).toBeUndefined();
    expect(generatePolygonTransects(square, 20, Number.NaN)).toBeUndefined();
    expect(generatePolygonTransects(square.slice(0, 2), 20, 0)).toBeUndefined();
  });
});
