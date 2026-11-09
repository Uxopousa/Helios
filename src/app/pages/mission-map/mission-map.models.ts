export interface Coordinate {
  longitude: number;
  latitude: number;
}

export interface MissionItemPosition extends Coordinate {
  seq: number;
}
