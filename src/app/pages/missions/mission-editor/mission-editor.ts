import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

import { MissionEditorMap } from "../../../core/components/mission-editor-map/mission-editor-map";
import { MissionMapToolbar } from "../../../core/components/mission-map-toolbar/mission-map-toolbar";
import {
  TabsComponent,
  type TabItem,
} from "../../../shared/tabs/tabs.component";

@Component({
  selector: "app-mission-editor",
  standalone: true,
  imports: [TabsComponent, RouterLink, MissionEditorMap, MissionMapToolbar],
  templateUrl: "./mission-editor.html",
  styleUrl: "./mission-editor.scss",
})
export class MissionEditor {
  readonly editorTabs: TabItem[] = [
    { id: "configurar", label: "Configurar item" },
    { id: "items", label: "Items" },
  ];

  selectedTabId = "configurar";
}
