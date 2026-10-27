interface MissionBaseParams {
  name: string;
}

interface BlankMissionParams extends MissionBaseParams {
  type: "blank";
}

interface CircularMissionParams extends MissionBaseParams {
  type: "circular";
  radius: number;
}

interface RectangularMissionParams extends MissionBaseParams {
  type: "rectangular";
  width: number;
  height: number;
}

export type MissionParams =
  | BlankMissionParams
  | CircularMissionParams
  | RectangularMissionParams;
