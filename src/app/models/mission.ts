import { MissionItem } from "./mission-item";

export interface Mission {
  id: string;
  name: string;
  items: MissionItem[];
}
