import { Component, ElementRef, input, output, viewChild } from "@angular/core";

@Component({
  selector: "app-mission-map-toolbar",
  imports: [],
  templateUrl: "./mission-map-toolbar.html",
  styleUrl: "./mission-map-toolbar.scss",
})
export class MissionMapToolbar {
  readonly elementsExpanded = input(false);
  readonly elementsToggled = output<void>();
  readonly elementsButton =
    viewChild<ElementRef<HTMLButtonElement>>("elementsButton");
  readonly configurationExpanded = input(false);
  readonly configurationToggled = output<void>();
  readonly configurationButton = viewChild<ElementRef<HTMLButtonElement>>(
    "configurationButton",
  );
}
