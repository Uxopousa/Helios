import { Component, input, output } from "@angular/core";

import { Step } from "../../../models/step";

import { StepperButton } from "app/models/stepper-button";

@Component({
  selector: "app-stepper",
  imports: [],
  templateUrl: "./stepper.html",
  styleUrl: "./stepper.scss",
})
export class Stepper {
  readonly steps = input.required<readonly Step[]>();
  readonly currentStep = input.required<number>();
  readonly buttons = input.required<readonly StepperButton[]>();
  readonly buttonClicked = output<string>();
  readonly ariaLabel = input<string>();
}
