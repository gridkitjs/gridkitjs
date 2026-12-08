import { useMemo } from "react";
import type {
  Amount,
  DateRangeValue,
  FieldWarnings,
  PlainDate,
  WarningRule,
} from "@gridkitjs/forms";
import { useEventReporter } from "../forms/eventLog";
import { createRecordSource } from "../lookup/records";

/** The order every form library demo on the page edits, one field of each kind. */
export interface Order {
  readonly customer: string | null;
  readonly quantity: number | null;
  readonly price: Amount | null;
  readonly delivery: PlainDate | null;
  readonly period: DateRangeValue | null;
  readonly warehouse: string | null;
  readonly tags: string[];
  readonly urgent: boolean;
  readonly account: number | null;
}

/** The order a demo starts from: a warehouse chosen, everything else empty. */
export const STARTING_ORDER: Order = {
  customer: null,
  quantity: null,
  price: null,
  delivery: null,
  period: null,
  warehouse: "skopje",
  tags: [],
  urgent: false,
  account: null,
};

/** The fields each demo puts the library's own `required` rule on, with its text. */
export const REQUIRED_TEXT = {
  customer: "Enter a customer",
  quantity: "Enter a quantity",
  delivery: "Enter a delivery date",
  account: "Enter an account",
} as const;

/** What an order may come to before it passes the customer's credit limit. */
export const CREDIT_LIMIT = 1000;

/**
 * Each demo's warning on Price: the price times the form's quantity over
 * the credit limit. It never blocks the submit.
 */
export const overCreditLimit: WarningRule<Amount, Order> = (
  price,
  { values },
) =>
  price !== null &&
  values.quantity !== null &&
  price.amount * values.quantity > CREDIT_LIMIT
    ? `The order comes to more than the ${String(CREDIT_LIMIT)} EUR credit limit`
    : null;

export const WAREHOUSES = [
  { value: "skopje", label: "Skopje" },
  { value: "bitola", label: "Bitola" },
  { value: "ohrid", label: "Ohrid" },
];

export const TAGS = [
  { value: "fragile", label: "Fragile" },
  { value: "gift", label: "Gift" },
  { value: "express", label: "Express" },
];

/**
 * The account lookup's server, over the playground's customer records,
 * logging each request under `component`: it answers after 150 ms, or
 * 600 ms when `slow`, long enough to submit while a code is being checked.
 */
export function useAccountSource(component: string, slow: boolean) {
  const report = useEventReporter(component);
  return useMemo(
    () =>
      createRecordSource(
        { delay: slow ? 600 : 150 },
        {
          takeFailure: () => false,
          log: (line) => {
            report("request")({ text: line });
          },
        },
      ),
    [slow, report],
  );
}

/**
 * The handlers a demo hands each field's binding, reporting the field's
 * events to the log under `component`, named with the field's label, and
 * what reports a submit the library let through or refused, and the
 * warnings it went through with.
 */
export function useOrderLog(component: string) {
  const reporter = useEventReporter(component);
  return useMemo(
    () => ({
      field: (label: string) => ({
        onChange: reporter(`onChange: ${label}`),
        onCommit: reporter(`onCommit: ${label}`),
        onBlur: reporter(`onBlur: ${label}`),
        onValidate: reporter(`onValidate: ${label}`),
      }),
      submitted: (order: Order) => {
        reporter("submitted")({ value: order });
      },
      refused: (fields: readonly string[]) => {
        reporter("refused")({ text: fields.join(", ") });
      },
      warned: (found: readonly FieldWarnings[]) => {
        reporter("submitted with warnings")({
          text: found
            .flatMap(({ name, messages }) =>
              messages.map((message) => `${name}: ${message.text}`),
            )
            .join("; "),
        });
      },
    }),
    [reporter],
  );
}
