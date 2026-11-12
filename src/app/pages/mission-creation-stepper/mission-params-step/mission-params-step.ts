import {
  Component,
  input,
  isDevMode,
  OnInit,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";

import { RECTANGULAR_MISSION_SEED } from "../../../../seed/mission-params.seed";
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
  readonly params = output<MissionParams | undefined>();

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
      takeoffAtCenter: true,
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
        const radius = this.radius();

        this.params.emit(
          radius !== undefined && Number.isFinite(radius) && radius > 0
            ? { type: "circular", name, radius }
            : undefined,
        );
        break;
      }

      case "rectangular": {
        const survey = this.surveyParams();
        this.params.emit(
          survey ? { ...survey, type: "rectangular", name } : undefined,
        );
        break;
      }
    }
  }

  protected getInitialRadius(): number | undefined {
    const params = this.initialParams();
    return params?.type === "circular" ? params.radius : undefined;
  }

  protected getInitialSurveyParams(): RectangularSurveyParams | undefined {
    const params = this.initialParams();
    return params?.type === "rectangular" ? params : undefined;
  }
}
