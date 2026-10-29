import { MissionCommand } from "../models/mission-command";

import * as MissionItemValidation from "./mission-item-validation";

import { Mission } from "app/models/mission";

export function isValidMission(mission: Mission): boolean {
  return (
    MissionItemValidation.isValidId(mission.id) &&
    mission.name.trim() !== "" &&
    mission.items.length >= 2 &&
    mission.items[0]?.command === MissionCommand.TAKEOFF &&
    mission.items[mission.items.length - 1]?.command === MissionCommand.RTL
  );
}
