import { Component, signal, output, computed } from "@angular/core";

import { Stepper } from "../../core/components/stepper/stepper";
import { MissionTemplate } from "../../models/mission-template";
import { Step } from "../../models/step";
import { StepperButton } from "../../models/stepper-button";
import { MissionParamsStep } from "../mission-creation-stepper/mission-params-step/mission-params-step";
import { MissionTypeStep } from "../mission-creation-stepper/mission-type-step/mission-type-step";
import { MissionValidationStep } from "../mission-creation-stepper/mission-validation-step/mission-validation-step";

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
  readonly buttons = computed<StepperButton[]>(() => {
    switch (this.currentStep()) {
      case 1:
        return [
          {
            id: "cancel",
            label: "Cancelar",
            variant: "secondary",
          },
          {
            id: "next",
            label: "Siguiente",
            variant: "primary",
            disabled: this.selectedTemplate() === undefined,
          },
        ];

      case 2:
        return [
          {
            id: "previous",
            label: "Anterior",
            variant: "secondary",
          },
          {
            id: "next",
            label: "Siguiente",
            variant: "primary",
            disabled: this.missionParams() === undefined,
          },
        ];

      case 3:
        return [
          {
            id: "previous",
            label: "Anterior",
            variant: "secondary",
          },
          {
            id: "accept",
            label: "Aceptar",
            variant: "primary",
          },
        ];

      default:
        return [];
    }
  });

  cancelled = output<void>();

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
    this.cancelled.emit();
  }

  protected onButtonClicked(buttonId: string): void {
    switch (buttonId) {
      case "next":
        this.goNext();
        break;

      case "previous":
        this.goPrevious();
        break;

      case "cancel":
        this.cancel();
        break;

      case "accept":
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
