import { Component, inject } from "@angular/core";
import { Router } from "@angular/router";

import { MissionItem } from "../../../core/components/mission-item/mission-item";
import { TableComponent } from "../../../shared/table/table.component";
import type { TableDefinition } from "../../../shared/table/table.models";
import { TemplateSelectorModal } from "../template-selector-modal/template-selector-modal";

interface MissionRow extends Record<string, unknown> {
  name: string;
  createdAt: string;
  template: string;
}

@Component({
  selector: "app-mission-list",
  imports: [MissionItem, TemplateSelectorModal, TableComponent],
  templateUrl: "./mission-list.html",
  styleUrl: "./mission-list.scss",
})
export class MissionList {
  private readonly router = inject(Router);
  modalOpen = false;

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
        icon: "Editar",
        iconKey: "Planificar sobre esta misión",
        action: (_row, _event) => this.openMissionEditorPlaceholder(),
      },
    ],
  };

  readonly missions: MissionRow[] = [
    {
      name: "Misión de ejemplo 1",
      template: "Survey Circular",
      createdAt: "2026-10-14T08:30:00",
    },
    {
      name: "Misión de ejemplo 2",
      template: "Survey Rectangular",
      createdAt: "2026-10-13T16:15:00",
    },
    {
      name: "Misión de ejemplo 3",
      template: "Free",
      createdAt: "2026-10-12T11:00:00",
    },
  ];

  openMissionEditorPlaceholder(): void {
    void this.router.navigateByUrl("/mission-editor");
  }

  openModal() {
    this.modalOpen = true;
  }

  onTemplateSelected(_template: string): void {
    this.modalOpen = false;
    void this.router.navigateByUrl("/mission-editor");
  }

  closeModal() {
    this.modalOpen = false;
  }
}
