import { MissionCommandID } from "../mission-service/mission-models";

export type MissionCommandPlacement = "map" | "list" | "fixed";

interface MissionEditorCommand {
  id: MissionCommandID;
  label: string;
  placement: MissionCommandPlacement;
}

export const MISSION_EDITOR_COMMANDS = [
  { id: MissionCommandID.WAYPOINT, label: "Waypoint", placement: "map" },
  { id: MissionCommandID.LOITER_TIME, label: "Espera", placement: "map" },
  { id: MissionCommandID.TAKEOFF, label: "Despegue", placement: "fixed" },
  { id: MissionCommandID.LAND, label: "Aterrizaje", placement: "map" },
  { id: MissionCommandID.RTL, label: "Volver al inicio", placement: "fixed" },
  {
    id: MissionCommandID.CHANGE_SPEED,
    label: "Cambiar velocidad",
    placement: "list",
  },
  {
    id: MissionCommandID.GIMBAL_PITCHYAW,
    label: "Orientar gimbal",
    placement: "list",
  },
  {
    id: MissionCommandID.IMAGE_START_CAPTURE,
    label: "Iniciar captura de fotos",
    placement: "list",
  },
  {
    id: MissionCommandID.IMAGE_STOP_CAPTURE,
    label: "Detener captura de fotos",
    placement: "list",
  },
  {
    id: MissionCommandID.VIDEO_START_CAPTURE,
    label: "Iniciar grabación",
    placement: "list",
  },
  {
    id: MissionCommandID.VIDEO_STOP_CAPTURE,
    label: "Detener grabación",
    placement: "list",
  },
] as const satisfies readonly MissionEditorCommand[];

export const MISSION_COMMAND_PLACEMENT = Object.fromEntries(
  MISSION_EDITOR_COMMANDS.map(({ id, placement }) => [id, placement]),
) as Record<MissionCommandID, MissionCommandPlacement>;

const COMMAND_LABELS = new Map(
  MISSION_EDITOR_COMMANDS.map(({ id, label }) => [id, label]),
);

export function missionCommandLabel(commandID: MissionCommandID): string {
  return COMMAND_LABELS.get(commandID) ?? "Elemento de misión";
}
