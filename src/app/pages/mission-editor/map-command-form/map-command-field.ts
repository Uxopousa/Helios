import { input, output, Component } from "@angular/core";
import { FormControl, ReactiveFormsModule } from "@angular/forms";

import { MissionItemFormField } from "../../../services/mission-service/mission-commands/mission-command-form.models";

@Component({
  selector: "app-map-command-field",
  imports: [ReactiveFormsModule],
  templateUrl: "./map-command-field.html",
  host: {
    "class": "flex min-w-0 flex-col gap-1",
    "[class.col-span-full]":
      "definition().control === 'flags' || !!definition().enableLabel || !!definition().specialOptions",
  },
})
export class MapCommandField {
  readonly definition = input.required<MissionItemFormField>();
  readonly control = input.required<FormControl<number | null | undefined>>();
  readonly idPrefix = input.required<string>();
  readonly custom = input(false);
  readonly enabled = input(false);

  readonly modeChanged = output<string>();
  readonly enabledChanged = output<boolean>();
  readonly flagChoiceChanged = output<number>();
  readonly flagToggled = output<{ flag: number; checked: boolean }>();

  isInvalidControl(): boolean {
    const control = this.control();
    return control.invalid && (control.dirty || control.touched);
  }

  validationError(): string | undefined {
    const control = this.control();
    return [
      "required",
      "min",
      "max",
      "integer",
      "positive",
      "options",
      "specialValue",
    ].find((error) => control.hasError(error));
  }

  flagSelected(flag: number): boolean {
    return ((this.control().value ?? 0) & flag) !== 0;
  }

  flagChoiceValue(): number {
    const mask = this.definition().flagChoice!.options.reduce(
      (mask, option) => mask | option.value,
      0,
    );
    return (this.control().value ?? 0) & mask;
  }
}
