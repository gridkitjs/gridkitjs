import type { NumberOptions } from "../number/options";

/**
 * The kind of value a field holds, as a grid column and a form field both
 * name it: what it sorts, filters and exports as in a grid, and which input
 * edits it in a form.
 */
export type FieldType =
  | "string"
  | "number"
  | "decimal"
  | "currency"
  | "percent"
  | "date"
  | "dateTime"
  | "time"
  | "boolean";

/**
 * `Intl` options for how a field's values read as text: number options for
 * a numeric type, date options for a date or time one. The same options
 * that write a value also read typed text back.
 */
export type FieldFormat = Intl.NumberFormatOptions | Intl.DateTimeFormatOptions;

/** Without a `format.currency` there is no symbol to show, only the digits a price has. */
const CURRENCY_DIGITS: NumberOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

/**
 * The number options a field of `type` reads and writes with, its `format`
 * laid over the type's own, so `{ maximumFractionDigits: 0 }` on a currency
 * keeps the currency and changes only the digits:
 *
 * - `"currency"` with `format.currency` is that currency
 *   (`style: "currency"`); without one it has two fixed fraction digits.
 * - `"percent"` is a percent, its value the fraction (0.25 for 25 %).
 * - Any other type takes `format` as given.
 *
 * Every other `Intl` option in `format` is kept. `useGrouping` is read as a
 * field reads it, off only when `false`.
 */
export function fieldNumberOptions(
  type: FieldType | undefined,
  format: FieldFormat | undefined,
): NumberOptions {
  const { useGrouping, ...given } = (format ?? {}) as Intl.NumberFormatOptions;
  const own: NumberOptions =
    useGrouping === undefined
      ? given
      : { ...given, useGrouping: useGrouping !== false };
  switch (type) {
    case "currency":
      return own.currency === undefined
        ? { ...CURRENCY_DIGITS, ...own }
        : { style: "currency", ...own };
    case "percent":
      return { style: "percent", ...own };
    default:
      return own;
  }
}
