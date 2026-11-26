import { Coordinate, Coordinates, GeoCoordinate } from "./coordinates";
import {
  PositionCommandParam,
  type MissionCommandParams,
  type LocalPoint,
  type RectangularSurveyParams,
} from "./mission-service/mission-models";

const EARTH_RADIUS_METERS = 6_371_008.8;
const HALF_TURN_DEGREES = 180;
const FULL_ROTATION_DEGREES = 360;
const DEGREES_TO_RADIANS = Math.PI / HALF_TURN_DEGREES;
const MIN_SINE_VALUE = -1;
const MAX_SINE_VALUE = 1;
const MIN_POLYGON_VERTEX_COUNT = 3;
const FLOATING_POINT_SAFETY_FACTOR = 32;

export function itemPosition(params: MissionCommandParams): Coordinate {
  return {
    latitude: params[PositionCommandParam.LATITUDE],
    longitude: params[PositionCommandParam.LONGITUDE],
  };
}

interface GeometryTolerance {
  linear: number;
  crossProduct: number;
}

interface PolygonEdge {
  index: number;
  start: LocalPoint;
  end: LocalPoint;
}

interface AdjacentEdgeVertices {
  firstOuter: LocalPoint;
  shared: LocalPoint;
  secondOuter: LocalPoint;
}

type Orientation = -1 | 0 | 1;

function normalizeLongitude(longitude: number): number {
  const shiftedLongitude =
    (longitude + HALF_TURN_DEGREES) % FULL_ROTATION_DEGREES;
  return (
    ((shiftedLongitude + FULL_ROTATION_DEGREES) % FULL_ROTATION_DEGREES) -
    HALF_TURN_DEGREES
  );
}

export function movePolygonVertex(
  vertices: readonly Coordinate[],
  index: number,
  position: Coordinate,
): readonly Coordinate[] | undefined {
  const openVertices = openPolygonVertices(vertices);
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= openVertices.length ||
    !Coordinates.isValidCoordinate(position)
  )
    return undefined;

  if (Coordinates.equalCoordinates(openVertices[index], position))
    return vertices;

  const wasClosed = openVertices.length !== vertices.length;
  const movedVertices = openVertices.map((vertex, vertexIndex) =>
    vertexIndex === index ? { ...position } : vertex,
  );
  return wasClosed ? [...movedVertices, movedVertices[0]] : movedVertices;
}

export function openPolygonVertices(
  vertices: readonly Coordinate[],
): readonly Coordinate[] {
  if (vertices.length < 2) return vertices;

  return Coordinates.equalCoordinates(vertices[0], vertices.at(-1))
    ? vertices.slice(0, -1)
    : vertices;
}

function getGeometryTolerance(
  points: readonly LocalPoint[],
): GeometryTolerance {
  const scale = points.reduce(
    (largest, point) => Math.max(largest, Math.abs(point.x), Math.abs(point.y)),
    1,
  );
  const linear = Number.EPSILON * scale * FLOATING_POINT_SAFETY_FACTOR;

  return { linear, crossProduct: linear * scale };
}

function crossProduct(
  first: LocalPoint,
  second: LocalPoint,
  third: LocalPoint,
): number {
  return (
    (second.x - first.x) * (third.y - first.y) -
    (second.y - first.y) * (third.x - first.x)
  );
}

function getOrientation(
  first: LocalPoint,
  second: LocalPoint,
  third: LocalPoint,
  tolerance: GeometryTolerance,
): Orientation {
  const value = crossProduct(first, second, third);
  if (Math.abs(value) <= tolerance.crossProduct) return 0;
  return value > 0 ? 1 : -1;
}

function isPointOnSegment(
  point: LocalPoint,
  start: LocalPoint,
  end: LocalPoint,
  tolerance: GeometryTolerance,
): boolean {
  return (
    point.x >= Math.min(start.x, end.x) - tolerance.linear &&
    point.x <= Math.max(start.x, end.x) + tolerance.linear &&
    point.y >= Math.min(start.y, end.y) - tolerance.linear &&
    point.y <= Math.max(start.y, end.y) + tolerance.linear
  );
}

function hasProperSegmentIntersection(
  orientations: readonly Orientation[],
): boolean {
  const [firstStart, firstEnd, secondStart, secondEnd] = orientations;
  return (
    firstStart !== 0 &&
    firstEnd !== 0 &&
    firstStart !== firstEnd &&
    secondStart !== 0 &&
    secondEnd !== 0 &&
    secondStart !== secondEnd
  );
}

