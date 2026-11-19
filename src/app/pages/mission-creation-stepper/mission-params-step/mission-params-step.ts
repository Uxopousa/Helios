import {
  input,
  isDevMode,
  output,
  signal,
  viewChild,
  Component,
  OnInit,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";

import { RECTANGULAR_MISSION_SEED } from "../../../../seed/mission-params.seed";
import type { Coordinate } from "../../../services/coordinates";
import {
  MissionParams,
  MissionTemplate,
  RectangularSurveyParams,
} from "../../../services/mission-service/mission-models";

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
  readonly takeoffPosition = input<Coordinate | undefined>(undefined);
  readonly isTakeoffSelectionActive = input(false);
  readonly params = output<MissionParams | undefined>();
  readonly takeoffSelectionRequested = output<void>();

  protected readonly isDevelopment = isDevMode();

  protected readonly name = new FormControl("", {
    nonNullable: true,
    validators: [(control) => Validators.required(control)],
  });

  protected readonly radius = signal<number | undefined>(undefined);

  protected readonly surveyParams = signal<RectangularSurveyParams | undefined>(
    undefined,
  );

  private readonly rectangularForm = viewChild(RectangularMissionForm);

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
        this.surveyParams.set(initial);
        break;
    }
  }

  protected fillExample(): void {
    const rectangularForm = this.rectangularForm();
    if (!this.isDevelopment || !rectangularForm) return;

    this.name.setValue(RECTANGULAR_MISSION_SEED.name, { emitEvent: false });
    rectangularForm.form.patchValue({
      ...RECTANGULAR_MISSION_SEED,
    });
  }

  protected onRadiusChanged(radius: number | undefined): void {
    this.radius.set(radius);
    this.sendParams();
  }

  protected onSurveyParamsChanged(
    params: RectangularSurveyParams | undefined,
  ): void {
    this.surveyParams.set(params);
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
        this.emitCircularParams(name);
        return;
      }

      case "rectangular": {
        this.emitRectangularParams(name);
        return;
      }
    }
  }

  protected getInitialRadius(): number | undefined {
    const params = this.initialParams();
    if (params?.type !== "circular") return undefined;
    return params.radius;
  }

  protected getInitialSurveyParams(): RectangularSurveyParams | undefined {
    const params = this.initialParams();
    if (params?.type !== "rectangular") return undefined;
    return params;
  }

  private emitCircularParams(name: string): void {
    const radius = this.radius();
    if (radius === undefined || !Number.isFinite(radius) || radius <= 0) {
      this.params.emit(undefined);
      return;
    }

    this.params.emit({ type: "circular", name, radius });
  }

  private emitRectangularParams(name: string): void {
    const survey = this.surveyParams();
    if (!survey) {
      this.params.emit(undefined);
      return;
    }

    this.params.emit({ ...survey, type: "rectangular", name });
  }
}
