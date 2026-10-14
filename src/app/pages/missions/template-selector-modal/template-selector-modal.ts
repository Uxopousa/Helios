import { Component, output } from "@angular/core";

@Component({
  selector: "app-template-selector-modal",
  imports: [],
  templateUrl: "./template-selector-modal.html",
  styleUrl: "./template-selector-modal.scss",
})
export class TemplateSelectorModal {
  closed = output<void>();
  templateSelected = output<string>();

  selectTemplate(template: string): void {
    this.templateSelected.emit(template);
  }

  closeModal(): void {
    this.closed.emit();
  }
}
