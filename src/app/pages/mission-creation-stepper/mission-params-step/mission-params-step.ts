import {
  ElementRef,
  input,
  isDevMode,
  output,
  signal,
  viewChild,
  Component,
  OnInit,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";

import { RECTANGULAR_MISSION_SEED } from "../../../../seed/mission-params.seed";
import type { Coordinate } from "../../../services/coordinates";
import type { RectangularAreaGeometry } from "../../../services/mission-geometry";
import {
  MissionParams,
  MissionTemplate,
  SurveySettings,
  RectangularSurveyParams,
  SurveySweepSettings,
} from "../../../services/mission-service/mission-models";

import { CircularMissionForm } from "./forms/circular-mission-form";
import { PolygonSurveyForm } from "./forms/polygon-survey-form";
import { RectangularMissionForm } from "./forms/rectangular-mission-form";

@Component({
  selector: "app-mission-params-step",
  imports: [
    ReactiveFormsModule,
    CircularMissionForm,
    PolygonSurveyForm,
    RectangularMissionForm,
  ],
  templateUrl: "./mission-params-step.html",
  styleUrl: "./mission-params-step.scss",
})
export class MissionParamsStep implements OnInit {
  readonly selectedTemplate = input.required<MissionTemplate>();
  readonly initialParams = input<MissionParams | undefined>(undefined);
  readonly initialPolygonSettings = input<SurveySettings | undefined>(
    undefined,
  );
  readonly takeoffPosition = input<Coordinate | undefined>(undefined);
  readonly isTakeoffSelectionActive = input(false);
  readonly hasPolygon = input(false);
  readonly polygonValidity = input<boolean | undefined>(undefined);
  readonly isPolygonDrawingActive = input(false);
  readonly isRectangleDrawingActive = input(false);
  readonly drawnRectangle = input<RectangularAreaGeometry>();
  readonly hasRectangle = input(false);
  readonly params = output<MissionParams | undefined>();
  readonly polygonNameChanged = output<string | undefined>();
  readonly polygonSettingsChanged = output<SurveySettings | undefined>();
  readonly rectangularSweepSettingsChanged = output<
    SurveySweepSettings | undefined
  >();
  readonly polygonSweepSettingsChanged = output<
    SurveySweepSettings | undefined
  >();
  readonly takeoffSelectionRequested = output<void>();
  readonly polygonDrawingRequested = output<void>();
  readonly rectangleDrawingRequested = output<void>();
  readonly rectangleGeometryChanged = output<
    RectangularAreaGeometry | undefined
  >();

  protected readonly isDevelopment = isDevMode();

  protected readonly name = new FormControl("", {
    nonNullable: true,
    validators: [(control) => Validators.required(control)],
  });

  protected readonly radius = signal<number | undefined>(undefined);

  protected readonly surveyParams = signal<RectangularSurveyParams | undefined>(
    undefined,
  );
  protected readonly showPolygonErrors = signal(false);

  private readonly rectangularForm = viewChild(RectangularMissionForm);
  private readonly polygonForm = viewChild(PolygonSurveyForm);
  private readonly missionNameInput =
    viewChild<ElementRef<HTMLInputElement>>("missionNameInput");
  private readonly takeoffButton =
    viewChild<ElementRef<HTMLButtonElement>>("takeoffButton");
  private readonly drawPolygonButton =
    viewChild<ElementRef<HTMLButtonElement>>("drawPolygonButton");
  constructor() {
    this.name.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.sendParams());
  }

  ngOnInit(): void {
    const initial = this.initialParams();

    if (!initial) return;

    this.name.setValue(initial.name, { emitEvent: false });

    switch (initial.type) {
      case "circular":
        this.radius.set(initial.radius);
        break;

      case "rectangular":
        this.surveyParams.set(initial);
        break;
    }
  }

  validateAndFocusPolygon(): boolean {
    this.showPolygonErrors.set(true);
    this.name.markAsTouched();
    const settingsInput =
      this.polygonForm()?.revealErrorsAndGetFirstInvalidInput();
    const target = this.firstInvalidPolygonControl(settingsInput);
    target?.focus();
    return target === undefined;
  }

  hasModifiedValues(): boolean {
    return (
      this.name.dirty ||
      this.rectangularForm()?.form.dirty === true ||
      this.polygonForm()?.form.dirty === true ||
      this.radius() !== undefined
    );
  }

  validateAndFocusCurrentTemplate(): boolean {
    this.showPolygonErrors.set(true);
    this.name.markAsTouched();
    if (this.name.invalid) {
      this.missionNameInput()?.nativeElement.focus();
      return false;
    }
    if (this.selectedTemplate() === "polygon")
      return this.validateAndFocusPolygon();
    if (this.selectedTemplate() === "rectangular") {
      if (this.isRectangleDrawingActive()) return false;
      if (!this.rectangularForm()?.validateAndFocus()) return false;
      if (!this.takeoffPosition()) {
        this.takeoffButton()?.nativeElement.focus();
        return false;
      }
      return true;
    }
    return true;
  }

  protected fillExample(): void {
    const rectangularForm = this.rectangularForm();
    if (!this.isDevelopment || !rectangularForm) return;

    this.name.setValue(RECTANGULAR_MISSION_SEED.name, { emitEvent: false });
    rectangularForm.form.patchValue({
      ...RECTANGULAR_MISSION_SEED,
    });
  }

  protected onRadiusChanged(radius: number | undefined): void {
    this.radius.set(radius);
    this.sendParams();
  }

  protected onSurveyParamsChanged(
    params: RectangularSurveyParams | undefined,
  ): void {
    this.surveyParams.set(params);
    this.sendParams();
  }

  protected onRectangularSweepSettingsChanged(
    settings: SurveySweepSettings | undefined,
  ): void {
    this.rectangularSweepSettingsChanged.emit(settings);
  }

  protected onPolygonSweepSettingsChanged(
    settings: SurveySweepSettings | undefined,
  ): void {
    this.polygonSweepSettingsChanged.emit(settings);
  }

  protected sendParams(): void {
    const name = this.name.value.trim();

    if (!name) {
      if (this.selectedTemplate() === "polygon") {
        this.polygonNameChanged.emit(undefined);
      }
      this.params.emit(undefined);
      return;
    }

    switch (this.selectedTemplate()) {
      case "blank":
        this.params.emit({ type: "blank", name });
        break;

      case "circular": {
        this.emitCircularParams(name);
        return;
      }

      case "rectangular": {
        this.emitRectangularParams(name);
        return;
      }

      case "polygon":
        this.polygonNameChanged.emit(name);
        this.params.emit(undefined);
        return;
    }
  }

  protected onPolygonSettingsChanged(
    settings: SurveySettings | undefined,
  ): void {
    this.polygonSettingsChanged.emit(settings);
  }

  protected onRectangleDrawingRequested(): void {
    if (this.isTakeoffSelectionActive()) return;
    this.rectangleDrawingRequested.emit();
  }

  protected onPolygonDrawingRequested(): void {
    if (this.isTakeoffSelectionActive()) return;
    this.polygonDrawingRequested.emit();
  }

  protected getInitialRadius(): number | undefined {
    const params = this.initialParams();
    if (params?.type !== "circular") return undefined;
    return params.radius;
  }

  protected getInitialSurveyParams(): RectangularSurveyParams | undefined {
    const params = this.initialParams();
    if (params?.type !== "rectangular") return undefined;
    return params;
  }

  private firstInvalidPolygonControl(
    settingsInput: HTMLInputElement | undefined,
  ): HTMLElement | undefined {
    if (this.name.invalid) return this.missionNameInput()?.nativeElement;
    if (!this.hasPolygon() || this.polygonValidity() !== true)
      return this.drawPolygonButton()?.nativeElement;
    if (!this.takeoffPosition()) return this.takeoffButton()?.nativeElement;
    return settingsInput;
  }

  private emitCircularParams(name: string): void {
    const radius = this.radius();
    if (radius === undefined || !Number.isFinite(radius) || radius <= 0) {
      this.params.emit(undefined);
      return;
    }

    this.params.emit({ type: "circular", name, radius });
  }

  private emitRectangularParams(name: string): void {
    const survey = this.surveyParams();
    if (!survey) {
      this.params.emit(undefined);
      return;
    }

    this.params.emit({ ...survey, type: "rectangular", name });
  }
}
