export interface StepperButton<TId extends string = string> {
  id: TId;
  label: string;
  variant: "primary" | "secondary" | "danger";
  disabled?: boolean;
}