function hasCollinearSegmentContact(
  firstStart: LocalPoint,
  firstEnd: LocalPoint,
  secondStart: LocalPoint,
  secondEnd: LocalPoint,
  orientations: readonly Orientation[],
  tolerance: GeometryTolerance,
): boolean {
  const [
    firstStartOrientation,
    firstEndOrientation,
    secondStartOrientation,
    secondEndOrientation,
  ] = orientations;

  return (
    (firstStartOrientation === 0 &&
      isPointOnSegment(secondStart, firstStart, firstEnd, tolerance)) ||
    (firstEndOrientation === 0 &&
      isPointOnSegment(secondEnd, firstStart, firstEnd, tolerance)) ||
    (secondStartOrientation === 0 &&
      isPointOnSegment(firstStart, secondStart, secondEnd, tolerance)) ||
    (secondEndOrientation === 0 &&
      isPointOnSegment(firstEnd, secondStart, secondEnd, tolerance))
  );
}

function segmentsIntersect(
  firstStart: LocalPoint,
  firstEnd: LocalPoint,
  secondStart: LocalPoint,
  secondEnd: LocalPoint,
  tolerance: GeometryTolerance,
): boolean {
  const orientations = [
    getOrientation(firstStart, firstEnd, secondStart, tolerance),
    getOrientation(firstStart, firstEnd, secondEnd, tolerance),
    getOrientation(secondStart, secondEnd, firstStart, tolerance),
    getOrientation(secondStart, secondEnd, firstEnd, tolerance),
  ] as const;

  return (
    hasProperSegmentIntersection(orientations) ||
    hasCollinearSegmentContact(
      firstStart,
      firstEnd,
      secondStart,
      secondEnd,
      orientations,
      tolerance,
    )
  );
}

function getPolygonEdges(points: readonly LocalPoint[]): PolygonEdge[] {
  return points.map((start, index) => ({
    index,
    start,
    end: points[(index + 1) % points.length],
  }));
}

function areAdjacentEdges(
  first: PolygonEdge,
  second: PolygonEdge,
  edgeCount: number,
): boolean {
  return (
    second.index === first.index + 1 ||
    (first.index === 0 && second.index === edgeCount - 1)
  );
}

function getAdjacentEdgeVertices(
  first: PolygonEdge,
  second: PolygonEdge,
): AdjacentEdgeVertices {
  if (second.index === first.index + 1) {
    return {
      firstOuter: first.start,
      shared: first.end,
      secondOuter: second.end,
    };
  }

  return {
    firstOuter: first.end,
    shared: first.start,
    secondOuter: second.start,
  };
}

function adjacentEdgesOverlap(
  vertices: AdjacentEdgeVertices,
  tolerance: GeometryTolerance,
): boolean {
  const { firstOuter, shared, secondOuter } = vertices;
  const firstX = firstOuter.x - shared.x;
  const firstY = firstOuter.y - shared.y;
  const secondX = secondOuter.x - shared.x;
  const secondY = secondOuter.y - shared.y;

  return (
    Math.abs(crossProduct(shared, firstOuter, secondOuter)) <=
      tolerance.crossProduct &&
    firstX * secondX + firstY * secondY > tolerance.linear ** 2
  );
}

function hasInvalidEdgePair(
  first: PolygonEdge,
  second: PolygonEdge,
  edges: readonly PolygonEdge[],
  tolerance: GeometryTolerance,
): boolean {
  if (areAdjacentEdges(first, second, edges.length)) {
    return adjacentEdgesOverlap(
      getAdjacentEdgeVertices(first, second),
      tolerance,
    );
  }

  return segmentsIntersect(
    first.start,
    first.end,
    second.start,
    second.end,
    tolerance,
  );
}

function hasInvalidPairAfter(
  first: PolygonEdge,
  edges: readonly PolygonEdge[],
  tolerance: GeometryTolerance,
): boolean {
  for (
    let secondIndex = first.index + 1;
    secondIndex < edges.length;
    secondIndex++
  ) {
    if (hasInvalidEdgePair(first, edges[secondIndex], edges, tolerance)) {
      return true;
    }
  }

  return false;
}

function hasSelfIntersections(points: readonly LocalPoint[]): boolean {
  const edges = getPolygonEdges(points);
  const tolerance = getGeometryTolerance(points);

  for (const edge of edges) {
    if (hasInvalidPairAfter(edge, edges, tolerance)) return true;
  }

  return false;
}

