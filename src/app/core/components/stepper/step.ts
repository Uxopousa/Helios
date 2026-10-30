export type Step<TId extends number = number> = {
  number: TId;
  icon?: never;
  title: string;
};
