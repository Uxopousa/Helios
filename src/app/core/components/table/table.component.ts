import { DatePipe } from "@angular/common";
import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from "@angular/core";
import { FormsModule } from "@angular/forms";

import { unixTimestampToDateMilliseconds } from "./table-date.utils";
import {
  ButtonColumn,
  Column,
  Filter,
  FilterKey,
  FilterValue,
  IconName,
  Suggestion,
  TableDefinition,
  TextColumn,
} from "./table.models";

function isTextualColumn<T>(column: Column<T>): column is TextColumn<T> {
  return column.cellType === "text" || column.cellType === "datetime";
}

function columnLabel<T>(column: Column<T>): string {
  if (column.labelKey) {
    return column.labelKey;
  }

  return column.label ?? "";
}

function buttonIconLabel<T>(column: ButtonColumn<T>): string {
  if (column.iconKey) {
    return column.iconKey;
  }

  return column.icon ?? "action";
}

@Component({
  selector: "helios-table",
  standalone: true,
  imports: [FormsModule],
  providers: [DatePipe],
  templateUrl: "./table.component.html",
})
export class TableComponent<T extends Record<string, unknown>> {
  readonly paginationEnabled = input(false);
  readonly filterEnabled = input(false);
  readonly tableDefinition = input<TableDefinition<T>>();
  readonly rows = input<T[]>([]);

  readonly rowClick = output<T>();

  readonly pageSize = signal(10);
  readonly currentPage = signal(1);
  readonly sortColumn = signal<string | undefined>(undefined);
  readonly sortDirection = signal<"asc" | "desc" | undefined>(undefined);
  readonly filterInput = signal("");
  readonly suggestions = signal<Suggestion[]>([]);
  readonly activeFilters = signal<Filter[]>([]);

  readonly columns = computed(() => this.tableDefinition()?.columns ?? []);

  readonly visibleColumns = computed(() =>
    this.columns().filter((column) => column.visible !== false),
  );

  readonly filteredData = computed(() => {
    const filters = this.activeFilters();
    const tableRows = this.rows();

    if (filters.length === 0) {
      return tableRows;
    }

    return tableRows.filter((row) =>
      filters.every(({ filterKey, filterValue }) =>
        this.findColumnValueInRow(filterValue, filterKey, row),
      ),
    );
  });

  readonly sortedData = computed(() => {
    const colId = this.sortColumn();
    const dir = this.sortDirection();
    const data = this.filteredData();

    if (!colId || !dir) {
      return data;
    }

    const col = this.columns().find(
      (column) => String(column.attribute) === colId,
    );
    if (!col) {
      return data;
    }

    return [...data].sort((a, b) => {
      const aValue = (
        JSON.stringify(this.resolveValue(a, col) ?? "") ?? ""
      ).toLowerCase();
      const bValue = (
        JSON.stringify(this.resolveValue(b, col) ?? "") ?? ""
      ).toLowerCase();
      return dir === "asc"
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    });
  });

  readonly paginatedData = computed(() => {
    if (!this.paginationEnabled()) {
      return this.sortedData();
    }

    const start = (this.currentPage() - 1) * this.pageSize();
    return this.sortedData().slice(start, start + this.pageSize());
  });

  readonly totalPages = computed(() => {
    if (!this.paginationEnabled()) {
      return 1;
    }

    return Math.max(1, Math.ceil(this.filteredData().length / this.pageSize()));
  });
  readonly columnLabel = columnLabel<T>;
  readonly buttonIconLabel = buttonIconLabel<T>;

  private readonly datePipe = inject(DatePipe);

  setSort(columnId: string): void {
    if (this.sortColumn() === columnId) {
      const next =
        this.sortDirection() === "asc"
          ? "desc"
          : this.sortDirection() === "desc"
            ? undefined
            : "asc";

      this.sortDirection.set(next);
      if (!next) {
        this.sortColumn.set(undefined);
      }
      return;
    }

    this.sortColumn.set(columnId);
    this.sortDirection.set("asc");
  }

