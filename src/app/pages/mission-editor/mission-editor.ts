import { CdkTrapFocus } from "@angular/cdk/a11y";
import { CdkDrag, CdkDragHandle, CdkDropList } from "@angular/cdk/drag-drop";
import {
  afterNextRender,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";

import { Dialog, DialogSize } from "../../core/components/dialog/dialog";
import { ToastService } from "../../core/components/toast/toast.service";
import { hasText } from "../../core/validation/code-validation";
import { MapService } from "../../services/map-service/map-service";
import { MISSION_COMMAND_PLACEMENT } from "../../services/mission-editor-state/mission-command-placement";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import {
  MissionCommandID,
  ChangeSpeedCommandParam,
  SPEED_CHANGE_VALUE,
  MissionItem,
  MissionCommandParams,
  RectangularSurveyParams,
} from "../../services/mission-service/mission-models";
import { MissionService } from "../../services/mission-service/mission-service";
import { MissionCreationStepper } from "../mission-creation-stepper/mission-creation-stepper";
import { MissionStep } from "../mission-creation-stepper/mission-creation-stepper.models";
import { RectangularMissionForm } from "../mission-creation-stepper/mission-params-step/forms/rectangular-mission-form";
import { MissionMap } from "../mission-map/mission-map";
import { Coordinate } from "../mission-map/mission-map.models";
import { MissionTable } from "../mission-table/mission-table";

import { FloatingPanel } from "./floating-panel/floating-panel";
import { MapCommandForm } from "./map-command-form/map-command-form";
import { MissionMapToolbar } from "./mission-map-toolbar/mission-map-toolbar";

const MISSION_VALIDATION_TOAST_DURATION_MS = 6000;

@Component({
  selector: "app-mission-editor",
  standalone: true,
  imports: [
    CdkTrapFocus,
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    FloatingPanel,
    MapCommandForm,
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
  readonly selectedItemForm = computed(() => {
    const item = this.editorState.selectedItem();
    const form = item
      ? this.missionService.buildMissionItem(item)?.getFormValues()
      : undefined;
    return form;
  });
  readonly deletingItems = signal(false);
  readonly pendingDeletion = signal<MissionItem | undefined>(undefined);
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
    validators: [
      (control) =>
        typeof control.value === "string" && hasText(control.value)
          ? Validators.nullValidator(control)
          : { required: true },
    ],
  });
  readonly surveyParams = signal<RectangularSurveyParams | undefined>(
    undefined,
  );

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
    {
      equal: (previous, next) =>
        previous === next ||
        (!!previous &&
          !!next &&
          (Object.keys(previous) as (keyof RectangularSurveyParams)[]).every(
            (key) =>
              key === "takeoffPosition"
                ? previous.takeoffPosition?.latitude ===
                    next.takeoffPosition?.latitude &&
                  previous.takeoffPosition?.longitude ===
                    next.takeoffPosition?.longitude
                : previous[key] === next[key],
          )),
    },
  );

  private readonly currentMissionName = computed(
    () => this.editorState.mission()?.name ?? "",
  );

  constructor() {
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
        "#mission-name, app-map-command-form, app-rectangular-mission-form",
      )
    )
      this.editorState.beginFieldEdit();
  }

  updateSurveyParams(params: RectangularSurveyParams | undefined): void {
    this.surveyParams.set(params);
    const applied = params && this.editorState.updateRectangularParams(params);
    this.settingsError.set(
      params && !applied
        ? "No se puede generar la misión con estos ajustes."
        : undefined,
    );
  }

  validateMission(): void {
    const itemForm = this.itemForm();
    if (itemForm?.form.invalid || this.itemFormError()) {
      itemForm?.form.markAllAsTouched();
      this.toast.show(
        "Hay parámetros pendientes de corregir en el item.",
        MISSION_VALIDATION_TOAST_DURATION_MS,
        "warning",
      );
      return;
    }
    if (
      this.missionName.invalid ||
      this.surveyForm()?.form.invalid ||
      this.settingsError() ||
      (this.selectedTemplate() === "rectangular" && !this.surveyParams())
    ) {
      this.missionName.markAsTouched();
      this.surveyForm()?.form.markAllAsTouched();
      this.toast.show(
        "Hay parámetros pendientes de corregir en los ajustes de misión.",
        MISSION_VALIDATION_TOAST_DURATION_MS,
        "warning",
      );
      return;
    }
    const valid = this.editorState.isCurrentMissionValid();
    this.toast.show(
      valid ? "La misión es válida." : "La misión no es válida.",
      MISSION_VALIDATION_TOAST_DURATION_MS,
      valid ? "success" : "error",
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

  addMapItem(position: Coordinate): void {
    if (this.placingMapItem()) this.addSelectedItem(position);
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
    this.elementsMinimized.set(true);
    this.deletingItems.set(false);
    this.pendingDeletion.set(undefined);
    this.editorState.selectItem(undefined);
  }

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
        if (
          item.params[ChangeSpeedCommandParam.SPEED] ===
          SPEED_CHANGE_VALUE.KEEP_CURRENT
        )
          return "Mantener velocidad actual";
        if (
          item.params[ChangeSpeedCommandParam.SPEED] ===
          SPEED_CHANGE_VALUE.VEHICLE_DEFAULT
        )
          return "Velocidad predeterminada";
        return `Velocidad: ${item.params[ChangeSpeedCommandParam.SPEED]} m/s`;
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
}
