import { input, output, viewChild, Component, ElementRef } from "@angular/core";

@Component({
  selector: "app-mission-map-toolbar",
  imports: [],
  templateUrl: "./mission-map-toolbar.html",
  styleUrl: "./mission-map-toolbar.scss",
})
export class MissionMapToolbar {
  readonly validationRequested = output<void>();
  readonly canUndo = input(false);
  readonly undoRequested = output<void>();
  readonly deletionActive = input(false);
  readonly deletionToggled = output<void>();
  readonly itemsExpanded = input(false);
  readonly itemsToggled = output<void>();
  readonly itemsButton =
    viewChild<ElementRef<HTMLButtonElement>>("itemsButton");
  readonly elementsExpanded = input(false);
  readonly elementsToggled = output<void>();
  readonly elementsButton =
    viewChild<ElementRef<HTMLButtonElement>>("elementsButton");
  readonly configurationExpanded = input(false);
  readonly configurationToggled = output<void>();
  readonly configurationButton = viewChild<ElementRef<HTMLButtonElement>>(
    "configurationButton",
  );
  readonly exportRequested = output<void>();
}
