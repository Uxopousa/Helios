import { Component, signal, inject } from "@angular/core";
import { Router, RouterLink } from "@angular/router";

import { Dialog } from "../../core/components/dialog/dialog";
import { Stepper } from "../../core/components/stepper/stepper";
import {
  TabsComponent,
  type TabItem,
} from "../../core/components/tabs/tabs.component";
import { MissionTemplate } from "../../models/mission-template";
import { Step } from "../../models/stepper";
import { MissionTable } from "../mission-table/mission-table";

import { MissionEditorMap } from "./mission-editor-map/mission-editor-map";
import { MissionMapToolbar } from "./mission-map-toolbar/mission-map-toolbar";

@Component({
  selector: "app-mission-editor",
  standalone: true,
  imports: [
    TabsComponent,
    RouterLink,
    MissionEditorMap,
    MissionMapToolbar,
    Dialog,
    MissionTable,
    Stepper,
  ],
  templateUrl: "./mission-editor.html",
  styleUrl: "./mission-editor.scss",
})
export class MissionEditor {
  showTemplateDialog = signal<boolean>(false);
  showImportDialog = signal<boolean>(false);

  selectedTemplate = signal<MissionTemplate | undefined>(undefined);

  readonly editorTabs: TabItem[] = [
    { id: "configurar", label: "Configurar item" },
    { id: "items", label: "Items" },
  ];

  selectedTabId = "configurar";

  currentStep = signal<number>(1);

  readonly steps: Step[] = [
    { number: 1, title: "Elegir misión" },
    { number: 2, title: "Configurar" },
    { number: 3, title: "Previsualizar" },
  ];

  private readonly router = inject(Router);

  // Avanzar al siguiente paso
  continueToNextStep(): void {
    if (this.selectedTemplate() === undefined) {
      return;
    }

    if (this.currentStep() < this.steps.length) {
      this.currentStep.update((step) => step + 1);
    }
  }

  // Seleccionar plantilla y pasar al paso 2
  selectTemplate(template: MissionTemplate): void {
    this.selectedTemplate.set(template);
    this.currentStep.set(2);
  }

  // Abrir diálogo desde el primer paso
  openTemplateDialog(): void {
    this.currentStep.set(1);
    this.selectedTemplate.set(undefined);
    this.showTemplateDialog.set(true);
  }

  // Cerrar diálogo y descartar la selección
  closeTemplateDialog(): void {
    this.showTemplateDialog.set(false);
    this.currentStep.set(1);
    this.selectedTemplate.set(undefined);
  }

  // Abrir diálogo de importación
  openImportDialog(): void {
    this.showImportDialog.set(true);
  }

  // Cerrar diálogo de importación
  closeImportDialog(): void {
    this.showImportDialog.set(false);
  }

  openMissionEditorPlaceholder(): void {
    void this.router.navigateByUrl("/mission-editor");
  }

  // Volver al paso 1
  backToTemplates(): void {
    this.currentStep.set(1);
  }

  // Navegar a pasos anteriores sin perder la plantilla
  goToStep(stepNumber: number): void {
    if (stepNumber >= 1 && stepNumber <= this.currentStep()) {
      this.currentStep.set(stepNumber);
    }
  }
}
