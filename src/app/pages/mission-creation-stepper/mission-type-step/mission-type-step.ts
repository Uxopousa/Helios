import { Component, output, input } from "@angular/core";

import { MissionTemplate } from "../../../services/mission-service/mission-models";

@Component({
  selector: "app-mission-type-step",
  imports: [],
  templateUrl: "./mission-type-step.html",
  styleUrl: "./mission-type-step.scss",
})
export class MissionTypeStep {
  readonly selectedTemplate = input<MissionTemplate | undefined>(undefined);
  readonly templateSelected = output<MissionTemplate>();

  protected selectTemplate(template: MissionTemplate): void {
    this.templateSelected.emit(template);
  }
}
