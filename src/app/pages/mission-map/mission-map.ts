import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  OnChanges,
  input,
  output,
  SimpleChanges,
  ViewChild,
} from "@angular/core";
import {
  Map as MapLibreMap,
  LngLatBounds,
  NavigationControl,
  AttributionControl,
  Marker,
  type StyleSpecification,
  type GeoJSONSource,
  type GeoJSONSourceSpecification,
} from "maplibre-gl";

import { MapMissionItem } from "../../services/map-service/map-models";

import { Coordinate, MissionItemPosition } from "./mission-map.models";

const MAX_MAP_ZOOM = 18;

function sameCoordinates(
  first: readonly Coordinate[],
  second: readonly Coordinate[],
): boolean {
  return (
    first.length === second.length &&
    first.every(
      (point, index) =>
        point.latitude === second[index].latitude &&
        point.longitude === second[index].longitude,
    )
  );
}

type MissionGeoJSON = Extract<
  GeoJSONSourceSpecification["data"],
  { type: "FeatureCollection" }
>;

function createInitialStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      satellite: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution:
          "Tiles © Esri — Sources: Esri, Maxar, Earthstar Geographics",
      },
    },
    layers: [
      {
        id: "satellite-layer",
        type: "raster",
        source: "satellite",
      },
    ],
  };
}

