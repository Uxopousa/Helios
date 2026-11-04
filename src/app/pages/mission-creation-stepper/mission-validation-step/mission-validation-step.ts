import { Component, input } from "@angular/core";

import { MissionParams } from "../mission-creation-stepper.models";
import { MissionPreviewMap } from "../mission-preview-map/mission-preview-map";

@Component({
  selector: "app-mission-validation-step",
  imports: [MissionPreviewMap],
  templateUrl: "./mission-validation-step.html",
  styleUrl: "./mission-validation-step.scss",
})
export class MissionValidationStep {
  readonly params = input.required<MissionParams>();
}
