import { input, output, Component, OnInit } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";

@Component({
  selector: "app-circular-mission-form",
  imports: [ReactiveFormsModule],
  template: `
    <div class="flex flex-col gap-2">
      <label for="radius">Radio (metros)</label>
      <input
        id="radius"
        type="number"
        min="1"
        class="rounded-lg border px-4 py-2"
        [formControl]="radius"
      />
    </div>
  `,
})
export class CircularMissionForm implements OnInit {
  readonly initialRadius = input<number | undefined>(undefined);
  readonly radiusChanged = output<number | undefined>();

  readonly radius = new FormControl<number | undefined>(undefined, {
    nonNullable: true,
    validators: [(control) => Validators.required(control), Validators.min(1)],
  });

  constructor() {
    this.radius.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      this.radiusChanged.emit(
        this.radius.valid && value !== undefined && Number.isFinite(value)
          ? value
          : undefined,
      );
    });
  }

  ngOnInit(): void {
    this.radius.setValue(this.initialRadius(), {
      emitEvent: false,
    });
  }
}
