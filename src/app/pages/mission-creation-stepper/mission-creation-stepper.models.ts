import { StepperButton } from "../../models/stepper-button";

export enum MissionButtonId {
  NEXT = "next",
  PREVIOUS = "previous",
  CANCEL = "cancel",
  ACCEPT = "accept",
}

export type MissionButton = Omit<StepperButton<MissionButtonId>, "label">;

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
