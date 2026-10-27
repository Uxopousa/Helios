import { Component, input, output } from "@angular/core";

import { Step } from "../../../models/step";

import { StepperButton } from "app/models/stepper-button";

@Component({
  selector: "app-stepper",
  imports: [],
  templateUrl: "./stepper.html",
  styleUrl: "./stepper.scss",
})
export class Stepper<TId extends string = string> {
  readonly steps = input.required<readonly Step[]>();
  readonly currentStep = input.required<number>();
  readonly buttons = input.required<readonly StepperButton<TId>[]>();
  readonly buttonClicked = output<TId>();
  readonly ariaLabel = input<string>();
}
