import {
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
  Component,
} from "@angular/core";

import { Step } from "../../core/components/stepper/step";
import { Stepper } from "../../core/components/stepper/stepper";
import { StepperButton } from "../../core/components/stepper/stepper-button";
import type { Coordinate, GeoCoordinate } from "../../services/coordinates";
import { MapService } from "../../services/map-service/map-service";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import {
  isValidSurveyPolygon,
  movePolygonVertex,
  polygonMissionArea,
} from "../../services/mission-geometry";
import {
  Mission,
  MissionParams,
  MissionTemplate,
  PolygonMissionParams,
  RectangularMissionParams,
  SurveySettings,
} from "../../services/mission-service/mission-models";
import { MissionService } from "../../services/mission-service/mission-service";
import { MissionParamsStep } from "../mission-creation-stepper/mission-params-step/mission-params-step";
import { MissionTypeStep } from "../mission-creation-stepper/mission-type-step/mission-type-step";
import { MissionValidationStep } from "../mission-creation-stepper/mission-validation-step/mission-validation-step";
import { MissionExportDialog } from "../mission-export-dialog/mission-export-dialog";
import { MissionMap } from "../mission-map/mission-map";
import type { PolygonVertexMovement } from "../mission-map/mission-map.models";

import {
  MISSION_BUTTON_LABELS,
  MissionButtonId,
  MissionStep,
} from "./mission-creation-stepper.models";

interface SurveyPreview {
  mission: Mission;
  params: RectangularMissionParams | PolygonMissionParams;
  area?: readonly GeoCoordinate[];
}

@Component({
  selector: "app-mission-creation-stepper",
  imports: [
    Stepper,
    MissionTypeStep,
    MissionParamsStep,
    MissionValidationStep,
    MissionExportDialog,
    MissionMap,
  ],
  providers: [MapService],
  templateUrl: "./mission-creation-stepper.html",
  styleUrl: "./mission-creation-stepper.scss",
})
export class MissionCreationStepper {
  readonly editRequested = output<void>();
  readonly blankRequested = output<void>();

  readonly currentStep = signal<MissionStep>(MissionStep.TYPE);
  readonly missionService = inject(MissionService);
  readonly mapService = inject(MapService);
  readonly steps: readonly Step<MissionStep>[] = [
    { number: MissionStep.TYPE, title: "Elegir misión" },
    { number: MissionStep.PARAMS, title: "Configurar" },
    { number: MissionStep.VALIDATION, title: "Previsualizar" },
  ];

