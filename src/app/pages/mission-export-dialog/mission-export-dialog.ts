import { CdkTrapFocus } from "@angular/cdk/a11y";
import { input, output, Component } from "@angular/core";

import { Dialog, DialogSize } from "../../core/components/dialog/dialog";
import {
  exportPlanFile,
  exportWaypointsFile,
} from "../../services/mission-service/mission-export";
import type { Mission } from "../../services/mission-service/mission-models";

@Component({
  selector: "app-mission-export-dialog",
  imports: [CdkTrapFocus, Dialog],
  templateUrl: "./mission-export-dialog.html",
})
export class MissionExportDialog {
  readonly mission = input.required<Mission>();
  readonly closed = output<void>();

  protected readonly DialogSize = DialogSize;

  protected downloadMission(format: "waypoints" | "plan"): void {
    const mission = this.mission();
    const content =
      format === "plan"
        ? exportPlanFile(mission)
        : exportWaypointsFile(mission);
    const type =
      format === "plan"
        ? "application/json;charset=utf-8"
        : "text/plain;charset=utf-8";
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `${mission.name}.${format}`;
    document.body.appendChild(link);
    try {
      link.click();
      this.closed.emit();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }
}
