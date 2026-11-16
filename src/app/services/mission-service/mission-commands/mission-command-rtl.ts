import { MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";
import { MissionItemForm } from "./mission-command-form.models";

export class MissionCommandRtl extends MissionCommand {
  override readonly commandID = MissionCommandID.RTL;

  override getIcon(): string {
    return "undo";
  }

  override getDescription(): string {
    return "Regreso al punto de inicio";
  }

  override getFormValues(): MissionItemForm {
    return {
      description:
        "Regresa al punto de inicio. Este comando no tiene parámetros editables.",
      fields: [],
    };
  }

  override validateCurrentParams(): boolean {
    return this.hasNumericParams();
  }
}