  readonly selectedTemplate = signal<MissionTemplate | undefined>(undefined);
  readonly missionParams = signal<MissionParams | undefined>(undefined);
  readonly polygonMissionName = signal<string | undefined>(undefined);
  readonly polygonMissionParams = computed(() =>
    this.createPolygonMissionParams(),
  );
  readonly polygonSettings = signal<SurveySettings | undefined>(undefined);
  readonly takeoffSelectionActive = signal(false);
  readonly takeoffPositionPreview = signal<Coordinate | undefined>(undefined);
  readonly confirmedTakeoffPosition = signal<Coordinate | undefined>(undefined);
  readonly confirmedPolygon = signal<readonly Coordinate[]>([]);
  readonly polygonDraft = signal<readonly Coordinate[]>([]);
  readonly polygonDrawingActive = signal(false);
  readonly polygonValidity = computed<boolean | undefined>(() => {
    const vertices = this.polygonDrawingActive()
      ? this.polygonDraft()
      : this.confirmedPolygon();
    if (vertices.length < 3) return undefined;
    return isValidSurveyPolygon(vertices);
  });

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
          this.createMissionButton(MissionButtonId.EXPORT),
        ];

      default:
        return [];
    }
  });

  readonly canceled = output<void>();
  readonly stepChanged = output<MissionStep>();
  readonly creationError = signal<string | undefined>(undefined);
  protected readonly showExportDialog = signal(false);
  protected readonly discardConfirmation = signal<"back" | "close" | undefined>(
    undefined,
  );
  protected readonly MissionStep = MissionStep;
  protected readonly generatedMission = signal<Mission | undefined>(undefined);

  private readonly editorState = inject(MissionEditorState);
  private readonly paramsStep = viewChild(MissionParamsStep);
  private readonly surveyPreview = computed(() => this.createSurveyPreview());

  constructor() {
    effect(() => this.updateSurveyPreview());
  }

  requestClose(): void {
    if (!this.hasModifiedValues()) {
      this.canceled.emit();
      return;
    }
    this.discardConfirmation.set("close");
  }

  protected goNext(): void {
    this.creationError.set(undefined);
    if (!this.prepareCurrentStep()) return;
    if (
      this.currentStep() === MissionStep.TYPE &&
      this.selectedTemplate() === "blank"
    ) {
      this.blankRequested.emit();
      return;
    }
    this.moveStep(1);
  }

  protected goPrevious(): void {
    if (this.currentStep() === MissionStep.PARAMS && this.hasModifiedValues()) {
      this.discardConfirmation.set("back");
      return;
    }
    this.moveStep(-1);
  }

  protected keepConfiguring(): void {
    this.discardConfirmation.set(undefined);
  }

  protected confirmDiscard(): void {
    const action = this.discardConfirmation();
    this.discardConfirmation.set(undefined);
    this.resetConfiguration();
    if (action === "back") this.moveStep(-1);
    if (action === "close") this.canceled.emit();
  }

  protected cancel(): void {
    this.requestClose();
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

      case MissionButtonId.EXPORT:
        if (!this.isMissionButtonDisabled(MissionButtonId.EXPORT))
          this.showExportDialog.set(true);
        break;
    }
  }

  protected selectTemplate(template: MissionTemplate): void {
    this.takeoffSelectionActive.set(false);
    this.takeoffPositionPreview.set(undefined);
    this.confirmedTakeoffPosition.set(undefined);
    this.confirmedPolygon.set([]);
    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(false);
    this.generatedMission.set(undefined);
    this.mapService.clearPath();
    this.missionParams.set(undefined);
    this.polygonMissionName.set(undefined);
    this.polygonSettings.set(undefined);
    this.selectedTemplate.set(template);
  }

  protected onPolygonSettingsChanged(
    settings: SurveySettings | undefined,
  ): void {
    this.polygonSettings.set(settings);
  }

  protected onPolygonNameChanged(name: string | undefined): void {
    this.polygonMissionName.set(name);
  }

  protected beginPolygonDrawing(): void {
    if (this.takeoffSelectionActive()) return;

    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(true);
  }

  protected onPolygonVertexAdded(position: Coordinate): void {
    if (!this.polygonDrawingActive()) return;
    this.polygonDraft.update((vertices) => [...vertices, position]);
  }

  protected onPolygonVertexMoved(event: PolygonVertexMovement): void {
    const vertices = this.polygonDrawingActive()
      ? this.polygonDraft
      : this.confirmedPolygon;

    const movedVertices = movePolygonVertex(
      vertices(),
      event.index,
      event.position,
    );
    if (movedVertices) vertices.set(movedVertices);
  }

  protected confirmPolygonDrawing(): void {
    const draft = this.polygonDraft();
    if (this.polygonValidity() !== true) return;

    this.confirmedPolygon.set(draft);
    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(false);
    if (!this.confirmedTakeoffPosition()) this.beginTakeoffPositionSelection();
  }

  protected cancelPolygonDrawing(): void {
    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(false);
  }

  protected beginTakeoffPositionSelection(): void {
    if (this.polygonDrawingActive()) return;

    this.takeoffPositionPreview.set(undefined);
    this.takeoffSelectionActive.set(true);
  }

  protected onTakeoffPositionSelected(position: Coordinate): void {
    if (this.selectedTemplate() === "polygon") {
      this.setTakeoffPosition(position);
      return;
    }
    this.takeoffPositionPreview.set(position);
  }

  protected confirmTakeoffPosition(): void {
    const position = this.takeoffPositionPreview();
    if (!position) return;

    this.setTakeoffPosition(position);
  }

  protected cancelTakeoffPositionSelection(): void {
    this.takeoffPositionPreview.set(undefined);
    this.takeoffSelectionActive.set(false);
  }

  protected onParamsChanged(params: MissionParams | undefined): void {
    this.generatedMission.set(undefined);
    const takeoffPosition = this.confirmedTakeoffPosition();
    this.missionParams.set(
      params?.type === "rectangular" && takeoffPosition
        ? { ...params, takeoffPosition }
        : params,
    );
  }

  private setTakeoffPosition(position: Coordinate): void {
    this.confirmedTakeoffPosition.set(position);
    this.takeoffPositionPreview.set(undefined);
    this.takeoffSelectionActive.set(false);

    const params = this.missionParams();
    if (params?.type === "rectangular") {
      this.missionParams.set({ ...params, takeoffPosition: position });
    }
  }

  private hasModifiedValues(): boolean {
    return (
      this.paramsStep()?.hasModifiedValues() === true ||
      this.confirmedTakeoffPosition() !== undefined ||
      this.confirmedPolygon().length > 0 ||
      this.polygonDraft().length > 0 ||
      this.takeoffPositionPreview() !== undefined
    );
  }

  private resetConfiguration(): void {
    this.takeoffSelectionActive.set(false);
    this.takeoffPositionPreview.set(undefined);
    this.confirmedTakeoffPosition.set(undefined);
    this.confirmedPolygon.set([]);
    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(false);
    this.generatedMission.set(undefined);
    this.mapService.clearPath();
    this.missionParams.set(undefined);
    this.polygonMissionName.set(undefined);
    this.polygonSettings.set(undefined);
  }

  private prepareCurrentStep(): boolean {
    if (this.currentStep() !== MissionStep.PARAMS) return true;
    if (!this.validatePolygonStep()) return false;
    return this.prepareMission();
  }

  private validatePolygonStep(): boolean {
    if (this.selectedTemplate() === "blank") return true;
    return this.paramsStep()?.validateAndFocusCurrentTemplate() ?? false;
  }

  private moveStep(offset: -1 | 1): void {
    const targetNumber = this.currentStep() + offset;
    const targetStep = this.steps.find((step) => step.number === targetNumber);
    if (!targetStep) return;

    this.currentStep.set(targetStep.number);
    if (
      targetStep.number === MissionStep.PARAMS &&
      this.selectedTemplate() === "polygon" &&
      this.confirmedPolygon().length === 0
    )
      this.beginPolygonDrawing();
    this.stepChanged.emit(targetStep.number);
  }

  private prepareMission(): boolean {
    const params =
      this.selectedTemplate() === "polygon"
        ? this.polygonMissionParams()
        : this.missionParams();
    if (!params) return false;

    this.generatedMission.set(undefined);
    if (params.type === "blank") {
      this.generatedMission.set({ name: params.name.trim(), items: [] });
      return true;
    }
    if (params.type !== "rectangular" && params.type !== "polygon") return true;
    return this.prepareSurveyMission(params);
  }

  private prepareSurveyMission(
    params: RectangularMissionParams | PolygonMissionParams,
  ): boolean {
    const preview = this.surveyPreview();
    if (!preview) {
      this.creationError.set("Los parámetros no generan una misión válida.");
      return false;
    }

    if (params.type === "polygon") this.missionParams.set(params);
    this.mapService.setMission(preview.mission, params, preview.area);
    this.generatedMission.set(preview.mission);
    return true;
  }

  private updateSurveyPreview(): void {
    if (this.currentStep() !== MissionStep.PARAMS) return;
    const template = this.selectedTemplate();
    if (template !== "rectangular" && template !== "polygon") return;

    const preview = this.surveyPreview();
    if (!preview) {
      this.mapService.clearPath();
      return;
    }

    this.mapService.setMission(preview.mission, preview.params);
  }

  private createSurveyPreview(): SurveyPreview | undefined {
    if (this.takeoffSelectionActive()) return undefined;
    const params =
      this.selectedTemplate() === "polygon"
        ? this.polygonMissionParams()
        : this.missionParams();

    switch (params?.type) {
      case "rectangular":
        return this.createRectangularPreview(params);
      case "polygon":
        return this.createPolygonPreview(params);
      default:
        return undefined;
    }
  }

  private createRectangularPreview(
    params: RectangularMissionParams,
  ): SurveyPreview | undefined {
    if (!this.confirmedTakeoffPosition()) return undefined;
    const mission = this.missionService.createRectangularMission(params);
    return mission ? { mission, params } : undefined;
  }

  private createPolygonPreview(
    params: PolygonMissionParams,
  ): SurveyPreview | undefined {
    const mission = this.missionService.createPolygonMission(params);
    const area = polygonMissionArea(params.vertices, params.altitude);
    return mission && area ? { mission, params, area } : undefined;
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
      case MissionButtonId.NEXT: {
        if (this.currentStep() === MissionStep.TYPE)
          return this.selectedTemplate() === undefined;

        return this.takeoffSelectionActive() || this.polygonDrawingActive();
      }
      case MissionButtonId.EDIT:
        return this.generatedMission() === undefined;
      case MissionButtonId.EXPORT: {
        const mission = this.generatedMission();
        return !mission || !this.missionService.isValidMission(mission);
      }
      default:
        return false;
    }
  }

  private createPolygonMissionParams(): PolygonMissionParams | undefined {
    const name = this.polygonMissionName();
    const takeoffPosition = this.confirmedTakeoffPosition();
    const vertices = this.confirmedPolygon();
    const settings = this.polygonSettings();

    if (this.selectedTemplate() !== "polygon" || this.polygonDrawingActive())
      return undefined;
    if (
      !name ||
      !takeoffPosition ||
      !settings ||
      !isValidSurveyPolygon(vertices)
    )
      return undefined;

    return { type: "polygon", name, takeoffPosition, vertices, ...settings };
  }
}
