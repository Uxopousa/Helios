import { Component, input, OnInit, output, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";

import { MissionParams } from "../../../models/mission-params";
import { MissionTemplate } from "../../../models/mission-template";

import { CircularMissionForm } from "./forms/circular-mission-form";
import { RectangularMissionForm } from "./forms/rectangular-mission-form";

@Component({
  selector: "app-mission-params-step",
  imports: [ReactiveFormsModule, CircularMissionForm, RectangularMissionForm],
  templateUrl: "./mission-params-step.html",
  styleUrl: "./mission-params-step.scss",
})
export class MissionParamsStep implements OnInit {
  readonly selectedTemplate = input.required<MissionTemplate>();
  readonly initialParams = input<MissionParams | undefined>(undefined);
  readonly params = output<MissionParams | undefined>();

  protected readonly name = new FormControl("", {
    nonNullable: true,
    validators: [(control) => Validators.required(control)],
  });

  protected readonly radius = signal<number | undefined>(undefined);

  protected readonly dimensions = signal<
    { width: number; height: number } | undefined
  >(undefined);

  constructor() {
    this.name.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.sendParams());
  }

  ngOnInit(): void {
    const initial = this.initialParams();

    if (!initial) return;

    this.name.setValue(initial.name, { emitEvent: false });

    switch (initial.type) {
      case "circular":
        this.radius.set(initial.radius);
        break;

      case "rectangular":
        this.dimensions.set({
          width: initial.width,
          height: initial.height,
        });
        break;
    }
  }

  protected onRadiusChanged(radius: number | undefined): void {
    this.radius.set(radius);
    this.sendParams();
  }

  protected onDimensionsChanged(
    dimensions: { width: number; height: number } | undefined,
  ): void {
    this.dimensions.set(dimensions);
    this.sendParams();
  }

  protected sendParams(): void {
    const name = this.name.value.trim();

    if (!name) {
      this.params.emit(undefined);
      return;
    }

    switch (this.selectedTemplate()) {
      case "blank":
        this.params.emit({ type: "blank", name });
        break;

      case "circular": {
        const radius = this.radius();

        this.params.emit(
          radius !== undefined && Number.isFinite(radius) && radius > 0
            ? { type: "circular", name, radius }
            : undefined,
        );
        break;
      }

      case "rectangular": {
        const dimensions = this.dimensions();

        this.params.emit(
          dimensions &&
            Number.isFinite(dimensions.width) &&
            Number.isFinite(dimensions.height) &&
            dimensions.width > 0 &&
            dimensions.height > 0
            ? { type: "rectangular", name, ...dimensions }
            : undefined,
        );
        break;
      }
    }
  }

  protected getInitialRadius(): number | undefined {
    const params = this.initialParams();
    return params?.type === "circular" ? params.radius : undefined;
  }

  protected getInitialDimensions():
    | { width: number; height: number }
    | undefined {
    const params = this.initialParams();

    return params?.type === "rectangular"
      ? { width: params.width, height: params.height }
      : undefined;
  }
}
