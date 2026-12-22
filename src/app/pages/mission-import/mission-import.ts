import { inject, output, signal, Component } from "@angular/core";

import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import { importMissionFile } from "../../services/mission-service/mission-import";

@Component({
  selector: "app-mission-import",
  template: `
    <button type="button" class="app-btn" (click)="fileInput.click()">
      Importar misión
    </button>
    <input
      #fileInput
      type="file"
      accept=".plan,.waypoints"
      class="sr-only"
      tabindex="-1"
      (change)="onFileSelected($event)"
    />
    @if (error(); as message) {
      <p role="alert" class="text-sm text-red-600 dark:text-red-400">
        {{ message }}
      </p>
    }
  `,
})
export class MissionImport {
  readonly imported = output<void>();
  readonly error = signal<string | undefined>(undefined);

  private readonly editorState = inject(MissionEditorState);

  protected async onFileSelected(event: Event): Promise<void> {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    try {
      const mission = importMissionFile(file.name, await file.text());
      if (!mission) {
        this.error.set("El archivo no contiene una misión compatible.");
        return;
      }
      if (
        !this.editorState.startEditing(mission, {
          type: "blank",
          name: mission.name,
        })
      ) {
        this.error.set(this.editorState.loadError());
        return;
      }
      this.error.set(undefined);
      this.imported.emit();
    } catch {
      this.error.set("No se pudo leer el archivo de misión.");
    }
  }
}
