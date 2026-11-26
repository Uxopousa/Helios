export enum MissionButtonId {
  NEXT = "next",
  PREVIOUS = "previous",
  CANCEL = "cancel",
  EDIT = "edit",
  EXPORT = "export",
}

export const MISSION_BUTTON_LABELS: Record<MissionButtonId, string> = {
  [MissionButtonId.NEXT]: "Siguiente",
  [MissionButtonId.PREVIOUS]: "Anterior",
  [MissionButtonId.CANCEL]: "Cancelar",
  [MissionButtonId.EDIT]: "Editar",
  [MissionButtonId.EXPORT]: "Exportar",
};
export const MissionStep = {
  TYPE: 1,
  PARAMS: 2,
  VALIDATION: 3,
} as const;
export type MissionStep = (typeof MissionStep)[keyof typeof MissionStep];
