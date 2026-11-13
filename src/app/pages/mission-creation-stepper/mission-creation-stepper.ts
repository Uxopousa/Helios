import { Component, signal, output, computed, inject } from "@angular/core";

import { Step } from "../../core/components/stepper/step";
import { Stepper } from "../../core/components/stepper/stepper";
import { StepperButton } from "../../core/components/stepper/stepper-button";
import { MapService } from "../../services/map-service/map-service";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import {
  Mission,
  MissionParams,
  MissionTemplate,
} from "../../services/mission-service/mission-models";
import { MissionService } from "../../services/mission-service/mission-service";
import { MissionParamsStep } from "../mission-creation-stepper/mission-params-step/mission-params-step";
import { MissionTypeStep } from "../mission-creation-stepper/mission-type-step/mission-type-step";
import { MissionValidationStep } from "../mission-creation-stepper/mission-validation-step/mission-validation-step";

import {
  MissionButtonId,
  MISSION_BUTTON_LABELS,
  MissionStep,
} from "./mission-creation-stepper.models";

@Component({
  selector: "app-mission-creation-stepper",
  imports: [Stepper, MissionTypeStep, MissionParamsStep, MissionValidationStep],
  providers: [MapService],
  templateUrl: "./mission-creation-stepper.html",
  styleUrl: "./mission-creation-stepper.scss",
})
export class MissionCreationStepper {
  readonly editRequested = output<void>();

  readonly currentStep = signal<MissionStep>(MissionStep.TYPE);
  missionService = inject(MissionService);
  mapService = inject(MapService);
  readonly steps: readonly Step<MissionStep>[] = [
    { number: MissionStep.TYPE, title: "Elegir misión" },
    { number: MissionStep.PARAMS, title: "Configurar" },
    { number: MissionStep.VALIDATION, title: "Previsualizar" },
  ];

  selectedTemplate = signal<MissionTemplate | undefined>(undefined);
  readonly missionParams = signal<MissionParams | undefined>(undefined);

  readonly buttons = computed<StepperButton<MissionButtonId>[]>(() => {
    switch (this.currentStep()) {
      case MissionStep.TYPE:
        return [
          this.createMissionButton(MissionButtonId.CANCEL),
          this.createMissionButton(MissionButtonId.NEXT),
        ];

      case MissionStep.PARAMS:
        return [
          this.createMissionButton(MissionButtonId.PREVIOUS),
          this.createMissionButton(MissionButtonId.NEXT),
        ];

      case MissionStep.VALIDATION:
        return [
          this.createMissionButton(MissionButtonId.PREVIOUS),
          this.createMissionButton(MissionButtonId.EDIT),
          this.createMissionButton(MissionButtonId.SAVE),
        ];

      default:
        return [];
    }
  });

  readonly canceled = output<void>();
  readonly stepChanged = output<MissionStep>();
  readonly creationError = signal<string | undefined>(undefined);
  protected readonly MissionStep = MissionStep;

  private readonly editorState = inject(MissionEditorState);
  private readonly generatedMission = signal<Mission | undefined>(undefined);

  protected goNext(): void {
    this.creationError.set(undefined);
    if (this.currentStep() === MissionStep.PARAMS && !this.prepareMission())
      return;
    const currentIndex = this.steps.findIndex(
      (step) => step.number === this.currentStep(),
    );

    const nextStep = this.steps[currentIndex + 1];

    if (!nextStep) return;

    this.currentStep.set(nextStep.number);
    this.stepChanged.emit(nextStep.number);
  }

  protected goPrevious(): void {
    const currentIndex = this.steps.findIndex(
      (step) => step.number === this.currentStep(),
    );

    const previousStep = this.steps[currentIndex - 1];

    if (!previousStep) return;

    this.currentStep.set(previousStep.number);
    this.stepChanged.emit(previousStep.number);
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

      case MissionButtonId.EDIT: {
        const mission = this.generatedMission();
        const params = this.missionParams();
        if (
          this.currentStep() !== MissionStep.VALIDATION ||
          !mission ||
          !params
        )
          return;
        if (!this.editorState.startEditing(mission, params)) {
          this.creationError.set(this.editorState.loadError());
          return;
        }
        this.creationError.set(undefined);
        this.editRequested.emit();
        break;
      }

      case MissionButtonId.SAVE:
        break;
    }
  }

  protected selectTemplate(template: MissionTemplate): void {
    this.generatedMission.set(undefined);
    this.mapService.clearPath();
    this.missionParams.set(undefined);
    this.selectedTemplate.set(template);
  }

  protected onParamsChanged(params: MissionParams | undefined): void {
    this.generatedMission.set(undefined);
    this.missionParams.set(params);
  }

  private prepareMission(): boolean {
    const params = this.missionParams();
    if (!params) return false;

    this.generatedMission.set(undefined);
    if (params.type === "blank") {
      this.generatedMission.set({ name: params.name.trim(), items: [] });
      return true;
    }
    if (params.type !== "rectangular") return true;

    try {
      const mission = this.missionService.createRectangularMission(params);
      this.mapService.setMission(mission, params);
      this.generatedMission.set(mission);
      return true;
    } catch (error) {
      this.creationError.set(
        error instanceof Error ? error.message : "Failed to create mission.",
      );
      return false;
    }
  }

  private createMissionButton(
    id: MissionButtonId,
  ): StepperButton<MissionButtonId> {
    return {
      id,
      label: MISSION_BUTTON_LABELS[id],
      variant:
        id === MissionButtonId.NEXT || id === MissionButtonId.EDIT
          ? "primary"
          : "secondary",
      disabled: this.isMissionButtonDisabled(id),
    };
  }

  private isMissionButtonDisabled(id: MissionButtonId): boolean {
    switch (id) {
      case MissionButtonId.NEXT:
        return this.currentStep() === MissionStep.TYPE
          ? this.selectedTemplate() === undefined
          : this.missionParams() === undefined;
      case MissionButtonId.EDIT:
        return this.generatedMission() === undefined;
      case MissionButtonId.SAVE:
        return true;
      default:
        return false;
    }
  }
}
