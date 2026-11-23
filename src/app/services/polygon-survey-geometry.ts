import type { Coordinate } from "./coordinates";
import {
  isValidSurveyPolygon,
  openPolygonVertices,
  rotatePoints,
  toLocalPoints,
} from "./mission-geometry";
import type { LocalPoint } from "./mission-service/mission-models";

export interface SurveyTransect {
  start: LocalPoint;
  end: LocalPoint;
}

interface PolygonEdge {
  start: LocalPoint;
  end: LocalPoint;
}

interface PolygonBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface SweepGeometry {
  edges: PolygonEdge[];
  centerX: number;
  diagonal: number;
  tolerance: number;
  gridAngle: number;
}

const FLOATING_POINT_SAFETY_FACTOR = 32;
const MAX_SURVEY_TRANSECT_COUNT = 1_000;
const MAX_SPACING_ADJUSTMENT_ATTEMPTS = 8;
const SPACING_GROWTH_MARGIN = 1.05;
const SWEEP_LINE_LENGTH_FACTOR = 1.5;
const HALF_TURN_DEGREES = 180;
const QUARTER_TURN_DEGREES = 90;

function getGeometryTolerance(points: readonly LocalPoint[]): number {
  const scale = points.reduce(
    (largest, point) => Math.max(largest, Math.abs(point.x), Math.abs(point.y)),
    1,
  );
  return Number.EPSILON * scale * FLOATING_POINT_SAFETY_FACTOR;
}

function getPolygonEdges(points: readonly LocalPoint[]): PolygonEdge[] {
  return points.map((start, index) => ({
    start,
    end: points[(index + 1) % points.length],
  }));
}

function isVerticalEdge(edge: PolygonEdge, tolerance: number): boolean {
  return Math.abs(edge.start.x - edge.end.x) <= tolerance;
}

function edgeLiesOnScanline(
  edge: PolygonEdge,
  scanX: number,
  tolerance: number,
): boolean {
  return Math.abs(scanX - edge.start.x) <= tolerance;
}

function crossesScanline(edge: PolygonEdge, scanX: number): boolean {
  return (
    (edge.start.x <= scanX && edge.end.x > scanX) ||
    (edge.end.x <= scanX && edge.start.x > scanX)
  );
}

function getIntersectionY(edge: PolygonEdge, scanX: number): number {
  const fraction = (scanX - edge.start.x) / (edge.end.x - edge.start.x);
  return edge.start.y + fraction * (edge.end.y - edge.start.y);
}

function getVerticalEdgeIntersections(
  edge: PolygonEdge,
  scanX: number,
  tolerance: number,
): number[] {
  if (!edgeLiesOnScanline(edge, scanX, tolerance)) return [];
  return [edge.start.y, edge.end.y];
}

function getCrossingEdgeIntersections(
  edge: PolygonEdge,
  scanX: number,
): number[] {
  if (!crossesScanline(edge, scanX)) return [];
  return [getIntersectionY(edge, scanX)];
}

function getEdgeScanlineIntersections(
  edge: PolygonEdge,
  scanX: number,
  tolerance: number,
): number[] {
  if (isVerticalEdge(edge, tolerance)) {
    return getVerticalEdgeIntersections(edge, scanX, tolerance);
  }

  return getCrossingEdgeIntersections(edge, scanX);
}

function getUniqueSortedValues(
  values: readonly number[],
  tolerance: number,
): number[] {
  const sortedValues = [...values].sort((first, second) => first - second);
  const uniqueValues: number[] = [];

  for (const value of sortedValues) {
    const lastValue = uniqueValues.at(-1);
    if (lastValue !== undefined && value - lastValue <= tolerance) continue;
    uniqueValues.push(value);
  }

  return uniqueValues;
}

function getScanlineBreakpoints(
  edges: readonly PolygonEdge[],
  scanX: number,
  tolerance: number,
): number[] {
  const intersections = edges.flatMap((edge) =>
    getEdgeScanlineIntersections(edge, scanX, tolerance),
  );
  return getUniqueSortedValues(intersections, tolerance);
}

function isPointOnSegment(
  point: LocalPoint,
  edge: PolygonEdge,
  tolerance: number,
): boolean {
  const edgeX = edge.end.x - edge.start.x;
  const edgeY = edge.end.y - edge.start.y;
  const pointX = point.x - edge.start.x;
  const pointY = point.y - edge.start.y;
  const edgeLength = Math.hypot(edgeX, edgeY);
  const crossProduct = edgeX * pointY - edgeY * pointX;
  const projection = pointX * edgeX + pointY * edgeY;

  return (
    Math.abs(crossProduct) <= tolerance * edgeLength &&
    projection >= -tolerance * edgeLength &&
    projection <= edgeLength ** 2 + tolerance * edgeLength
  );
}

