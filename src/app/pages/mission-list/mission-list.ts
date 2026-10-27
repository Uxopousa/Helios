import { Component, inject, signal } from "@angular/core";
import { Router } from "@angular/router";

import { Dialog } from "../../core/components/dialog/dialog";
import { MissionCreationStepper } from "../mission-creation-stepper/mission-creation-stepper";
import { MissionTable } from "../mission-table/mission-table";

@Component({
  selector: "app-mission-list",
  imports: [Dialog, MissionTable, MissionCreationStepper],
  templateUrl: "./mission-list.html",
  styleUrl: "./mission-list.scss",
})
export class MissionList {
  showDialog = signal<boolean>(false);

  private readonly router = inject(Router);

  toggleDialog() {
    this.showDialog.update((value) => !value);
  }
  openMissionEditorPlaceholder(): void {
    void this.router.navigateByUrl("/mission-editor");
  }
}
