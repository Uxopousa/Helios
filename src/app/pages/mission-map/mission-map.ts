import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  OnChanges,
  input,
  ViewChild,
} from "@angular/core";
import {
  Map as MapLibreMap,
  NavigationControl,
  type StyleSpecification,
  type GeoJSONSource,
  type GeoJSONSourceSpecification,
} from "maplibre-gl";

import { Coordinate } from "./mission-map.models";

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

  readonly path = input<readonly Coordinate[]>([
    { longitude: -1.649, latitude: 42.811 },
    { longitude: -1.642, latitude: 42.811 },
    { longitude: -1.642, latitude: 42.812 },
    { longitude: -1.649, latitude: 42.812 },
  ]);

  readonly area = input<readonly Coordinate[]>([
    { longitude: -1.649, latitude: 42.811 },
    { longitude: -1.642, latitude: 42.811 },
    { longitude: -1.642, latitude: 42.814 },
    { longitude: -1.649, latitude: 42.814 },
    { longitude: -1.649, latitude: 42.811 },
  ]);

  private map?: MapLibreMap;
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.map = new MapLibreMap({
      container: this.mapHost.nativeElement,
      style: createInitialStyle(),
      center: [-1.6458, 42.8125],
      zoom: 14,
      maxZoom: 18,
    });

    this.map.addControl(
      new NavigationControl({ showZoom: false }),
      "bottom-right",
    );

    this.map.on("load", () => {
      if (!this.map) return;

      this.addMissionLayers(this.map);
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.map?.resize();
    });

    this.resizeObserver.observe(this.mapHost.nativeElement);
  }

  ngOnChanges(): void {
    this.map
      ?.getSource<GeoJSONSource>("mission")
      ?.setData(this.createMissionData());
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();

    this.resizeObserver = undefined;
    this.map = undefined;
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
        "fill-opacity": 0.55,
      },
    });

    map.addLayer({
      id: "mission-route",
      type: "line",
      source: "mission",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: {
        "line-color": "#00B100",
        "line-width": 3,
      },
    });
  }
}
