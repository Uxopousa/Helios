import { computed, inject, signal, viewChild, Component } from "@angular/core";
import { Router } from "@angular/router";

import { Dialog, DialogSize } from "../../core/components/dialog/dialog";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import { MissionCreationStepper } from "../mission-creation-stepper/mission-creation-stepper";
import { MissionStep } from "../mission-creation-stepper/mission-creation-stepper.models";
import { MissionImport } from "../mission-import/mission-import";
import { MissionTable } from "../mission-table/mission-table";

@Component({
  selector: "app-mission-list",
  imports: [Dialog, MissionTable, MissionCreationStepper, MissionImport],
  templateUrl: "./mission-list.html",
  styleUrl: "./mission-list.scss",
})
export class MissionList {
  protected readonly showDialog = signal(false);
  protected readonly currentStep = signal<MissionStep>(MissionStep.TYPE);

  protected readonly dialogSize = computed<DialogSize>(() =>
    this.currentStep() === MissionStep.PARAMS ||
    this.currentStep() === MissionStep.VALIDATION
      ? DialogSize.XXL
      : DialogSize.DEFAULT,
  );
  protected readonly editorState = inject(MissionEditorState);

  private readonly missionCreationStepper = viewChild(MissionCreationStepper);

  private readonly router = inject(Router);

  constructor() {
    if (!this.editorState.mission()) this.openDialog();
  }

  protected editMission(): void {
    this.closeDialog();
    void this.router.navigateByUrl("/mission-editor");
  }

  protected createBlankMission(): void {
    this.closeDialog();
    void this.router.navigateByUrl("/mission-editor", {
      state: { createBlankMission: true },
    });
  }

  protected openDialog(): void {
    this.currentStep.set(MissionStep.TYPE);
    this.showDialog.set(true);
  }

  protected closeDialog(): void {
    this.showDialog.set(false);
    this.currentStep.set(MissionStep.TYPE);
  }

  protected requestDialogClose(): void {
    this.missionCreationStepper()?.requestClose();
  }

  protected onStepChanged(step: MissionStep): void {
    this.currentStep.set(step);
  }
}
