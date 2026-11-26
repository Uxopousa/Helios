import { CdkTrapFocus } from "@angular/cdk/a11y";
import { CdkDrag, CdkDragHandle, CdkDropList } from "@angular/cdk/drag-drop";
import {
  afterNextRender,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  AbstractControl,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from "@angular/forms";
import { Router, RouterLink } from "@angular/router";

import { Dialog, DialogSize } from "../../core/components/dialog/dialog";
import { ToastService } from "../../core/components/toast/toast.service";
import { hasText } from "../../core/validation/code-validation";
import { Coordinate, type GeoCoordinate } from "../../services/coordinates";
import { MapService } from "../../services/map-service/map-service";
import {
  MISSION_COMMAND_PLACEMENT,
  MISSION_EDITOR_COMMANDS,
  missionCommandLabel,
} from "../../services/mission-editor-state/mission-editor-command-catalog";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import {
  haveSameSurveyParams,
  haveSameSurveySettings,
} from "../../services/mission-editor-state/mission-editor-survey";
import {
  isValidSurveyPolygon,
  movePolygonVertex,
  openPolygonVertices,
  polygonMissionArea,
  rectangularAreaAfterVertexMove,
  rectangularMissionArea,
  rectangularSurveyOutline,
} from "../../services/mission-geometry";
import {
  MissionCommandID,
  MissionCommandParams,
  MissionItem,
  PositionCommandParam,
  RectangularMissionParams,
  RectangularSurveyParams,
  SurveySettings,
} from "../../services/mission-service/mission-models";
import { MissionService } from "../../services/mission-service/mission-service";
import { MissionCreationStepper } from "../mission-creation-stepper/mission-creation-stepper";
import { MissionStep } from "../mission-creation-stepper/mission-creation-stepper.models";
import { PolygonSurveyForm } from "../mission-creation-stepper/mission-params-step/forms/polygon-survey-form";
import { RectangularMissionForm } from "../mission-creation-stepper/mission-params-step/forms/rectangular-mission-form";
import { MissionExportDialog } from "../mission-export-dialog/mission-export-dialog";
import { MissionMap } from "../mission-map/mission-map";
import {
  MissionItemPosition,
  type PolygonVertexMovement,
} from "../mission-map/mission-map.models";
import { MissionTable } from "../mission-table/mission-table";

import { MissionCommandPalette } from "./command-palette/mission-command-palette";
import { FloatingPanel } from "./floating-panel/floating-panel";
import { MapCommandForm } from "./map-command-form/map-command-form";
import { MissionMapToolbar } from "./mission-map-toolbar/mission-map-toolbar";

const MISSION_VALIDATION_TOAST_DURATION_MS = 3000;

type BlankMissionCreation =
  | { phase: "name" }
  | { phase: "takeoff"; name: string; position?: Coordinate };

function validateMissionName(
  control: AbstractControl,
): ValidationErrors | null {
  return typeof control.value === "string" && hasText(control.value)
    ? Validators.nullValidator(control)
    : { required: true };
}
@Component({
  selector: "app-mission-editor",
  standalone: true,
  imports: [
    CdkTrapFocus,
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    FloatingPanel,
    MissionCommandPalette,
    MapCommandForm,
    MissionCreationStepper,
    RouterLink,
    MissionMap,
    MissionMapToolbar,
    Dialog,
    MissionTable,
    ReactiveFormsModule,
    RectangularMissionForm,
    PolygonSurveyForm,
    MissionExportDialog,
  ],
  templateUrl: "./mission-editor.html",
  styleUrl: "./mission-editor.scss",
  providers: [MapService],
  host: {
    "(document:pointerdown)": "closeItemFormOutside($event)",
    "(document:click)": "closeItemFormOnKeyboardClick($event)",
    "(document:keydown.escape)": "escapePressed()",
    "(focusin)": "beginFieldEdit($event)",
    "(focusout)": "editorState.endFieldEdit()",
  },
})
export class MissionEditor implements OnDestroy {
  readonly itemActionsRequested = output<MissionItem>();
  readonly editorState = inject(MissionEditorState);
  readonly mapService = inject(MapService);
  readonly missionItems = computed(
    () => this.editorState.mission()?.items ?? [],
  );
  readonly missionItemViews = computed(() => {
    const commands = this.missionCommands();
    return this.missionItems().map((item) => {
      const command = commands.get(item);
      return {
        item,
        label: this.commandLabel(item.commandID),
        icon: command?.getIcon() ?? "info",
        description: command?.getDescription() ?? "Acción de misión",
      };
    });
  });
  readonly selectedItemForm = computed(() => {
    const item = this.editorState.selectedItem();
    return item ? this.missionCommands().get(item)?.getFormValues() : undefined;
  });
  readonly deletingItems = signal(false);
  readonly pendingDeletion = signal<MissionItem | undefined>(undefined);
  readonly showExportDialog = signal(false);
  readonly editorDisabled = computed(
    () =>
      (!this.editorState.mission() && !this.isSelectingBlankTakeoff()) ||
      this.showBlankNameDialog() ||
      !!this.pendingDeletion() ||
      this.showExportDialog(),
  );
  readonly settingsError = signal<string | undefined>(undefined);
  readonly configurationMinimized = signal(true);
  readonly itemsMinimized = signal(false);
  readonly elementsMinimized = signal(true);
  readonly itemFormError = signal<string | undefined>(undefined);
  readonly itemFormVisible = signal(true);
  readonly commandPlacement = MISSION_COMMAND_PLACEMENT;
  readonly selectedCommand = signal<MissionCommandID>(
    MissionCommandID.WAYPOINT,
  );
  readonly placingMapItem = computed(
    () =>
      !!this.editorState.mission() &&
      !this.elementsMinimized() &&
      !this.deletingItems() &&
      this.commandPlacement[this.selectedCommand()] === "map",
  );
  readonly availableCommands = MISSION_EDITOR_COMMANDS;

  readonly showTemplateDialog = signal(false);
  readonly showImportDialog = signal(false);
  readonly blankCreation = signal<BlankMissionCreation | undefined>(undefined);
  readonly showBlankNameDialog = computed(
    () => this.blankCreation()?.phase === "name",
  );
  readonly isSelectingBlankTakeoff = computed(
    () => this.blankCreation()?.phase === "takeoff",
  );
  readonly blankTakeoffPosition = computed(() => {
    const creation = this.blankCreation();
    return creation?.phase === "takeoff" ? creation.position : undefined;
  });
  readonly showMissionCreationDialog = computed(
    () => !this.editorState.mission() && !this.blankCreation(),
  );
  readonly showEditorPanels = computed(
    () => !!this.editorState.mission() && !this.blankCreation(),
  );
  readonly showBlankTakeoffAltitudeError = computed(
    () =>
      this.blankTakeoffAltitude.touched && this.blankTakeoffAltitude.invalid,
  );
  readonly showBlankMissionNameError = computed(
    () => this.blankMissionName.touched && this.blankMissionName.invalid,
  );
  readonly blankMissionName = new FormControl("", {
    nonNullable: true,
    validators: [validateMissionName],
  });
  readonly blankTakeoffAltitude = new FormControl<number | undefined>(
    undefined,
    {
      nonNullable: true,
      validators: [
        (control) => Validators.required(control),
        Validators.min(0),
      ],
    },
  );

  readonly selectedTemplate = computed(() => this.editorState.params()?.type);

  readonly missionName = new FormControl("", {
    nonNullable: true,
    validators: [validateMissionName],
  });
  readonly surveyParams = signal<RectangularSurveyParams | undefined>(
    undefined,
  );
  readonly polygonSettings = signal<SurveySettings | undefined>(undefined);
  readonly commandLabel = missionCommandLabel;

  protected readonly editablePolygonVertices = signal<
    readonly Coordinate[] | undefined
  >(undefined);
  protected readonly polygonPreviewVertices = signal<
    readonly Coordinate[] | undefined
  >(undefined);
  protected readonly polygonPreviewPath = signal<
    readonly GeoCoordinate[] | undefined
  >(undefined);
  protected readonly polygonPreviewArea = signal<
    readonly GeoCoordinate[] | undefined
  >(undefined);
  protected readonly polygonPreviewValidity = computed(() => {
    const vertices = this.polygonPreviewVertices();
    return vertices ? isValidSurveyPolygon(vertices) : undefined;
  });

  protected readonly DialogSize = DialogSize;
  protected readonly MissionCommandID = MissionCommandID;
  protected readonly creationStep = signal<MissionStep>(MissionStep.TYPE);
  protected readonly creationDialogSize = computed<DialogSize>(() =>
    this.creationStep() === MissionStep.TYPE
      ? DialogSize.DEFAULT
      : DialogSize.XXL,
  );

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly missionService = inject(MissionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly itemForm = viewChild(MapCommandForm);
  private readonly surveyForm = viewChild(RectangularMissionForm);
  private readonly polygonForm = viewChild(PolygonSurveyForm);

  private readonly missionCommands = computed(
    () =>
      new Map(
        this.missionItems().map((item) => [
          item,
          this.missionService.buildMissionItem(item),
        ]),
      ),
  );

  private readonly initialSurveyParams = computed(
    () => {
      const params = this.editorState.params();
      return params?.type === "rectangular"
        ? {
            takeoffPosition: params.takeoffPosition,
            width: params.width,
            length: params.length,
            latitude: params.latitude,
            longitude: params.longitude,
            orientation: params.orientation,
            altitude: params.altitude,
            spacing: params.spacing,
            speed: params.speed,
          }
        : undefined;
    },
    { equal: haveSameSurveyParams },
  );

  private readonly initialPolygonSettings = computed(
    () => {
      const params = this.editorState.params();
      if (params?.type !== "polygon") return undefined;
      return {
        orientation: params.orientation,
        altitude: params.altitude,
        spacing: params.spacing,
        speed: params.speed,
      };
    },
    { equal: haveSameSurveySettings },
  );

  private readonly currentMissionName = computed(
    () => this.editorState.mission()?.name ?? "",
  );

  constructor() {
    if (
      this.router.currentNavigation()?.extras.state?.["createBlankMission"] ===
      true
    ) {
      this.beginBlankMission();
    }
    effect(() => {
      const mission = this.editorState.mission();
      const params = this.editorState.params();
      if (mission) {
        this.mapService.setMission(
          mission,
          params,
          this.editorState.surveyArea(),
        );
      } else {
        this.mapService.clearPath();
      }
    });

    this.missionName.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((name) => this.editorState.renameMission(name));
    effect(() => {
      const name = this.currentMissionName();
      if (untracked(() => this.missionName.value) !== name)
        this.missionName.setValue(name, { emitEvent: false });
    });
    effect(() => this.surveyParams.set(this.initialSurveyParams()));
    effect(() => this.polygonSettings.set(this.initialPolygonSettings()));
    effect(() => {
      const params = this.editorState.params();
      this.editablePolygonVertices.set(
        params?.type === "polygon"
          ? params.vertices
          : params?.type === "rectangular"
            ? openPolygonVertices(rectangularSurveyOutline(params))
            : undefined,
      );
    });
    effect(() => {
      this.editorState.selectedItem();
      this.itemFormError.set(undefined);
    });
  }

  readonly itemSortPredicate = (
    index: number,
    drag: CdkDrag<MissionItem>,
  ): boolean =>
    this.editorState.canReorderItem(drag.data.seq) &&
    this.editorState.canReorderTo(index);

  ngOnDestroy(): void {
    this.editorState.endFieldEdit();
  }

  beginFieldEdit(event: FocusEvent): void {
    const target = event.target;
    if (
      target instanceof HTMLInputElement &&
      (target.type === "number" || target.type === "text") &&
      target.closest(
        "#mission-name, app-map-command-form, app-rectangular-mission-form, app-polygon-survey-form",
      )
    )
      this.editorState.beginFieldEdit();
  }

  updateSurveyParams(params: RectangularSurveyParams | undefined): void {
    this.surveyParams.set(params);
    if (!params) {
      this.settingsError.set(undefined);
      return;
    }

    this.settingsError.set(
      this.editorState.updateRectangularParams(params)
        ? undefined
        : "No se puede generar la misión con estos ajustes.",
    );
  }

  updatePolygonSettings(settings: SurveySettings | undefined): void {
    this.polygonSettings.set(settings);
    if (!settings) {
      this.settingsError.set(undefined);
      return;
    }

    this.settingsError.set(
      this.editorState.updatePolygonSettings(settings)
        ? undefined
        : "No se puede generar la misión con estos ajustes.",
    );
  }

  validateMission(): void {
    if (!this.validateItemForm()) return;
    if (!this.validateMissionSettings()) return;

    if (this.editorState.isCurrentMissionValid()) {
      this.toast.show(
        "La misión es válida.",
        MISSION_VALIDATION_TOAST_DURATION_MS,
        "success",
      );
      return;
    }

    this.toast.show(
      "La misión no es válida.",
      MISSION_VALIDATION_TOAST_DURATION_MS,
      "error",
    );
  }

  updateItemParams(seq: number, params: Partial<MissionCommandParams>): void {
    const applied = this.editorState.updateItemParams(seq, params);
    this.itemFormError.set(
      applied
        ? undefined
        : "La combinación de parámetros no es válida para este comando.",
    );
  }

  selectCommand(commandID: MissionCommandID): void {
    const placement = this.commandPlacement[commandID];
    if (
      !placement ||
      placement === "fixed" ||
      commandID === MissionCommandID.LAND
    )
      return;
    this.selectedCommand.set(commandID);
    this.deletingItems.set(false);
    this.itemFormVisible.set(false);
    if (placement === "list") this.addSelectedItem();
  }

  onMapPositionSelected(position: Coordinate): void {
    const creation = this.blankCreation();
    if (creation?.phase === "takeoff") {
      this.blankCreation.set({ ...creation, position });
      return;
    }
    if (this.placingMapItem()) this.addSelectedItem(position);
  }

  createBlankMission(): void {
    const creation = this.blankCreation();
    if (creation?.phase !== "takeoff" || !creation.position) return;

    this.blankTakeoffAltitude.markAsTouched();
    const altitude = this.blankTakeoffAltitude.value;
    if (
      this.blankTakeoffAltitude.invalid ||
      altitude === undefined ||
      !Number.isFinite(altitude)
    )
      return;
    if (
      !this.editorState.startBlankMission(
        creation.name,
        creation.position,
        altitude,
      )
    )
      return;

    this.blankCreation.set(undefined);
    this.blankTakeoffAltitude.reset();
    this.selectedCommand.set(MissionCommandID.WAYPOINT);
    this.elementsMinimized.set(false);
  }

  beginBlankMission(): void {
    this.editorState.clearSession();
    this.blankMissionName.reset();
    this.blankCreation.set({ phase: "name" });
  }

  confirmBlankName(event: Event): void {
    event.preventDefault();
    this.blankMissionName.markAsTouched();
    if (this.blankMissionName.invalid) return;
    const name = this.blankMissionName.value.trim();
    this.blankCreation.set({ phase: "takeoff", name });
    this.mapService.clearPath();
  }

  onPolygonVertexDragging(event: PolygonVertexMovement): void {
    const params = this.editorState.params();
    if (params?.type === "rectangular") {
      this.previewRectangleVertex(params, event);
      return;
    }
    if (params?.type !== "polygon") return;

    const vertices = movePolygonVertex(
      params.vertices,
      event.index,
      event.position,
    );
    if (!vertices) return;

    this.polygonPreviewVertices.set(vertices);
    const area = polygonMissionArea(vertices, params.altitude);
    const mission = area
      ? this.missionService.createPolygonMission({ ...params, vertices })
      : undefined;
    this.polygonPreviewArea.set(area ?? []);
    this.polygonPreviewPath.set(
      mission ? this.mapService.pathForMission(mission) : [],
    );
  }

  onPolygonVertexMoved(event: PolygonVertexMovement): void {
    const params = this.editorState.params();
    if (params?.type === "rectangular") {
      this.commitRectangleVertex(params, event);
      return;
    }
    if (params?.type !== "polygon") return;

    const updated = this.editorState.updatePolygonVertex(
      event.index,
      event.position,
    );
    this.polygonPreviewVertices.set(undefined);
    this.polygonPreviewPath.set(undefined);
    this.polygonPreviewArea.set(undefined);
    const currentParams = this.editorState.params();
    this.editablePolygonVertices.set(
      currentParams?.type === "polygon"
        ? [...currentParams.vertices]
        : undefined,
    );
    if (updated) return;

    this.toast.show(
      "No se puede mover el vértice porque el polígono no genera una misión válida.",
      MISSION_VALIDATION_TOAST_DURATION_MS,
      "warning",
    );
  }

  moveMapItem(position: MissionItemPosition): void {
    this.editorState.updateItemParams(position.seq, {
      [PositionCommandParam.LATITUDE]: position.latitude,
      [PositionCommandParam.LONGITUDE]: position.longitude,
    });
  }

  toggleElements(): void {
    this.elementsMinimized.update((minimized) => !minimized);
    this.deletingItems.set(false);
  }

  toggleDeletion(): void {
    this.deletingItems.update((active) => !active);
    this.elementsMinimized.set(true);
  }

  itemClicked(seq: number): void {
    if (this.deletingItems()) this.requestDeletion(seq);
    else {
      this.editorState.selectItem(seq);
      this.itemFormError.set(undefined);
      this.itemFormVisible.set(true);
    }
  }

  mapItemClicked(seq: number): void {
    this.itemClicked(seq);
    if (this.deletingItems()) return;
    this.openItemForm(seq);
  }

  requestDeletion(seq: number): void {
    if (!this.editorState.canDeleteItem(seq)) return;
    this.pendingDeletion.set(
      this.missionItems().find((item) => item.seq === seq),
    );
  }

  confirmDeletion(): void {
    const item = this.pendingDeletion();
    if (item && this.missionItems().includes(item))
      this.editorState.deleteItem(item.seq);
    this.pendingDeletion.set(undefined);
  }

  closeItemFormOnKeyboardClick(event: MouseEvent): void {
    if (
      event.detail === 0 &&
      !(
        event.target instanceof Element &&
        event.target.closest("#mission-elements-panel")
      )
    )
      this.closeItemFormOutside(event);
  }

  closeItemFormOutside(event: Event): void {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (
      target.closest(
        "app-dialog, .maplibregl-marker, [data-mission-validation]",
      )
    )
      return;
    if (
      target.closest(
        "#mission-elements-panel, button[aria-controls='mission-elements-panel']",
      )
    ) {
      this.itemFormVisible.set(false);
      return;
    }
    if (this.placingMapItem() && target.closest("app-mission-map")) return;
    const row = target.closest("[data-item-seq]");
    if (
      row?.getAttribute("data-item-seq") ===
      String(this.editorState.selectedItem()?.seq)
    )
      return;
    this.editorState.selectItem(undefined);
  }

  escapePressed(): void {
    if (this.showExportDialog()) {
      this.showExportDialog.set(false);
      return;
    }
    this.elementsMinimized.set(true);
    this.deletingItems.set(false);
    this.pendingDeletion.set(undefined);
    this.editorState.selectItem(undefined);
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
  private previewRectangleVertex(
    params: RectangularMissionParams,
    event: PolygonVertexMovement,
  ): void {
    const geometry = rectangularAreaAfterVertexMove(
      openPolygonVertices(rectangularSurveyOutline(params)),
      event.index,
      event.position,
      params.orientation,
    );
    if (!geometry) return;

    this.polygonPreviewVertices.set(
      openPolygonVertices(rectangularSurveyOutline(geometry)),
    );
    const previewParams = { ...params, ...geometry };
    const mission = this.missionService.createRectangularMission(previewParams);
    this.polygonPreviewArea.set(
      mission ? rectangularMissionArea(previewParams) : [],
    );
    this.polygonPreviewPath.set(
      mission ? this.mapService.pathForMission(mission) : [],
    );
  }

  private commitRectangleVertex(
    params: RectangularMissionParams,
    event: PolygonVertexMovement,
  ): void {
    const geometry = rectangularAreaAfterVertexMove(
      openPolygonVertices(rectangularSurveyOutline(params)),
      event.index,
      event.position,
      params.orientation,
    );
    this.clearPolygonPreview();
    if (
      !geometry ||
      !this.editorState.updateRectangularParams({ ...params, ...geometry })
    ) {
      this.restoreEditableSurveyVertices();
      return;
    }
    this.restoreEditableSurveyVertices();
  }

  private clearPolygonPreview(): void {
    this.polygonPreviewVertices.set(undefined);
    this.polygonPreviewPath.set(undefined);
    this.polygonPreviewArea.set(undefined);
  }

  private restoreEditableSurveyVertices(): void {
    const params = this.editorState.params();
    this.editablePolygonVertices.set(
      params?.type === "polygon"
        ? [...params.vertices]
        : params?.type === "rectangular"
          ? openPolygonVertices(rectangularSurveyOutline(params))
          : undefined,
    );
  }

  private addSelectedItem(position?: Coordinate): void {
    const previous = this.editorState.mission();
    this.editorState.addItem(this.selectedCommand(), position);
    const item = this.editorState.selectedItem();
    if (this.editorState.mission() !== previous && item)
      this.openItemForm(item.seq);
  }

  private openItemForm(seq: number): void {
    this.itemFormVisible.set(true);
    this.itemsMinimized.set(false);
    afterNextRender(
      () => {
        if (this.editorState.selectedItem()?.seq !== seq) return;
        const row = this.element.nativeElement.querySelector<HTMLElement>(
          `[data-item-seq="${seq}"]`,
        );
        row?.scrollIntoView?.({ block: "nearest" });
        const control =
          row?.querySelector<HTMLElement>(
            "app-map-command-form input, app-map-command-form select",
          ) ?? row?.querySelector<HTMLElement>("button[aria-pressed]");
        control?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  private validateItemForm(): boolean {
    const itemForm = this.itemForm();
    if (!itemForm?.form.invalid && !this.itemFormError()) return true;

    itemForm?.form.markAllAsTouched();
    this.toast.show(
      "Hay parámetros pendientes de corregir en el item.",
      MISSION_VALIDATION_TOAST_DURATION_MS,
      "warning",
    );
    return false;
  }

  private validateMissionSettings(): boolean {
    const surveyForm = this.surveyForm() ?? this.polygonForm();
    const missingSurveyParams =
      (this.selectedTemplate() === "rectangular" && !this.surveyParams()) ||
      (this.selectedTemplate() === "polygon" && !this.polygonSettings());
    const hasInvalidSettings =
      this.missionName.invalid ||
      !!surveyForm?.form.invalid ||
      !!this.settingsError() ||
      missingSurveyParams;
    if (!hasInvalidSettings) return true;

    this.missionName.markAsTouched();
    surveyForm?.form.markAllAsTouched();
    this.toast.show(
      "Hay parámetros pendientes de corregir en los ajustes de misión.",
      MISSION_VALIDATION_TOAST_DURATION_MS,
      "warning",
    );
    return false;
  }
}