@Component({
  selector: "app-mission-map",
  standalone: true,
  templateUrl: "./mission-map.html",
  styleUrl: "./mission-map.scss",
})
export class MissionMap implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild("mapHost", { static: true })
  private mapHost!: ElementRef<HTMLDivElement>;

  readonly items = input<readonly MapMissionItem[]>([]);
  readonly selectedItemSeq = input<number>();
  readonly itemSelected = output<number>();
  readonly allowPointInsertion = input(false);
  readonly positionSelected = output<Coordinate>();
  readonly allowItemDragging = input(false);
  readonly itemMoved = output<MissionItemPosition>();

  readonly path = input<readonly Coordinate[]>([]);

  readonly area = input<readonly Coordinate[]>([]);
  isEditable = input<boolean>(false);
  showItemsInfo = input<boolean>(false);
  showItemsDetail = input<boolean>(false);

  private map?: MapLibreMap;
  private preserveViewportOnUpdate = false;
  private readonly markers: Marker[] = [];
  private readonly markerElements = new Map<number, HTMLElement>();
  private resizeObserver?: ResizeObserver;
  ngAfterViewInit(): void {
    this.map = new MapLibreMap({
      container: this.mapHost.nativeElement,
      style: createInitialStyle(),

      zoom: 14,
      maxZoom: MAX_MAP_ZOOM,
      attributionControl: false,
    });

    this.map.addControl(new AttributionControl(), "bottom-left");

    this.map.addControl(
      new NavigationControl({ showZoom: false }),
      "bottom-right",
    );

    this.updateCursor();
    this.map.on("click", (event) => {
      if (!this.isEditable() || !this.allowPointInsertion()) return;
      const target = event.originalEvent.target;
      if (target instanceof Element && target.closest(".maplibregl-marker"))
        return;
      this.positionSelected.emit({
        latitude: event.lngLat.lat,
        longitude: event.lngLat.wrap().lng,
      });
    });
    this.renderMarkers();

    this.map.on("load", () => {
      if (!this.map) return;

      this.addMissionLayers(this.map);
      this.fitToPath();
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.map?.resize();
    });

    this.resizeObserver.observe(this.mapHost.nativeElement);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["allowPointInsertion"] || changes["isEditable"])
      this.updateCursor();
    if (changes["path"] || changes["area"]) {
      const previousPath = changes["path"]
        ? ((changes["path"].previousValue as
            | readonly Coordinate[]
            | undefined) ?? [])
        : this.path();
      const previousArea = changes["area"]
        ? ((changes["area"].previousValue as
            | readonly Coordinate[]
            | undefined) ?? [])
        : this.area();
      if (
        !sameCoordinates(previousPath, this.path()) ||
        !sameCoordinates(previousArea, this.area())
      ) {
        this.map
          ?.getSource<GeoJSONSource>("mission")
          ?.setData(this.createMissionData());
        if (!this.preserveViewportOnUpdate) this.fitToPath();
      }
      this.preserveViewportOnUpdate = false;
    }
    if (
      changes["items"] ||
      changes["isEditable"] ||
      changes["allowItemDragging"]
    ) {
      this.renderMarkers();
    } else if (changes["selectedItemSeq"]) {
      this.updateMarkerSelection();
    }
  }

  ngOnDestroy(): void {
    this.clearMarkers();
    this.resizeObserver?.disconnect();
    this.map?.remove();

    this.resizeObserver = undefined;
    this.map = undefined;
  }

  private updateCursor(): void {
    if (this.map)
      this.map.getCanvas().style.cursor =
        this.isEditable() && this.allowPointInsertion() ? "crosshair" : "";
  }

  private clearMarkers(): void {
    this.markers.forEach((marker) => marker.remove());
    this.markers.length = 0;
    this.markerElements.clear();
  }

  private renderMarkers(): void {
    this.clearMarkers();
    if (!this.map) return;
    const groups = new Map<string, MapMissionItem[]>();
    for (const item of this.items()) {
      const key = `${item.longitude},${item.latitude}`;
      const group = groups.get(key) ?? [];
      group.push(item);
      groups.set(key, group);
    }
    for (const group of groups.values()) {
      for (const [index, item] of group.entries()) {
        const element = document.createElement("div");
        const draggable =
          this.isEditable() &&
          this.allowItemDragging() &&
          item.kind !== "takeoff";
        const control = document.createElement(
          this.isEditable() ? "button" : "span",
        );
        control.className =
          "app-btn app-btn-secondary gap-1 border-2 px-2 py-1 text-xs";
        control.style.cursor = draggable
          ? "grab"
          : this.isEditable()
            ? "pointer"
            : "default";
        const label = `${item.number}. ${item.label} · Altitud: ${item.altitude} m`;
        control.title = label;
        control.setAttribute("aria-label", label);
        const icon = document.createElement("span");
        icon.className = "material-icon";
        icon.style.setProperty(
          "--icon-url",
          `url('/assets/icons/material/${item.icon}.svg')`,
        );
        icon.setAttribute("aria-hidden", "true");
        const number = document.createElement("span");
        number.textContent = String(item.number);
        control.append(icon, number);
        if (control instanceof HTMLButtonElement) {
          control.type = "button";
          control.addEventListener("click", (event) => {
            event.stopPropagation();
            this.itemSelected.emit(item.seq);
          });
        } else {
          control.setAttribute("role", "img");
        }
        element.append(control);
        this.markerElements.set(item.seq, control);
        const marker = new Marker({
          element,
          anchor: "center",
          offset: [(index - (group.length - 1) / 2) * 42, 0],
          draggable,
        })
          .setLngLat([item.longitude, item.latitude])
          .addTo(this.map);
        if (draggable) {
          marker.on("dragstart", () => {
            control.style.cursor = "grabbing";
            this.itemSelected.emit(item.seq);
          });
          marker.on("dragend", () => {
            control.style.cursor = "grab";
            const position = marker.getLngLat().wrap();
            this.preserveViewportOnUpdate =
              position.lat !== item.latitude || position.lng !== item.longitude;
            this.itemMoved.emit({
              seq: item.seq,
              latitude: position.lat,
              longitude: position.lng,
            });
          });
        }
        this.markers.push(marker);
      }
    }
    this.updateMarkerSelection();
  }

  private updateMarkerSelection(): void {
    for (const item of this.items()) {
      const control = this.markerElements.get(item.seq);
      if (!control) continue;
      const selected = item.seq === this.selectedItemSeq();
      control.classList.toggle("app-btn-secondary", !selected);
      control.classList.toggle("ring-2", selected);
      control.classList.toggle("ring-rose-400", selected);
      if (this.isEditable())
        control.setAttribute("aria-pressed", String(selected));
      const icon = control.firstElementChild;
      if (icon) {
        icon.className = `material-icon ${selected ? "text-white" : item.kind === "takeoff" ? "text-emerald-600" : item.kind === "land" ? "text-rose-600" : "text-rose-500"}`;
      }
    }
  }

  private createMissionData(): MissionGeoJSON {
    const features: MissionGeoJSON["features"] = [];
    const area = this.area();
    const path = this.path();

    if (area.length >= 4) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [area.map((point) => [point.longitude, point.latitude])],
        },
      });
    }

    if (path.length >= 2) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: path.map((point) => [point.longitude, point.latitude]),
        },
      });
    }

    return { type: "FeatureCollection", features };
  }

  private addMissionLayers(map: MapLibreMap): void {
    map.addSource("mission", {
      type: "geojson",
      data: this.createMissionData(),
    });
    map.addLayer({
      id: "mission-area",
      type: "fill",
      source: "mission",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: {
        "fill-color": "#198EC8",
        "fill-opacity": 0.35,
      },
    });

    map.addLayer({
      id: "mission-area-outline",
      type: "line",
      source: "mission",
      filter: ["==", ["geometry-type"], "Polygon"],
      layout: {
        "line-join": "round",
      },
      paint: {
        "line-color": "#0e7490",
        "line-width": 2,
      },
    });

    map.addLayer({
      id: "mission-route-outline",
      type: "line",
      source: "mission",
      filter: ["==", ["geometry-type"], "LineString"],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#FFFFFF",
        "line-width": 6,
      },
    });

    map.addLayer({
      id: "mission-route",
      type: "line",
      source: "mission",
      filter: ["==", ["geometry-type"], "LineString"],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#00B100",
        "line-width": 3,
      },
    });
  }
  private fitToPath(): void {
    const path = this.path();
    if (!this.map || path.length === 0 || this.allowPointInsertion()) return;

    const bounds = new LngLatBounds();

    for (const point of path) {
      bounds.extend([point.longitude, point.latitude]);
    }

    this.map.fitBounds(bounds, {
      padding: 40,
      maxZoom: MAX_MAP_ZOOM,
      duration: 0,
    });
  }
}
