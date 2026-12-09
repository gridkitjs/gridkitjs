import { fieldNumberOptions } from "@gridkitjs/forms-core";

import type { GridMessages } from "../messages";
import type { AggregateSpec, ColumnDefinition, ColumnType } from "../types";
import { optionLabel } from "./columnOptions";
import { isoDate } from "./dates";
import { isDateType } from "./filterOperators";

/** The locale(s) values are formatted for — `undefined` is the runtime's own. */
export type FormatLocale = string | readonly string[] | undefined;

type FormatOptions = Intl.NumberFormatOptions | Intl.DateTimeFormatOptions;

/**
 * The fields `Date.prototype.toLocaleString` and its date-/time-only
 * siblings print, so a column given a `locale` but no `format` reads as
 * those would in that locale. `Intl.DateTimeFormat` with no fields at all
 * prints the date alone, which suits `"date"` but would drop the time from a
 * date-and-time column.
 */
const DATE_FIELDS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
};
const TIME_FIELDS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
};
const DATE_TIME_FIELDS: Intl.DateTimeFormatOptions = {
  ...DATE_FIELDS,
  ...TIME_FIELDS,
};

/** Stands in for an absent `format` as a `WeakMap` key. */
const NO_FORMAT: FormatOptions = {};

/**
 * Formatters already built, keyed first by the column's `format` object and
 * then by type and locale. Building an `Intl` formatter costs far more than
 * using one, and a grid formats every visible cell on every render, so each
 * distinct (type, locale, format) gets one formatter for the life of the
 * page. Weakly keyed on `format` so that a column definition thrown away
 * takes its formatters with it.
 */
const formatters = new WeakMap<
  FormatOptions,
  Map<string, Intl.NumberFormat | Intl.DateTimeFormat>
>();

function cached<Formatter extends Intl.NumberFormat | Intl.DateTimeFormat>(
  format: FormatOptions | undefined,
  key: string,
  create: () => Formatter,
): Formatter {
  const owner = format ?? NO_FORMAT;
  let byKey = formatters.get(owner);
  if (byKey === undefined) {
    byKey = new Map();
    formatters.set(owner, byKey);
  }
  const existing = byKey.get(key);
  if (existing !== undefined) {
    // Each key is only ever filled by the `create` of the same kind.
    return existing as Formatter;
  }
  const formatter = create();
  byKey.set(key, formatter);
  return formatter;
}

function localeKey(locale: FormatLocale): string {
  return typeof locale === "string" ? locale : (locale?.join(",") ?? "");
}

function isNumericType(type: ColumnType | undefined): boolean {
  return (
    type === "number" ||
    type === "decimal" ||
    type === "currency" ||
    type === "percent"
  );
}

/**
 * The options a numeric `type` displays with: `fieldNumberOptions`, which
 * the forms number inputs read with too, so a cell and a typed value agree
 * on the currency, digits and percent. `useGrouping` stays the column's own,
 * since `Intl` reads its strings (`"min2"`) where a field reads only on or
 * off.
 */
function numberOptions(
  type: ColumnType | undefined,
  format: Intl.NumberFormatOptions | undefined,
): Intl.NumberFormatOptions {
  const options: Intl.NumberFormatOptions = fieldNumberOptions(type, format);
  return format?.useGrouping === undefined
    ? options
    : { ...options, useGrouping: format.useGrouping };
}

/**
 * The fields a date `type` prints. A column's own `format` replaces them
 * rather than merging in: `dateStyle`/`timeStyle` refuse to be combined with
 * individual fields, and a format naming only a month means only a month.
 */
function dateOptions(
  type: ColumnType | undefined,
  format: Intl.DateTimeFormatOptions | undefined,
): Intl.DateTimeFormatOptions {
  if (format !== undefined) {
    return format;
  }
  if (type === "date") return DATE_FIELDS;
  if (type === "time") return TIME_FIELDS;
  return DATE_TIME_FIELDS;
}

