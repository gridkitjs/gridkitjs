import { useState } from "react";
import {
  DefinedField,
  Form,
  FormLayout,
  ToggleGroup,
  type ToggleOption,
} from "@gridkitjs/forms";
import { DataGrid, type ColumnDefinition } from "@gridkitjs/react";
import {
  customer,
  discount,
  due,
  giftWrap,
  initialOrders,
  placed,
  price,
  status,
  type Order,
} from "./sharedFieldOrders";

/** The locales the demo is shown in. */
export type SharedFieldsLocale = "en-US" | "de-DE";

const locales: readonly ToggleOption<SharedFieldsLocale>[] = [
  { value: "en-US", label: "English (US)" },
  { value: "de-DE", label: "Deutsch" },
];

/** The definitions spread into columns, each with the grid's own settings beside it. */
const columns: readonly ColumnDefinition<Order>[] = [
  { field: "id", label: "Order", width: 80 },
  { ...customer, width: 120 },
  { ...price, width: 120 },
  { ...status, width: 160 },
  { ...discount, width: 100 },
  { ...due, width: 130 },
  { ...placed, width: 190 },
  { ...giftWrap, width: 100 },
];

/**
 * The selected order's form, drawn from the same definitions as the grid's
 * columns. The fields start from the order's values and gather their
 * changes; a submit the form lets through hands the order back with them.
 */
function OrderForm({
  order,
  locale,
  onSave,
}: {
  readonly order: Order;
  readonly locale: SharedFieldsLocale;
  readonly onSave: (order: Order) => void;
}) {
  const [changes, setChanges] = useState<Partial<Order>>({});
  const change = (next: Partial<Order>) => {
    setChanges((current) => ({ ...current, ...next }));
  };

  return (
    <Form
      aria-label={`Order ${order.id}`}
      locale={locale}
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ ...order, ...changes });
      }}
    >
      <FormLayout columns={2}>
        <DefinedField
          definition={customer}
          row={order}
          defaultValue={order.customer}
          onChange={({ value }) => {
            change({ customer: value });
          }}
        />
        <DefinedField
          definition={price}
          row={order}
          defaultValue={order.price}
          onChange={({ value }) => {
            change({ price: value });
          }}
        />
        <DefinedField
          definition={status}
          row={order}
          defaultValue={order.status}
          onChange={({ value }) => {
            change({ status: value });
          }}
        />
        <DefinedField
          definition={discount}
          row={order}
          defaultValue={order.discount}
          onChange={({ value }) => {
            change({ discount: value });
          }}
        />
        <DefinedField
          definition={due}
          row={order}
          defaultValue={order.due}
          onChange={({ value }) => {
            change({ due: value });
          }}
        />
        <DefinedField
          definition={placed}
          row={order}
          defaultValue={order.placed}
          onChange={({ value }) => {
            change({ placed: value });
          }}
        />
        <DefinedField
          definition={giftWrap}
          row={order}
          defaultValue={order.giftWrap}
          onChange={({ value }) => {
            change({ giftWrap: value });
          }}
        />
      </FormLayout>
      <div>
        <button
          type="submit"
          className="rounded border border-gridkit-line px-3 py-1 text-sm hover:border-gridkit-hover-line"
        >
          Save order {order.id}
        </button>
      </div>
    </Form>
  );
}

/**
 * An order grid and, in a panel beside it, a form editing the selected
 * order, both built from the field definitions in `sharedFieldOrders.ts`:
 * the grid spreads them into its columns, the form draws a `DefinedField`
 * for each. Saving the form writes the order back to its row. The locale
 * switch above them reaches the grid, its filter menu and the form alike.
 */
export function SharedFieldsDemo() {
  const [locale, setLocale] = useState<SharedFieldsLocale>("en-US");
  const [orders, setOrders] = useState(initialOrders);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = orders.find((order) => order.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup
        aria-label="Locale"
        options={locales}
        appearance="segmented"
        required
        value={locale}
        onChange={({ value }) => {
          if (value !== null) {
            setLocale(value);
          }
        }}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <DataGrid
          columns={columns}
          dataSource={orders}
          getRowId={(order) => order.id}
          label="Orders"
          locale={locale}
          sortableColumns
          filterableColumns
          selectable={{ rows: "single" }}
          onRowSelectionChange={({ selected: chosen }) => {
            setSelectedId(chosen[0]?.row.id ?? null);
          }}
        />
        <aside aria-label="Edit order">
          {selected === null ? (
            <p className="text-sm text-gridkit-fg-muted">
              Select an order to edit it.
            </p>
          ) : (
            <OrderForm
              // Another order starts the uncontrolled fields from its values.
              key={selected.id}
              order={selected}
              locale={locale}
              onSave={(saved) => {
                setOrders((current) =>
                  current.map((order) =>
                    order.id === saved.id ? saved : order,
                  ),
                );
              }}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
