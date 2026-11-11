import type {
  GeoCoordinate,
  LocalPoint,
  RectangularSurveyParams,
} from "./mission-service/mission-models";

const EARTH_RADIUS_METERS = 6_371_008.8;
const MAX_LONGITUDE_DEGREES = 180;
const FULL_ROTATION_DEGREES = 360;
const DEGREES_TO_RADIANS = Math.PI / MAX_LONGITUDE_DEGREES;
const MIN_SINE_VALUE = -1;
const MAX_SINE_VALUE = 1;

export function rotatePoints(
  points: LocalPoint[],
  orientation: number,
): LocalPoint[] {
  const angle = orientation * DEGREES_TO_RADIANS;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return points.map((point) => ({
    x: point.x * cos + point.y * sin,
    y: -point.x * sin + point.y * cos,
  }));
}

export function toGeoCoordinates(
  points: LocalPoint[],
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
    const longitudeDegrees = pointLongitude / DEGREES_TO_RADIANS;
    const longitudeOffset = FULL_ROTATION_DEGREES + MAX_LONGITUDE_DEGREES;
    return {
      latitude: pointLatitude / DEGREES_TO_RADIANS,
      longitude:
        ((longitudeDegrees + longitudeOffset) % FULL_ROTATION_DEGREES) -
        MAX_LONGITUDE_DEGREES,
      altitude: center.altitude,
    };
  });
}

export function rectangularMissionArea(
  params: RectangularSurveyParams,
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
    params,
  );
  return [...coordinates, coordinates[0]];
}

export function distanceBetweenCoordinates(
  first: Pick<GeoCoordinate, "latitude" | "longitude">,
  second: Pick<GeoCoordinate, "latitude" | "longitude">,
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
