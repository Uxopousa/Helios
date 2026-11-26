import {
  input,
  output,
  signal,
  viewChild,
  Component,
  OnChanges,
  SimpleChanges,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";

import type { RectangularAreaGeometry } from "../../../../services/mission-geometry";
import {
  COORDINATE_INPUT_STEP,
  RectangularSurveyParams,
  SurveySweepSettings,
} from "../../../../services/mission-service/mission-models";

import {
  createSurveySettingsControls,
  readSurveySweepSettings,
} from "./survey-settings-controls";
import { SurveySettingsFields } from "./survey-settings-fields";

const MIN_POSITIVE_VALUE = Number.MIN_VALUE;
const MAX_FINITE_VALUE = Number.MAX_VALUE;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

interface RectangularMissionField {
  name: "width" | "length" | "latitude" | "longitude";
  label: string;
  min: number;
  max: number;
  step?: number;
}

type SurveyNumberValues = {
  width: number | undefined;
  length: number | undefined;
  latitude: number | undefined;
  longitude: number | undefined;
  orientation: number | undefined;
  altitude: number | undefined;
  spacing: number | undefined;
  speed: number | undefined;
};

type FiniteSurveyNumberValues = {
  [Key in keyof SurveyNumberValues]: number;
};

function numberControl(
  min: number,
  max: number,
): FormControl<number | undefined> {
  return new FormControl<number | undefined>(undefined, {
    nonNullable: true,
    validators: [
      (control) => Validators.required(control),
      Validators.min(min),
      Validators.max(max),
    ],
  });
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function hasFiniteSurveyValues(
  values: SurveyNumberValues,
): values is FiniteSurveyNumberValues {
  return [
    values.width,
    values.length,
    values.latitude,
    values.longitude,
    values.orientation,
    values.altitude,
    values.spacing,
    values.speed,
  ].every(isFiniteNumber);
}

@Component({
  selector: "app-rectangular-mission-form",
  imports: [ReactiveFormsModule, SurveySettingsFields],
  templateUrl: "./rectangular-mission-form.html",
})
export class RectangularMissionForm implements OnChanges {
  readonly initialParams = input<RectangularSurveyParams | undefined>(
    undefined,
  );
  readonly paramsChanged = output<RectangularSurveyParams | undefined>();
  readonly sweepSettingsChanged = output<SurveySweepSettings | undefined>();
  readonly geometryChanged = output<RectangularAreaGeometry | undefined>();
  readonly drawnArea = input<RectangularAreaGeometry>();

  readonly form = new FormGroup({
    width: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    length: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    latitude: numberControl(-MAX_LATITUDE, MAX_LATITUDE),
    longitude: numberControl(-MAX_LONGITUDE, MAX_LONGITUDE),
    ...createSurveySettingsControls(),
  });

  protected readonly fields: readonly RectangularMissionField[] = [
    {
      name: "width",
      label: "Ancho (m)",
      min: 0,
      max: MAX_FINITE_VALUE,
    },
    {
      name: "length",
      label: "Largo (m)",
      min: 0,
      max: MAX_FINITE_VALUE,
    },
    {
      name: "latitude",
      label: "Latitud del centro (°)",
      min: -MAX_LATITUDE,
      max: MAX_LATITUDE,
      step: COORDINATE_INPUT_STEP,
    },
    {
      name: "longitude",
      label: "Longitud del centro (°)",
      min: -MAX_LONGITUDE,
      max: MAX_LONGITUDE,
      step: COORDINATE_INPUT_STEP,
    },
  ];

  protected readonly settingsControls = {
    orientation: this.form.controls.orientation,
    altitude: this.form.controls.altitude,
    spacing: this.form.controls.spacing,
    speed: this.form.controls.speed,
  };
  protected readonly showErrors = signal(false);
  private readonly settingsFields = viewChild(SurveySettingsFields);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.geometryChanged.emit(this.readValidGeometry());
      this.sweepSettingsChanged.emit(
        readSurveySweepSettings(this.form.controls),
      );
      this.paramsChanged.emit(this.readValidParams());
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const params = this.initialParams();
    if (changes["initialParams"] && params) this.applyInitialParams(params);
    const drawnArea = this.drawnArea();
    if (changes["drawnArea"] && drawnArea) this.form.patchValue(drawnArea);
  }

  validateAndFocus(): boolean {
    this.showErrors.set(true);
    this.form.markAllAsTouched();
    const firstInvalid = ["width", "length", "latitude", "longitude"].find(
      (field) =>
        this.form.controls[
          field as "width" | "length" | "latitude" | "longitude"
        ].invalid,
    );
    if (firstInvalid) {
      document.getElementById(`survey-${firstInvalid}`)?.focus();
      return false;
    }
    const settingsInput = this.settingsFields()?.firstInvalidInput();
    settingsInput?.focus();
    return settingsInput === undefined;
  }

  protected getFieldError(field: RectangularMissionField): string | undefined {
    const control = this.form.controls[field.name];
    if (!this.showErrors() && !control.touched) return undefined;
    if (control.hasError("required"))
      return `Indica ${field.label.toLowerCase()}.`;
    if (control.hasError("min"))
      return `${field.label} debe ser mayor que cero.`;
    if (control.hasError("max"))
      return `${field.label} supera el máximo permitido.`;
    return undefined;
  }

  private readValidGeometry(): RectangularAreaGeometry | undefined {
    const { width, length, latitude, longitude, orientation } =
      this.form.getRawValue();
    const controls = this.form.controls;
    if (
      controls.width.invalid ||
      controls.length.invalid ||
      controls.latitude.invalid ||
      controls.longitude.invalid ||
      controls.orientation.invalid ||
      !isFiniteNumber(width) ||
      !isFiniteNumber(length) ||
      !isFiniteNumber(latitude) ||
      !isFiniteNumber(longitude) ||
      !isFiniteNumber(orientation)
    )
      return undefined;
    return { width, length, latitude, longitude, orientation };
  }

  private readValidParams(): RectangularSurveyParams | undefined {
    if (!this.form.valid) return undefined;

    const values = this.form.getRawValue();
    if (!hasFiniteSurveyValues(values)) return undefined;

    const {
      width,
      length,
      latitude,
      longitude,
      orientation,
      altitude,
      spacing,
      speed,
    } = values;

    return {
      width,
      length,
      latitude,
      longitude,
      orientation,
      altitude,
      spacing,
      speed,
    };
  }

  private applyInitialParams(params: RectangularSurveyParams): void {
    const controls = this.form.controls;
    const setNumberValue = (
      control: FormControl<number | undefined>,
      value: number,
    ): void => {
      if (!Object.is(control.value, value))
        control.setValue(value, { emitEvent: false });
    };

    setNumberValue(controls.width, params.width);
    setNumberValue(controls.length, params.length);
    setNumberValue(controls.latitude, params.latitude);
    setNumberValue(controls.longitude, params.longitude);
    setNumberValue(controls.orientation, params.orientation);
    setNumberValue(controls.altitude, params.altitude);
    setNumberValue(controls.spacing, params.spacing);
    setNumberValue(controls.speed, params.speed);
  }
}
