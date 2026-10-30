import { Component, inject } from "@angular/core";
import { Router } from "@angular/router";

import { MISSION_SEED } from "../../../seed/missions.seed";
import { TableComponent } from "../../core/components/table/table.component";
import { TableDefinition } from "../../core/components/table/table.models";
import { MissionRow } from "../../models/mission-row";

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
        cellType: "datetime",
        attribute: "createdAt",
        label: "Fecha de creación",
      },
      {
        cellType: "button",
        attribute: "name",
        label: "Acción",
        iconName: "enter",
        iconKey: "Planificar sobre esta misión",
        action: (_row, _event) => this.openMissionEditorPlaceholder(),
      },
    ],
  };
  readonly missions = MISSION_SEED;

  private readonly router = inject(Router);
  openMissionEditorPlaceholder(): void {
    void this.router.navigateByUrl("/mission-editor");
  }
}
