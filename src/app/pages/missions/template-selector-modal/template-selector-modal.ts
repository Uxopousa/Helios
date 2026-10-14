import { Component, output } from "@angular/core";

@Component({
  selector: "app-template-selector-modal",
  imports: [],
  templateUrl: "./template-selector-modal.html",
  styleUrl: "./template-selector-modal.scss",
})
export class TemplateSelectorModal {
  closed = output<void>();

  closeModal(): void {
    this.closed.emit();
  }
}