function hasDistinctAdjacentVertices(vertices: readonly Coordinate[]): boolean {
  return vertices.every((vertex, index) => {
    const nextVertex = vertices[(index + 1) % vertices.length];
    return !Coordinates.equalCoordinates(vertex, nextVertex);
  });
}

function hasNonZeroArea(points: readonly LocalPoint[]): boolean {
  const twiceArea = points.reduce((area, point, index) => {
    const nextPoint = points[(index + 1) % points.length];
    return area + point.x * nextPoint.y - nextPoint.x * point.y;
  }, 0);
  const tolerance = getGeometryTolerance(points);

  return Math.abs(twiceArea) > tolerance.crossProduct * points.length;
}

export function rotatePoints(
  points: readonly LocalPoint[],
  orientationDegrees: number,
): LocalPoint[] {
  const angle = orientationDegrees * DEGREES_TO_RADIANS;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return points.map((point) => ({
    x: point.x * cos + point.y * sin,
    y: -point.x * sin + point.y * cos,
  }));
}

export function toGeoCoordinates(
  points: readonly LocalPoint[],
  center: GeoCoordinate,
): GeoCoordinate[] {
  const latitude = center.latitude * DEGREES_TO_RADIANS;
  const longitude = center.longitude * DEGREES_TO_RADIANS;

  return points.map(({ x, y }) => {
    const distance = Math.hypot(x, y) / EARTH_RADIUS_METERS;
    const bearing = Math.atan2(x, y);
    const sinLatitude =
      Math.sin(latitude) * Math.cos(distance) +
      Math.cos(latitude) * Math.sin(distance) * Math.cos(bearing);
    const pointLatitude = Math.asin(
      Math.max(MIN_SINE_VALUE, Math.min(MAX_SINE_VALUE, sinLatitude)),
    );
    const pointLongitude =
      longitude +
      Math.atan2(
        Math.sin(bearing) * Math.sin(distance) * Math.cos(latitude),
        Math.cos(distance) - Math.sin(latitude) * Math.sin(pointLatitude),
      );
    return {
      latitude: pointLatitude / DEGREES_TO_RADIANS,
      longitude: normalizeLongitude(pointLongitude / DEGREES_TO_RADIANS),
      altitude: center.altitude,
    };
  });
}

function initialBearingRadians(
  originLatitude: number,
  latitude: number,
  longitudeDelta: number,
): number {
  return Math.atan2(
    Math.sin(longitudeDelta) * Math.cos(latitude),
    Math.cos(originLatitude) * Math.sin(latitude) -
      Math.sin(originLatitude) * Math.cos(latitude) * Math.cos(longitudeDelta),
  );
}

export function toLocalPoints(
  coordinates: readonly Coordinate[],
  origin: Coordinate,
): LocalPoint[] {
  const originLatitude = origin.latitude * DEGREES_TO_RADIANS;

  return coordinates.map((coordinate) => {
    const latitude = coordinate.latitude * DEGREES_TO_RADIANS;
    const longitudeDelta =
      normalizeLongitude(coordinate.longitude - origin.longitude) *
      DEGREES_TO_RADIANS;
    const distance = distanceBetweenCoordinates(origin, coordinate);
    const bearing = initialBearingRadians(
      originLatitude,
      latitude,
      longitudeDelta,
    );

    return {
      x: distance * Math.sin(bearing),
      y: distance * Math.cos(bearing),
    };
  });
}

export function isValidSurveyPolygon(vertices: readonly Coordinate[]): boolean {
  if (!vertices.every(Coordinates.isValidCoordinate)) return false;

  const openVertices = openPolygonVertices(vertices);
  if (openVertices.length < MIN_POLYGON_VERTEX_COUNT) return false;
  if (!hasDistinctAdjacentVertices(openVertices)) return false;

  const points = toLocalPoints(openVertices, openVertices[0]);
  return hasNonZeroArea(points) && !hasSelfIntersections(points);
}

export function polygonMissionArea(
  vertices: readonly Coordinate[],
  altitude: number,
): GeoCoordinate[] | undefined {
  if (!Number.isFinite(altitude) || !isValidSurveyPolygon(vertices)) {
    return undefined;
  }

  const coordinates = openPolygonVertices(vertices).map(
    ({ latitude, longitude }) => ({ latitude, longitude, altitude }),
  );
  return [...coordinates, coordinates[0]];
}

