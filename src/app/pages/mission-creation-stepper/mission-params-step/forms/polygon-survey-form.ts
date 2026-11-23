import {
  input,
  output,
  signal,
  viewChild,
  Component,
  ElementRef,
  OnChanges,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormGroup } from "@angular/forms";

import type { SurveySettings } from "../../../../services/mission-service/mission-models";

import { createSurveySettingsControls } from "./survey-settings-controls";
import { SurveySettingsFields } from "./survey-settings-fields";

interface PolygonSurveyFormValues {
  orientation: number | undefined;
  altitude: number | undefined;
  spacing: number | undefined;
  speed: number | undefined;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function hasFiniteSettings(
  values: PolygonSurveyFormValues,
): values is SurveySettings {
  return [
    values.orientation,
    values.altitude,
    values.spacing,
    values.speed,
  ].every(isFiniteNumber);
}

@Component({
  selector: "app-polygon-survey-form",
  imports: [SurveySettingsFields],
  templateUrl: "./polygon-survey-form.html",
})
export class PolygonSurveyForm implements OnChanges {
  readonly initialSettings = input<SurveySettings | undefined>(undefined);
  readonly hasExistingPolygon = input(false);
  readonly showPolygonError = input(false);
  readonly isDrawingPolygon = input(false);
  readonly isTakeoffSelectionActive = input(false);
  readonly hasTakeoffPosition = input(false);
  readonly settingsChanged = output<SurveySettings | undefined>();
  readonly drawingRequested = output<void>();

  readonly form = new FormGroup(createSurveySettingsControls());
  protected readonly replacementConfirmationVisible = signal(false);
  protected readonly showErrors = signal(false);
  private readonly settingsFields = viewChild(SurveySettingsFields);
  private readonly drawPolygonButton =
    viewChild<ElementRef<HTMLButtonElement>>("drawPolygonButton");

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.settingsChanged.emit(this.readValidSettings());
    });
  }

  revealErrorsAndGetFirstInvalidInput(): HTMLInputElement | undefined {
    this.showErrors.set(true);
    this.form.markAllAsTouched();
    return this.settingsFields()?.firstInvalidInput();
  }

  drawingButton(): HTMLButtonElement | undefined {
    return this.drawPolygonButton()?.nativeElement;
  }

  ngOnChanges(): void {
    const settings = this.initialSettings();
    if (!settings) return;

    this.form.setValue(settings, { emitEvent: false });
  }

  protected requestDrawing(): void {
    if (!this.hasTakeoffPosition() || this.isTakeoffSelectionActive()) return;

    if (this.hasExistingPolygon()) {
      this.replacementConfirmationVisible.set(true);
      return;
    }

    this.drawingRequested.emit();
  }

  protected confirmReplacement(): void {
    if (this.isTakeoffSelectionActive()) return;
    this.replacementConfirmationVisible.set(false);
    this.drawingRequested.emit();
  }

  protected cancelReplacement(): void {
    this.replacementConfirmationVisible.set(false);
  }

  private readValidSettings(): SurveySettings | undefined {
    if (!this.form.valid) return undefined;

    const values = this.form.getRawValue();
    if (!hasFiniteSettings(values)) return undefined;
    return values;
  }
}
