import { FormControl, Validators, type ValidatorFn } from "@angular/forms";

import { isPositive } from "../../../../core/validation/code-validation";
import type { SurveySettings } from "../../../../services/mission-service/mission-models";

export const MIN_NUMERIC_INPUT_VALUE = 0;
export const MAX_FINITE_VALUE = Number.MAX_VALUE;
export const MIN_ORIENTATION_DEGREES = 0;
export const MAX_ORIENTATION_DEGREES = 360;

type SurveySettingControl = FormControl<number | undefined>;
export type SurveySettingsControls = {
  [Key in keyof SurveySettings]: SurveySettingControl;
};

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
