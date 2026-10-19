import { Component, input, output } from "@angular/core";

import { Step } from "../../../models/stepper";

@Component({
  selector: "app-stepper",
  imports: [],
  templateUrl: "./stepper.html",
  styleUrl: "./stepper.scss",
})
export class Stepper {
  steps = input.required<Step[]>();
  currentStep = input<number>(1);
  stepSelected = output<number>();

  selectStep(stepNumber: number): void {
    if (stepNumber < this.currentStep()) {
      this.stepSelected.emit(stepNumber);
    }
  }
}
