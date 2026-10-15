import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

import {
  TabsComponent,
  type TabItem,
} from "../../core/components/tabs/tabs.component";

import { MissionEditorMap } from "./mission-editor-map/mission-editor-map";
import { MissionMapToolbar } from "./mission-map-toolbar/mission-map-toolbar";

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
