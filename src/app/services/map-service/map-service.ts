import {
  computed,
  inject,
  Injectable,
  signal,
  type Signal,
} from "@angular/core";

import { rotatePoints, toGeoCoordinates } from "../mission-geometry";
import * as MissionModels from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MapMissionItem } from "./map-models";

@Injectable()
export class MapService {
  readonly path: Signal<readonly MissionModels.GeoCoordinate[]>;
  readonly area: Signal<readonly MissionModels.GeoCoordinate[]>;
  readonly items = computed(() => this.itemsState());

  private readonly itemsState = signal<readonly MapMissionItem[]>([]);
  private readonly areaState = signal<readonly MissionModels.GeoCoordinate[]>(
    [],
  );

  private readonly missionService = inject(MissionService);

  constructor() {
    this.path = computed(() =>
      this.items().map(({ latitude, longitude, altitude }) => ({
        latitude,
        longitude,
        altitude,
      })),
    );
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
    this.itemsState.set(this.toMapItems(mission));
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
    this.itemsState.set([]);
    this.areaState.set([]);
  }
  private toMapItems(mission: MissionModels.Mission): MapMissionItem[] {
    const presentation: Partial<
      Record<
        MissionModels.MissionCommandID,
        Pick<MapMissionItem, "kind" | "label" | "icon">
      >
    > = {
      [MissionModels.MissionCommandID.WAYPOINT]: {
        kind: "waypoint",
        label: "Waypoint",
        icon: "location_on",
      },
      [MissionModels.MissionCommandID.TAKEOFF]: {
        kind: "takeoff",
        label: "Despegue",
        icon: "flight_takeoff",
      },
      [MissionModels.MissionCommandID.LAND]: {
        kind: "land",
        label: "Aterrizaje",
        icon: "location_on",
      },
      [MissionModels.MissionCommandID.LOITER_TIME]: {
        kind: "loiter",
        label: "Espera",
        icon: "blur_circular",
      },
    };
    return mission.items.flatMap((item) => {
      const appearance = presentation[item.commandID];
      if (!appearance || !this.missionService.isValidMissionItem(item))
        return [];
      const { "5": latitude, "6": longitude, "7": altitude } = item.params;
      return [
        {
          ...appearance,
          seq: item.seq,
          number: item.seq + 1,
          latitude,
          longitude,
          altitude,
        },
      ];
    });
  }
}
