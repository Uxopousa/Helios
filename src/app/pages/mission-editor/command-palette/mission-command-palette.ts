import { Component, input, output, model } from "@angular/core";

import {
  MISSION_COMMAND_PLACEMENT,
  MISSION_EDITOR_COMMANDS,
} from "../../../services/mission-editor-state/mission-editor-command-catalog";
import { MissionCommandID } from "../../../services/mission-service/mission-models";
import { FloatingPanel } from "../floating-panel/floating-panel";

@Component({
  selector: "app-mission-command-palette",
  standalone: true,
  imports: [FloatingPanel],
  templateUrl: "./mission-command-palette.html",
  styleUrl: "./mission-command-palette.scss",
})
export class MissionCommandPalette {
  readonly commands = MISSION_EDITOR_COMMANDS;
  readonly commandPlacement = MISSION_COMMAND_PLACEMENT;
  readonly selectedCommand = input.required<MissionCommandID>();
  readonly commandSelected = output<MissionCommandID>();
  readonly minimized = model(false);
  readonly minimizeTarget = input<HTMLElement>();

  selectCommand(commandID: MissionCommandID): void {
    this.commandSelected.emit(commandID);
  }

  commandTitle(commandID: MissionCommandID, label: string): string {
    if (commandID === MissionCommandID.LAND)
      return "No disponible: la misión termina con RTL";
    if (this.commandPlacement[commandID] === "fixed")
      return "Ya forma parte de la misión";
    return label;
  }

  isDisabled(commandID: MissionCommandID): boolean {
    return (
      this.commandPlacement[commandID] === "fixed" ||
      commandID === MissionCommandID.LAND
    );
  }
}
