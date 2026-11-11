import {
  Component,
  input,
  OnChanges,
  output,
  SimpleChanges,
  signal,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  FormControl,
  FormRecord,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from "@angular/forms";

import { hasValidFlags } from "../../../core/validation/code-validation";
import {
  MissionCommandParams,
  MissionItemForm,
  MissionItemFormField,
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
  readonly error = input<string>();
  readonly idPrefix = input.required<string>();
  readonly paramsChanged = output<Partial<MissionCommandParams>>();
  readonly form = new FormRecord<FormControl<number | null | undefined>>({});

  readonly customParameters = signal<ReadonlySet<keyof MissionCommandParams>>(
    new Set(),
  );
  readonly enabledParameters = signal<ReadonlySet<keyof MissionCommandParams>>(
    new Set(),
  );

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.form.valid) return;
      this.paramsChanged.emit(this.readParams());
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes["definition"]) return;
    const fields = this.definition().fields;
    this.customParameters.set(
      new Set(
        fields
          .filter(
            (field) =>
              field.specialOptions &&
              !field.specialOptions.some(
                (option) => option.value === field.value,
              ),
          )
          .map((field) => field.parameter),
      ),
    );
    this.enabledParameters.set(
      new Set(
        fields
          .filter((field) => field.enableLabel && field.value > 0)
          .map((field) => field.parameter),
      ),
    );
    const structureChanged =
      Object.keys(this.form.controls).length !== fields.length ||
      fields.some((field) => !this.form.contains(field.parameter));
    for (const parameter of Object.keys(this.form.controls)) {
      if (!fields.some((field) => field.parameter === parameter))
        this.form.removeControl(parameter, { emitEvent: false });
    }
    for (const field of fields) {
      const validators: ValidatorFn[] = [finiteNumber];
      if (field.specialOptions)
        validators.push((control) =>
          this.customParameters().has(field.parameter) &&
          field.specialOptions!.some((option) => option.value === control.value)
            ? { specialValue: true }
            : Validators.nullValidator(control),
        );
      if (field.enableLabel)
        validators.push((control) =>
          !this.enabledParameters().has(field.parameter) || control.value > 0
            ? Validators.nullValidator(control)
            : { positive: true },
        );
      if (!field.allowUnset)
        validators.push((control) => Validators.required(control));
      if (field.min !== undefined) {
        const min = Validators.min(field.min);
        validators.push((control) =>
          !this.customParameters().has(field.parameter) &&
          field.specialOptions?.some((option) => option.value === control.value)
            ? Validators.nullValidator(control)
            : min(control),
        );
      }
      if (field.max !== undefined) validators.push(Validators.max(field.max));
      if (field.integer)
        validators.push((control) =>
          Validators.required(control) || Number.isInteger(control.value)
            ? Validators.nullValidator(control)
            : { integer: true },
        );
      if (field.options)
        validators.push((control) => {
          if (Validators.required(control))
            return Validators.nullValidator(control);
          const value = control.value as number;
          if (field.control === "flags") {
            const mask = field.options!.reduce(
              (mask, option) => mask | option.value,
              0,
            );
            return hasValidFlags(value, mask)
              ? Validators.nullValidator(control)
              : { options: true };
          }
          return field.options!.some((option) => option.value === value)
            ? Validators.nullValidator(control)
            : { options: true };
        });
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
    this.form.updateValueAndValidity({ emitEvent: false });
    if (structureChanged) {
      this.form.markAsPristine();
      this.form.markAsUntouched();
    }
  }
  flagSelected(parameter: keyof MissionCommandParams, flag: number): boolean {
    return ((this.form.controls[parameter].value ?? 0) & flag) !== 0;
  }

  setFieldMode(field: MissionItemFormField, mode: string): void {
    const parameters = new Set(this.customParameters());
    if (mode === "custom") parameters.add(field.parameter);
    else parameters.delete(field.parameter);
    this.customParameters.set(parameters);
    const control = this.form.controls[field.parameter];
    control.markAsDirty();
    control.setValue(mode === "custom" ? undefined : Number(mode));
  }

  setFieldEnabled(field: MissionItemFormField, enabled: boolean): void {
    const parameters = new Set(this.enabledParameters());
    if (enabled) parameters.add(field.parameter);
    else parameters.delete(field.parameter);
    this.enabledParameters.set(parameters);
    const control = this.form.controls[field.parameter];
    control.markAsDirty();
    control.setValue(enabled ? undefined : 0);
  }

  flagChoiceValue(field: MissionItemFormField): number {
    const mask = field.flagChoice!.options.reduce(
      (mask, option) => mask | option.value,
      0,
    );
    return (this.form.controls[field.parameter].value ?? 0) & mask;
  }

  setFlagChoice(field: MissionItemFormField, value: number): void {
    const control = this.form.controls[field.parameter];
    const mask = field.flagChoice!.options.reduce(
      (mask, option) => mask | option.value,
      0,
    );
    control.markAsDirty();
    control.setValue(((control.value ?? 0) & ~mask) | value);
  }

  toggleFlag(
    parameter: keyof MissionCommandParams,
    flag: number,
    checked: boolean,
  ): void {
    const control = this.form.controls[parameter];
    const value = control.value ?? 0;
    control.markAsDirty();
    control.setValue(checked ? value | flag : value & ~flag);
  }

  hasInvalidFields(): boolean {
    return Object.values(this.form.controls).some((control) => control.invalid);
  }

  private readParams(): Partial<MissionCommandParams> {
    const params: Partial<MissionCommandParams> = {};
    for (const field of this.definition().fields) {
      const value = this.form.controls[field.parameter]?.value;
      params[field.parameter] = typeof value === "number" ? value : NaN;
    }
    return params;
  }
}
