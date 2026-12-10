import { useMemo, useState } from "react";
import { FormsProvider } from "@gridkitjs/forms";
import { DataGrid, type ColumnDefinition } from "@gridkitjs/react";
import { OrderForm } from "./OrderForm";
import {
  customer,
  id,
  ordered,
  orders as initialOrders,
  paid,
  product,
  quantity,
  status,
  unitPrice,
  type Order,
} from "./orders";

// A locale that writes decimals with a comma: "45,9" reads as one number in
// the grid's filter menu, its cells and the form alike.
const LOCALE = "de-DE";

/** The shared definitions spread into columns, each with the grid's own settings beside it. */
const columns: readonly ColumnDefinition<Order>[] = [
  { ...id, width: 110 },
  { ...customer, width: 220 },
  { ...product, width: 170 },
  { ...status, width: 130 },
  { ...quantity, width: 110 },
  { ...unitPrice, width: 130 },
  { ...ordered, width: 140 },
  { ...paid, width: 90 },
];

export default function App() {
  const [orders, setOrders] = useState(initialOrders);
  const [selectedId, setSelectedId] = useState(initialOrders[0]?.id ?? "");
  const rowSelection = useMemo(() => [selectedId], [selectedId]);
  const selected = orders.find((order) => order.id === selectedId);

  return (
    <FormsProvider locale={LOCALE}>
      <main>
        <h1>Orders</h1>
        <p>
          Choose an order to edit it below; saving updates its row. Filter a
          column from its header, typing numbers with a decimal comma. In the
          customer field, F4 opens the customers in a grid.
        </p>
        <DataGrid<Order>
          columns={columns}
          dataSource={orders}
          getRowId={(order) => order.id}
          label="Orders"
          locale={LOCALE}
          borders="horizontal"
          sortableColumns
          filterableColumns
          selectable={{ rows: "single" }}
          rowSelection={rowSelection}
          onRowSelectionChange={({ selection }) => {
            // An empty selection keeps the form on the order it shows.
            if (selection.length > 0) {
              setSelectedId(selection[0]);
            }
          }}
        />
        {selected !== undefined && (
          // Keyed by the order, so choosing another starts the form afresh.
          <OrderForm
            key={selected.id}
            order={selected}
            onSave={(saved) => {
              setOrders((current) =>
                current.map((order) => (order.id === saved.id ? saved : order)),
              );
            }}
          />
        )}
      </main>
    </FormsProvider>
  );
}
