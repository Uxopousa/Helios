import {
  computed,
  inject,
  Injectable,
  signal,
  type Signal,
} from "@angular/core";

import { rectangularMissionArea } from "../mission-geometry";
import * as MissionModels from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MapMissionItem } from "./map-models";

function sameCoordinates(
  first: readonly MissionModels.GeoCoordinate[],
  second: readonly MissionModels.GeoCoordinate[],
): boolean {
  return (
    first.length === second.length &&
    first.every(
      (point, index) =>
        point.latitude === second[index].latitude &&
        point.longitude === second[index].longitude &&
        point.altitude === second[index].altitude,
    )
  );
}

@Injectable()
export class MapService {
  readonly path: Signal<readonly MissionModels.GeoCoordinate[]>;
  readonly area: Signal<readonly MissionModels.GeoCoordinate[]>;
  readonly items = computed(() => this.itemsState());

  private readonly itemsState = signal<readonly MapMissionItem[]>([], {
    equal: (first, second) =>
      sameCoordinates(first, second) &&
      first.every(
        (item, index) =>
          item.seq === second[index].seq &&
          item.number === second[index].number &&
          item.kind === second[index].kind &&
          item.label === second[index].label &&
          item.icon === second[index].icon,
      ),
  });
  private readonly areaState = signal<readonly MissionModels.GeoCoordinate[]>(
    [],
    { equal: sameCoordinates },
  );

  private readonly missionService = inject(MissionService);

  constructor() {
    this.path = computed(
      () =>
        this.items().map(({ latitude, longitude, altitude }) => ({
          latitude,
          longitude,
          altitude,
        })),
      { equal: sameCoordinates },
    );
    this.area = this.areaState.asReadonly();
  }

  setMission(
    mission: MissionModels.Mission,
    params?: MissionModels.MissionParams,
    area?: readonly MissionModels.GeoCoordinate[],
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
