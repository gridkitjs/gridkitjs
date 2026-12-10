import type { FieldDefinition, PlainDate } from "@gridkitjs/forms-core";
import { customers, type Customer } from "../lookup/records";

export type OrderStatus =
  "draft" | "confirmed" | "shipped" | "delivered" | "cancelled";

/**
 * An order as the back office keeps it. `customer` repeats the name of the
 * customer `customerId` points at, so the grid can show, search and filter
 * it; `total` is worked out from the lines with `orderTotal`. `null` is a
 * field left empty, which the grid shows as a blank cell.
 */
export interface Order {
  readonly id: string;
  readonly customerId: number | null;
  readonly customer: string | null;
  readonly product: ProductId | null;
  readonly quantity: number | null;
  readonly unitPrice: number | null;
  readonly discount: number | null;
  readonly total: number | null;
  readonly status: OrderStatus | null;
  readonly ordered: PlainDate | null;
  readonly delivery: PlainDate | null;
  readonly paid: boolean | null;
  readonly notes: string | null;
}

/** The fields the order form edits: every field but the id and those worked out from others. */
export type OrderValues = Omit<Order, "id" | "customer" | "total">;

/** The products an order may be for, each with its list price in euros. */
export const PRODUCTS = [
  { value: "desk", label: "Standing desk", price: 489 },
  { value: "chair", label: "Office chair", price: 239 },
  { value: "monitor", label: "27-inch monitor", price: 329 },
  { value: "lamp", label: "Desk lamp", price: 45.9 },
  { value: "dock", label: "Laptop dock", price: 159 },
  { value: "headset", label: "Wireless headset", price: 119.5 },
  { value: "keyboard", label: "Mechanical keyboard", price: 89 },
  { value: "cabinet", label: "Filing cabinet", price: 210 },
] as const;

export type ProductId = (typeof PRODUCTS)[number]["value"];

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
  options: PRODUCTS.map(({ value, label }) => ({ value, label })),
} satisfies FieldDefinition<Order>;

export const quantity = {
  field: "quantity",
  label: "Quantity",
  type: "number",
  format: { maximumFractionDigits: 0 },
  required: true,
  validate: (value) =>
    typeof value === "number" && (value < 1 || !Number.isInteger(value))
      ? "Order at least one whole unit"
      : null,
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

export const discount = {
  field: "discount",
  label: "Discount",
  type: "percent",
  format: { maximumFractionDigits: 1 },
  validate: (value) =>
    typeof value === "number" && (value < 0 || value > 0.5)
      ? "A discount is between 0 % and 50 %"
      : null,
} satisfies FieldDefinition<Order>;

export const total = {
  field: "total",
  label: "Total",
  type: "currency",
  format: { currency: "EUR" },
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
    { value: "cancelled", label: "Cancelled" },
  ],
} as const satisfies FieldDefinition<Order>;

export const ordered = {
  field: "ordered",
  label: "Ordered",
  type: "date",
  format: { dateStyle: "medium" },
  required: true,
} satisfies FieldDefinition<Order>;

export const delivery = {
  field: "delivery",
  label: "Delivery",
  type: "date",
  format: { dateStyle: "medium" },
} satisfies FieldDefinition<Order>;

export const paid = {
  field: "paid",
  label: "Paid",
  type: "boolean",
} satisfies FieldDefinition<Order>;

export const notes = {
  field: "notes",
  label: "Notes",
  type: "string",
} satisfies FieldDefinition<Order>;

/** What the order's lines come to after its discount, in cents rounded; `null` until quantity and price are known. */
export function orderTotal({
  quantity: units,
  unitPrice: price,
  discount: off,
}: Pick<OrderValues, "quantity" | "unitPrice" | "discount">): number | null {
  if (units === null || price === null) {
    return null;
  }
  return Math.round(units * price * (1 - (off ?? 0)) * 100) / 100;
}

const CREDIT_LIMITS = [2_000, 5_000, 10_000, 25_000];

/** What a customer's open orders may come to, in euros, before an order passes it. */
export function creditLimit(customerId: number): number {
  return CREDIT_LIMITS[customerId % CREDIT_LIMITS.length] ?? 5_000;
}

/** The customer `customerId` names, or `undefined` for none. */
export function customerById(customerId: number | null): Customer | undefined {
  return customerId === null
    ? undefined
    : customers.find((entry) => entry.id === customerId);
}

/** `values` as the order `orderId` names, with the customer's name and the total worked out. */
export function orderFromValues(orderId: string, values: OrderValues): Order {
  return {
    ...values,
    id: orderId,
    customer: customerById(values.customerId)?.name ?? null,
    total: orderTotal(values),
  };
}

/** The form's fields of `order`. */
export function valuesOfOrder(order: Order): OrderValues {
  return {
    customerId: order.customerId,
    product: order.product,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    discount: order.discount,
    status: order.status,
    ordered: order.ordered,
    delivery: order.delivery,
    paid: order.paid,
    notes: order.notes,
  };
}

/** The id the next new order takes: one past the highest number in use. */
export function nextOrderId(orders: readonly Order[]): string {
  const highest = Math.max(
    0,
    ...orders.map((order) => Number(order.id.slice(3))),
  );
  return `SO-${String(highest + 1)}`;
}
