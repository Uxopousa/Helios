import { Component, input } from "@angular/core";

@Component({
  selector: "helios-stat-card",
  standalone: true,
  templateUrl: "./stat-card.component.html",
})
export class StatCardComponent {
  readonly title = input("");
  readonly value = input<number | string | undefined>();
  readonly description = input("");
}
