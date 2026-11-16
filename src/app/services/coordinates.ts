export interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface GeoCoordinate extends Coordinate {
  altitude: number;
}

export class Coordinates {
  static equalCoordinates(
    first: Coordinate | undefined,
    second: Coordinate | undefined,
  ): boolean {
    if (first === second) return true;
    if (!first || !second) return false;

    return (
      first.latitude === second.latitude && first.longitude === second.longitude
    );
  }

  static equalGeoCoordinates(
    first: GeoCoordinate | undefined,
    second: GeoCoordinate | undefined,
  ): boolean {
    return (
      Coordinates.equalCoordinates(first, second) &&
      first?.altitude === second?.altitude
    );
  }

  static equalCoordinateLists(
    first: readonly Coordinate[],
    second: readonly Coordinate[],
  ): boolean {
    return (
      first.length === second.length &&
      first.every((point, index) =>
        Coordinates.equalCoordinates(point, second[index]),
      )
    );
  }

  static equalGeoCoordinateLists(
    this: void,
    first: readonly GeoCoordinate[],
    second: readonly GeoCoordinate[],
  ): boolean {
    return (
      first.length === second.length &&
      first.every((point, index) =>
        Coordinates.equalGeoCoordinates(point, second[index]),
      )
    );
  }
}
