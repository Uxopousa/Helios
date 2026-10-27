import { Component, output, input } from "@angular/core";

import { MissionTemplate } from "../../../models/mission-template";
import { Step } from "../../../models/step";

@Component({
  selector: "app-mission-type-step",
  imports: [],
  templateUrl: "./mission-type-step.html",
  styleUrl: "./mission-type-step.scss",
})
export class MissionTypeStep {
  readonly step: Step = {
    number: 1,
    title: "Selección de tipo de misión",
  };
  readonly templates: readonly MissionTemplate[] = [
    "blank",
    "circular",
    "rectangular",
  ];
  readonly selectedTemplate = input<MissionTemplate | undefined>(undefined);
  readonly templateSelected = output<MissionTemplate>();

  protected selectTemplate(template: MissionTemplate): void {
    this.templateSelected.emit(template);
  }
}
