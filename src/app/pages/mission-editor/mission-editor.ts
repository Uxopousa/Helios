import { Component, signal, inject } from "@angular/core";
import { Router, RouterLink } from "@angular/router";

import { Dialog } from "../../core/components/dialog/dialog";
import { Stepper } from "../../core/components/stepper/stepper";
import {
  TabsComponent,
  type TabItem,
} from "../../core/components/tabs/tabs.component";
import { MissionTemplate } from "../../models/mission-template";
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

  private readonly router = inject(Router);

  openImportDialog(): void {
    this.showImportDialog.set(true);
  }

  closeImportDialog(): void {
    this.showImportDialog.set(false);
  }

  openMissionEditorPlaceholder(): void {
    void this.router.navigateByUrl("/mission-editor");
  }
}
