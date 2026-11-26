import {
  input,
  output,
  AfterViewInit,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from "@angular/core";
import {
  AttributionControl,
  type GeoJSONSource,
  type GeoJSONSourceSpecification,
  LngLatBounds,
  Map as MapLibreMap,
  type MapMouseEvent,
  Marker,
  NavigationControl,
  type StyleSpecification,
} from "maplibre-gl";

import { Coordinate, Coordinates } from "../../services/coordinates";
import { MapMissionItem } from "../../services/map-service/map-models";

import type {
  MissionItemPosition,
  PolygonVertexMovement,
} from "./mission-map.models";

const MAX_MAP_ZOOM = 18;
const MARKER_SPACING_PX = 42;
const POLYGON_DRAFT_COLOR = "#0e7490";
const VALID_POLYGON_COLOR = "#16A34A";
const INVALID_POLYGON_COLOR = "#DC2626";
const INITIAL_MAP_CENTER: [number, number] = [
  -1.5460786528864026, 42.81874930010408,
];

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

function createPolygonVertexButton(index: number): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className =
    "flex size-7 items-center justify-center rounded-full border-2 border-white bg-cyan-600 text-xs font-semibold text-white shadow";
  element.textContent = String(index + 1);
  element.setAttribute("aria-label", `Punto ${index + 1} del polígono`);
  element.addEventListener("click", (event) => event.stopPropagation());
  return element;
}

function setMarkerControlContent(
  control: HTMLElement,
  item: MapMissionItem,
): void {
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
}

