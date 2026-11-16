import {
  computed,
  inject,
  Injectable,
  signal,
  type Signal,
} from "@angular/core";

import { Coordinates, GeoCoordinate } from "../coordinates";
import { rectangularMissionArea } from "../mission-geometry";
import * as MissionModels from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MapMissionItem } from "./map-models";

@Injectable()
export class MapService {
  readonly path: Signal<readonly GeoCoordinate[]>;
  readonly area: Signal<readonly GeoCoordinate[]>;
  readonly items: Signal<readonly MapMissionItem[]>;

  private readonly itemsState = signal<readonly MapMissionItem[]>([], {
    equal: (first, second) =>
      Coordinates.equalGeoCoordinateLists(first, second) &&
      first.every(
        (item, index) =>
          item.seq === second[index].seq &&
          item.number === second[index].number &&
          item.kind === second[index].kind &&
          item.label === second[index].label &&
          item.icon === second[index].icon,
      ),
  });
  private readonly areaState = signal<readonly GeoCoordinate[]>([], {
    equal: Coordinates.equalGeoCoordinateLists,
  });

  private readonly missionService = inject(MissionService);

  constructor() {
    this.items = this.itemsState.asReadonly();
    this.path = computed(
      () =>
        this.items().map(({ latitude, longitude, altitude }) => ({
          latitude,
          longitude,
          altitude,
        })),
      { equal: Coordinates.equalGeoCoordinateLists },
    );
    this.area = this.areaState.asReadonly();
  }

  setMission(
    mission: MissionModels.Mission,
    params?: MissionModels.MissionParams,
    area?: readonly GeoCoordinate[],
  ): void {
    this.itemsState.set(this.toMapItems(mission));
    if (area !== undefined) {
      this.areaState.set(area);
    } else if (params?.type === "rectangular") {
      this.setRectangularArea(params);
    } else {
      this.areaState.set([]);
    }
  }

  setRectangularArea(params: MissionModels.RectangularMissionParams): void {
    this.areaState.set(rectangularMissionArea(params));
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
      const {
        [MissionModels.PositionCommandParam.LATITUDE]: latitude,
        [MissionModels.PositionCommandParam.LONGITUDE]: longitude,
        [MissionModels.PositionCommandParam.ALTITUDE]: altitude,
      } = item.params;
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
