import { MissionItemForm, MissionCommandID } from "../mission-models";

import { MissionCommand } from "./mission-command";

export class MissionCommandRtl extends MissionCommand {
  override readonly commandID = MissionCommandID.RTL;

  // eslint-disable-next-line class-methods-use-this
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
