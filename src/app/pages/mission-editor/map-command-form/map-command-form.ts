import { Component, input, OnChanges, output } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  FormControl,
  FormRecord,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from "@angular/forms";

import {
  MissionCommandParams,
  MissionItemForm,
} from "../../../services/mission-service/mission-models";

const finiteNumber: ValidatorFn = (control) =>
  Validators.required(control) ||
  (typeof control.value === "number" && Number.isFinite(control.value))
    ? Validators.nullValidator(control)
    : { finiteNumber: true };

@Component({
  selector: "app-map-command-form",
  imports: [ReactiveFormsModule],
  templateUrl: "./map-command-form.html",
  host: { class: "block min-w-0" },
})
export class MapCommandForm implements OnChanges {
  readonly definition = input.required<MissionItemForm>();
  readonly idPrefix = input.required<string>();
  readonly paramsChanged = output<Partial<MissionCommandParams>>();
  readonly form = new FormRecord<FormControl<number | null | undefined>>({});

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.form.valid) return;
      const params: Partial<MissionCommandParams> = {};
      for (const field of this.definition().fields) {
        const value = this.form.controls[field.parameter].value;
        params[field.parameter] = typeof value === "number" ? value : NaN;
      }
      this.paramsChanged.emit(params);
    });
  }

  ngOnChanges(): void {
    const fields = this.definition().fields;
    const structureChanged =
      Object.keys(this.form.controls).length !== fields.length ||
      fields.some((field) => !this.form.contains(field.parameter));
    for (const parameter of Object.keys(this.form.controls)) {
      if (!fields.some((field) => field.parameter === parameter))
        this.form.removeControl(parameter, { emitEvent: false });
    }
    for (const field of fields) {
      const validators: ValidatorFn[] = [finiteNumber];
      if (!field.allowUnset)
        validators.push((control) => Validators.required(control));
      if (field.min !== undefined) validators.push(Validators.min(field.min));
      if (field.max !== undefined) validators.push(Validators.max(field.max));
      const value =
        field.allowUnset && Number.isNaN(field.value) ? undefined : field.value;
      const control = this.form.controls[field.parameter];
      if (control) {
        control.setValidators(validators);
        if (!Object.is(control.value ?? undefined, value))
          control.setValue(value, { emitEvent: false });
        control.updateValueAndValidity({ emitEvent: false });
      } else {
        this.form.addControl(
          field.parameter,
          new FormControl<number | null | undefined>(value, validators),
          { emitEvent: false },
        );
      }
    }
    if (structureChanged) {
      this.form.markAsPristine();
      this.form.markAsUntouched();
    }
  }
}
