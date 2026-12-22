import { CdkTrapFocus } from "@angular/cdk/a11y";
import { inject, input, output, signal, Component } from "@angular/core";

import { Dialog, DialogSize } from "../../core/components/dialog/dialog";
import {
  exportPlanFile,
  exportWaypointsFile,
} from "../../services/mission-service/mission-export";
import type { Mission } from "../../services/mission-service/mission-models";
import { MissionService } from "../../services/mission-service/mission-service";

@Component({
  selector: "app-mission-export-dialog",
  imports: [CdkTrapFocus, Dialog],
  templateUrl: "./mission-export-dialog.html",
})
export class MissionExportDialog {
  readonly mission = input.required<Mission>();
  readonly closed = output<void>();
  readonly error = signal<string | undefined>(undefined);

  protected readonly DialogSize = DialogSize;
  private readonly missionService = inject(MissionService);

  protected downloadMission(format: "waypoints" | "plan"): void {
    const mission = this.mission();
    if (!this.missionService.isValidMission(mission)) {
      this.error.set(
        "La misión contiene comandos no válidos y no se puede exportar.",
      );
      return;
    }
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