export type RectangularAreaGeometry = Pick<
  RectangularSurveyParams,
  "latitude" | "longitude" | "width" | "length" | "orientation"
>;

export function rectangularAreaFromCorners(
  first: Coordinate,
  opposite: Coordinate,
): RectangularAreaGeometry | undefined {
  if (
    !Coordinates.isValidCoordinate(first) ||
    !Coordinates.isValidCoordinate(opposite)
  )
    return undefined;

  const latitude = (first.latitude + opposite.latitude) / 2;
  const longitudeDelta = normalizeLongitude(
    opposite.longitude - first.longitude,
  );
  const longitude = normalizeLongitude(first.longitude + longitudeDelta / 2);
  const width = distanceBetweenCoordinates(
    { latitude, longitude: first.longitude },
    { latitude, longitude: opposite.longitude },
  );
  const length = distanceBetweenCoordinates(
    { latitude: first.latitude, longitude },
    { latitude: opposite.latitude, longitude },
  );
  if (width <= 0 || length <= 0 || !Number.isFinite(width + length))
    return undefined;

  return { latitude, longitude, width, length, orientation: 0 };
}

function rectangularAreaFromDiagonal(
  first: Coordinate,
  opposite: Coordinate,
  orientation: number,
): RectangularAreaGeometry | undefined {
  const [offset] = toLocalPoints([first], opposite);
  const [aligned] = rotatePoints([offset], -orientation);
  const width = Math.abs(aligned.x);
  const length = Math.abs(aligned.y);
  if (width <= 0 || length <= 0 || !Number.isFinite(width + length))
    return undefined;

  const [center] = toGeoCoordinates([{ x: offset.x / 2, y: offset.y / 2 }], {
    ...opposite,
    altitude: 0,
  });
  return {
    latitude: center.latitude,
    longitude: center.longitude,
    width,
    length,
    orientation,
  };
}

export function rectangularAreaAfterVertexMove(
  vertices: readonly Coordinate[],
  index: number,
  position: Coordinate,
  orientation: number,
): RectangularAreaGeometry | undefined {
  const corners = openPolygonVertices(vertices);
  if (
    corners.length !== 4 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= corners.length ||
    !Coordinates.isValidCoordinate(position) ||
    !Number.isFinite(orientation)
  )
    return undefined;

  const opposite = corners[(index + 2) % corners.length];
  const [previousOffset, nextOffset] = toLocalPoints(
    [corners[index], position],
    opposite,
  );
  const [previous, next] = rotatePoints(
    [previousOffset, nextOffset],
    -orientation,
  );
  if (previous.x * next.x <= 0 || previous.y * next.y <= 0) return undefined;

  if (orientation === 0) return rectangularAreaFromCorners(position, opposite);
  return rectangularAreaFromDiagonal(position, opposite, orientation);
}

function rectangleArea(
  params: RectangularAreaGeometry,
  altitude: number,
): GeoCoordinate[] {
  const halfWidth = params.width / 2;
  const halfLength = params.length / 2;
  const corners: LocalPoint[] = [
    { x: -halfWidth, y: halfLength },
    { x: halfWidth, y: halfLength },
    { x: halfWidth, y: -halfLength },
    { x: -halfWidth, y: -halfLength },
  ];
  const coordinates = toGeoCoordinates(
    rotatePoints(corners, params.orientation),
    { ...params, altitude },
  );
  return [...coordinates, coordinates[0]];
}

export function rectangularSurveyOutline(
  params: RectangularAreaGeometry,
): Coordinate[] {
  return rectangleArea(params, 0).map(({ latitude, longitude }) => ({
    latitude,
    longitude,
  }));
}

export function rectangularMissionArea(
  params: RectangularSurveyParams,
): GeoCoordinate[] {
  return rectangleArea(params, params.altitude);
}

export function distanceBetweenCoordinates(
  first: Coordinate,
  second: Coordinate,
): number {
  const firstLatitude = first.latitude * DEGREES_TO_RADIANS;
  const secondLatitude = second.latitude * DEGREES_TO_RADIANS;
  const latitudeDelta = secondLatitude - firstLatitude;
  const longitudeDelta =
    (second.longitude - first.longitude) * DEGREES_TO_RADIANS;
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  const bounded = Math.min(1, Math.max(0, haversine));
  return (
    2 *
    EARTH_RADIUS_METERS *
    Math.atan2(Math.sqrt(bounded), Math.sqrt(1 - bounded))
  );
}
