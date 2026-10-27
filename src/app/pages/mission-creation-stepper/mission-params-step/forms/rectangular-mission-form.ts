import { Component, input, output, OnInit } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";

@Component({
  selector: "app-rectangular-mission-form",
  imports: [ReactiveFormsModule],
  template: `
    <div [formGroup]="form" class="grid grid-cols-2 gap-4">
      <div class="flex flex-col gap-2">
        <label for="width">Ancho (metros)</label>
        <input
          id="width"
          type="number"
          min="1"
          formControlName="width"
          class="rounded-lg border px-4 py-2"
        />
      </div>

      <div class="flex flex-col gap-2">
        <label for="height">Alto (metros)</label>
        <input
          id="height"
          type="number"
          min="1"
          formControlName="height"
          class="rounded-lg border px-4 py-2"
        />
      </div>
    </div>
  `,
})
export class RectangularMissionForm implements OnInit {
  readonly initialDimensions = input<
    { width: number; height: number } | undefined
  >(undefined);

  readonly dimensionsChanged = output<
    { width: number; height: number } | undefined
  >();

  readonly form = new FormGroup({
    width: new FormControl<number | undefined>(undefined, {
      nonNullable: true,
      validators: [
        (control) => Validators.required(control),
        Validators.min(1),
      ],
    }),

    height: new FormControl<number | undefined>(undefined, {
      nonNullable: true,
      validators: [
        (control) => Validators.required(control),
        Validators.min(1),
      ],
    }),
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const { width, height } = this.form.getRawValue();

      this.dimensionsChanged.emit(
        this.form.valid &&
          width !== undefined &&
          height !== undefined &&
          Number.isFinite(width) &&
          Number.isFinite(height)
          ? { width, height }
          : undefined,
      );
    });
  }
  ngOnInit(): void {
    const dimensions = this.initialDimensions();

    if (!dimensions) return;
    this.form.setValue(
      {
        width: dimensions?.width,
        height: dimensions?.height,
      },
      { emitEvent: false },
    );
  }
}
