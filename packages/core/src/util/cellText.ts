import {
  dateFormatter,
  dateFromInstant,
  dateFromPlainDate,
  dateParser,
  defaultFormsMessages,
  fieldNumberOptions,
  instantFormatter,
  instantFromDate,
  instantParser,
  numberFormatter,
  numberParser,
  plainDateFromDate,
  runtimeTimeZone,
  todayIn,
  type FieldFormat,
  type FormatContext,
  type ParseContext,
  type ParseResult,
} from "@gridkitjs/forms-core";

import {
  filterOperatorFamily,
  parseFilterOperand,
  type FilterOperatorFamily,
} from "../filterMenu/operators";
import type { ColumnType } from "../types";
import { isEmptyCell, toDate } from "./filterOperators";
import type { FormatLocale } from "./format";

/**
 * What an editor's text reads as on a column: a value to commit, or text
 * the column cannot read, such as `"12abc"` on a number column.
 */
export type CellTextParse =
  | {
      readonly kind: "value";
      readonly value: string | number | boolean | Date | null;
    }
  | { readonly kind: "unreadable" };

/**
 * How typed text reads and writes: in `locale` (the runtime's when absent),
 * with a column's `format`, the same options its cells are formatted with.
 */
export interface CellTextOptions {
  readonly locale?: FormatLocale;
  readonly format?: FieldFormat | undefined;
}

const UNREADABLE: CellTextParse = { kind: "unreadable" };

/** A forms-core parser, as its input would call it. */
type Parse<V> = (text: string, context: ParseContext<V>) => ParseResult<V>;

/** A forms-core formatter, as its input would call it. */
type Format<V> = (value: V | null, context: FormatContext<V>) => string;

function read<V>(parse: Parse<V>, text: string, locale: FormatLocale) {
  const context: ParseContext<V> = {
    defaultParse: (typed) => parse(typed, context),
    locale,
    messages: defaultFormsMessages,
  };
  return parse(text, context);
}

function write<V>(format: Format<V>, value: V, locale: FormatLocale): string {
  const context: FormatContext<V> = {
    defaultFormat: (shown) => format(shown, context),
    locale,
    messages: defaultFormsMessages,
    purpose: "edit",
  };
  return format(value, context);
}

/** The zone a date-time column reads and writes wall clocks in. */
function zoneOf(format: FieldFormat | undefined): string {
  return (
    (format !== undefined && "timeZone" in format
      ? format.timeZone
      : undefined) ?? runtimeTimeZone()
  );
}

/** A reading's value, or `undefined` for text that does not read. */
function valueOf<V>(reading: ParseResult<V>): V | undefined {
  return reading.kind === "value" ? (reading.value ?? undefined) : undefined;
}

/**
 * The value non-blank `text` reads as in `family`, through forms-core but
 * for a boolean, or `undefined` when it does not read.
 */
function readTyped(
  text: string,
  type: ColumnType | undefined,
  family: Exclude<FilterOperatorFamily, "text">,
  { locale, format }: CellTextOptions,
): number | boolean | Date | undefined {
  switch (family) {
    case "boolean": {
      const value = parseFilterOperand(text, type);
      return typeof value === "boolean" ? value : undefined;
    }
    case "number":
      return valueOf(
        read(numberParser(fieldNumberOptions(type, format)), text, locale),
      );
    case "date": {
      if (type === "date") {
        const today = () => todayIn(runtimeTimeZone(), Date.now());
        const day = valueOf(read(dateParser({ today }), text, locale));
        return day === undefined ? undefined : dateFromPlainDate(day);
      }
      const timeZone = zoneOf(format);
      const today = () => todayIn(timeZone, Date.now());
      const instant = valueOf(
        read(instantParser({ timeZone, today }), text, locale),
      );
      return instant === undefined ? undefined : dateFromInstant(instant);
    }
  }
}

/**
 * The value an editor's `text` stands for on a column of `type`, read as
 * the forms inputs read it, in `options.locale` with the column's
 * `options.format`:
 *
 * - Text, and a column with no `type`, keeps the text as typed; `""` stays
 *   `""`.
 * - A number reads with the locale's separators ("1.234,5" in German) and
 *   is rounded to the column's digits (`fieldNumberOptions`): a currency
 *   without a code to two, a percent as the fraction (`"25"` for 0.25).
 * - A date reads in the locale's order ("1.3.2026" in German, "3/1/2026" in
 *   US English) as that local day; ISO (`"2026-03-01"`) reads in every
 *   locale.
 * - A date-time or time reads a date and a time as that moment in
 *   `format.timeZone`, or the runtime's zone without one.
 * - A boolean reads `"true"` or `"false"`.
 *
 * On every column but text, empty text (spaces included) is `null`, a blank
 * cell, and text that does not read as the column's kind is `unreadable`.
 */
export function parseCellText(
  text: string,
  type: ColumnType | undefined,
  options: CellTextOptions = {},
): CellTextParse {
  const family = filterOperatorFamily(type);
  if (family === "text") {
    return { kind: "value", value: text };
  }
  if (text.trim() === "") {
    return { kind: "value", value: null };
  }
  const value = readTyped(text, type, family, options);
  return value === undefined ? UNREADABLE : { kind: "value", value };
}

/**
 * `value` as a `Date`, when it is one or a string naming one. A `yyyy-mm-dd`
 * string is that local day, as `parseCellText` reads it, where
 * `new Date("2024-03-01")` reads midnight in UTC, which is the day before
 * west of it.
 */
export function cellDate(value: unknown): Date | undefined {
  if (typeof value === "string") {
    const local = parseFilterOperand(value.trim(), "date");
    if (local instanceof Date) {
      return local;
    }
  }
  return toDate(value);
}

/**
 * The text an editor starts with for `value` on a column of `type`:
 * `parseCellText`'s inverse, written as the forms inputs write a value
 * being edited, in `options.locale` with the column's `options.format`.
 * A blank value is `""`; a number has no grouping ("1234,5" in German) and
 * a percent is the number shown (`"25"` for 0.25); a date is the day in
 * the locale's order, and a date-time or time its date and time in
 * `format.timeZone` or the runtime's zone. Anything else, a value of
 * another kind included, is `String(value)`.
 */
export function formatCellEditText(
  value: unknown,
  type: ColumnType | undefined,
  { locale, format }: CellTextOptions = {},
): string {
  if (isEmptyCell(value)) {
    return "";
  }
  switch (filterOperatorFamily(type)) {
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        ? write(
            numberFormatter(fieldNumberOptions(type, format)),
            value,
            locale,
          )
        : String(value);
    case "date": {
      const date = cellDate(value);
      if (date === undefined) {
        return String(value);
      }
      return type === "date"
        ? write(dateFormatter(), plainDateFromDate(date), locale)
        : write(
            instantFormatter({ timeZone: zoneOf(format) }),
            instantFromDate(date),
            locale,
          );
    }
    default:
      return String(value);
  }
}

/**
 * Whether committing `next` over `current` on a column of `type` would
 * change nothing: both blank (`null`, `undefined`, `""`), the same instant
 * on a date column, or the same value by `Object.is`.
 */
export function sameCellValue(
  current: unknown,
  next: unknown,
  type: ColumnType | undefined,
): boolean {
  if (isEmptyCell(current) && isEmptyCell(next)) {
    return true;
  }
  if (filterOperatorFamily(type) === "date") {
    const a = cellDate(current);
    const b = cellDate(next);
    if (a !== undefined && b !== undefined) {
      return a.getTime() === b.getTime();
    }
  }
  return Object.is(current, next);
}
