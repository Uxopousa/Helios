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
  getVersion,
  type IControl,
  LngLatBounds,
  Map as MapLibreMap,
  type MapMouseEvent,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type StyleSpecification,
} from "maplibre-gl";

import {
  Coordinate,
  Coordinates,
  type GeoCoordinate,
} from "../../services/coordinates";
import { MapMissionItem } from "../../services/map-service/map-models";
import {
  distanceBetweenCoordinates,
  openPolygonVertices,
} from "../../services/mission-geometry";

import { MissionFlightLayer } from "./mission-flight-layer";
import type {
  MissionItemPosition,
  PolygonVertexMovement,
  RectangleDrawingEvent,
} from "./mission-map.models";

const MAX_MAP_ZOOM = 18;
const MARKER_SPACING_PX = 42;
const MIN_RECTANGLE_DRAG_DISTANCE_PX = 3;
const KEYBOARD_MOVE_DISTANCE_PX = 10;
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

class FlightViewControl implements IControl {
  private readonly button = document.createElement("button");
  private readonly container = document.createElement("div");

  constructor(private readonly toggle: () => void) {
    this.button.type = "button";
    this.button.textContent = "3D";
    this.button.title = "Mostrar recorrido en 3D";
    this.button.setAttribute("aria-label", this.button.title);
    this.button.setAttribute("aria-pressed", "false");
    this.button.disabled = true;
    this.button.addEventListener("click", this.toggle);
    this.container.className = "maplibregl-ctrl maplibregl-ctrl-group";
    this.container.append(this.button);
  }

  setState(active: boolean, enabled: boolean): void {
    this.button.disabled = !enabled;
    this.button.textContent = active ? "2D" : "3D";
    this.button.title = active
      ? "Mostrar recorrido en 2D"
      : "Mostrar recorrido en 3D";
    this.button.setAttribute("aria-label", this.button.title);
    this.button.setAttribute("aria-pressed", String(active));
  }

  onAdd(): HTMLElement {
    return this.container;
  }

  onRemove(): void {
    this.button.removeEventListener("click", this.toggle);
    this.container.remove();
  }
}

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

function createPolygonMeasurementMarker(
  map: MapLibreMap,
  start: Coordinate,
  end: Coordinate,
): Marker {
  const label = document.createElement("span");
  label.className =
    "pointer-events-none rounded bg-slate-900/85 px-2 py-1 text-xs font-semibold text-white shadow";
  label.textContent = `${Math.round(distanceBetweenCoordinates(start, end))} m`;

  return new Marker({ element: label, anchor: "center" })
    .setLngLat([
      (start.longitude + end.longitude) / 2,
      (start.latitude + end.latitude) / 2,
    ])
    .addTo(map);
}

function createPolygonVertexButton(index: number): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className =
    "flex size-7 items-center justify-center rounded-full border-2 border-white bg-primary-600 text-xs font-semibold text-white shadow";
  element.textContent = String(index + 1);
  element.setAttribute(
    "aria-label",
    `Vértice ${index + 1} del área. Usa las flechas para moverlo`,
  );
  element.addEventListener("click", (event) => event.stopPropagation());
  return element;
}

function coordinateFromMapEvent(event: MapMouseEvent): Coordinate {
  return {
    latitude: event.lngLat.lat,
    longitude: event.lngLat.wrap().lng,
  };
}

function polygonVertexMovement(
  marker: Marker,
  index: number,
): PolygonVertexMovement {
  const position = marker.getLngLat().wrap();
  return {
    index,
    position: { latitude: position.lat, longitude: position.lng },
  };
}

