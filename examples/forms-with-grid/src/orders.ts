import type { FieldDefinition, PlainDate } from "@gridkitjs/forms";
import type { LookupOption, LookupPicker } from "@gridkitjs/forms-lookup";

export interface Customer {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly city: string;
}

/** An order. `customer` repeats the name of the customer `customerId` points at, so the grid can show, sort and filter it. */
export interface Order {
  readonly id: string;
  readonly customerId: number;
  readonly customer: string;
  readonly product: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly status: string;
  readonly ordered: PlainDate;
  readonly paid: boolean;
}

export const customers: readonly Customer[] = [
  { id: 1, code: "C-0001", name: "Acme Trading Ltd", city: "Skopje" },
  { id: 2, code: "C-0002", name: "Balkan Foods LLC", city: "Bitola" },
  { id: 3, code: "C-0003", name: "Cedar Imports DOO", city: "Ohrid" },
  { id: 4, code: "C-0004", name: "Danube Logistics AG", city: "Vienna" },
  { id: 5, code: "C-0005", name: "Elbe Maschinenbau GmbH", city: "Dresden" },
  { id: 6, code: "C-0006", name: "Fjord Office AS", city: "Bergen" },
];

export const orders: readonly Order[] = [
  {
    id: "SO-1001",
    customerId: 1,
    customer: "Acme Trading Ltd",
    product: "desk",
    quantity: 4,
    unitPrice: 489,
    status: "confirmed",
    ordered: "2026-11-03",
    paid: true,
  },
  {
    id: "SO-1002",
    customerId: 5,
    customer: "Elbe Maschinenbau GmbH",
    product: "lamp",
    quantity: 25,
    unitPrice: 45.9,
    status: "shipped",
    ordered: "2026-11-12",
    paid: false,
  },
  {
    id: "SO-1003",
    customerId: 2,
    customer: "Balkan Foods LLC",
    product: "headset",
    quantity: 12,
    unitPrice: 119.5,
    status: "draft",
    ordered: "2026-11-20",
    paid: false,
  },
  {
    id: "SO-1004",
    customerId: 4,
    customer: "Danube Logistics AG",
    product: "monitor",
    quantity: 8,
    unitPrice: 329,
    status: "delivered",
    ordered: "2026-10-28",
    paid: true,
  },
  {
    id: "SO-1005",
    customerId: 6,
    customer: "Fjord Office AS",
    product: "chair",
    quantity: 10,
    unitPrice: 239.99,
    status: "confirmed",
    ordered: "2026-12-01",
    paid: false,
  },
];

/*
 * The field definitions the grid's columns spread and the form's
 * DefinedFields draw, so a field's label, format, options and rules are
 * written once.
 */

export const id = {
  field: "id",
  label: "Order",
  type: "string",
} satisfies FieldDefinition<Order>;

export const customer = {
  field: "customer",
  label: "Customer",
  type: "string",
  required: true,
} satisfies FieldDefinition<Order>;

export const product = {
  field: "product",
  label: "Product",
  type: "string",
  required: true,
  options: [
    { value: "desk", label: "Standing desk" },
    { value: "chair", label: "Office chair" },
    { value: "monitor", label: "27-inch monitor" },
    { value: "lamp", label: "Desk lamp" },
    { value: "headset", label: "Wireless headset" },
  ],
} satisfies FieldDefinition<Order>;

export const quantity = {
  field: "quantity",
  label: "Quantity",
  type: "number",
  format: { maximumFractionDigits: 0 },
  required: true,
  validate: (value) =>
    typeof value === "number" && value < 1 ? "Order at least one unit" : null,
} satisfies FieldDefinition<Order>;

export const unitPrice = {
  field: "unitPrice",
  label: "Unit price",
  type: "currency",
  format: { currency: "EUR" },
  required: true,
  validate: (value) =>
    typeof value === "number" && value < 0
      ? "A price cannot be negative"
      : null,
} satisfies FieldDefinition<Order>;

export const status = {
  field: "status",
  label: "Status",
  type: "string",
  required: true,
  options: [
    { value: "draft", label: "Draft" },
    { value: "confirmed", label: "Confirmed" },
    { value: "shipped", label: "Shipped" },
    { value: "delivered", label: "Delivered" },
  ],
} satisfies FieldDefinition<Order>;

export const ordered = {
  field: "ordered",
  label: "Ordered",
  type: "date",
  format: { dateStyle: "medium" },
  required: true,
} satisfies FieldDefinition<Order>;

export const paid = {
  field: "paid",
  label: "Paid",
  type: "boolean",
} satisfies FieldDefinition<Order>;

export function customerOption(
  record: Customer,
): LookupOption<number, Customer> {
  return {
    value: record.id,
    label: record.code,
    description: record.name,
    columns: { city: record.city },
    data: record,
  };
}

/** The customer lookup's picker, opened with F4: every customer in a grid, searched by name or city. */
export const customerPicker: LookupPicker<number, Customer> = {
  rows: customers,
  toOption: customerOption,
  columns: [
    { field: "code", label: "Code", width: 110 },
    { field: "name", label: "Name", width: 240 },
    { field: "city", label: "City", width: 140 },
  ],
  searchFields: [
    { id: "name", label: "Name" },
    { id: "city", label: "City" },
  ],
  gridProps: { sortableColumns: true },
};
