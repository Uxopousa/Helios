import {
  input,
  output,
  signal,
  Component,
  OnChanges,
  SimpleChanges,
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
  MissionItemForm,
  MissionItemFormField,
} from "../../../services/mission-service/mission-commands/mission-command-form.models";
import { MissionCommandParams } from "../../../services/mission-service/mission-models";

import { MapCommandField } from "./map-command-field";

const finiteNumber: ValidatorFn = (control) => {
  if (Validators.required(control)) return Validators.nullValidator(control);
  if (typeof control.value === "number" && Number.isFinite(control.value))
    return Validators.nullValidator(control);
  return { finiteNumber: true };
};

const integerNumber: ValidatorFn = (control) => {
  if (Validators.required(control)) return Validators.nullValidator(control);
  if (Number.isInteger(control.value)) return Validators.nullValidator(control);
  return { integer: true };
};

function parameterControlName(parameter: keyof MissionCommandParams): string {
  return String(parameter);
}

function hasValidOption(field: MissionItemFormField, value: number): boolean {
  const options = field.options;
  if (!options) return true;
  if (field.control !== "flags")
    return options.some((option) => option.value === value);

  const allowedMask = options.reduce((mask, option) => mask | option.value, 0);
  return hasValidFlags(value, allowedMask);
}

function createOptionsValidator(field: MissionItemFormField): ValidatorFn {
  if (!field.options) return (control) => Validators.nullValidator(control);
  return (control) => {
    if (Validators.required(control)) return Validators.nullValidator(control);
    const value = control.value as number;
    if (hasValidOption(field, value)) return Validators.nullValidator(control);
    return { options: true };
  };
}

@Component({
  selector: "app-map-command-form",
  imports: [ReactiveFormsModule, MapCommandField],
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
    this.syncParameterModes(fields);
    const structureChanged = this.hasStructureChanged(fields);
    this.removeObsoleteControls(fields);
    for (const field of fields) this.syncControl(field);
    this.form.updateValueAndValidity({ emitEvent: false });
    if (!structureChanged) return;
    this.form.markAsPristine();
    this.form.markAsUntouched();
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

  private syncParameterModes(fields: readonly MissionItemFormField[]): void {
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
  }

  private hasStructureChanged(
    fields: readonly MissionItemFormField[],
  ): boolean {
    return (
      Object.keys(this.form.controls).length !== fields.length ||
      fields.some(
        (field) => !this.form.contains(parameterControlName(field.parameter)),
      )
    );
  }

  private removeObsoleteControls(
    fields: readonly MissionItemFormField[],
  ): void {
    const activeControlNames = new Set(
      fields.map((field) => parameterControlName(field.parameter)),
    );
    for (const parameter of Object.keys(this.form.controls)) {
      if (activeControlNames.has(parameter)) continue;
      this.form.removeControl(parameter, { emitEvent: false });
    }
  }

  private syncControl(field: MissionItemFormField): void {
    const validators = this.createValidators(field);
    const value =
      field.allowUnset && Number.isNaN(field.value) ? undefined : field.value;
    const control = this.form.controls[parameterControlName(field.parameter)];
    if (!control) {
      this.form.addControl(
        parameterControlName(field.parameter),
        new FormControl<number | null | undefined>(value, validators),
        { emitEvent: false },
      );
      return;
    }
    control.setValidators(validators);
    if (!Object.is(control.value ?? undefined, value))
      control.setValue(value, { emitEvent: false });
    control.updateValueAndValidity({ emitEvent: false });
  }

  private createValidators(field: MissionItemFormField): ValidatorFn[] {
    const validators: ValidatorFn[] = [finiteNumber];
    const specialOptions = field.specialOptions;
    if (specialOptions) {
      validators.push((control) => {
        if (this.isCustomSpecialValue(field, control.value))
          return { specialValue: true };
        return Validators.nullValidator(control);
      });
    }
    if (field.enableLabel) {
      validators.push((control) => {
        if (this.hasInvalidEnabledValue(field, control.value))
          return { positive: true };
        return Validators.nullValidator(control);
      });
    }
    if (!field.allowUnset)
      validators.push((control) => Validators.required(control));
    if (field.min !== undefined)
      validators.push(this.createMinimumValidator(field, field.min));
    if (field.max !== undefined) validators.push(Validators.max(field.max));
    if (field.integer) validators.push(integerNumber);
    if (field.options) validators.push(createOptionsValidator(field));
    return validators;
  }

  private isCustomSpecialValue(
    field: MissionItemFormField,
    value: unknown,
  ): boolean {
    if (!this.customParameters().has(field.parameter)) return false;
    return (
      field.specialOptions?.some((option) => option.value === value) ?? false
    );
  }

  private hasInvalidEnabledValue(
    field: MissionItemFormField,
    value: unknown,
  ): boolean {
    if (!this.enabledParameters().has(field.parameter)) return false;
    return !(typeof value === "number" && value > 0);
  }

  private isSelectedPresetValue(
    field: MissionItemFormField,
    value: unknown,
  ): boolean {
    if (this.customParameters().has(field.parameter)) return false;
    return (
      field.specialOptions?.some((option) => option.value === value) ?? false
    );
  }

  private createMinimumValidator(
    field: MissionItemFormField,
    minimum: number,
  ): ValidatorFn {
    const min = Validators.min(minimum);
    return (control) => {
      if (this.isSelectedPresetValue(field, control.value))
        return Validators.nullValidator(control);
      return min(control);
    };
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
