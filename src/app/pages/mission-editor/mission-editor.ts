import { Component, signal } from "@angular/core";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { RouterLink } from "@angular/router";

import { Dialog } from "../../core/components/dialog/dialog";
import {
  TabsComponent,
  type TabItem,
} from "../../core/components/tabs/tabs.component";
import {
  MissionCommandID,
  MissionTemplate,
  RectangularSurveyParams,
} from "../../services/mission-service/mission-models";
import { RectangularMissionForm } from "../mission-creation-stepper/mission-params-step/forms/rectangular-mission-form";
import { MissionMap } from "../mission-map/mission-map";
import { MissionTable } from "../mission-table/mission-table";

import { FloatingPanel } from "./floating-panel/floating-panel";
import { MissionMapToolbar } from "./mission-map-toolbar/mission-map-toolbar";

@Component({
  selector: "app-mission-editor",
  standalone: true,
  imports: [
    FloatingPanel,
    TabsComponent,
    RouterLink,
    MissionMap,
    MissionMapToolbar,
    Dialog,
    MissionTable,
    ReactiveFormsModule,
    RectangularMissionForm,
  ],
  templateUrl: "./mission-editor.html",
  styleUrl: "./mission-editor.scss",
})
export class MissionEditor {
  readonly configurationMinimized = signal(false);
  readonly elementsMinimized = signal(false);
  readonly selectedCommand = signal<MissionCommandID>(
    MissionCommandID.WAYPOINT,
  );
  readonly availableCommands = [
    { id: MissionCommandID.WAYPOINT, label: "Waypoint" },
    { id: MissionCommandID.LOITER_TIME, label: "Espera" },
    { id: MissionCommandID.TAKEOFF, label: "Despegue" },
    { id: MissionCommandID.LAND, label: "Aterrizaje" },
    { id: MissionCommandID.RTL, label: "Volver al inicio" },
    { id: MissionCommandID.CHANGE_SPEED, label: "Cambiar velocidad" },
    { id: MissionCommandID.GIMBAL_PITCHYAW, label: "Orientar gimbal" },
    {
      id: MissionCommandID.IMAGE_START_CAPTURE,
      label: "Iniciar captura de fotos",
    },
    {
      id: MissionCommandID.IMAGE_STOP_CAPTURE,
      label: "Detener captura de fotos",
    },
    { id: MissionCommandID.VIDEO_START_CAPTURE, label: "Iniciar grabación" },
    { id: MissionCommandID.VIDEO_STOP_CAPTURE, label: "Detener grabación" },
  ] as const;

  showTemplateDialog = signal<boolean>(false);
  showImportDialog = signal<boolean>(false);

  selectedTemplate = signal<MissionTemplate | undefined>(undefined);

  readonly missionName = new FormControl("", {
    nonNullable: true,
    validators: [(control) => Validators.required(control)],
  });
  readonly surveyParams = signal<RectangularSurveyParams | undefined>(
    undefined,
  );

  readonly editorTabs: TabItem[] = [
    { id: "configurar", label: "Configurar misión" },
    { id: "items", label: "Items" },
  ];

  selectedTabId = "configurar";

  openImportDialog(): void {
    this.showImportDialog.set(true);
  }

  closeImportDialog(): void {
    this.showImportDialog.set(false);
  }
}
