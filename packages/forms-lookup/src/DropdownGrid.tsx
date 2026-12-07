import type { LookupDropdownSlot } from "@gridkitjs/forms/renderer";
import {
  keyText,
  type LookupOption,
  type OptionKey,
} from "@gridkitjs/forms-core";
import { DataGrid, type DataGridApi } from "@gridkitjs/react";
import { useEffect, useMemo, useRef } from "react";
import {
  cellEnter,
  FILL_HEIGHT,
  focusedRow,
  focusFirstRow,
  GridFrame,
  LoadFailed,
  upFromTop,
  useGridKeyDown,
} from "./gridParts";
import type { LookupPickerBase } from "./lookupPicker";

/** What a lookup's dropdown grid draws from. */
export interface DropdownGridProps<K extends OptionKey, R> {
  /** The picker whose columns the grid shows. */
  readonly picker: LookupPickerBase<K, R>;
  readonly slot: LookupDropdownSlot<K, R>;
}

/** The records of the options that carry one, and the option of each. */
function recordsOf<K extends OptionKey, R>(
  options: readonly LookupOption<K, R>[],
): ReadonlyMap<R, LookupOption<K, R>> {
  const records = new Map<R, LookupOption<K, R>>();
  for (const option of options) {
    if (option.data !== undefined) {
      records.set(option.data, option);
    }
  }
  return records;
}

/**
 * The compact `DataGrid` a lookup's dropdown shows in place of the
 * suggestion list: the records the typed code matches, each option's
 * `data` a row, under the picker's columns, the value's row selected.
 * Rows are virtualized, and the source's next page loads as the grid
 * scrolls near its end. Columns sort only when the records are matched
 * in the browser, where a sort covers every match.
 *
 * Enter on a row or a click chooses it. ↑ on the first row, or on the
 * header, hands focus back to the code field; the grid has no
 * row-activation event, so both keys are read from its focused cell
 * before the grid acts on them.
 */
export function DropdownGrid<K extends OptionKey, R>({
  picker,
  slot,
}: DropdownGridProps<K, R>) {
  const api = useRef<DataGridApi<R>>(null);
  const records = useMemo(() => recordsOf(slot.options), [slot.options]);
  const rows = useMemo(() => Array.from(records.keys()), [records]);
  const rowSelection = useMemo(() => slot.keys.map(keyText), [slot.keys]);
  const columns = useMemo(
    () =>
      slot.local
        ? picker.columns
        : picker.columns.map((column) => ({ ...column, sortable: false })),
    [picker.columns, slot.local],
  );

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
    if (upFromTop(event, grid)) {
      event.preventDefault();
      event.stopPropagation();
      slot.returnFocus();
      return;
    }
    const row = cellEnter(event, grid) === "row" ? focusedRow(grid) : null;
    const option = row === null ? undefined : records.get(row);
    if (option !== undefined) {
      // The grid would select the row the lookup is about to close over.
      event.preventDefault();
      event.stopPropagation();
      slot.choose(option, event);
    }
  });

  return (
    <GridFrame scheme={slot.scheme}>
      <DataGrid<R>
        ref={api}
        label={slot.label}
        labelledBy={slot.labelledBy}
        columns={columns}
        dataSource={rows}
        getRowId={(row) => {
          const option = records.get(row);
          return option === undefined ? "" : keyText(option.value);
        }}
        height={FILL_HEIGHT}
        virtualized
        sortableColumns={slot.local}
        selectable={{ rows: "single" }}
        rowSelection={rowSelection}
        infiniteScroll={{
          hasMore: slot.hasMore,
          onLoadMore: slot.loadMore,
          isLoadingMore: slot.busy,
        }}
        emptyTemplate={
          slot.failed
            ? () => <LoadFailed strings={slot.strings} onRetry={slot.retry} />
            : () => null
        }
        onRowClick={(event) => {
          const option = records.get(event.row.row);
          if (option !== undefined) {
            slot.choose(option, null);
          }
        }}
      />
    </GridFrame>
  );
}
