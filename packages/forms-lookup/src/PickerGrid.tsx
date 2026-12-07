import type { LookupPickerSlot } from "@gridkitjs/forms/renderer";
import { keyText, type OptionKey } from "@gridkitjs/forms-core";
import {
  DataGrid,
  type DataGridApi,
  type DataGridProps,
  type RowSelectionChangeEvent,
} from "@gridkitjs/react";
import { useEffect, useMemo, useRef } from "react";
import {
  cellEnter,
  FILL_HEIGHT,
  focusedRow,
  focusFirstRow,
  GridFrame,
  LoadFailed,
  useGridKeyDown,
} from "./gridParts";
import type {
  ClientLookupPicker,
  LookupPicker,
  LookupPickerBase,
  ServerLookupPicker,
} from "./lookupPicker";
import { searchRows } from "./pickerSearch";
import { useServerRows } from "./useServerRows";

/** What a picker's grid draws from. */
export interface PickerGridProps<K extends OptionKey, R, F> {
  readonly picker: LookupPicker<K, R, F>;
  readonly slot: LookupPickerSlot<K, R, F>;
  /** Milliseconds typing in a search field must pause before a server-mode query: the source's. */
  readonly debounce: number | undefined;
}

/** What the grid drawn by either mode adds to the picker's own props. */
type ModeProps<R> = Pick<
  DataGridProps<R>,
  | "dataMode"
  | "rowCount"
  | "loading"
  | "paginated"
  | "columnSort"
  | "onColumnSortChange"
  | "filter"
  | "onFilterChange"
  | "pagination"
  | "onPaginationChange"
  | "emptyTemplate"
>;

/**
 * The `DataGrid` of a lookup's picker, whichever mode its rows come in:
 * the picker's columns and `gridProps`, labelled by the dialog's title,
 * with its row selection held as the picker's keys both ways. With one
 * value, a double-click or Enter on a row chooses it; the grid has no
 * row-activation event, so Enter is read from the grid's own focused
 * cell once it bubbles out of the body. With several, a click and Space
 * toggle rows. Ctrl+Enter on a row chooses what is chosen, as anywhere in
 * the dialog, without the grid toggling the row first.
 */
function PickerDataGrid<K extends OptionKey, R, F>({
  picker,
  slot,
  rows,
  mode,
}: {
  readonly picker: LookupPickerBase<K, R>;
  readonly slot: LookupPickerSlot<K, R, F>;
  readonly rows: readonly R[];
  readonly mode: ModeProps<R>;
}) {
  const { toOption, gridProps } = picker;
  const api = useRef<DataGridApi<R>>(null);

  const { setHandle } = slot;
  useEffect(() => {
    setHandle({
      focusFirst: () => {
        focusFirstRow(api.current);
      },
    });
    return () => {
      setHandle(null);
    };
  }, [setHandle]);

  useGridKeyDown(api, (event, grid) => {
    const meaning = cellEnter(event, grid);
    if (meaning === "choose") {
      // The grid would toggle the focused row before the dialog chose.
      event.preventDefault();
      event.stopPropagation();
      slot.choose(undefined, event);
      return;
    }
    const row = meaning === "row" && !slot.multiple ? focusedRow(grid) : null;
    if (row !== null) {
      slot.choose([toOption(row)], event);
    }
  });

  const rowSelection = useMemo(() => slot.keys.map(keyText), [slot.keys]);

  function onRowSelectionChange(event: RowSelectionChangeEvent<R>): void {
    if (!slot.multiple) {
      slot.select(
        event.selected.map(({ row }) => toOption(row)),
        "replace",
      );
      return;
    }
    // Ids the grid no longer holds, chosen on this page or another.
    const removed = slot.keys.filter(
      (key) => !event.selection.includes(keyText(key)),
    );
    if (removed.length > 0) {
      slot.remove(removed);
    }
    if (event.added.length > 0) {
      slot.select(
        event.added.map(({ row }) => toOption(row)),
        "toggle",
      );
    }
  }

  return (
    <GridFrame scheme={slot.scheme}>
      <DataGrid<R>
        labelledBy={gridProps?.label === undefined ? slot.labelId : undefined}
        {...gridProps}
        {...mode}
        height={FILL_HEIGHT}
        ref={api}
        columns={picker.columns}
        dataSource={rows}
        getRowId={(row) => keyText(toOption(row).value)}
        selectable={
          slot.multiple
            ? { rows: "multiple", toggleOnClick: true }
            : { rows: "single" }
        }
        rowSelection={rowSelection}
        onRowSelectionChange={onRowSelectionChange}
        onRowDoubleClick={(event) => {
          if (!slot.multiple) {
            slot.choose([toOption(event.row.row)]);
          }
          gridProps?.onRowDoubleClick?.(event);
        }}
      />
    </GridFrame>
  );
}

/** Client mode: every row, filtered here by the search fields; the grid sorts and pages them. */
function ClientPickerGrid<K extends OptionKey, R, F>({
  picker,
  slot,
}: {
  readonly picker: ClientLookupPicker<K, R>;
  readonly slot: LookupPickerSlot<K, R, F>;
}) {
  const { rows, searchFields, toOption } = picker;
  const { search, locale } = slot;
  const shown = useMemo(
    () => searchRows(rows, search, { fields: searchFields, toOption, locale }),
    [rows, search, searchFields, toOption, locale],
  );
  return <PickerDataGrid picker={picker} slot={slot} rows={shown} mode={{}} />;
}

/** Server mode: one page at a time from `load`, the grid's sort, column filters and page in the query. */
function ServerPickerGrid<K extends OptionKey, R, F>({
  picker,
  slot,
  debounce,
}: {
  readonly picker: ServerLookupPicker<K, R, F>;
  readonly slot: LookupPickerSlot<K, R, F>;
  readonly debounce: number | undefined;
}) {
  const server = useServerRows(picker, slot, debounce);
  const { view } = server;
  const emptyTemplate = picker.gridProps?.emptyTemplate;
  return (
    <PickerDataGrid
      picker={picker}
      slot={slot}
      rows={server.rows}
      mode={{
        dataMode: "server",
        rowCount: server.total,
        loading: server.loading,
        paginated: true,
        columnSort: view.sort,
        onColumnSortChange: server.onColumnSortChange,
        filter: view.filter,
        onFilterChange: server.onFilterChange,
        pagination: view.page,
        onPaginationChange: server.onPaginationChange,
        emptyTemplate: server.failed
          ? () => <LoadFailed strings={slot.strings} onRetry={server.retry} />
          : emptyTemplate,
      }}
    />
  );
}

/**
 * What a lookup's picker dialog chooses from: a `DataGrid` of the
 * picker's rows, in client mode from `rows` and in server mode from
 * `load`.
 */
export function PickerGrid<K extends OptionKey, R, F>({
  picker,
  slot,
  debounce,
}: PickerGridProps<K, R, F>) {
  return picker.load === undefined ? (
    <ClientPickerGrid picker={picker} slot={slot} />
  ) : (
    <ServerPickerGrid picker={picker} slot={slot} debounce={debounce} />
  );
}