function formatNumber(
  value: number | bigint,
  type: ColumnType | undefined,
  format: FormatOptions | undefined,
  locale: FormatLocale,
): string {
  const formatter = cached(
    format,
    `number|${type ?? ""}|${localeKey(locale)}`,
    () =>
      new Intl.NumberFormat(
        locale,
        numberOptions(type, format as Intl.NumberFormatOptions | undefined),
      ),
  );
  return formatter.format(value);
}

function formatDate(
  value: Date,
  type: ColumnType | undefined,
  format: FormatOptions | undefined,
  locale: FormatLocale,
): string {
  // `Intl.DateTimeFormat` throws on an invalid date rather than printing one.
  if (Number.isNaN(value.getTime())) {
    return String(value);
  }
  const formatter = cached(
    format,
    `date|${type ?? ""}|${localeKey(locale)}`,
    () =>
      new Intl.DateTimeFormat(
        locale,
        dateOptions(type, format as Intl.DateTimeFormatOptions | undefined),
      ),
  );
  return formatter.format(value);
}

/**
 * Anything without a reading of its own. A plain object or an array is
 * written out as JSON, since `String` would make every one of them
 * `"[object Object]"`. One JSON cannot write — a cycle, a `bigint` inside
 * — is left at that `"[object Object]"` after all. A function is named
 * rather than printed, since `String` would print its source.
 */
function formatOther(value: unknown): string {
  if (typeof value === "function") {
    return "(function)";
  }
  if (typeof value === "object" && value !== null) {
    try {
      return JSON.stringify(value);
    } catch {
      return Object.prototype.toString.call(value);
    }
  }
  return String(value);
}

/**
 * The text a value reads as in `column` — what a cell shows when the column
 * has no `cellTemplate`, and what an export or a print writes, so the two
 * cannot disagree.
 *
 * A `valueFormatter` decides outright. `null`/`undefined` read `""`. A
 * value one of the column's `options` holds reads as that option's label,
 * whatever its type; a value none holds reads as it would without them.
 * Otherwise a boolean reads `"true"`/`"false"` — or
 * `messages.booleanTrue`/`booleanFalse` when given, for a grid speaking
 * another language — a string as it is, but for a date column's ISO dates
 * below, a plain object or array as JSON.
 *
 * Dates and numbers are formatted through `Intl` only once asked to — the
 * column has a `format`, or a `locale` is given. Until then they print as a
 * grid always printed them, so adopting this changes nothing on screen: a
 * `Date` through `toLocaleString()`, a number as-is (`1234.5`, never
 * `1,234.5`). Once asked:
 *
 * - A `Date` → `Intl.DateTimeFormat`: the date alone under `"date"`, the time
 *   alone under `"time"`, both otherwise.
 * - An ISO date string (`"2026-03-01"`, `"2026-03-01T09:30:00Z"`) under a
 *   `"date"`, `"dateTime"` or `"time"` type → the same, as the `Date` it
 *   names: a day without a time is that local day. Until asked, and under
 *   any other type, a string prints as it is.
 * - A number under a numeric `type` → `Intl.NumberFormat`: `"currency"` with
 *   a currency symbol once `format.currency` names one (two fraction digits
 *   until then), `"percent"` reading `0.25` as 25 %. Under any other type it
 *   is still printed as-is, the way a number id should be.
 *
 * `format` and `locale` go to the `Intl` constructor unchanged, so any
 * option it accepts is honoured.
 */
