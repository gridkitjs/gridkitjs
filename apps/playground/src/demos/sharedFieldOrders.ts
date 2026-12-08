import type {
  FieldDefinition,
  Instant,
  PlainDate,
} from "@gridkitjs/forms-core";

export type OrderStatus = "placed" | "paid" | "shipped";

/**
 * An order as a form writes it: dates as `PlainDate` and `Instant`
 * strings, and `null` where a field is left empty, which the grid shows
 * as a blank cell.
 */
export interface Order {
  id: string;
  customer: string | null;
  price: number | null;
  status: OrderStatus | null;
  discount: number | null;
  due: PlainDate | null;
  placed: Instant | null;
  giftWrap: boolean | null;
}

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
  required: true,
  options: [
    { value: "placed", label: "Awaiting payment" },
    { value: "paid", label: "Paid" },
    { value: "shipped", label: "On its way" },
  ],
} as const satisfies FieldDefinition<Order>;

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

export const due = {
  field: "due",
  label: "Due",
  type: "date",
  format: { dateStyle: "medium" },
} satisfies FieldDefinition<Order>;

export const placed = {
  field: "placed",
  label: "Placed",
  type: "dateTime",
  format: { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" },
  required: true,
} satisfies FieldDefinition<Order>;

export const giftWrap = {
  field: "giftWrap",
  label: "Gift wrap",
  type: "boolean",
} satisfies FieldDefinition<Order>;

export const initialOrders: readonly Order[] = [
  {
    id: "A-1",
    customer: "Anna",
    price: 1234.5,
    status: "shipped",
    discount: 0.1,
    due: "2026-03-14",
    placed: "2026-03-01T09:30:00.000Z",
    giftWrap: true,
  },
  {
    id: "A-2",
    customer: "Ben",
    price: 80,
    status: "placed",
    discount: null,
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
    due: null,
    placed: "2026-03-03T08:15:00.000Z",
    giftWrap: false,
  },
  {
    id: "A-4",
    customer: "Dev",
    price: 300,
    status: "placed",
    discount: 0.2,
    due: "2026-04-01",
    placed: "2026-03-04T17:45:00.000Z",
    giftWrap: true,
  },
  {
    id: "A-5",
    customer: "Eli",
    price: 42.9,
    status: "shipped",
    discount: null,
    due: "2026-03-11",
    placed: "2026-03-05T11:05:00.000Z",
    giftWrap: false,
  },
  {
    id: "A-6",
    customer: "Fay",
    price: 2150,
    status: "paid",
    discount: 0.125,
    due: "2026-03-28",
    placed: "2026-03-06T16:20:00.000Z",
    giftWrap: null,
  },
];
