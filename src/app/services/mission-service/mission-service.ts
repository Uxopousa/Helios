import { Injectable } from "@angular/core";

import {
  Map3DCoordinate,
  MissionCommandID,
  MissionItem,
} from "./mission-models";
import { isValidMission, isValidMissionItem } from "./mission-validation";

@Injectable({ providedIn: "root" })
export class MissionService {
  readonly isValidMission = isValidMission;
  readonly isValidMissionItem = isValidMissionItem;

  // La posición se obtiene de params; la altitud sigue siendo relativa a home.
  toMapPosition(item: MissionItem): Map3DCoordinate | undefined {
    switch (item.commandID) {
      case MissionCommandID.WAYPOINT:
      case MissionCommandID.LOITER_TIME:
      case MissionCommandID.LAND:
      case MissionCommandID.TAKEOFF:
        if (!this.isValidMissionItem(item)) return undefined;
        return {
          latitude: item.params[4],
          longitude: item.params[5],
          altitude: item.params[6],
        };
      default:
        return undefined;
    }
  }
}
