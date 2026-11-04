import { Component } from "@angular/core";

import { MissionMap } from "../../mission-map/mission-map";
import { Coordinate } from "../../mission-map/mission-map.models";

// Modelo temporal hasta integrar los comandos MAVLink.
interface PreviewMission {
  name: string;
  items: Coordinate[];
}

@Component({
  selector: "app-mission-preview-map",
  standalone: true,
  imports: [MissionMap],
  templateUrl: "./mission-preview-map.html",
  styleUrl: "./mission-preview-map.scss",
})
export class MissionPreviewMap {
  protected readonly mission: PreviewMission = {
    name: "Misión de prueba",
    items: [
      { longitude: -1.649, latitude: 42.811 },
      { longitude: -1.642, latitude: 42.811 },
      { longitude: -1.642, latitude: 42.812 },
      { longitude: -1.649, latitude: 42.812 },
    ],
  };

  protected readonly area: Coordinate[] = [
    { longitude: -1.649, latitude: 42.811 },
    { longitude: -1.642, latitude: 42.811 },
    { longitude: -1.642, latitude: 42.814 },
    { longitude: -1.649, latitude: 42.814 },
    { longitude: -1.649, latitude: 42.811 },
  ];
}
