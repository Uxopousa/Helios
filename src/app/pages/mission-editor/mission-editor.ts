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

  continueToNextStep(): void {
    if (this.selectedTemplate() === undefined) {
      return;
    }

    if (this.currentStep() < this.steps.length) {
      this.currentStep.update((step) => step + 1);
    }
  }

  selectTemplate(template: MissionTemplate): void {
    this.selectedTemplate.set(template);
    this.currentStep.set(2);
  }

  openTemplateDialog(): void {
    this.currentStep.set(1);
    this.selectedTemplate.set(undefined);
    this.showTemplateDialog.set(true);
  }

  closeTemplateDialog(): void {
    this.showTemplateDialog.set(false);
    this.currentStep.set(1);
    this.selectedTemplate.set(undefined);
  }

  openImportDialog(): void {
    this.showImportDialog.set(true);
  }

  closeImportDialog(): void {
    this.showImportDialog.set(false);
  }

  openMissionEditorPlaceholder(): void {
    void this.router.navigateByUrl("/mission-editor");
  }

  backToTemplates(): void {
    this.currentStep.set(1);
  }

  goToStep(stepNumber: number): void {
    if (stepNumber >= 1 && stepNumber <= this.currentStep()) {
      this.currentStep.set(stepNumber);
    }
  }
}