export function formatCellValue<Row>(
  value: unknown,
  column: ColumnDefinition<Row, unknown>,
  locale?: FormatLocale,
  row?: Row,
  messages?: Pick<GridMessages, "booleanTrue" | "booleanFalse">,
): string {
  if (column.valueFormatter !== undefined) {
    return column.valueFormatter(value, row);
  }
  if (value === null || value === undefined) {
    return "";
  }
  const label = optionLabel(column.options, value);
  if (label !== undefined) {
    return label;
  }
  if (typeof value === "boolean" && messages !== undefined) {
    return value ? messages.booleanTrue : messages.booleanFalse;
  }
  const { type, format } = column;
  const formatted = format !== undefined || locale !== undefined;
  if (value instanceof Date) {
    return formatted
      ? formatDate(value, type, format, locale)
      : value.toLocaleString();
  }
  if (
    formatted &&
    (typeof value === "number" || typeof value === "bigint") &&
    isNumericType(type)
  ) {
    return formatNumber(value, type, format, locale);
  }
  if (typeof value === "string") {
    const date = formatted && isDateType(type) ? isoDate(value) : undefined;
    return date === undefined ? value : formatDate(date, type, format, locale);
  }
  return formatOther(value);
}

/**
 * Whose rules an aggregate result formats by: the column's, unless the
 * result is plainly not one of the column's values. A `count` or
 * `countDistinct` is a number of rows — a count of a currency column is 12,
 * not $12.00 — and a number reduced from a column whose `type` is not
 * numeric (the sum of a column left untyped) is still a number to read as
 * one, unless the column's own `valueFormatter` claims it. A `sum` or `avg`
 * is no value an option holds, even when it equals an option's key, so it
 * reads without the column's `options`.
 */
function aggregateFormatColumn<Row>(
  value: unknown,
  spec: AggregateSpec<Row>,
  column: ColumnDefinition<Row, unknown> | undefined,
): ColumnDefinition<Row, unknown> {
  const plain: ColumnDefinition<Row, unknown> = {
    field: spec.columnId,
    type: "number",
  };
  if (
    column === undefined ||
    spec.fn === "count" ||
    spec.fn === "countDistinct"
  ) {
    return plain;
  }
  const numeric = typeof value === "number" || typeof value === "bigint";
  if (
    column.valueFormatter === undefined &&
    numeric &&
    !isNumericType(column.type)
  ) {
    return plain;
  }
  return column.options !== undefined &&
    (spec.fn === "sum" || spec.fn === "avg")
    ? { ...column, options: undefined }
    : column;
}

/**
 * The text an aggregate result reads as — a footer cell, a group's subtotal
 * — through `formatCellValue`, so once a `format` or `locale` asks for it a
 * `sum` of a currency column reads as currency and a `max` of a date column
 * as a date. `column` is `undefined` for a spec naming a column the grid
 * does not have, which then formats by its value alone.
 *
 * Until then a numeric result reads through `toLocaleString()`, with digit
 * grouping, where a cell prints its number as-is: that is how a grid has
 * always shown its totals, and a sum easily runs into the thousands. A
 * result one of the column's options holds, a `min` or `max`, still reads
 * as its label. A boolean `min` or `max` reads in `messages` when given,
 * as the column's cells do.
 */
export function formatAggregateValue<Row>(
  value: unknown,
  spec: AggregateSpec<Row>,
  column: ColumnDefinition<Row, unknown> | undefined,
  locale?: FormatLocale,
  messages?: Pick<GridMessages, "booleanTrue" | "booleanFalse">,
): string {
  const target = aggregateFormatColumn(value, spec, column);
  if (
    typeof value === "number" &&
    target.valueFormatter === undefined &&
    target.format === undefined &&
    locale === undefined &&
    optionLabel(target.options, value) === undefined
  ) {
    return value.toLocaleString();
  }
  return formatCellValue(value, target, locale, undefined, messages);
}

/**
 * The text a group's own value reads as — a group header's name, and the
 * label an export writes for it: as the grouped column's cells read it,
 * except that a missing value reads `messages.blankGroupValue` ("(blank)"),
 * since an empty label would leave the group looking unnamed rather than
 * named "nothing".
 */
export function formatGroupValue<Row>(
  value: unknown,
  column: ColumnDefinition<Row, unknown>,
  locale: FormatLocale,
  messages: Pick<
    GridMessages,
    "booleanTrue" | "booleanFalse" | "blankGroupValue"
  >,
): string {
  return value === null || value === undefined
    ? messages.blankGroupValue
    : formatCellValue(value, column, locale, undefined, messages);
}
