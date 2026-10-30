// import { MissionCommand } from "../models/mission-command";

// import * as MissionItemValidation from "./mission-item-validation";

// import { Mission } from "app/models/mission";

// export function isValidMission(mission: Mission): boolean {
//   for (let i = 0; i < mission.items.length; i++) {
//     for (let j = i + 1; j < mission.items.length; j++) {
//       if (mission.items[i].id === mission.items[j].id) {
//         return false;
//       }
//     }
//   }

//   for (let i = 1; i < mission.items.length - 1; i++) {
//     const item = mission.items[i];

//     if (
//       item.command === MissionCommand.TAKEOFF ||
//       item.command === MissionCommand.RTL
//     ) {
//       return false;
//     }
//   }

//   return (
//     MissionItemValidation.isValidId(mission.id) &&
//     mission.name.trim() !== "" &&
//     mission.items.length >= 2 &&
//     mission.items[0]?.command === MissionCommand.TAKEOFF &&
//     mission.items[mission.items.length - 1]?.command === MissionCommand.RTL &&
//     mission.items.every(MissionItemValidation.isValidMissionItem)
//   );
// }
