import type { RectangularMissionParams } from "../app/services/mission-service/mission-models";

export const RECTANGULAR_MISSION_SEED: Readonly<RectangularMissionParams> = {
  type: "rectangular",
  name: "Survey rectangular de ejemplo",
  width: 80,
  length: 120,
  latitude: 46.8125,
  longitude: -1.6458,
  orientation: 30,
  altitude: 50,
  spacing: 20,
  speed: 5,
};
