export type TableDefinition<T> = {
  columns: Column<T>[];
};

export type IconName = "view" | "delete" | "update" | "download" | "enter";

export type BaseColumn = {
  label?: string;
  labelKey?: string;
  visible?: boolean;
};

export type Column<T> =
  | TextColumn<T>
  | ButtonColumn<T>
  | DateColumn<T>
  | ColorColumn<T>;

export type TextColumn<T> = {
  cellType: "text";
  attribute: keyof T & string;
} & BaseColumn;

export type DateColumn<T> = {
  cellType: "datetime";
  attribute: keyof T & string;
} & BaseColumn;

export type ColorColumn<T> = {
  cellType: "color";
  attribute: keyof T & string;
} & BaseColumn;

export type ButtonColumn<T> = {
  cellType: "button";
  attribute: keyof T & string;
  /** Local asset path for an icon button (preferred over text label). */
  iconSrc?: string;
  /** Built-in local action icon rendered inline (avoids lazy/asset path issues). */
  iconName?: IconName;
  icon?: string;
  iconKey?: string;
  iconColor?: string;
  action: (row: T, event?: Event) => void;
} & BaseColumn;

export interface Suggestion {
  value: string;
  label: string;
}

export interface FilterKey {
  attribute: string;
  label: string;
}

export interface FilterValue {
  originalValue: string;
  label: string;
}

export interface Filter {
  filterKey: FilterKey;
  filterValue: FilterValue;
}
