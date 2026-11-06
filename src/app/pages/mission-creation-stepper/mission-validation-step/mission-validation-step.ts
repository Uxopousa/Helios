import { Component, input, inject } from "@angular/core";

import { MapService } from "../../../services/map-service/map-service";
import { MissionParams } from "../../../services/mission-service/mission-models";
import { MissionMap } from "../../mission-map/mission-map";

@Component({
  selector: "app-mission-validation-step",
  imports: [MissionMap],
  templateUrl: "./mission-validation-step.html",
  styleUrl: "./mission-validation-step.scss",
})
export class MissionValidationStep {
  mapService = inject(MapService);
  readonly params = input.required<MissionParams>();
}
