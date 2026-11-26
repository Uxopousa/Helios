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
  openPolygonVertices,
  rectangularAreaAfterVertexMove,
  rectangularAreaFromCorners,
  rectangularSurveyOutline,
  type RectangularAreaGeometry,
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
  SurveySweepSettings,
} from "../../services/mission-service/mission-models";
import { MissionService } from "../../services/mission-service/mission-service";
import { MissionParamsStep } from "../mission-creation-stepper/mission-params-step/mission-params-step";
import { MissionTypeStep } from "../mission-creation-stepper/mission-type-step/mission-type-step";
import { MissionValidationStep } from "../mission-creation-stepper/mission-validation-step/mission-validation-step";
import { MissionExportDialog } from "../mission-export-dialog/mission-export-dialog";
import { MissionMap } from "../mission-map/mission-map";
import type {
  PolygonVertexMovement,
  RectangleDrawingEvent,
} from "../mission-map/mission-map.models";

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
  readonly rectangularSweepSettings = signal<SurveySweepSettings | undefined>(
    undefined,
  );
  readonly polygonSweepSettings = signal<SurveySweepSettings | undefined>(
    undefined,
  );
  readonly takeoffSelectionActive = signal(false);
  readonly takeoffPositionPreview = signal<Coordinate | undefined>(undefined);
  readonly confirmedTakeoffPosition = signal<Coordinate | undefined>(undefined);
  readonly confirmedPolygon = signal<readonly Coordinate[]>([]);
  readonly polygonDraft = signal<readonly Coordinate[]>([]);
  readonly polygonDrawingActive = signal(false);
  readonly rectangleDrawingActive = signal(false);
  readonly rectangleEditingActive = signal(false);
  readonly rectangleAreaConfirmed = signal(false);
  readonly rectangleDrag = signal<PolygonVertexMovement | undefined>(undefined);
  readonly rectangleDraft = signal<
    | {
        start: Coordinate;
        end?: Coordinate;
      }
    | undefined
  >(undefined);
  readonly drawnRectangle = signal<RectangularAreaGeometry | undefined>(
    undefined,
  );
  readonly rectangleGeometry = signal<RectangularAreaGeometry | undefined>(
    undefined,
  );
  readonly rectangleDraftGeometry = computed(() => {
    const draft = this.rectangleDraft();
    return draft?.end
      ? rectangularAreaFromCorners(draft.start, draft.end)
      : undefined;
  });
  readonly rectangleDraftArea = computed<readonly Coordinate[]>(() => {
    const draft = this.rectangleDraft();
    if (!draft?.end || !this.rectangleDraftGeometry()) return [];
    const { start, end } = draft;
    return [
      start,
      { latitude: start.latitude, longitude: end.longitude },
      end,
      { latitude: end.latitude, longitude: start.longitude },
      start,
    ];
  });
  readonly rectangleVertices = computed(() => {
    const geometry = this.rectangleGeometry();
    return geometry
      ? openPolygonVertices(rectangularSurveyOutline(geometry))
      : [];
  });
  readonly rectangleDragGeometry = computed(() => {
    const drag = this.rectangleDrag();
    const geometry = this.rectangleGeometry();
    return drag && geometry
      ? rectangularAreaAfterVertexMove(
          this.rectangleVertices(),
          drag.index,
          drag.position,
          geometry.orientation,
        )
      : undefined;
  });
  readonly rectanglePreviewVertices = computed(() => {
    const geometry = this.rectangleDragGeometry();
    return geometry
      ? openPolygonVertices(rectangularSurveyOutline(geometry))
      : this.rectangleVertices();
  });
  readonly polygonDrag = signal<PolygonVertexMovement | undefined>(undefined);
  readonly activePolygonVertices = computed(() =>
    this.polygonDrawingActive() ? this.polygonDraft() : this.confirmedPolygon(),
  );
  readonly polygonPreviewVertices = computed(() => {
    const drag = this.polygonDrag();
    return drag
      ? movePolygonVertex(
          this.activePolygonVertices(),
          drag.index,
          drag.position,
        )
      : undefined;
  });
  readonly polygonValidity = computed<boolean | undefined>(() => {
    const vertices =
      this.polygonPreviewVertices() ?? this.activePolygonVertices();
    if (vertices.length < 3) return undefined;
    return isValidSurveyPolygon(vertices);
  });
  readonly surveyPreviewPath = computed(() => this.createSurveyPreviewPath());

  readonly mapArea = computed<readonly Coordinate[]>(() => {
    if (this.rectangleDrawingActive()) return this.rectangleDraftArea();
    if (this.selectedTemplate() === "rectangular")
      return this.rectangleDrag()
        ? this.rectanglePreviewVertices()
        : this.rectangleVertices();
    const vertices =
      this.polygonPreviewVertices() ?? this.activePolygonVertices();
    const area = polygonMissionArea(vertices, 0);
    if (area) return area;
    return vertices.length > 0 ? [] : this.mapService.area();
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
    this.polygonDrag.set(undefined);
    this.rectangleDrawingActive.set(false);
    this.rectangleEditingActive.set(false);
    this.rectangleAreaConfirmed.set(false);
    this.rectangleDrag.set(undefined);
    this.rectangleDraft.set(undefined);
    this.drawnRectangle.set(undefined);
    this.rectangleGeometry.set(undefined);
    this.generatedMission.set(undefined);
    this.mapService.clearPath();
    this.missionParams.set(undefined);
    this.polygonMissionName.set(undefined);
    this.polygonSettings.set(undefined);
    this.rectangularSweepSettings.set(undefined);
    this.polygonSweepSettings.set(undefined);
    this.selectedTemplate.set(template);
  }

  protected onPolygonSettingsChanged(
    settings: SurveySettings | undefined,
  ): void {
    this.polygonSettings.set(settings);
    this.polygonSweepSettings.set(
      settings
        ? { orientation: settings.orientation, spacing: settings.spacing }
        : undefined,
    );
  }

  protected onRectangularSweepSettingsChanged(
    settings: SurveySweepSettings | undefined,
  ): void {
    this.rectangularSweepSettings.set(settings);
  }

  protected onPolygonSweepSettingsChanged(
    settings: SurveySweepSettings | undefined,
  ): void {
    this.polygonSweepSettings.set(settings);
  }

  protected onPolygonNameChanged(name: string | undefined): void {
    this.polygonMissionName.set(name);
  }

  protected onRectangleGeometryChanged(
    geometry: RectangularAreaGeometry | undefined,
  ): void {
    this.rectangleGeometry.set(geometry);
  }

  protected beginRectangleDrawing(): void {
    if (this.takeoffSelectionActive()) return;
    this.rectangleEditingActive.set(false);
    this.rectangleAreaConfirmed.set(false);
    this.rectangleDrag.set(undefined);
    this.rectangleDraft.set(undefined);
    this.rectangleDrawingActive.set(true);
  }

  protected cancelRectangleAdjustment(): void {
    this.rectangleGeometry.set(undefined);
    this.drawnRectangle.set(undefined);
    this.beginRectangleDrawing();
  }

  protected confirmRectangleArea(): void {
    const geometry = this.rectangleGeometry();
    if (!this.rectangleEditingActive() || !geometry) return;
    this.rectangleEditingActive.set(false);
    this.rectangleAreaConfirmed.set(true);
    this.rectangleDrag.set(undefined);
    this.drawnRectangle.set(geometry);
    if (!this.confirmedTakeoffPosition()) this.beginTakeoffPositionSelection();
  }

  protected cancelRectangleDrawing(): void {
    this.rectangleDraft.set(undefined);
    this.rectangleDrawingActive.set(false);
    this.rectangleEditingActive.set(this.rectangleGeometry() !== undefined);
  }

  protected onRectangleDrawingChanged(event: RectangleDrawingEvent): void {
    if (!this.rectangleDrawingActive()) return;
    this.rectangleDraft.set({
      start: event.start,
      end: event.phase === "start" ? undefined : event.end,
    });
    if (event.phase !== "complete") return;

    const geometry = this.rectangleDraftGeometry();
    if (!geometry) return;
    this.rectangleDrawingActive.set(false);
    this.rectangleDraft.set(undefined);
    this.rectangleEditingActive.set(true);
    this.missionParams.set(undefined);
    this.drawnRectangle.set(geometry);
    this.rectangleGeometry.set(geometry);
  }

  protected beginPolygonDrawing(): void {
    if (this.takeoffSelectionActive()) return;

    this.polygonDrag.set(undefined);
    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(true);
  }

  protected onPolygonVertexAdded(position: Coordinate): void {
    if (!this.polygonDrawingActive()) return;
    this.polygonDraft.update((vertices) => [...vertices, position]);
  }

  protected onPolygonVertexDragging(event: PolygonVertexMovement): void {
    if (
      this.selectedTemplate() === "rectangular" &&
      this.rectangleGeometry() !== undefined
    ) {
      this.rectangleDrag.set(event);
      return;
    }
    this.polygonDrag.set(event);
  }

  protected onPolygonVertexMoved(event: PolygonVertexMovement): void {
    if (this.selectedTemplate() === "rectangular" && this.rectangleGeometry())
      return this.updateRectangleVertex(event);
    this.updatePolygonVertex(event);
  }

  protected confirmPolygonDrawing(): void {
    const draft = this.polygonDraft();
    if (this.polygonValidity() !== true) return;

    this.confirmedPolygon.set(draft);
    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(false);
    this.polygonDrag.set(undefined);
    if (!this.confirmedTakeoffPosition()) this.beginTakeoffPositionSelection();
  }

  protected cancelPolygonDrawing(): void {
    this.polygonDraft.set([]);
    this.polygonDrawingActive.set(false);
    this.polygonDrag.set(undefined);
  }

  protected beginTakeoffPositionSelection(): void {
    if (
      this.polygonDrawingActive() ||
      this.rectangleDrawingActive() ||
      this.rectangleEditingActive()
    )
      return;

    this.takeoffPositionPreview.set(undefined);
    this.takeoffSelectionActive.set(true);
  }

  protected onTakeoffPositionSelected(position: Coordinate): void {
    if (
      this.selectedTemplate() === "polygon" ||
      this.selectedTemplate() === "rectangular"
    ) {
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

  private updateRectangleVertex(event: PolygonVertexMovement): void {
    const geometry = rectangularAreaAfterVertexMove(
      this.rectangleVertices(),
      event.index,
      event.position,
      this.rectangleGeometry()?.orientation ?? 0,
    );
    this.rectangleDrag.set(undefined);
    if (!geometry) {
      const current = this.rectangleGeometry();
      if (current) this.rectangleGeometry.set({ ...current });
      return;
    }

    this.rectangleGeometry.set(geometry);
    this.drawnRectangle.set(geometry);
  }

  private updatePolygonVertex(event: PolygonVertexMovement): void {
    const vertices = this.polygonDrawingActive()
      ? this.polygonDraft
      : this.confirmedPolygon;

    const movedVertices = movePolygonVertex(
      vertices(),
      event.index,
      event.position,
    );
    if (movedVertices) vertices.set(movedVertices);
    this.polygonDrag.set(undefined);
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
      this.rectangleDraft() !== undefined ||
      this.rectangleEditingActive() ||
      this.drawnRectangle() !== undefined ||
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
    this.polygonDrag.set(undefined);
    this.rectangleDrawingActive.set(false);
    this.rectangleEditingActive.set(false);
    this.rectangleAreaConfirmed.set(false);
    this.rectangleDrag.set(undefined);
    this.rectangleDraft.set(undefined);
    this.drawnRectangle.set(undefined);
    this.rectangleGeometry.set(undefined);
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
    ) {
      this.beginPolygonDrawing();
    } else if (
      targetStep.number === MissionStep.PARAMS &&
      this.selectedTemplate() === "rectangular" &&
      this.missionParams()?.type !== "rectangular"
    ) {
      this.beginRectangleDrawing();
    }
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
    if (this.takeoffSelectionActive() || this.rectangleDrawingActive())
      return undefined;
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

  private createSurveyPreviewPath(): readonly GeoCoordinate[] | undefined {
    if (
      !this.confirmedTakeoffPosition() ||
      this.takeoffSelectionActive() ||
      this.rectangleDrawingActive() ||
      this.polygonDrawingActive()
    )
      return undefined;

    const path = this.createPathForSelectedSurvey();
    if (path) return path;
    return this.isDraggingSurveyVertex() ? [] : undefined;
  }

  private createPathForSelectedSurvey(): GeoCoordinate[] | undefined {
    switch (this.selectedTemplate()) {
      case "rectangular":
        return this.createRectangularSurveyPath();
      case "polygon":
        return this.createPolygonSurveyPath();
      default:
        return undefined;
    }
  }

  private createRectangularSurveyPath(): GeoCoordinate[] | undefined {
    const geometry = this.rectangleDragGeometry() ?? this.rectangleGeometry();
    const settings = this.rectangularSweepSettings();
    if (!geometry || !settings) return undefined;

    return MissionService.createSurveyPath(
      rectangularSurveyOutline(geometry),
      settings.spacing,
      geometry.orientation,
    );
  }

  private createPolygonSurveyPath(): GeoCoordinate[] | undefined {
    const vertices = this.polygonPreviewVertices() ?? this.confirmedPolygon();
    const settings = this.polygonSweepSettings();
    if (!isValidSurveyPolygon(vertices) || !settings) return undefined;

    return MissionService.createSurveyPath(
      vertices,
      settings.spacing,
      settings.orientation,
    );
  }

  private isDraggingSurveyVertex(): boolean {
    return (
      this.rectangleDrag() !== undefined || this.polygonDrag() !== undefined
    );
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

        if (
          this.selectedTemplate() === "rectangular" &&
          !this.rectangleAreaConfirmed()
        )
          return true;
        return (
          this.takeoffSelectionActive() ||
          this.polygonDrawingActive() ||
          this.rectangleDrawingActive() ||
          this.rectangleEditingActive()
        );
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
