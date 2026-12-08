import type { FieldDefinition } from "@gridkitjs/forms-core";

export type OrderStatus = "placed" | "paid" | "shipped";

export interface Order {
  id: string;
  customer: string;
  price: number;
  status: OrderStatus;
}

/**
 * Statuses in the order they happen, which neither their keys (paid, placed,
 * shipped) nor their labels (Awaiting payment, On its way, Paid) sort into.
 */
export const statusOptions = [
  { value: "placed", label: "Awaiting payment" },
  { value: "paid", label: "Paid" },
  { value: "shipped", label: "On its way" },
] as const;

export const orders: readonly Order[] = [
  { id: "A-1", customer: "Anna", price: 1234.5, status: "shipped" },
  { id: "A-2", customer: "Ben", price: 80, status: "placed" },
  { id: "A-3", customer: "Cleo", price: 15.25, status: "paid" },
  { id: "A-4", customer: "Dev", price: 300, status: "placed" },
];

export const customer = {
  field: "customer",
  label: "Customer",
  type: "string",
  required: true,
} satisfies FieldDefinition<Order>;

export const price = {
  field: "price",
  label: "Price",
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
  options: statusOptions,
} satisfies FieldDefinition<Order>;
