export enum MissionButtonId {
  NEXT = "next",
  PREVIOUS = "previous",
  CANCEL = "cancel",
  EDIT = "edit",
  SAVE = "save",
}

export const MISSION_BUTTON_LABELS: Record<MissionButtonId, string> = {
  [MissionButtonId.NEXT]: "Siguiente",
  [MissionButtonId.PREVIOUS]: "Anterior",
  [MissionButtonId.CANCEL]: "Cancelar",
  [MissionButtonId.EDIT]: "Editar",
  [MissionButtonId.SAVE]: "Guardar misión",
};
export const MissionStep = {
  TYPE: 1,
  PARAMS: 2,
  VALIDATION: 3,
} as const;
export type MissionStep = (typeof MissionStep)[keyof typeof MissionStep];