function isPointOnPolygonBoundary(
  point: LocalPoint,
  edges: readonly PolygonEdge[],
  tolerance: number,
): boolean {
  return edges.some((edge) => isPointOnSegment(point, edge, tolerance));
}

function rayCrossesEdge(point: LocalPoint, edge: PolygonEdge): boolean {
  const startsAbovePoint = edge.start.y > point.y;
  const endsAbovePoint = edge.end.y > point.y;
  if (startsAbovePoint === endsAbovePoint) return false;

  return (
    point.x <
    ((edge.end.x - edge.start.x) * (point.y - edge.start.y)) /
      (edge.end.y - edge.start.y) +
      edge.start.x
  );
}

function isPointInsidePolygon(
  point: LocalPoint,
  edges: readonly PolygonEdge[],
): boolean {
  let isInside = false;

  for (const edge of edges) {
    if (!rayCrossesEdge(point, edge)) continue;
    isInside = !isInside;
  }

  return isInside;
}

function isPointInsideOrOnBoundary(
  point: LocalPoint,
  edges: readonly PolygonEdge[],
  tolerance: number,
): boolean {
  if (isPointOnPolygonBoundary(point, edges, tolerance)) return true;
  return isPointInsidePolygon(point, edges);
}

function mergeAdjacentTransects(
  transects: readonly SurveyTransect[],
  tolerance: number,
): SurveyTransect[] {
  const merged: SurveyTransect[] = [];

  for (const transect of transects) {
    const lastIndex = merged.length - 1;
    const previous = merged[lastIndex];

    if (!previous || transect.start.y > previous.end.y + tolerance) {
      merged.push(transect);
      continue;
    }

    merged[lastIndex] = {
      start: previous.start,
      end: {
        x: previous.end.x,
        y: Math.max(previous.end.y, transect.end.y),
      },
    };
  }

  return merged;
}

function clipScanline(
  edges: readonly PolygonEdge[],
  scanX: number,
  tolerance: number,
): SurveyTransect[] {
  const breakpoints = getScanlineBreakpoints(edges, scanX, tolerance);
  const includedIntervals: SurveyTransect[] = [];

  for (let index = 0; index + 1 < breakpoints.length; index++) {
    const startY = breakpoints[index];
    const endY = breakpoints[index + 1];
    if (endY - startY <= tolerance) continue;

    const midpoint = { x: scanX, y: (startY + endY) / 2 };
    if (!isPointInsideOrOnBoundary(midpoint, edges, tolerance)) continue;

    includedIntervals.push({
      start: { x: scanX, y: startY },
      end: { x: scanX, y: endY },
    });
  }

  return mergeAdjacentTransects(includedIntervals, tolerance);
}

function getPolygonBounds(points: readonly LocalPoint[]): PolygonBounds {
  return points.reduce(
    (bounds, point) => ({
      minX: Math.min(bounds.minX, point.x),
      maxX: Math.max(bounds.maxX, point.x),
      minY: Math.min(bounds.minY, point.y),
      maxY: Math.max(bounds.maxY, point.y),
    }),
    {
      minX: Infinity,
      maxX: -Infinity,
      minY: Infinity,
      maxY: -Infinity,
    },
  );
}

function countTransects(groups: readonly SurveyTransect[][]): number {
  return groups.reduce((count, group) => count + group.length, 0);
}

function generateTransectGroups(
  edges: readonly PolygonEdge[],
  centerX: number,
  diagonal: number,
  spacing: number,
  tolerance: number,
): SurveyTransect[][] {
  const sweepLineLength = diagonal * SWEEP_LINE_LENGTH_FACTOR;
  const lineCount = Math.ceil(sweepLineLength / spacing);
  const firstScanX = centerX - sweepLineLength / 2;
  const groups: SurveyTransect[][] = [];

  for (let index = 0; index < lineCount; index++) {
    const scanX = firstScanX + index * spacing;
    const fragments = clipScanline(edges, scanX, tolerance);
    if (fragments.length === 0) continue;
    groups.push(fragments);
  }

  return groups;
}

function getInitialSpacing(spacing: number, diagonal: number): number {
  return Math.max(spacing, diagonal / MAX_SURVEY_TRANSECT_COUNT);
}

