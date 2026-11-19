import { input, output, Component, OnChanges } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";

import {
  COORDINATE_INPUT_STEP,
  RectangularSurveyParams,
} from "../../../../services/mission-service/mission-models";

const MIN_POSITIVE_VALUE = Number.MIN_VALUE;
const MAX_FINITE_VALUE = Number.MAX_VALUE;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;
const MIN_ORIENTATION = 0;
const FULL_ROTATION = 360;

interface RectangularMissionField {
  name: Exclude<keyof RectangularSurveyParams, "takeoffPosition">;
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
  imports: [ReactiveFormsModule],
  template: `
    <div [formGroup]="form" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      @for (field of fields; track field.name) {
        <div class="grid min-w-0 grid-rows-[1fr_auto] gap-2">
          <label
            [for]="'survey-' + field.name"
            class="text-sm font-medium text-slate-700 dark:text-slate-300"
            >{{ field.label }}</label
          >
          <input
            [id]="'survey-' + field.name"
            type="number"
            [step]="field.step ?? 'any'"
            [formControlName]="field.name"
            [min]="field.min"
            [max]="field.max"
            class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      }
    </div>
  `,
})
export class RectangularMissionForm implements OnChanges {
  readonly initialParams = input<RectangularSurveyParams | undefined>(
    undefined,
  );
  readonly paramsChanged = output<RectangularSurveyParams | undefined>();

  readonly form = new FormGroup({
    width: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    length: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    latitude: numberControl(-MAX_LATITUDE, MAX_LATITUDE),
    longitude: numberControl(-MAX_LONGITUDE, MAX_LONGITUDE),
    orientation: numberControl(MIN_ORIENTATION, FULL_ROTATION),
    altitude: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    spacing: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    speed: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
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
    {
      name: "orientation",
      label: "Orientación (°)",
      min: MIN_ORIENTATION,
      max: FULL_ROTATION,
    },
    {
      name: "altitude",
      label: "Altitud relativa al origen (m)",
      min: 0,
      max: MAX_FINITE_VALUE,
    },
    {
      name: "spacing",
      label: "Separación entre pasadas (m)",
      min: 0,
      max: MAX_FINITE_VALUE,
    },
    {
      name: "speed",
      label: "Velocidad (m/s)",
      min: 0,
      max: MAX_FINITE_VALUE,
    },
  ];

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.paramsChanged.emit(this.readValidParams());
    });
  }

  ngOnChanges(): void {
    const params = this.initialParams();
    if (params) this.applyInitialParams(params);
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
