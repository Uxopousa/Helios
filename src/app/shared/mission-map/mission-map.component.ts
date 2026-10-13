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
  selector: "app-mission-map",
  standalone: true,
  template: `
    <section class="map-shell" aria-label="Mapa de la misión">
      <div #mapHost class="map-canvas"></div>
      <div class="map-overlay-panel map-tools">
        <span class="map-caption">MISSION MAP</span>
        <button
          type="button"
          class="app-control-button"
          (click)="toggleStyle()"
          [attr.aria-label]="satellite ? 'Cambiar a mapa de calles' : 'Cambiar a vista satélite'"
        >
          {{ satellite ? "Vista satélite" : "Vista calles" }}
        </button>
      </div>
    </section>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }

    .map-shell {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 20rem;
      overflow: hidden;
      background: #e2e8f0;
    }

    .map-canvas {
      position: absolute;
      inset: 0;
    }

    .map-tools {
      position: absolute;
      z-index: 2;
      top: 1rem;
      left: 1rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.5rem 0.75rem;
    }

    .map-caption {
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.1em;
    }

    .app-control-button {
      padding: 0.4rem 0.65rem;
      border: 1px solid rgb(255 255 255 / 20%);
      border-radius: 0.5rem;
      background: rgb(255 255 255 / 10%);
      color: inherit;
      font: inherit;
      cursor: pointer;
    }

    .app-control-button:hover {
      background: rgb(255 255 255 / 20%);
    }
  `],
})
export class MissionMapComponent implements AfterViewInit, OnDestroy {
  @ViewChild("mapHost", { static: true })
  private mapHost!: ElementRef<HTMLDivElement>;

  satellite = true;

  private map?: MapLibreMap;
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.map = new MapLibreMap({
      container: this.mapHost.nativeElement,
      style: this.createStyle(),
      center: [-1.6458, 42.8125],
      zoom: 14,
      maxZoom: 18,
    });

    this.map.addControl(new NavigationControl(), "top-right");

    this.resizeObserver = new ResizeObserver(() => this.map?.resize());
    this.resizeObserver.observe(this.mapHost.nativeElement);
  }

  toggleStyle(): void {
    this.satellite = !this.satellite;
    this.map?.setStyle(this.createStyle());
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = undefined;
  }

  private createStyle(): StyleSpecification {
    if (this.satellite) {
      return {
        version: 8,
        sources: {
          esri: {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
          },
        },
        layers: [{ id: "esri", type: "raster", source: "esri" }],
      };
    }

    return {
      version: 8,
      sources: {
        osm: {
          type: "raster",
          tiles: [
            "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
            "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
            "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
          ],
          tileSize: 256,
          maxzoom: 19,
        },
      },
      layers: [{ id: "osm", type: "raster", source: "osm" }],
    };
  }
}