function createPolygonDraftFeature(
  vertices: readonly Coordinate[],
): MissionGeoJSON["features"][number] {
  const coordinates = vertices.map((point) => [
    point.longitude,
    point.latitude,
  ]);
  if (vertices.length < 3) {
    return {
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates },
    };
  }

  coordinates.push(coordinates[0]);
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [coordinates] },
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
  readonly allowPositionSelection = input(false);
  readonly positionSelected = output<Coordinate>();
  readonly polygonVertices = input<readonly Coordinate[]>([]);
  readonly editablePolygonVertices = input<readonly Coordinate[] | undefined>(
    undefined,
  );
  readonly polygonValidity = input<boolean | undefined>(undefined);
  readonly allowPolygonDrawing = input(false);
  readonly polygonVertexAdded = output<Coordinate>();
  readonly polygonVertexMoved = output<PolygonVertexMovement>();
  readonly positionPreview = input<Coordinate>();
  readonly allowItemDragging = input(false);
  readonly itemMoved = output<MissionItemPosition>();
  readonly path = input<readonly Coordinate[]>([]);
  readonly area = input<readonly Coordinate[]>([]);
  readonly isEditable = input<boolean>(false);

  private map?: MapLibreMap;
  private preserveViewportOnUpdate = false;
  private readonly markers: Marker[] = [];
  private readonly polygonVertexMarkers: Marker[] = [];
  private readonly markerElements = new Map<number, HTMLElement>();
  private positionPreviewMarker?: Marker;
  private resizeObserver?: ResizeObserver;

  private static groupItemsByPosition(
    items: readonly MapMissionItem[],
  ): Map<string, MapMissionItem[]> {
    const groups = new Map<string, MapMissionItem[]>();
    for (const item of items) {
      const key = `${item.longitude},${item.latitude}`;
      const group = groups.get(key) ?? [];
      group.push(item);
      groups.set(key, group);
    }
    return groups;
  }

  ngAfterViewInit(): void {
    const map = new MapLibreMap({
      container: this.mapHost.nativeElement,
      style: createInitialStyle(),
      center: INITIAL_MAP_CENTER,
      zoom: 14,
      maxZoom: MAX_MAP_ZOOM,
      attributionControl: false,
    });
    this.map = map;

    map.addControl(new AttributionControl(), "bottom-left");
    map.addControl(new NavigationControl({ showZoom: false }), "bottom-right");

    this.updateCursor();
    this.registerMapEvents(map);
    this.renderMarkers();
    this.renderPolygonVertexMarkers();
    this.updatePositionPreviewMarker();
    this.observeMapResize();
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.updateCursorOnChanges(changes);
    this.updateGeometryOnChanges(changes);
    this.updateMarkersOnChanges(changes);
    this.updatePolygonOnChanges(changes);
    if (changes["positionPreview"]) this.updatePositionPreviewMarker();
  }

  ngOnDestroy(): void {
    this.clearMarkers();
    this.clearPolygonVertexMarkers();
    this.positionPreviewMarker?.remove();
    this.resizeObserver?.disconnect();
    this.map?.remove();

    this.positionPreviewMarker = undefined;
    this.resizeObserver = undefined;
    this.map = undefined;
  }

  private registerMapEvents(map: MapLibreMap): void {
    map.on("click", (event) => this.onMapClicked(event));
    map.on("load", () => this.onMapLoaded());
  }

  private onMapClicked(event: MapMouseEvent): void {
    const target = event.originalEvent.target;
    if (target instanceof Element && target.closest(".maplibregl-marker"))
      return;

    const position = {
      latitude: event.lngLat.lat,
      longitude: event.lngLat.wrap().lng,
    };
    if (this.allowPolygonDrawing()) {
      this.polygonVertexAdded.emit(position);
      return;
    }

    if (!this.isPositionSelectionEnabled()) return;

    this.positionSelected.emit(position);
  }

  private onMapLoaded(): void {
    if (!this.map) return;

    this.addMissionLayers(this.map);
    this.addPolygonDraftLayers(this.map);
    this.fitToPath();
  }

  private observeMapResize(): void {
    this.resizeObserver = new ResizeObserver(() => this.map?.resize());
    this.resizeObserver.observe(this.mapHost.nativeElement);
  }

  private updateCursorOnChanges(changes: SimpleChanges): void {
    if (
      !changes["allowPointInsertion"] &&
      !changes["allowPositionSelection"] &&
      !changes["allowPolygonDrawing"] &&
      !changes["isEditable"]
    )
      return;

    this.updateCursor();
  }

  private updatePolygonOnChanges(changes: SimpleChanges): void {
    if (
      !changes["polygonVertices"] &&
      !changes["editablePolygonVertices"] &&
      !changes["polygonValidity"]
    )
      return;

    if (changes["polygonVertices"]) {
      this.map
        ?.getSource<GeoJSONSource>("polygon-draft")
        ?.setData(this.createPolygonDraftData());
    }
    if (changes["polygonVertices"] || changes["editablePolygonVertices"])
      this.renderPolygonVertexMarkers();
    this.updatePolygonAppearance();
  }

  private updatePolygonAppearance(): void {
    const map = this.map;
    if (
      !map?.getLayer("polygon-draft-fill") ||
      !map.getLayer("polygon-draft-outline")
    )
      return;

    const color = this.getPolygonColor();
    map.setPaintProperty("polygon-draft-fill", "fill-color", color);
    map.setPaintProperty("polygon-draft-outline", "line-color", color);
  }

  private getPolygonColor(): string {
    const validity = this.polygonValidity();
    if (validity === undefined) return POLYGON_DRAFT_COLOR;
    return validity ? VALID_POLYGON_COLOR : INVALID_POLYGON_COLOR;
  }

  private updateGeometryOnChanges(changes: SimpleChanges): void {
    if (!changes["path"] && !changes["area"]) return;

    const geometryChanged = this.hasGeometryChanged(changes);
    const preserveViewport = this.preserveViewportOnUpdate;
    this.preserveViewportOnUpdate = false;

    if (!geometryChanged) return;

    this.map
      ?.getSource<GeoJSONSource>("mission")
      ?.setData(this.createMissionData());

    if (preserveViewport) return;

    this.fitToPath();
  }

  private hasGeometryChanged(changes: SimpleChanges): boolean {
    const previousPath = changes["path"]
      ? ((changes["path"].previousValue as readonly Coordinate[] | undefined) ??
        [])
      : this.path();

    const previousArea = changes["area"]
      ? ((changes["area"].previousValue as readonly Coordinate[] | undefined) ??
        [])
      : this.area();

    return (
      !Coordinates.equalCoordinateLists(previousPath, this.path()) ||
      !Coordinates.equalCoordinateLists(previousArea, this.area())
    );
  }

  private updateMarkersOnChanges(changes: SimpleChanges): void {
    if (
      changes["items"] ||
      changes["isEditable"] ||
      changes["allowItemDragging"]
    ) {
      this.renderMarkers();
      return;
    }

    if (!changes["selectedItemSeq"]) return;

    this.updateMarkerSelection();
  }

  private updateCursor(): void {
    if (!this.map) return;

    this.map.getCanvas().style.cursor =
      this.isPositionSelectionEnabled() || this.allowPolygonDrawing()
        ? "crosshair"
        : "";
  }

  private isPositionSelectionEnabled(): boolean {
    return (
      this.allowPositionSelection() ||
      (this.isEditable() && this.allowPointInsertion())
    );
  }

  private clearMarkers(): void {
    this.markers.forEach((marker) => marker.remove());
    this.markers.length = 0;
    this.markerElements.clear();
  }

  private clearPolygonVertexMarkers(): void {
    this.polygonVertexMarkers.forEach((marker) => marker.remove());
    this.polygonVertexMarkers.length = 0;
  }

  private renderPolygonVertexMarkers(): void {
    this.clearPolygonVertexMarkers();
    const map = this.map;
    if (!map) return;

    const vertices = this.editablePolygonVertices() ?? this.polygonVertices();
    for (const [index, position] of vertices.entries()) {
      const marker = this.createPolygonVertexMarker(map, position, index);
      this.polygonVertexMarkers.push(marker);
    }
  }

  private createPolygonVertexMarker(
    map: MapLibreMap,
    position: Coordinate,
    index: number,
  ): Marker {
    const marker = new Marker({
      element: createPolygonVertexButton(index),
      anchor: "center",
      draggable: true,
    })
      .setLngLat([position.longitude, position.latitude])
      .addTo(map);
    marker.on("dragend", () => this.onPolygonVertexDragEnded(marker, index));
    return marker;
  }

  private onPolygonVertexDragEnded(marker: Marker, index: number): void {
    const movedPosition = marker.getLngLat().wrap();
    this.preserveViewportOnUpdate = true;
    this.polygonVertexMoved.emit({
      index,
      position: {
        latitude: movedPosition.lat,
        longitude: movedPosition.lng,
      },
    });
  }

  private updatePositionPreviewMarker(): void {
    const map = this.map;
    const position = this.positionPreview();
    if (!map || !position) {
      this.positionPreviewMarker?.remove();
      this.positionPreviewMarker = undefined;
      return;
    }

    const coordinates: [number, number] = [
      position.longitude,
      position.latitude,
    ];
    if (this.positionPreviewMarker) {
      this.positionPreviewMarker.setLngLat(coordinates);
      return;
    }

    this.positionPreviewMarker = new Marker().setLngLat(coordinates).addTo(map);
  }

  private renderMarkers(): void {
    this.clearMarkers();
    const map = this.map;
    if (!map) return;

    for (const group of MissionMap.groupItemsByPosition(
      this.items(),
    ).values()) {
      this.renderMarkerGroup(map, group);
    }
    this.updateMarkerSelection();
  }

  private renderMarkerGroup(
    map: MapLibreMap,
    group: readonly MapMissionItem[],
  ): void {
    for (const [index, item] of group.entries()) {
      this.addItemMarker(map, item, index, group.length);
    }
  }

  private addItemMarker(
    map: MapLibreMap,
    item: MapMissionItem,
    index: number,
    groupSize: number,
  ): void {
    const draggable = this.canDragItem(item);
    const control = this.createMarkerControl(item, draggable);
    const element = document.createElement("div");
    element.append(control);
    this.markerElements.set(item.seq, control);

    const marker = new Marker({
      element,
      anchor: "center",
      offset: [(index - (groupSize - 1) / 2) * MARKER_SPACING_PX, 0],
      draggable,
    })
      .setLngLat([item.longitude, item.latitude])
      .addTo(map);

    if (draggable) this.registerMarkerDragEvents(marker, control, item);
    this.markers.push(marker);
  }

  private canDragItem(item: MapMissionItem): boolean {
    return (
      this.isEditable() && this.allowItemDragging() && item.kind !== "takeoff"
    );
  }

  private createMarkerControl(
    item: MapMissionItem,
    draggable: boolean,
  ): HTMLElement {
    const control = document.createElement(
      this.isEditable() ? "button" : "span",
    );
    control.className =
      "app-btn app-btn-secondary gap-1 border-2 px-2 py-1 text-xs";
    control.style.cursor = this.getMarkerCursor(draggable);
    setMarkerControlContent(control, item);
    this.configureMarkerControlInteraction(control, item);
    return control;
  }

  private configureMarkerControlInteraction(
    control: HTMLElement,
    item: MapMissionItem,
  ): void {
    if (!(control instanceof HTMLButtonElement)) {
      control.setAttribute("role", "img");
      return;
    }

    control.type = "button";
    control.addEventListener("click", (event) => {
      event.stopPropagation();
      this.itemSelected.emit(item.seq);
    });
  }

  private getMarkerCursor(draggable: boolean): string {
    if (draggable) return "grab";
    if (this.isEditable()) return "pointer";
    return "default";
  }

  private registerMarkerDragEvents(
    marker: Marker,
    control: HTMLElement,
    item: MapMissionItem,
  ): void {
    marker.on("dragstart", () => {
      control.style.cursor = "grabbing";
      this.itemSelected.emit(item.seq);
    });
    marker.on("dragend", () => this.onMarkerDragEnded(marker, control, item));
  }

  private onMarkerDragEnded(
    marker: Marker,
    control: HTMLElement,
    item: MapMissionItem,
  ): void {
    control.style.cursor = "grab";
    const position = marker.getLngLat().wrap();
    const movedItem = {
      seq: item.seq,
      latitude: position.lat,
      longitude: position.lng,
    };
    this.preserveViewportOnUpdate = !Coordinates.equalCoordinates(
      item,
      movedItem,
    );
    this.itemMoved.emit(movedItem);
  }

  private updateMarkerSelection(): void {
    for (const item of this.items()) {
      const control = this.markerElements.get(item.seq);
      if (!control) continue;
      this.updateItemMarkerSelection(item, control);
    }
  }

  private updateItemMarkerSelection(
    item: MapMissionItem,
    control: HTMLElement,
  ): void {
    const selected = item.seq === this.selectedItemSeq();
    control.classList.toggle("app-btn-secondary", !selected);
    control.classList.toggle("ring-2", selected);
    control.classList.toggle("ring-rose-400", selected);
    if (this.isEditable())
      control.setAttribute("aria-pressed", String(selected));

    const icon = control.firstElementChild;
    if (!icon) return;
    icon.className = `material-icon ${this.getMarkerIconColor(item)}`;
  }

  private getMarkerIconColor(item: MapMissionItem): string {
    if (item.seq === this.selectedItemSeq()) return "text-white";

    switch (item.kind) {
      case "takeoff":
        return "text-emerald-600";
      case "land":
        return "text-rose-600";
      default:
        return "text-rose-500";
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

  private createPolygonDraftData(): MissionGeoJSON {
    const vertices = this.polygonVertices();
    if (vertices.length < 2) return { type: "FeatureCollection", features: [] };

    return {
      type: "FeatureCollection",
      features: [createPolygonDraftFeature(vertices)],
    };
  }

  private addPolygonDraftLayers(map: MapLibreMap): void {
    map.addSource("polygon-draft", {
      type: "geojson",
      data: this.createPolygonDraftData(),
    });
    map.addLayer({
      id: "polygon-draft-fill",
      type: "fill",
      source: "polygon-draft",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: {
        "fill-color": this.getPolygonColor(),
        "fill-opacity": 0.2,
      },
    });
    map.addLayer({
      id: "polygon-draft-outline",
      type: "line",
      source: "polygon-draft",
      paint: {
        "line-color": this.getPolygonColor(),
        "line-width": 3,
      },
    });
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
