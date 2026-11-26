import {
  input,
  output,
  signal,
  viewChild,
  Component,
  OnChanges,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormGroup } from "@angular/forms";

import type {
  SurveySettings,
  SurveySweepSettings,
} from "../../../../services/mission-service/mission-models";

import {
  createSurveySettingsControls,
  readSurveySweepSettings,
} from "./survey-settings-controls";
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
  readonly settingsChanged = output<SurveySettings | undefined>();
  readonly sweepSettingsChanged = output<SurveySweepSettings | undefined>();

  readonly form = new FormGroup(createSurveySettingsControls());
  protected readonly showErrors = signal(false);
  private readonly settingsFields = viewChild(SurveySettingsFields);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.settingsChanged.emit(this.readValidSettings());
      this.sweepSettingsChanged.emit(
        readSurveySweepSettings(this.form.controls),
      );
    });
  }

  revealErrorsAndGetFirstInvalidInput(): HTMLInputElement | undefined {
    this.showErrors.set(true);
    this.form.markAllAsTouched();
    return this.settingsFields()?.firstInvalidInput();
  }

  ngOnChanges(): void {
    const settings = this.initialSettings();
    if (!settings) return;

    this.form.setValue(settings, { emitEvent: false });
  }

  private readValidSettings(): SurveySettings | undefined {
    if (!this.form.valid) return undefined;

    const values = this.form.getRawValue();
    if (!hasFiniteSettings(values)) return undefined;
    return values;
  }
}
