import {
  DataGrid,
  type ColumnDefinition,
  type DataGridProps,
} from "@gridkitjs/react";
import { customer, orders, price, status, type Order } from "./sharedFields";

/** The shared definitions spread into columns, the grid's own settings beside them. */
const spreadColumns: readonly ColumnDefinition<Order>[] = [
  { ...customer, width: 120 },
  { ...price, width: 120 },
  { ...status, width: 160 },
];

/** The same columns written out by hand, as a grid without shared definitions has them. */
const handWrittenColumns: readonly ColumnDefinition<Order>[] = [
  {
    field: "customer",
    label: "Customer",
    type: "string",
    required: true,
    width: 120,
  },
  {
    field: "price",
    label: "Price",
    type: "currency",
    format: { currency: "EUR" },
    required: true,
    validate: (value) =>
      typeof value === "number" && value < 0
        ? "A price cannot be negative"
        : null,
    width: 120,
  },
  {
    field: "status",
    label: "Status",
    type: "string",
    options: [
      { value: "placed", label: "Awaiting payment" },
      { value: "paid", label: "Paid" },
      { value: "shipped", label: "On its way" },
    ],
    width: 160,
  },
];

export type SharedFieldsGridProps = Omit<
  DataGridProps<Order>,
  "columns" | "dataSource" | "getRowId" | "ref"
> & {
  /** Whether the columns are spread from the shared definitions or written out by hand. */
  readonly columns: "spread" | "handWritten";
};

/**
 * The orders in a sortable, filterable grid in `en-US`, its columns built
 * from the definitions in `sharedFields.ts` or written out the same by
 * hand, so a spec can check the two behave alike. `props` override the
 * defaults.
 */
export default function SharedFieldsGrid({
  columns,
  ...props
}: SharedFieldsGridProps) {
  return (
    <DataGrid
      label="Orders"
      columns={columns === "spread" ? spreadColumns : handWrittenColumns}
      dataSource={orders}
      getRowId={(order) => order.id}
      locale="en-US"
      sortableColumns
      filterableColumns
      {...props}
    />
  );
}
