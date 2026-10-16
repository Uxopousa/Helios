import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
} from "@angular/core";
import {
  Map as MapLibreMap,
  NavigationControl,
  type StyleSpecification,
} from "maplibre-gl";

@Component({
  selector: "app-mission-editor-map",
  standalone: true,
  templateUrl: "./mission-editor-map.html",
  styleUrl: "./mission-editor-map.scss",
})
export class MissionEditorMap implements AfterViewInit, OnDestroy {
  @ViewChild("mapHost", { static: true })
  private mapHost!: ElementRef<HTMLDivElement>;

  private map?: MapLibreMap;
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.map = new MapLibreMap({
      container: this.mapHost.nativeElement,
      style: this.createInitialStyle(),
      center: [-1.6458, 42.8125],
      zoom: 14,
      maxZoom: 18,
    });

    this.map.addControl(
      new NavigationControl({ showZoom: false }),
      "bottom-right",
    );

    this.resizeObserver = new ResizeObserver(() => {
      this.map?.resize();
    });

    this.resizeObserver.observe(this.mapHost.nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();

    this.resizeObserver = undefined;
    this.map = undefined;
  }

  private createInitialStyle(): StyleSpecification {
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
}
