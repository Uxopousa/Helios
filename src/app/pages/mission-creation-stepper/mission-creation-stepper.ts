import { Component, signal, output, computed } from "@angular/core";

import { Stepper } from "../../core/components/stepper/stepper";
import { MissionTemplate } from "../../models/mission-template";
import { Step } from "../../models/step";
import { StepperButton } from "../../models/stepper-button";
import { MissionParamsStep } from "../mission-creation-stepper/mission-params-step/mission-params-step";
import { MissionTypeStep } from "../mission-creation-stepper/mission-type-step/mission-type-step";
import { MissionValidationStep } from "../mission-creation-stepper/mission-validation-step/mission-validation-step";

import {
  MissionButtonId,
  MISSION_BUTTON_LABELS,
} from "./mission-creation-stepper.models";

import { MissionParams } from "app/models/mission-params";

@Component({
  selector: "app-mission-creation-stepper",
  imports: [Stepper, MissionTypeStep, MissionParamsStep, MissionValidationStep],
  templateUrl: "./mission-creation-stepper.html",
  styleUrl: "./mission-creation-stepper.scss",
})
export class MissionCreationStepper {
  readonly currentStep = signal<number>(1);

  readonly steps: readonly Step[] = [
    { number: 1, title: "Elegir misión" },
    { number: 2, title: "Configurar" },
    { number: 3, title: "Previsualizar" },
  ];
  selectedTemplate = signal<MissionTemplate | undefined>(undefined);
  readonly missionParams = signal<MissionParams | undefined>(undefined);
  readonly buttons = computed<StepperButton<MissionButtonId>[]>(() => {
    switch (this.currentStep()) {
      case 1:
        return [
          MissionCreationStepper.createMissionButton(MissionButtonId.CANCEL),
          MissionCreationStepper.createMissionButton(
            MissionButtonId.NEXT,
            this.selectedTemplate() === undefined,
          ),
        ];

      case 2:
        return [
          MissionCreationStepper.createMissionButton(MissionButtonId.PREVIOUS),
          MissionCreationStepper.createMissionButton(
            MissionButtonId.NEXT,
            this.missionParams() === undefined,
          ),
        ];

      case 3:
        return [
          MissionCreationStepper.createMissionButton(MissionButtonId.PREVIOUS),
          MissionCreationStepper.createMissionButton(MissionButtonId.ACCEPT),
        ];

      default:
        return [];
    }
  });

  canceled = output<void>();

  private static createMissionButton(
    id: MissionButtonId,
    disabled = false,
  ): StepperButton<MissionButtonId> {
    return {
      id,
      label: MISSION_BUTTON_LABELS[id],
      variant:
        id === MissionButtonId.NEXT || id === MissionButtonId.ACCEPT
          ? "primary"
          : "secondary",
      disabled,
    };
  }
  protected goNext(): void {
    if (this.currentStep() === 2 && !this.missionParams()) {
      return;
    }

    if (this.currentStep() < this.steps.length) {
      this.currentStep.update((step) => step + 1);
    }
  }

  protected goPrevious(): void {
    if (this.currentStep() > 1) {
      this.currentStep.update((step) => step - 1);
    }
  }

  protected cancel(): void {
    this.canceled.emit();
  }

  protected onButtonClicked(buttonId: MissionButtonId): void {
    switch (buttonId) {
      case MissionButtonId.NEXT:
        this.goNext();
        break;

      case MissionButtonId.PREVIOUS:
        this.goPrevious();
        break;

      case MissionButtonId.CANCEL:
        this.cancel();
        break;

      case MissionButtonId.ACCEPT:
        // Aquí irá la confirmación de la misión
        break;
    }
  }
  protected selectTemplate(template: MissionTemplate): void {
    this.missionParams.set(undefined);
    this.selectedTemplate.set(template);
  }
  protected onParamsChanged(params: MissionParams | undefined): void {
    this.missionParams.set(params);
  }
}
