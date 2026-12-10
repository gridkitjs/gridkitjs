import type { PlainDate, WarningRule } from "@gridkitjs/forms";
import { z } from "zod";

/**
 * The order's rules. An empty input gives `null`, so each required field
 * accepts `null` and then refuses it with its message: the input type
 * matches the form's values, the output type has no `null`.
 */
export const orderSchema = z.object({
  customer: z
    .string()
    .nullable()
    .pipe(z.string({ error: "Enter a customer" })),
  quantity: z
    .number()
    .nullable()
    .pipe(z.number({ error: "Enter a quantity" }).max(1000, "At most 1000")),
  price: z
    .number()
    .nullable()
    .pipe(z.number({ error: "Enter a price" })),
  delivery: z.custom<PlainDate>().nullable(),
  warehouse: z.string().nullable(),
  urgent: z.boolean(),
});

export type OrderInput = z.input<typeof orderSchema>;
export type Order = z.output<typeof orderSchema>;

export const STARTING_ORDER: OrderInput = {
  customer: null,
  quantity: null,
  price: null,
  delivery: null,
  warehouse: "skopje",
  urgent: false,
};

export const WAREHOUSES = [
  { value: "skopje", label: "Skopje" },
  { value: "bitola", label: "Bitola" },
  { value: "ohrid", label: "Ohrid" },
];

const CREDIT_LIMIT = 1000;

/** Price's warning: the order comes to more than the credit limit. It never blocks the submit. */
export const overCreditLimit: WarningRule<number, OrderInput> = (
  price,
  { values },
) =>
  price !== null &&
  values.quantity !== null &&
  price * values.quantity > CREDIT_LIMIT
    ? `The order comes to more than the ${String(CREDIT_LIMIT)} EUR credit limit`
    : null;
