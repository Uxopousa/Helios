import { computed, inject, Component } from "@angular/core";
import { Router } from "@angular/router";

import { TableComponent } from "../../core/components/table/table.component";
import { TableDefinition } from "../../core/components/table/table.models";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import type { MissionTemplate } from "../../services/mission-service/mission-models";

import { MissionRow } from "./mission-table.models";

const TEMPLATE_LABELS: Record<MissionTemplate, string> = {
  blank: "Libre",
  rectangular: "Survey rectangular",
  polygon: "Survey poligonal",
  circular: "Survey circular",
};

@Component({
  selector: "app-mission-table",
  imports: [TableComponent],
  templateUrl: "./mission-table.html",
  styleUrl: "./mission-table.scss",
})
export class MissionTable {
  readonly missionTableDefinition: TableDefinition<MissionRow> = {
    columns: [
      { cellType: "text", attribute: "name", label: "Nombre" },
      { cellType: "text", attribute: "template", label: "Plantilla" },
      {
        cellType: "button",
        attribute: "name",
        label: "Acción",
        iconName: "enter",
        iconKey: "Planificar sobre esta misión",
        action: () => this.openMissionEditor(),
      },
    ],
  };
  readonly missions = computed<MissionRow[]>(() => {
    const mission = this.editorState.mission();
    if (!mission) return [];
    return [
      {
        name: mission.name,
        template: TEMPLATE_LABELS[this.editorState.params()?.type ?? "blank"],
      },
    ];
  });

  private readonly editorState = inject(MissionEditorState);
  private readonly router = inject(Router);
  openMissionEditor(): void {
    void this.router.navigateByUrl("/mission-editor");
  }
}
