import { useEffect, useRef, useState } from "react";
import type { ColumnDefinition, SerializedGridState } from "@gridkitjs/core";
import {
  DataGrid,
  serializeGridState,
  type DataGridApi,
  type DataGridProps,
} from "@gridkitjs/react";

export interface OrderRow {
  Id: number;
  Region: string;
  Price: number;
  Cost: number;
  Opened: Date;
  Shipped: Date;
  Due: Date;
}

const columns: readonly ColumnDefinition<OrderRow>[] = [
  { field: "Id", type: "number", width: 60 },
  { field: "Region", width: 110 },
  { field: "Price", type: "number", width: 90 },
  { field: "Cost", type: "currency", width: 90 },
  { field: "Opened", type: "date", width: 110 },
  { field: "Shipped", type: "dateTime", width: 170 },
  { field: "Due", type: "date", width: 110 },
];

/** An order passing every condition of `SAVED_FILTER`, which each other row fails once. */
const passing: Omit<OrderRow, "Id"> = {
  Region: "Westfield",
  Price: 12.5,
  Cost: 15,
  Opened: new Date("2026-02-28T23:00:00.000Z"),
  Shipped: new Date("2026-03-01T09:30:00.000Z"),
  Due: new Date("2026-03-09T23:00:00.000Z"),
};

const rows: readonly OrderRow[] = [
  { ...passing, Id: 1 },
  { ...passing, Id: 2, Price: 12 },
  { ...passing, Id: 3, Cost: 25 },
  { ...passing, Id: 4, Opened: new Date("2026-03-01T23:00:00.000Z") },
  { ...passing, Id: 5, Shipped: new Date("2026-03-01T07:59:00.000Z") },
  { ...passing, Id: 6, Due: new Date("2026-03-11T23:00:00.000Z") },
  { ...passing, Id: 7, Region: "East" },
  {
    ...passing,
    Id: 8,
    Region: "Northwest",
    Due: new Date("2026-03-19T23:00:00.000Z"),
  },
];

/**
 * The filter of a state as `serializeGridState` writes it, its dates with a
 * time and a `Z`: the one `@gridkitjs/core`'s saved-state test restores.
 */
const SAVED_FILTER = `{
  "version": 1,
  "filter": [
    {
      "kind": "group",
      "combinator": "and",
      "entries": [
        { "kind": "operator", "columnId": "Price", "operator": "eq", "value": 12.5 },
        { "kind": "operator", "columnId": "Cost", "operator": "between", "value": [10, 20] }
      ]
    },
    { "kind": "operator", "columnId": "Opened", "operator": "eq", "value": "2026-02-28T23:00:00.000Z" },
    { "kind": "operator", "columnId": "Shipped", "operator": "gt", "value": "2026-03-01T08:00:00.000Z" },
    {
      "kind": "operator",
      "columnId": "Due",
      "operator": "in",
      "value": ["2026-03-09T23:00:00.000Z", "2026-03-19T23:00:00.000Z"]
    },
    { "kind": "operator", "columnId": "Region", "operator": "contains", "value": "west" }
  ]
}`;

export type SavedFilterGridProps = Omit<
  DataGridProps<OrderRow>,
  "columns" | "dataSource" | "getRowId" | "onFilterChange" | "ref"
> & {
  /** Whether the grid starts by restoring `SAVED_FILTER`. */
  readonly restore?: boolean;
};

/**
 * Orders of every column type in a filterable grid. "Save state" writes the
 * filter `serializeGridState` saves to `saved` as JSON, and `changes` counts
 * the filter changes `onFilterChange` reports. `props` override the
 * defaults.
 */
export default function SavedFilterGrid({
  restore = false,
  ...props
}: SavedFilterGridProps) {
  const gridRef = useRef<DataGridApi<OrderRow>>(null);
  const [saved, setSaved] = useState("");
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    if (restore) {
      gridRef.current?.restoreState(
        JSON.parse(SAVED_FILTER) as Partial<SerializedGridState<OrderRow>>,
      );
    }
  }, [restore]);

  return (
    <div>
      <DataGrid
        ref={gridRef}
        label="Orders"
        filterableColumns
        {...props}
        columns={columns}
        dataSource={rows}
        getRowId={(row) => String(row.Id)}
        onFilterChange={() => {
          setChanges((count) => count + 1);
        }}
      />
      <button
        type="button"
        onClick={() => {
          const api = gridRef.current;
          if (api !== null) {
            setSaved(JSON.stringify(serializeGridState(api.getState()).filter));
          }
        }}
      >
        Save state
      </button>
      <output data-testid="saved">{saved}</output>
      <output data-testid="changes">{changes}</output>
    </div>
  );
}