  setPageSize(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  goPrevPage(): void {
    this.currentPage.update((value) => Math.max(1, value - 1));
  }

  goNextPage(): void {
    this.currentPage.update((value) => Math.min(this.totalPages(), value + 1));
  }

  setFilterInput(value: string): void {
    this.filterInput.set(value);
  }

  commitFilter(event?: Event): void {
    if (event) {
      event.preventDefault();
    }

    const inputValue = this.filterInput().trim();
    if (!inputValue) {
      return;
    }

    const [rawFilterKey, ...rawFilterValue] = inputValue.split(":");
    if (!rawFilterKey || rawFilterValue.length === 0) {
      return;
    }

    const filterKey = rawFilterKey.toLowerCase().trim();
    const filterValueLabel = rawFilterValue.join(":").trim();
    const filterValueLower = filterValueLabel.toLowerCase();

    if (!filterKey || !filterValueLabel) {
      return;
    }

    const col = this.columns().find(
      (c) =>
        isTextualColumn(c) && this.columnLabel(c).toLowerCase() === filterKey,
    );

    if (!col) {
      return;
    }

    const columnKey = String(col.attribute);

    const exists = this.activeFilters().some(
      (active) =>
        active.filterKey.attribute === columnKey &&
        active.filterValue.originalValue === filterValueLower,
    );

    if (!exists) {
      this.activeFilters.update((filters) => [
        ...filters,
        {
          filterKey: {
            attribute: columnKey,
            label: this.columnLabel(col),
          },
          filterValue: {
            originalValue: filterValueLower,
            label: filterValueLabel,
          },
        },
      ]);
    }

    this.filterInput.set("");
    this.currentPage.set(1);
    this.suggestions.set([]);
  }

  removeFilter(filter: Filter): void {
    this.activeFilters.update((filters) =>
      filters.filter(
        (item) =>
          !(
            item.filterKey.attribute === filter.filterKey.attribute &&
            item.filterValue.originalValue === filter.filterValue.originalValue
          ),
      ),
    );
  }

  onFilterInput(): void {
    const term = this.filterInput().trim().toLowerCase();

    if (!term) {
      this.suggestions.set(
        this.columns()
          .filter(
            (column) => isTextualColumn(column) && column.visible !== false,
          )
          .map((column) => ({
            value: String(column.attribute),
            label: this.columnLabel(column),
          })),
      );
      return;
    }

    const colonIndex = term.indexOf(":");

    if (colonIndex >= 0) {
      const rawKey = term.slice(0, colonIndex).trim();
      const rawValue = term.slice(colonIndex + 1).trim();

      const col = this.columns().find(
        (column) =>
          isTextualColumn(column) &&
          this.columnLabel(column).toLowerCase() === rawKey,
      );

      if (!col) {
        this.suggestions.set([]);
        return;
      }

      const uniqueValues = new Map<string, Suggestion>();

      for (const row of this.rows()) {
        const cellValue = this.resolveValue(row, col);
        if (cellValue != undefined) {
          const valueString = JSON.stringify(cellValue) ?? "";
          const valueLower = valueString.toLowerCase();
          if (!rawValue || valueLower.includes(rawValue)) {
            uniqueValues.set(valueLower, {
              value: valueLower,
              label: valueString,
            });
          }
        }
      }

      this.suggestions.set(Array.from(uniqueValues.values()));
      return;
    }

    this.suggestions.set(
      this.columns()
        .filter(
          (column) =>
            isTextualColumn(column) &&
            column.visible !== false &&
            this.columnLabel(column).toLowerCase().includes(term),
        )
        .map((column) => ({
          value: String(column.attribute),
          label: this.columnLabel(column),
        })),
    );
  }

  autocompleteSuggestion(event: Event): void {
    const list = this.suggestions();
    if (list.length === 0) {
      return;
    }

    event.preventDefault();

    const term = this.filterInput().trim();
    const suggestion = list[0];
    const colonIndex = term.indexOf(":");

    if (colonIndex >= 0) {
      const key = term.slice(0, colonIndex).trim();
      this.filterInput.set(`${key}:${suggestion.label} `);
    } else {
      this.filterInput.set(`${suggestion.label}: `);
    }

    this.suggestions.set([]);
  }

  applySuggestion(suggestion: Suggestion): void {
    const current = this.filterInput().trim();

    if (current.includes(":")) {
      const [rawKey] = current.split(":");
      this.filterInput.set(`${rawKey}:${suggestion.label} `);
    } else {
      this.filterInput.set(`${suggestion.label}: `);
    }

    this.suggestions.set([]);
    this.commitFilter();
  }

  onEscape(): void {
    const input = document.activeElement as HTMLInputElement | undefined;
    input?.blur();
    this.suggestions.set([]);
  }

  onRowClick(row: T): void {
    this.rowClick.emit(row);
  }

  resolveValue(row: T, column: Column<T>): unknown {
    const raw = row[column.attribute];

    if (column.cellType === "datetime") {
      if (raw == undefined || raw === "") {
        return "";
      }

      if (typeof raw === "number") {
        const milliseconds = unixTimestampToDateMilliseconds(raw);
        return (
          this.datePipe.transform(milliseconds, "dd/MM/yyyy HH:mm") ??
          String(raw)
        );
      }

      if (typeof raw === "string") {
        const parsed = Number(raw);
        const milliseconds =
          raw.trim() !== "" && !Number.isNaN(parsed)
            ? unixTimestampToDateMilliseconds(parsed)
            : new Date(raw).getTime();

        if (!Number.isNaN(milliseconds)) {
          return (
            this.datePipe.transform(milliseconds, "dd/MM/yyyy HH:mm") ?? raw
          );
        }
      }
    }

    return raw;
  }

  trackByColumn(this: void, _index: number, column: Column<T>): string {
    void this;
    return `${column.cellType}-${String(column.attribute)}`;
  }

  buttonIconSrc(this: void, column: ButtonColumn<T>): string | undefined {
    void this;
    const src = column.iconSrc?.trim();
    return src ? src : undefined;
  }

  buttonIconName(this: void, column: ButtonColumn<T>): IconName | undefined {
    void this;
    if (column.iconName) {
      return column.iconName;
    }

    const src = column.iconSrc ?? "";
    if (src.includes("/view.svg")) {
      return "view";
    }
    if (src.includes("/delete.svg")) {
      return "delete";
    }
    if (src.includes("/update.svg")) {
      return "update";
    }
    return undefined;
  }

  isButtonColumn(this: void, column: Column<T>): column is ButtonColumn<T> {
    void this;
    return column.cellType === "button";
  }

  private findColumnValueInRow(
    filterValue: FilterValue,
    filterKey: FilterKey,
    row: T,
  ): boolean {
    const col = this.columns().find(
      (column) => String(column.attribute) === filterKey.attribute,
    );

    if (!col) {
      return false;
    }

    return (JSON.stringify(this.resolveValue(row, col) ?? "") ?? "")
      .toLowerCase()
      .includes(filterValue.originalValue.toLowerCase());
  }
}