function increaseSpacing(spacing: number, transectCount: number): number {
  return (
    spacing *
    (transectCount / MAX_SURVEY_TRANSECT_COUNT) *
    SPACING_GROWTH_MARGIN
  );
}

function getBoundedTransectGroups(
  edges: readonly PolygonEdge[],
  centerX: number,
  diagonal: number,
  requestedSpacing: number,
  tolerance: number,
): SurveyTransect[][] | undefined {
  let spacing = getInitialSpacing(requestedSpacing, diagonal);
  let groups = generateTransectGroups(
    edges,
    centerX,
    diagonal,
    spacing,
    tolerance,
  );
  let transectCount = countTransects(groups);

  for (
    let attempt = 0;
    transectCount > MAX_SURVEY_TRANSECT_COUNT &&
    attempt < MAX_SPACING_ADJUSTMENT_ATTEMPTS;
    attempt++
  ) {
    spacing = increaseSpacing(spacing, transectCount);
    groups = generateTransectGroups(
      edges,
      centerX,
      diagonal,
      spacing,
      tolerance,
    );
    transectCount = countTransects(groups);
  }

  if (transectCount > MAX_SURVEY_TRANSECT_COUNT) return undefined;
  return groups;
}

function reverseTransectGroup(
  fragments: readonly SurveyTransect[],
): SurveyTransect[] {
  return [...fragments].reverse().map(({ start, end }) => ({
    start: end,
    end: start,
  }));
}

function alternateTransectDirections(
  groups: readonly SurveyTransect[][],
): SurveyTransect[][] {
  return groups.map((group, index) => {
    if (index % 2 === 0) return group;
    return reverseTransectGroup(group);
  });
}

function normalizeGridAngle(orientation: number): number {
  const shiftedAngle = orientation + QUARTER_TURN_DEGREES;
  const wrappedAngle =
    ((shiftedAngle % HALF_TURN_DEGREES) + HALF_TURN_DEGREES) %
    HALF_TURN_DEGREES;
  return wrappedAngle - QUARTER_TURN_DEGREES;
}

function rotateTransectGroups(
  groups: readonly SurveyTransect[][],
  orientation: number,
): SurveyTransect[][] {
  return groups.map((group) =>
    group.map(({ start, end }) => {
      const [rotatedStart, rotatedEnd] = rotatePoints(
        [start, end],
        orientation,
      );
      return { start: rotatedStart, end: rotatedEnd };
    }),
  );
}

function createSweepGeometry(
  vertices: readonly Coordinate[],
  orientation: number,
): SweepGeometry {
  const openVertices = openPolygonVertices(vertices);
  const localPolygon = toLocalPoints(openVertices, openVertices[0]);
  const gridAngle = normalizeGridAngle(orientation);
  const alignedPolygon = rotatePoints(localPolygon, -gridAngle);
  const bounds = getPolygonBounds(alignedPolygon);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const diagonal = Math.hypot(
    bounds.maxX - bounds.minX,
    bounds.maxY - bounds.minY,
  );

  return {
    edges: getPolygonEdges(alignedPolygon),
    centerX,
    diagonal,
    tolerance: getGeometryTolerance(alignedPolygon),
    gridAngle,
  };
}

function getTransectGroupsWithCenterFallback(
  geometry: SweepGeometry,
  spacing: number,
): SurveyTransect[][] | undefined {
  const { edges, centerX, diagonal, tolerance } = geometry;
  const groups = getBoundedTransectGroups(
    edges,
    centerX,
    diagonal,
    spacing,
    tolerance,
  );
  if (!groups || countTransects(groups) >= 2) return groups;

  const centerGroup = clipScanline(edges, centerX, tolerance);
  if (centerGroup.length === 0) return [];
  if (centerGroup.length > MAX_SURVEY_TRANSECT_COUNT) return undefined;
  return [centerGroup];
}

export function generatePolygonTransects(
  vertices: readonly Coordinate[],
  spacing: number,
  orientation: number,
): SurveyTransect[][] | undefined {
  if (
    !isValidSurveyPolygon(vertices) ||
    !Number.isFinite(spacing) ||
    spacing <= 0 ||
    !Number.isFinite(orientation)
  ) {
    return undefined;
  }

  const geometry = createSweepGeometry(vertices, orientation);
  const groups = getTransectGroupsWithCenterFallback(geometry, spacing);
  if (!groups) return undefined;

  const alternatingGroups = alternateTransectDirections(groups);
  return rotateTransectGroups(alternatingGroups, geometry.gridAngle);
}
