import { Component, signal, inject } from "@angular/core";
import { Router, RouterLink } from "@angular/router";

import { Dialog } from "../../core/components/dialog/dialog";
import {
  TabsComponent,
  type TabItem,
} from "../../core/components/tabs/tabs.component";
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
  ],
  templateUrl: "./mission-editor.html",
  styleUrl: "./mission-editor.scss",
})
export class MissionEditor {
  showTemplateDialog = signal<boolean>(false);
  showImportDialog = signal<boolean>(false);

  readonly editorTabs: TabItem[] = [
    { id: "configurar", label: "Configurar item" },
    { id: "items", label: "Items" },
  ];

  selectedTabId = "configurar";

  private readonly router = inject(Router);

  openTemplateDialog() {
    this.showTemplateDialog.set(true);
  }

  closeTemplateDialog() {
    this.showTemplateDialog.set(false);
  }

  openImportDialog() {
    this.showImportDialog.set(true);
  }

  closeImportDialog() {
    this.showImportDialog.set(false);
  }

  openMissionEditorPlaceholder(): void {
    void this.router.navigateByUrl("/mission-editor");
  }
}
