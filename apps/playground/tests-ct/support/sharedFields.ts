import type {
  FieldDefinition,
  Instant,
  PlainDate,
} from "@gridkitjs/forms-core";

export type OrderStatus = "placed" | "paid" | "shipped";

export interface Order {
  id: string;
  customer: string;
  price: number;
  status: OrderStatus;
  discount: number;
  due: PlainDate;
  placed: Instant;
  giftWrap: boolean;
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

/** The first order, which the form specs edit. */
export const annasOrder: Order = {
  id: "A-1",
  customer: "Anna",
  price: 1234.5,
  status: "shipped",
  discount: 0.1,
  due: "2026-03-14",
  placed: "2026-03-01T09:30:00.000Z",
  giftWrap: true,
};

export const orders: readonly Order[] = [
  annasOrder,
  {
    id: "A-2",
    customer: "Ben",
    price: 80,
    status: "placed",
    discount: 0,
    due: "2026-03-20",
    placed: "2026-03-02T14:00:00.000Z",
    giftWrap: false,
  },
  {
    id: "A-3",
    customer: "Cleo",
    price: 15.25,
    status: "paid",
    discount: 0.05,
    due: "2026-03-09",
    placed: "2026-03-03T08:15:00.000Z",
    giftWrap: false,
  },
  {
    id: "A-4",
    customer: "Dev",
    price: 300,
    status: "placed",
    discount: 0,
    due: "2026-04-01",
    placed: "2026-03-04T17:45:00.000Z",
    giftWrap: true,
  },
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

export const discount = {
  field: "discount",
  label: "Discount",
  type: "percent",
  format: { maximumFractionDigits: 1 },
} satisfies FieldDefinition<Order>;

export const due = {
  field: "due",
  label: "Due",
  type: "date",
} satisfies FieldDefinition<Order>;

/** Shown in UTC, so the spec reads the same time in every zone it runs in. */
export const placed = {
  field: "placed",
  label: "Placed",
  type: "dateTime",
  format: { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" },
} satisfies FieldDefinition<Order>;

export const giftWrap = {
  field: "giftWrap",
  label: "Gift wrap",
  type: "boolean",
} satisfies FieldDefinition<Order>;
