import { Component, ElementRef, input, viewChild } from "@angular/core";
import { ReactiveFormsModule } from "@angular/forms";

import type { SurveySettings } from "../../../../services/mission-service/mission-models";

import {
  MAX_FINITE_VALUE,
  MAX_ORIENTATION_DEGREES,
  MIN_NUMERIC_INPUT_VALUE,
  MIN_ORIENTATION_DEGREES,
  type SurveySettingsControls,
} from "./survey-settings-controls";

type FieldError = "required" | "positive" | "min" | "max";
const FIELD_ERROR_PRIORITY: readonly FieldError[] = [
  "required",
  "positive",
  "min",
  "max",
];

interface SurveySettingsField {
  name: keyof SurveySettings;
  label: string;
  min: number;
  max: number;
  messages: Partial<Record<FieldError, string>>;
}

const FIELDS: readonly SurveySettingsField[] = [
  {
    name: "orientation",
    label: "Orientación de pasadas (°)",
    min: MIN_ORIENTATION_DEGREES,
    max: MAX_ORIENTATION_DEGREES,
    messages: {
      required: "Indica la orientación de las pasadas.",
      min: "La orientación no puede ser negativa.",
      max: "La orientación no puede superar 360°.",
    },
  },
  {
    name: "altitude",
    label: "Altitud relativa al origen (m)",
    min: MIN_NUMERIC_INPUT_VALUE,
    max: MAX_FINITE_VALUE,
    messages: {
      required: "Indica la altitud.",
      positive: "La altitud debe ser mayor que cero.",
    },
  },
  {
    name: "spacing",
    label: "Separación entre pasadas (m)",
    min: MIN_NUMERIC_INPUT_VALUE,
    max: MAX_FINITE_VALUE,
    messages: {
      required: "Indica la separación entre pasadas.",
      positive: "La separación debe ser mayor que cero.",
    },
  },
  {
    name: "speed",
    label: "Velocidad (m/s)",
    min: MIN_NUMERIC_INPUT_VALUE,
    max: MAX_FINITE_VALUE,
    messages: {
      required: "Indica la velocidad.",
      positive: "La velocidad debe ser mayor que cero.",
    },
  },
];

@Component({
  selector: "app-survey-settings-fields",
  imports: [ReactiveFormsModule],
  templateUrl: "./survey-settings-fields.html",
})
export class SurveySettingsFields {
  readonly controls = input.required<SurveySettingsControls>();
  readonly showErrors = input(false);
  protected readonly fields = FIELDS;
  private readonly settingsRoot =
    viewChild<ElementRef<HTMLElement>>("settingsRoot");

  firstInvalidInput(): HTMLInputElement | undefined {
    const invalidField = FIELDS.find(
      (field) => this.controls()[field.name].invalid,
    );
    return invalidField
      ? (this.settingsRoot()?.nativeElement.querySelector<HTMLInputElement>(
          `#survey-setting-${invalidField.name}`,
        ) ?? undefined)
      : undefined;
  }

  protected getFieldError(field: SurveySettingsField): string | undefined {
    const control = this.controls()[field.name];
    if (!this.showErrors() && !control.touched) return undefined;

    const error = FIELD_ERROR_PRIORITY.find((key) => control.hasError(key));
    return error ? field.messages[error] : undefined;
  }
}
