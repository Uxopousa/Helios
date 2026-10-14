import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
} from "@angular/core";
import { Map } from "maplibre-gl";

@Component({
  selector: "app-mission-editor",
  imports: [],
  templateUrl: "./mission-editor.html",
  styleUrl: "./mission-editor.scss",
})
export class MissionEditor implements AfterViewInit, OnDestroy {
  @ViewChild("mapContainer")
  private mapContainer!: ElementRef<HTMLDivElement>;

  private map?: Map;

  ngAfterViewInit(): void {
    this.map = new Map({
      container: this.mapContainer.nativeElement,

      style: {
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
      },

      center: [-1.65, 42.82],
      zoom: 14,
    });

    console.log("Mapa inicializado");
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }
}
