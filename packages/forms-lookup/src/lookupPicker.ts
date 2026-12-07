import type {
  PickerSearchField as BasePickerSearchField,
  PickerSearchSlot,
} from "@gridkitjs/forms/renderer";
import type {
  LookupOption,
  OptionKey,
  PickerPage,
} from "@gridkitjs/forms-core";
import type {
  ColumnDefinition,
  ColumnSortState,
  DataGridProps,
  FilterState,
  PaginationState,
} from "@gridkitjs/react";
import type { ReactNode } from "react";

/** A search field of a lookup's picker, drawn as a text input above the grid. */
export interface PickerSearchField<R> extends BasePickerSearchField {
  /**
   * Client mode: whether `row` matches `text`, as typed. Default: the
   * text, folded (case, width, accents), is in `row[id]`; for the one
   * field a picker has when it defines none, in the option's code or
   * description.
   */
  readonly match?: ((row: R, text: string) => boolean) | undefined;
}

/** What a server-mode picker's `load` is asked for: one page of rows. */
export interface PickerQuery<R, F = undefined> {
  /** The search values by field id. */
  readonly search: Readonly<Record<string, string>>;
  /** The lookup's `filters`. */
  readonly filters: F;
  /** The grid's sort, in priority order. */
  readonly sort: ColumnSortState;
  /** The grid's column filters, when `gridProps` makes columns filterable. */
  readonly filter: FilterState<R>;
  readonly page: PaginationState;
  /** Aborted once a newer query replaces this one, or the picker closes. */
  readonly signal: AbortSignal;
}

/**
 * The `DataGrid` props a picker's grid takes from the app: every prop but
 * those the lookup sets itself (the rows, the columns, row ids, selection,
 * the data mode, the height, which fills the dialog, and the `ref`). In server mode the lookup also holds the
 * sort, the column filters and the pagination; their `default*` props
 * start the query, and their callbacks are still called.
 */
export type PickerGridProps<R> = Omit<
  DataGridProps<R>,
  | "dataSource"
  | "columns"
  | "getRowId"
  | "selectable"
  | "rowSelection"
  | "defaultRowSelection"
  | "onRowSelectionChange"
  | "dataMode"
  | "rowCount"
  | "loading"
  | "height"
  | "ref"
>;

/** What every picker has, whichever mode its rows come in. */
export interface LookupPickerBase<K extends OptionKey, R> {
  /** The grid's columns. */
  readonly columns: readonly ColumnDefinition<R>[];
  /** A row as the lookup's option: its key, its code, its description. */
  readonly toOption: (row: R) => LookupOption<K, R>;
  /** The dialog's title. Default: "Choose", then the field's label. */
  readonly title?: string | undefined;
  /** The search fields, in one row. Default one field, "Search". */
  readonly searchFields?: readonly PickerSearchField<R>[] | undefined;
  /** Draws the search area your way, in place of `searchFields`. */
  readonly renderSearch?: ((search: PickerSearchSlot) => ReactNode) | undefined;
  /** Any grid prop the lookup does not set itself. */
  readonly gridProps?: PickerGridProps<R> | undefined;
}

/** A picker in client mode: every row at once, which the search fields filter in the browser. */
export interface ClientLookupPicker<
  K extends OptionKey,
  R,
> extends LookupPickerBase<K, R> {
  /** Every row; narrow them by the lookup's `filters` yourself. */
  readonly rows: readonly R[];
  readonly load?: undefined;
}

/** A picker in server mode: one page per query, which `load` answers. */
export interface ServerLookupPicker<
  K extends OptionKey,
  R,
  F,
> extends LookupPickerBase<K, R> {
  /** One page of rows for `query`; a bare array is every row there is. */
  readonly load: (
    query: PickerQuery<R, F>,
  ) => Promise<PickerPage<R> | readonly R[]>;
  /** Rows on a page. Default 50. */
  readonly pageSize?: number | undefined;
  readonly rows?: undefined;
}

/**
 * A lookup's picker: the dialog F4 and the button in the box open, with
 * search fields and a `DataGrid` whose row selection gives the value.
 */
export type LookupPicker<K extends OptionKey, R, F = undefined> =
  ClientLookupPicker<K, R> | ServerLookupPicker<K, R, F>;
