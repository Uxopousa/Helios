import type { MissionCommandParams } from "../mission-models";

export interface MissionItemFormOption {
  value: number;
  label: string;
  hidden?: boolean;
}

export interface MissionItemFormField {
  parameter: keyof MissionCommandParams;
  label: string;
  value: number;
  unit?: string;
  min?: number;
  max?: number;
  step?: number | "any";
  allowUnset?: boolean;
  enableLabel?: string;
  control?: "number" | "select" | "flags";
  options?: readonly MissionItemFormOption[];
  flagChoice?: {
    label: string;
    automaticLabel: string;
    options: readonly MissionItemFormOption[];
    automaticOnlyFlag?: number;
  };
  integer?: boolean;
  specialOptions?: readonly MissionItemFormOption[];
  customLabel?: string;
  hint?: string;
}

export interface MissionItemForm {
  description?: string;
  fields: MissionItemFormField[];
}
