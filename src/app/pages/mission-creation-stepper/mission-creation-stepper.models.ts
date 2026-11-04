export type MissionTemplate = "circular" | "rectangular" | "blank";

export enum MissionButtonId {
  NEXT = "next",
  PREVIOUS = "previous",
  CANCEL = "cancel",
  ACCEPT = "accept",
}

export const MISSION_BUTTON_LABELS: Record<MissionButtonId, string> = {
  [MissionButtonId.NEXT]: "Siguiente",
  [MissionButtonId.PREVIOUS]: "Anterior",
  [MissionButtonId.CANCEL]: "Cancelar",
  [MissionButtonId.ACCEPT]: "Aceptar",
};
export enum MissionStep {
  TYPE = 1,
  PARAMS = 2,
  VALIDATION = 3,
}

interface MissionBaseParams {
  name: string;
}

interface BlankMissionParams extends MissionBaseParams {
  type: "blank";
}

interface CircularMissionParams extends MissionBaseParams {
  type: "circular";
  radius: number;
}

interface RectangularMissionParams extends MissionBaseParams {
  type: "rectangular";
  width: number;
  height: number;
}

export type MissionParams =
  | BlankMissionParams
  | CircularMissionParams
  | RectangularMissionParams;
