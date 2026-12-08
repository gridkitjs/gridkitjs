import { useLayoutEffect, useMemo, useRef, useState, useEffect } from "react";
import { xlsxWriter } from "@gridkitjs/export-xlsx";
import {
  DataGrid,
  excelFilter,
  type AggregateState,
  type ColumnDefinition,
  type DataGridApi,
  type ToolbarEntry,
} from "@gridkitjs/react";
import {
  customer,
  delivery,
  discount,
  id,
  notes,
  ordered,
  paid,
  product,
  quantity,
  status,
  total,
  unitPrice,
  type Order,
} from "./orders";
import { clearView, loadView, saveView } from "./savedView";

/** A column whose values are amounts or dates: filtered by conditions (between, at least), not ticked off a list. */
const conditions = { filterMenu: { ui: "simple" } } as const;

/** The shared definitions spread into columns, each with the grid's own settings beside it. */
const columns: readonly ColumnDefinition<Order>[] = [
  { ...id, width: 120, pinned: "start", hideable: false },
  { ...customer, width: 210, pinned: "start" },
  { ...product, width: 170 },
  { ...status, width: 140 },
  { ...quantity, width: 120, ...conditions },
  { ...unitPrice, width: 140, ...conditions },
  { ...discount, width: 120, ...conditions },
  { ...ordered, width: 150, ...conditions },
  { ...delivery, width: 150, ...conditions },
  { ...paid, width: 100 },
  { ...notes, width: 240, hidden: true },
  { ...total, width: 160, pinned: "end", ...conditions },
];

const aggregates: AggregateState<Order> = [
  { columnId: "id", fn: "count", id: "Orders" },
  { columnId: "quantity", fn: "sum" },
  { columnId: "total", fn: "sum" },
];

const exportWriters = [
  xlsxWriter({
    sheetName: "Orders",
    headerRows: () => ["Orders", `Exported ${new Date().toLocaleString()}`, ""],
  }),
];

const PAGE_SIZES = [15, 30, 50];

/** Booleans as the form's checkbox reads them in display mode, in place of the grid's "true" and "false". */
const messages = { booleanTrue: "Yes", booleanFalse: "No" };

export interface OrdersGridProps {
  readonly orders: readonly Order[];
  readonly locale: string;
  /** The order the detail panel shows, selected in the grid. */
  readonly selectedId: string | null;
  readonly onSelect: (orderId: string | null) => void;
  readonly onOpen: (orderId: string) => void;
  readonly onNewOrder: () => void;
}

/**
 * The orders, searchable, sortable, filterable by checklist or condition,
 * grouped by status on demand, paged, with the total pinned at the end and
 * summed in the footer. The view the user arranges (sort, filters, columns,
 * grouping, page size) is saved to `localStorage` on every change and put
 * back when the grid mounts; "Reset view" drops it.
 */
export function OrdersGrid({
  orders,
  locale,
  selectedId,
  onSelect,
  onOpen,
  onNewOrder,
}: OrdersGridProps) {
  const gridRef = useRef<DataGridApi<Order>>(null);
  // A new generation mounts the grid afresh, on its default view.
  const [generation, setGeneration] = useState(0);
  const [viewChanges, setViewChanges] = useState(0);
  const rowSelection = useMemo(
    () => (selectedId === null ? [] : [selectedId]),
    [selectedId],
  );

  useLayoutEffect(() => {
    const saved = loadView<Order>();
    if (saved !== undefined) {
      gridRef.current?.restoreState(saved);
    }
  }, [generation]);

  // Saved after the render the change causes, once the grid's state holds it.
  useEffect(() => {
    const state = gridRef.current?.getState();
    if (viewChanges > 0 && state !== undefined) {
      saveView(state);
    }
  }, [viewChanges]);

  const viewChanged = () => {
    setViewChanges((count) => count + 1);
  };

  const items: readonly ToolbarEntry<Order>[] = [
    "search",
    {
      type: "item",
      id: "orders.new",
      label: "New order",
      onSelect: onNewOrder,
    },
    "separator",
    "filter.clearAll",
    "sort.clearAll",
    "column.choose",
    {
      type: "item",
      id: "view.byStatus",
      label: "By status",
      checked: ({ state }) =>
        state.groupBy.some((entry) => entry.columnId === "status"),
      onSelect: ({ actions }) => {
        actions.toggleGroupBy("status");
      },
    },
    {
      type: "item",
      id: "view.reset",
      label: "Reset view",
      onSelect: () => {
        clearView();
        setGeneration((count) => count + 1);
      },
    },
    "spacer",
    "export",
  ];

  return (
    <DataGrid<Order>
      key={generation}
      ref={gridRef}
      {...excelFilter}
      columns={columns}
      dataSource={orders}
      getRowId={(order) => order.id}
      label="Orders"
      locale={locale}
      messages={messages}
      borders="horizontal"
      resizeMode="fixed"
      sortableColumns
      resizableColumns
      reorderableColumns
      groupableColumns
      contextMenu
      defaultColumnSort={[{ columnId: "ordered", direction: "desc" }]}
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: PAGE_SIZES[0] ?? 15 }}
      pager={{ sizeOptions: PAGE_SIZES, variant: "numbered" }}
      aggregates={aggregates}
      toolbar={{ label: "Orders toolbar", items }}
      export={{ fileName: "orders" }}
      exportWriters={exportWriters}
      selectable={{ rows: "single" }}
      rowSelection={rowSelection}
      onRowSelectionChange={({ selection }) => {
        onSelect(selection[0] ?? null);
      }}
      onRowDoubleClick={({ row }) => {
        onOpen(row.rowId);
      }}
      onColumnSortChange={viewChanged}
      onFilterChange={viewChanged}
      onColumnSizingChange={viewChanged}
      onColumnOrderChange={viewChanged}
      onColumnVisibilityChange={viewChanged}
      onColumnPinningChange={viewChanged}
      onGroupByChange={viewChanged}
      onGroupExpansionChange={viewChanged}
      onPaginationChange={viewChanged}
    />
  );
}
