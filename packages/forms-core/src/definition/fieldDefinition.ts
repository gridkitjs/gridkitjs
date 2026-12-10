import type { ChoiceOption } from "../choice/options";
import type { NumberOptions } from "../number/options";
import type { FieldPath } from "./fieldPath";

/**
 * The kind of value a field holds, as a grid column and a form field both
 * name it: what it sorts, filters and exports as in a grid, and which input
 * edits it in a form. A minor release may add a type, so a `switch` over it
 * needs a `default`.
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

/**
 * One field of a record, as a grid column and a form field both describe
 * it. A grid's column definition extends it, so one definition spreads into
 * a column with the grid's own settings beside it (`{ ...price, width: 120 }`)
 * and describes the form field that edits the same value.
 *
 * The functions receive the record as `row`: in a grid the cell's row, in a
 * form the record being edited. It is `undefined` where there is none: a
 * record a form is creating, or a value in a grid that no single row owns.
 */
export interface FieldDefinition<Row> {
  /**
   * Path to the value in a record: a key of `Row`, or `"Parent.Child"` for a
   * leaf one level inside a nested object. Any string still compiles: the
   * union exists to drive autocomplete, not to lock the definition down.
   */
  field: FieldPath<Row> | (string & {});
  /**
   * The field's name as plain text: a form field's label, and a grid
   * column's name. A grid's header shows it when there is no header
   * template, and anything that needs the name as text rather than markup,
   * a screen-reader announcement or an export, reads it even when there is
   * one, since a template's output need not be text at all.
   */
  label?: string | undefined;
  /**
   * The kind of value it holds: what a grid column sorts, filters, aligns
   * and reads as text by, and which input edits it in a form. Absent, a
   * grid column has none: it sorts as the grid's `compareValues` does
   * without a type, two numbers or two `Date`s by value and any other pair
   * as text.
   */
  type?: FieldType | undefined;
  /**
   * `Intl` options for how its values read as text: number options for a
   * numeric `type`, date options for a date or time one. Number options are
   * laid over the type's own (`fieldNumberOptions`). The same options read
   * typed text back. In a grid they apply with the grid's `locale` (the
   * grid's `formatCellValue` lists the defaults each `type` starts from),
   * and setting either is what turns that formatting on: without them,
   * numbers print as they are and dates through `toLocaleString()`.
   */
  format?: FieldFormat | undefined;
  /**
   * Turns a value into the text shown for it, in place of `format` and
   * `type`. A grid applies it wherever the column's values are shown as
   * text, its cells and its aggregates, and passes `row` as `undefined` for
   * an aggregate result or a group header's value. A form field shows it
   * while it does not have focus; the text to edit stays the input's own.
   */
  valueFormatter?:
    ((value: unknown, row: Row | undefined) => string) | undefined;
  /**
   * Turns typed text into the value, the inverse of `valueFormatter`. It
   * cannot refuse: text it cannot read becomes a value `validate` refuses,
   * such as `NaN`. Absent, `type` picks the reading, in a grid as its
   * `parseCellText` reads. A grid reads an editor's text through it on
   * commit, and always passes the cell's row.
   */
  valueParser?: ((text: string, row: Row | undefined) => unknown) | undefined;
  /**
   * Checks a value about to be kept: a message refuses it, `null` accepts
   * it. A grid asks before it commits an edit and keeps the editor open
   * showing the message; it does not ask for a value equal to the cell's
   * own, which closes the editor unreported. A grid always passes the
   * cell's row.
   */
  validate?:
    ((value: unknown, row: Row | undefined) => string | null) | undefined;
  /**
   * The values it may hold, each with its label, in the order they are
   * offered. Having them makes it a choice field, whose value is one
   * option's `value`; `type` still says what kind of value those are. A
   * grid column shows the option's label wherever it reads a cell as text,
   * sorts in this order with values no option holds after them, and
   * filters by equals, does not equal and the blank tests.
   */
  options?: readonly ChoiceOption[] | undefined;
  /**
   * Whether it must hold a value: an empty one is refused. A grid refuses
   * to commit an edit that leaves a cell empty, unless it was empty before.
   */
  required?: boolean | undefined;
}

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