function keyboardMovePosition(
  map: MapLibreMap,
  position: Coordinate,
  event: KeyboardEvent,
): Coordinate | undefined {
  const offsets: Partial<Record<string, [number, number]>> = {
    ArrowUp: [0, -KEYBOARD_MOVE_DISTANCE_PX],
    ArrowDown: [0, KEYBOARD_MOVE_DISTANCE_PX],
    ArrowLeft: [-KEYBOARD_MOVE_DISTANCE_PX, 0],
    ArrowRight: [KEYBOARD_MOVE_DISTANCE_PX, 0],
  };
  const offset = offsets[event.key];
  if (!offset) return undefined;
  event.preventDefault();
  event.stopPropagation();
  const pixel = map.project([position.longitude, position.latitude]);
  const next = map.unproject([pixel.x + offset[0], pixel.y + offset[1]]).wrap();
  return { latitude: next.lat, longitude: next.lng };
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
  readonly allowRectangleDrawing = input(false);
  readonly rectangleStart = input<Coordinate>();
  readonly rectangleDrawingChanged = output<RectangleDrawingEvent>();
  readonly polygonVertexAdded = output<Coordinate>();
  readonly polygonVertexMoved = output<PolygonVertexMovement>();
  readonly polygonVertexDragging = output<PolygonVertexMovement>();
  readonly positionPreview = input<Coordinate>();
  readonly allowItemDragging = input(false);
  readonly itemMoved = output<MissionItemPosition>();
  readonly path = input<readonly Coordinate[]>([]);
  readonly flightPath = input<readonly GeoCoordinate[] | undefined>(undefined);
  readonly area = input<readonly Coordinate[]>([]);
  readonly isEditable = input<boolean>(false);

  private map?: MapLibreMap;
  private flightLayer?: MissionFlightLayer;
  private flightViewControl?: FlightViewControl;
  private flightViewActive = false;
  private flightViewAvailable = true;
  private pitchBeforeFlightView = 0;
  private initialViewportSet = false;
  private readonly markers: Marker[] = [];
  private readonly polygonVertexMarkers: Marker[] = [];
  private readonly polygonMeasurementMarkers: Marker[] = [];
  private draggedPolygonVertexIndex?: number;
  private rectanglePress?: {
    start: Coordinate;
    x: number;
    y: number;
    dragged: boolean;
  };
  private suppressRectangleClick = false;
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
    setWorkerUrl(
      new URL(
        `assets/maplibre/maplibre-gl-worker.mjs?v=${getVersion()}`,
        document.baseURI,
      ).href,
    );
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
    this.flightViewControl = new FlightViewControl(() =>
      this.toggleFlightView(),
    );
    map.addControl(this.flightViewControl, "bottom-right");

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
    this.updateFlightPathOnChanges(changes);
    this.updateMarkersOnChanges(changes);
    this.updatePolygonOnChanges(changes);
    if (changes["positionPreview"]) this.updatePositionPreviewMarker();
  }

  ngOnDestroy(): void {
    this.clearMarkers();
    this.clearPolygonVertexMarkers();
    this.clearPolygonMeasurementMarkers();
    this.positionPreviewMarker?.remove();
    this.resizeObserver?.disconnect();
    this.map?.remove();

    this.positionPreviewMarker = undefined;
    this.resizeObserver = undefined;
    this.map = undefined;
    this.flightLayer = undefined;
    this.flightViewControl = undefined;
  }

  private updateFlightPathOnChanges(changes: SimpleChanges): void {
    if (!changes["flightPath"] && !changes["items"]) return;
    this.updateFlightPath();
  }

  private updateFlightPath(): void {
    const path = this.flightPath();
    const home = this.items().find((item) => item.kind === "takeoff");
    const hasFlightPath = home !== undefined && (path?.length ?? 0) > 0;

    if (!hasFlightPath && this.flightViewActive) this.setFlightView(false);

    if (hasFlightPath && this.flightViewActive && !this.flightLayer) {
      this.addFlightLayer();
    }

    this.flightLayer?.setPath(path ?? [], home);
    const flightVisible =
      hasFlightPath && this.flightViewActive && !!this.flightLayer;
    this.flightLayer?.setVisible(flightVisible);
    this.setMissionRouteVisibility(!flightVisible);
    this.flightViewControl?.setState(
      flightVisible,
      hasFlightPath && this.flightViewAvailable,
    );
  }

  private addFlightLayer(): void {
    const map = this.map;
    if (!map || !this.flightViewAvailable) return;
    const layer = new MissionFlightLayer();
    try {
      map.addLayer(layer);
      this.flightLayer = layer;
    } catch (error) {
      console.error("Could not enable the 3D mission view.", error);
      if (map.getLayer(layer.id)) map.removeLayer(layer.id);
      this.flightViewAvailable = false;
      this.setFlightView(false);
    }
  }

  private toggleFlightView(): void {
    this.setFlightView(!this.flightViewActive);
    this.updateFlightPath();
  }

  private setFlightView(active: boolean): void {
    const map = this.map;
    if (!map || this.flightViewActive === active) return;

    if (active) this.pitchBeforeFlightView = map.getPitch();
    this.flightViewActive = active;
    map.setPitch(active ? 60 : this.pitchBeforeFlightView);
  }

  private setMissionRouteVisibility(visible: boolean): void {
    const map = this.map;
    if (!map) return;

    const visibility = visible ? "visible" : "none";
    this.setLayerVisibility("mission-route-outline", visibility);
    this.setLayerVisibility("mission-route", visibility);
  }

  private setLayerVisibility(
    layerId: string,
    visibility: "visible" | "none",
  ): void {
    const map = this.map;
    if (!map?.getLayer(layerId)) return;
    map.setLayoutProperty(layerId, "visibility", visibility);
  }

  private registerMapEvents(map: MapLibreMap): void {
    map.on("click", (event) => this.onMapClicked(event));
    map.on("mousedown", (event) => this.onRectangleMouseDown(event));
    map.on("mousemove", (event) => this.onRectangleMouseMove(event));
    map.on("mouseup", (event) => this.onRectangleMouseUp(event));
    map.on("load", () => this.onMapLoaded());
  }

  private onMapClicked(event: MapMouseEvent): void {
    if (this.suppressRectangleClick) {
      this.suppressRectangleClick = false;
      return;
    }
    const target = event.originalEvent.target;
    if (target instanceof Element && target.closest(".maplibregl-marker"))
      return;

    const position = coordinateFromMapEvent(event);
    if (this.allowRectangleDrawing()) {
      this.onRectangleClicked(position);
      return;
    }
    if (this.allowPolygonDrawing()) {
      this.polygonVertexAdded.emit(position);
      return;
    }

    if (!this.isPositionSelectionEnabled()) return;

    this.positionSelected.emit(position);
  }

  private onRectangleClicked(position: Coordinate): void {
    const start = this.rectangleStart();
    if (start) {
      this.rectangleDrawingChanged.emit({
        phase: "complete",
        start,
        end: position,
      });
      return;
    }
    this.rectangleDrawingChanged.emit({ phase: "start", start: position });
  }

  private onRectangleMouseDown(event: MapMouseEvent): void {
    this.suppressRectangleClick = false;
    if (!this.allowRectangleDrawing() || event.originalEvent.button !== 0)
      return;
    const target = event.originalEvent.target;
    if (target instanceof Element && target.closest(".maplibregl-marker"))
      return;

    this.suppressRectangleClick = false;
    this.rectanglePress = {
      start: this.rectangleStart() ?? coordinateFromMapEvent(event),
      x: event.point.x,
      y: event.point.y,
      dragged: false,
    };
  }

  private onRectangleMouseMove(event: MapMouseEvent): void {
    if (!this.allowRectangleDrawing()) return;

    const press = this.rectanglePress;
    if (!press) {
      this.previewRectangleFromFixedCorner(event);
      return;
    }
    if (!this.hasRectangleDragStarted(press, event)) return;

    press.dragged = true;
    this.emitRectanglePreview(press.start, coordinateFromMapEvent(event));
  }

  private previewRectangleFromFixedCorner(event: MapMouseEvent): void {
    const start = this.rectangleStart();
    if (!start) return;

    this.emitRectanglePreview(start, coordinateFromMapEvent(event));
  }

  private hasRectangleDragStarted(
    press: NonNullable<typeof this.rectanglePress>,
    event: MapMouseEvent,
  ): boolean {
    return (
      Math.hypot(event.point.x - press.x, event.point.y - press.y) >=
      MIN_RECTANGLE_DRAG_DISTANCE_PX
    );
  }

  private emitRectanglePreview(start: Coordinate, end: Coordinate): void {
    this.rectangleDrawingChanged.emit({ phase: "preview", start, end });
  }

  private onRectangleMouseUp(event: MapMouseEvent): void {
    const press = this.rectanglePress;
    this.rectanglePress = undefined;
    if (!this.allowRectangleDrawing() || !press?.dragged) return;

    this.suppressRectangleClick = true;
    this.rectangleDrawingChanged.emit({
      phase: "complete",
      start: press.start,
      end: coordinateFromMapEvent(event),
    });
  }

  private onMapLoaded(): void {
    if (!this.map) return;

    this.addMissionLayers(this.map);
    this.addPolygonDraftLayers(this.map);
    this.updateFlightPath();
    this.fitInitialPath();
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
      !changes["allowRectangleDrawing"] &&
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
      void this.map
        ?.getSource<GeoJSONSource>("polygon-draft")
        ?.setData(this.createPolygonDraftData());
    }
    const vertices = this.editablePolygonVertices() ?? this.polygonVertices();
    if (this.polygonVertexMarkers.length !== vertices.length) {
      this.renderPolygonVertexMarkers();
    } else if (
      changes["editablePolygonVertices"] ||
      changes["polygonVertices"]
    ) {
      this.updatePolygonVertexMarkerPositions();
    }
    this.renderPolygonMeasurements();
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
    if (!geometryChanged) return;

    void this.map
      ?.getSource<GeoJSONSource>("mission")
      ?.setData(this.createMissionData());

    this.fitInitialPath();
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
      this.isPositionSelectionEnabled() ||
      this.allowPolygonDrawing() ||
      this.allowRectangleDrawing()
        ? "crosshair"
        : "";
    if (this.allowRectangleDrawing()) {
      this.map.dragPan.disable();
    } else {
      this.map.dragPan.enable();
      this.rectanglePress = undefined;
    }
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

  private clearPolygonMeasurementMarkers(): void {
    this.polygonMeasurementMarkers.forEach((marker) => marker.remove());
    this.polygonMeasurementMarkers.length = 0;
  }

  private renderPolygonMeasurements(): void {
    this.clearPolygonMeasurementMarkers();
    const map = this.map;
    const vertices = openPolygonVertices(this.polygonVertices());
    const index = this.draggedPolygonVertexIndex;
    if (!map || index === undefined || vertices.length < 3) return;

    const previousEdgeIndex = (index - 1 + vertices.length) % vertices.length;
    for (const edgeIndex of [previousEdgeIndex, index]) {
      this.polygonMeasurementMarkers.push(
        createPolygonMeasurementMarker(
          map,
          vertices[edgeIndex],
          vertices[(edgeIndex + 1) % vertices.length],
        ),
      );
    }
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

  private updatePolygonVertexMarkerPositions(): void {
    const vertices = this.polygonVertices();
    this.polygonVertexMarkers.forEach((marker, index) => {
      const vertex = vertices[index];
      if (vertex) marker.setLngLat([vertex.longitude, vertex.latitude]);
    });
  }

  private createPolygonVertexMarker(
    map: MapLibreMap,
    position: Coordinate,
    index: number,
  ): Marker {
    const button = createPolygonVertexButton(index);
    button.title = "Usa las flechas para mover este vértice";
    const marker = new Marker({
      element: button,
      anchor: "center",
      draggable: true,
    })
      .setLngLat([position.longitude, position.latitude])
      .addTo(map);
    button.addEventListener("keydown", (event) => {
      const current = marker.getLngLat();
      const moved = keyboardMovePosition(
        map,
        { latitude: current.lat, longitude: current.lng },
        event,
      );
      if (moved) this.polygonVertexMoved.emit({ index, position: moved });
    });
    marker.on("drag", () => {
      this.draggedPolygonVertexIndex = index;
      this.polygonVertexDragging.emit(polygonVertexMovement(marker, index));
    });
    marker.on("dragend", () => {
      this.draggedPolygonVertexIndex = undefined;
      this.renderPolygonMeasurements();
      this.polygonVertexMoved.emit(polygonVertexMovement(marker, index));
    });
    return marker;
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
    const focusedItemSeq = [...this.markerElements].find(([, element]) =>
      element.contains(document.activeElement),
    )?.[0];
    this.clearMarkers();
    const map = this.map;
    if (!map) return;

    for (const group of MissionMap.groupItemsByPosition(
      this.items(),
    ).values()) {
      this.renderMarkerGroup(map, group);
    }
    this.updateMarkerSelection();
    if (focusedItemSeq !== undefined) {
      this.markerElements.get(focusedItemSeq)?.focus({ preventScroll: true });
    }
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
    control.title += " · Usa las flechas para mover este punto";
    control.setAttribute(
      "aria-label",
      `${control.getAttribute("aria-label")}. Usa las flechas para mover este punto`,
    );
    control.addEventListener("keydown", (event) => {
      const map = this.map;
      if (!map) return;
      const current = marker.getLngLat();
      const moved = keyboardMovePosition(
        map,
        { latitude: current.lat, longitude: current.lng },
        event,
      );
      if (moved) this.itemMoved.emit({ seq: item.seq, ...moved });
    });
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
    control.classList.toggle("ring-secondary-400", selected);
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
        return "text-secondary-500";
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
        "line-color": "#0E7490",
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

  private fitInitialPath(): void {
    const path = this.path();
    if (
      this.initialViewportSet ||
      !this.map ||
      path.length === 0 ||
      this.allowPointInsertion()
    )
      return;

    const bounds = new LngLatBounds();

    for (const point of path) {
      bounds.extend([point.longitude, point.latitude]);
    }

    this.map.fitBounds(bounds, {
      padding: 40,
      maxZoom: MAX_MAP_ZOOM,
      duration: 0,
    });
    this.initialViewportSet = true;
  }
}
