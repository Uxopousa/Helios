import { CdkDrag, CdkDragHandle, CdkDropList } from "@angular/cdk/drag-drop";
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  output,
  untracked,
} from "@angular/core";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";

import { Dialog, DialogSize } from "../../core/components/dialog/dialog";
import { MapService } from "../../services/map-service/map-service";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import {
  MissionCommandID,
  MissionItem,
  RectangularSurveyParams,
} from "../../services/mission-service/mission-models";
import { MissionCreationStepper } from "../mission-creation-stepper/mission-creation-stepper";
import { MissionStep } from "../mission-creation-stepper/mission-creation-stepper.models";
import { RectangularMissionForm } from "../mission-creation-stepper/mission-params-step/forms/rectangular-mission-form";
import { MissionMap } from "../mission-map/mission-map";
import { MissionTable } from "../mission-table/mission-table";

import { FloatingPanel } from "./floating-panel/floating-panel";
import { MissionMapToolbar } from "./mission-map-toolbar/mission-map-toolbar";

@Component({
  selector: "app-mission-editor",
  standalone: true,
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    FloatingPanel,
    MissionCreationStepper,
    RouterLink,
    MissionMap,
    MissionMapToolbar,
    Dialog,
    MissionTable,
    ReactiveFormsModule,
    RectangularMissionForm,
  ],
  templateUrl: "./mission-editor.html",
  styleUrl: "./mission-editor.scss",
  providers: [MapService],
  host: { "(document:keydown.escape)": "elementsMinimized.set(true)" },
})
export class MissionEditor {
  readonly itemActionsRequested = output<MissionItem>();
  readonly editorState = inject(MissionEditorState);
  readonly mapService = inject(MapService);
  readonly missionItems = computed(
    () => this.editorState.mission()?.items ?? [],
  );
  readonly configurationMinimized = signal(true);
  readonly itemsMinimized = signal(false);
  readonly elementsMinimized = signal(true);
  readonly selectedCommand = signal<MissionCommandID>(
    MissionCommandID.WAYPOINT,
  );
  readonly addingWaypoint = computed(
    () =>
      !!this.editorState.mission() &&
      !this.elementsMinimized() &&
      this.selectedCommand() === MissionCommandID.WAYPOINT,
  );
  readonly availableCommands = [
    { id: MissionCommandID.WAYPOINT, label: "Waypoint" },
    { id: MissionCommandID.LOITER_TIME, label: "Espera" },
    { id: MissionCommandID.TAKEOFF, label: "Despegue" },
    { id: MissionCommandID.LAND, label: "Aterrizaje" },
    { id: MissionCommandID.RTL, label: "Volver al inicio" },
    { id: MissionCommandID.CHANGE_SPEED, label: "Cambiar velocidad" },
    { id: MissionCommandID.GIMBAL_PITCHYAW, label: "Orientar gimbal" },
    {
      id: MissionCommandID.IMAGE_START_CAPTURE,
      label: "Iniciar captura de fotos",
    },
    {
      id: MissionCommandID.IMAGE_STOP_CAPTURE,
      label: "Detener captura de fotos",
    },
    { id: MissionCommandID.VIDEO_START_CAPTURE, label: "Iniciar grabación" },
    { id: MissionCommandID.VIDEO_STOP_CAPTURE, label: "Detener grabación" },
  ] as const;

  showTemplateDialog = signal<boolean>(false);
  showImportDialog = signal<boolean>(false);

  readonly selectedTemplate = computed(() => this.editorState.params()?.type);

  readonly missionName = new FormControl("", {
    nonNullable: true,
    validators: [(control) => Validators.required(control)],
  });
  readonly surveyParams = signal<RectangularSurveyParams | undefined>(
    undefined,
  );

  protected readonly MissionCommandID = MissionCommandID;
  protected readonly creationStep = signal<MissionStep>(MissionStep.TYPE);
  protected readonly creationDialogSize = computed<DialogSize>(() =>
    this.creationStep() === MissionStep.TYPE
      ? DialogSize.DEFAULT
      : DialogSize.XXL,
  );

  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      const mission = this.editorState.mission();
      const params = this.editorState.params();
      if (mission) {
        this.mapService.setMission(mission, params);
      } else {
        this.mapService.clearPath();
      }
    });

    effect(() => {
      const params = this.editorState.params();
      const name = untracked(() => this.editorState.mission()?.name) ?? "";
      this.missionName.setValue(name, { emitEvent: false });
      if (params?.type === "rectangular") {
        this.surveyParams.set({
          width: params.width,
          length: params.length,
          latitude: params.latitude,
          longitude: params.longitude,
          orientation: params.orientation,
          altitude: params.altitude,
          spacing: params.spacing,
          speed: params.speed,
        });
      } else {
        this.surveyParams.set(undefined);
      }
    });
  }

  readonly itemSortPredicate = (
    index: number,
    drag: CdkDrag<MissionItem>,
  ): boolean =>
    this.editorState.canReorderItem(drag.data.seq) &&
    this.editorState.canReorderTo(index);

  commandLabel(commandID: MissionCommandID): string {
    return (
      this.availableCommands.find((command) => command.id === commandID)
        ?.label ?? "Elemento de misión"
    );
  }

  commandIcon(commandID: MissionCommandID): string {
    switch (commandID) {
      case this.MissionCommandID.TAKEOFF:
        return "flight_takeoff";
      case this.MissionCommandID.WAYPOINT:
      case this.MissionCommandID.LOITER_TIME:
      case this.MissionCommandID.LAND:
        return "location_on";
      case this.MissionCommandID.RTL:
        return "undo";
      default:
        return "info";
    }
  }

  itemDescription(item: MissionItem): string {
    switch (item.commandID) {
      case this.MissionCommandID.TAKEOFF:
      case this.MissionCommandID.WAYPOINT:
      case this.MissionCommandID.LAND:
        return `Altitud: ${item.params["7"]} m`;
      case this.MissionCommandID.LOITER_TIME:
        return `Espera: ${item.params["1"]} s`;
      case this.MissionCommandID.CHANGE_SPEED:
        return `Velocidad: ${item.params["2"]} m/s`;
      case this.MissionCommandID.RTL:
        return "Regreso al punto de inicio";
      default:
        return "Acción de misión";
    }
  }

  openImportDialog(): void {
    this.showImportDialog.set(true);
  }

  closeImportDialog(): void {
    this.showImportDialog.set(false);
  }
  protected cancelCreation(): void {
    void this.router.navigateByUrl("/mission-list");
  }
}
