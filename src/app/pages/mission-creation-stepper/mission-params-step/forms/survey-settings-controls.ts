import { FormControl, Validators, type ValidatorFn } from "@angular/forms";

import { isPositive } from "../../../../core/validation/code-validation";
import type {
  SurveySettings,
  SurveySweepSettings,
} from "../../../../services/mission-service/mission-models";

export const MIN_NUMERIC_INPUT_VALUE = 0;
export const MAX_FINITE_VALUE = Number.MAX_VALUE;
export const MIN_ORIENTATION_DEGREES = 0;
export const MAX_ORIENTATION_DEGREES = 360;

type SurveySettingControl = FormControl<number | undefined>;
export type SurveySettingsControls = {
  [Key in keyof SurveySettings]: SurveySettingControl;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function readSurveySweepSettings(
  controls: SurveySettingsControls,
): SurveySweepSettings | undefined {
  const orientation = controls.orientation.value;
  const spacing = controls.spacing.value;
  if (
    controls.orientation.invalid ||
    controls.spacing.invalid ||
    !isFiniteNumber(orientation) ||
    !isFiniteNumber(spacing)
  )
    return undefined;

  return { orientation, spacing };
}

const positiveNumber: ValidatorFn = (control) => {
  const value: unknown = control.value;
  return typeof value === "number" && isPositive(value)
    ? Validators.nullValidator(control)
    : { positive: true };
};

function positiveNumberControl(): SurveySettingControl {
  return new FormControl<number | undefined>(undefined, {
    nonNullable: true,
    validators: [(control) => Validators.required(control), positiveNumber],
  });
}

export function createSurveySettingsControls(): SurveySettingsControls {
  return {
    orientation: new FormControl<number | undefined>(MIN_ORIENTATION_DEGREES, {
      nonNullable: true,
      validators: [
        (control) => Validators.required(control),
        Validators.min(MIN_ORIENTATION_DEGREES),
        Validators.max(MAX_ORIENTATION_DEGREES),
      ],
    }),
    altitude: positiveNumberControl(),
    spacing: positiveNumberControl(),
    speed: positiveNumberControl(),
  };
}
