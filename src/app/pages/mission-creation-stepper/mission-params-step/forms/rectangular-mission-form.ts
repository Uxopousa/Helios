import { Component, input, output, OnChanges } from "@angular/core";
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

@Component({
  selector: "app-rectangular-mission-form",
  imports: [ReactiveFormsModule],
  template: `
    <div [formGroup]="form" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label
        class="col-span-full flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
      >
        <input
          type="checkbox"
          formControlName="takeoffAtCenter"
          class="size-4 shrink-0 accent-primary-600"
        />
        Usar el centro de la misión como punto de despegue
      </label>
      @for (field of fields; track field.name) {
        @if (!field.takeoffOnly || !form.controls.takeoffAtCenter.value) {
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
    takeoffAtCenter: new FormControl(true, { nonNullable: true }),
    takeoffLatitude: numberControl(-MAX_LATITUDE, MAX_LATITUDE),
    takeoffLongitude: numberControl(-MAX_LONGITUDE, MAX_LONGITUDE),
    width: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    length: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    latitude: numberControl(-MAX_LATITUDE, MAX_LATITUDE),
    longitude: numberControl(-MAX_LONGITUDE, MAX_LONGITUDE),
    orientation: numberControl(MIN_ORIENTATION, FULL_ROTATION),
    altitude: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    spacing: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
    speed: numberControl(MIN_POSITIVE_VALUE, MAX_FINITE_VALUE),
  });

  protected readonly fields: {
    name:
      | Exclude<keyof RectangularSurveyParams, "takeoffPosition">
      | "takeoffLatitude"
      | "takeoffLongitude";
    label: string;
    min: number;
    max: number;
    step?: number;
    takeoffOnly?: boolean;
  }[] = [
    {
      name: "takeoffLatitude",
      label: "Latitud del despegue (°)",
      min: -MAX_LATITUDE,
      max: MAX_LATITUDE,
      step: COORDINATE_INPUT_STEP,
      takeoffOnly: true,
    },
    {
      name: "takeoffLongitude",
      label: "Longitud del despegue (°)",
      min: -MAX_LONGITUDE,
      max: MAX_LONGITUDE,
      step: COORDINATE_INPUT_STEP,
      takeoffOnly: true,
    },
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
    this.syncTakeoffControls();
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.syncTakeoffControls();
      const {
        width,
        length,
        latitude,
        longitude,
        orientation,
        altitude,
        spacing,
        speed,
        takeoffAtCenter,
        takeoffLatitude,
        takeoffLongitude,
      } = this.form.getRawValue();
      const takeoffPosition =
        !takeoffAtCenter &&
        isFiniteNumber(takeoffLatitude) &&
        isFiniteNumber(takeoffLongitude)
          ? { latitude: takeoffLatitude, longitude: takeoffLongitude }
          : undefined;
      this.paramsChanged.emit(
        this.form.valid &&
          isFiniteNumber(width) &&
          isFiniteNumber(length) &&
          isFiniteNumber(latitude) &&
          isFiniteNumber(longitude) &&
          isFiniteNumber(orientation) &&
          isFiniteNumber(altitude) &&
          isFiniteNumber(spacing) &&
          isFiniteNumber(speed) &&
          (takeoffAtCenter || takeoffPosition !== undefined)
          ? {
              width,
              length,
              latitude,
              longitude,
              orientation,
              altitude,
              spacing,
              speed,
              takeoffPosition,
            }
          : undefined,
      );
    });
  }

  ngOnChanges(): void {
    const params = this.initialParams();
    if (params) {
      for (const field of this.fields) {
        if (
          field.name === "takeoffLatitude" ||
          field.name === "takeoffLongitude"
        )
          continue;
        const value = params[field.name];
        if (!Object.is(this.form.controls[field.name].value, value))
          this.form.controls[field.name].setValue(value, { emitEvent: false });
      }
      this.form.controls.takeoffAtCenter.setValue(!params.takeoffPosition, {
        emitEvent: false,
      });
      const takeoff = params.takeoffPosition ?? params;
      if (
        !Object.is(this.form.controls.takeoffLatitude.value, takeoff.latitude)
      )
        this.form.controls.takeoffLatitude.setValue(takeoff.latitude, {
          emitEvent: false,
        });
      if (
        !Object.is(this.form.controls.takeoffLongitude.value, takeoff.longitude)
      )
        this.form.controls.takeoffLongitude.setValue(takeoff.longitude, {
          emitEvent: false,
        });
      this.syncTakeoffControls();
    }
  }

  private syncTakeoffControls(): void {
    const {
      takeoffAtCenter,
      takeoffLatitude,
      takeoffLongitude,
      latitude,
      longitude,
    } = this.form.controls;
    if (takeoffAtCenter.value) {
      takeoffLatitude.setValue(latitude.value, { emitEvent: false });
      takeoffLongitude.setValue(longitude.value, { emitEvent: false });
      takeoffLatitude.disable({ emitEvent: false });
      takeoffLongitude.disable({ emitEvent: false });
    } else {
      takeoffLatitude.enable({ emitEvent: false });
      takeoffLongitude.enable({ emitEvent: false });
    }
  }
}
