import { GeoCoordinate } from "../coordinates";
import {
  Mission,
  MissionItem,
  MissionParams,
  RectangularMissionParams,
} from "../mission-service/mission-models";

export interface ItemLayout {
  items: MissionItem[];
  selectedItemSeq?: number;
  manualItemSeqs: readonly number[];
}

export interface EditingSession {
  mission: Mission;
  params: MissionParams;
  selectedItemSeq?: number;
  manualItemSeqs: readonly number[];
  surveyArea: readonly GeoCoordinate[];
}

export interface RectangularEditingSession extends EditingSession {
  params: RectangularMissionParams;
}
