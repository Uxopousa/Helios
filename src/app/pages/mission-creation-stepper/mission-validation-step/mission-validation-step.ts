import { Component, input } from "@angular/core";

import { MissionMap } from "../../mission-map/mission-map";
import { MissionParams } from "../mission-creation-stepper.models";

@Component({
  selector: "app-mission-validation-step",
  imports: [MissionMap],
  templateUrl: "./mission-validation-step.html",
  styleUrl: "./mission-validation-step.scss",
})
export class MissionValidationStep {
  readonly params = input.required<MissionParams>();
}
