import { inject, Injectable, signal, type Signal } from "@angular/core";

import { rotatePoints, toGeoCoordinates } from "../mission-geometry";
import * as MissionModels from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

@Injectable()
export class MapService {
  readonly path: Signal<readonly MissionModels.GeoCoordinate[]>;
  readonly area: Signal<readonly MissionModels.GeoCoordinate[]>;

  private readonly pathState = signal<readonly MissionModels.GeoCoordinate[]>(
    [],
  );
  private readonly areaState = signal<readonly MissionModels.GeoCoordinate[]>(
    [],
  );

  private readonly missionService = inject(MissionService);

  constructor() {
    this.path = this.pathState.asReadonly();
    this.area = this.areaState.asReadonly();
  }

  private static calculateRectangularArea(
    params: MissionModels.RectangularMissionParams,
  ): MissionModels.GeoCoordinate[] {
    const halfWidth = params.width / 2;
    const halfLength = params.length / 2;

    const corners: MissionModels.LocalPoint[] = [
      { x: -halfWidth, y: halfLength },
      { x: halfWidth, y: halfLength },
      { x: halfWidth, y: -halfLength },
      { x: -halfWidth, y: -halfLength },
    ];
    const rotatedCorners = rotatePoints(corners, params.orientation);
    const coordinates = toGeoCoordinates(rotatedCorners, params);
    return [...coordinates, coordinates[0]];
  }

  setMission(
    mission: MissionModels.Mission,
    params?: MissionModels.MissionParams,
  ): void {
    this.pathState.set(this.toMapPath(mission));
    if (params?.type === "rectangular") {
      this.setRectangularArea(params);
    } else {
      this.areaState.set([]);
    }
  }

  setRectangularArea(params: MissionModels.RectangularMissionParams): void {
    this.areaState.set(MapService.calculateRectangularArea(params));
  }

  clearPath(): void {
    this.pathState.set([]);
    this.areaState.set([]);
  }
  private toMapPosition(
    item: MissionModels.MissionItem,
  ): MissionModels.GeoCoordinate | undefined {
    if (!this.missionService.isValidMissionItem(item)) return undefined;

    const { "5": latitude, "6": longitude, "7": altitude } = item.params;
    switch (item.commandID) {
      case MissionModels.MissionCommandID.WAYPOINT:
      case MissionModels.MissionCommandID.LOITER_TIME:
      case MissionModels.MissionCommandID.LAND:
      case MissionModels.MissionCommandID.TAKEOFF:
        return { latitude, longitude, altitude };
      default:
        return undefined;
    }
  }

  private toMapPath(
    mission: MissionModels.Mission,
  ): MissionModels.GeoCoordinate[] {
    const coords: MissionModels.GeoCoordinate[] = [];
    mission.items.forEach((item) => {
      const position = this.toMapPosition(item);
      if (position) {
        coords.push(position);
      }
    });
    return coords;
  }
}
