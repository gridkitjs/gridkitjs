import type { ColumnType } from "@gridkitjs/core";
import {
  formatFilterOperand,
  parseFilterOperand,
} from "@gridkitjs/core/renderer";
import {
  dateFromInstant,
  dateFromPlainDate,
  instantFromDate,
  plainDateFromDate,
  type Instant,
  type PlainDate,
} from "@gridkitjs/forms-core";

/*
 * A cell holds what `dataSource` gives it: a number, a `Date` or text
 * naming one, a boolean. The forms inputs hold values of their own (a
 * `PlainDate`, an `Instant`), so each editor converts between the two here,
 * at its edge, as the filter menu's boxes do.
 */

/** The number a number cell holds, `null` for a blank or one naming none. */
export function numberOfCell(
  value: unknown,
  type: ColumnType | undefined,
): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value !== "string") {
    return null;
  }
  const parsed = parseFilterOperand(value, type);
  return typeof parsed === "number" ? parsed : null;
}

/** The moment a date or date-time cell names, `null` for a blank or none. */
function dateOfCell(value: unknown, type: ColumnType | undefined): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }
  const parsed = parseFilterOperand(formatFilterOperand(value, type), type);
  return parsed instanceof Date ? parsed : null;
}

/** The local day a date cell names. */
export function plainDateOfCell(
  value: unknown,
  type: ColumnType | undefined,
): PlainDate | null {
  const date = dateOfCell(value, type);
  return date === null ? null : plainDateFromDate(date);
}

/** The moment a date-time cell names. */
export function instantOfCell(
  value: unknown,
  type: ColumnType | undefined,
): Instant | null {
  const date = dateOfCell(value, type);
  return date === null ? null : instantFromDate(date);
}

/**
 * What a cell holding `current` takes for `date`: a `Date`, or, where the
 * cell holds its dates as text, the text `parseFilterOperand` reads.
 */
function cellOfDate(
  date: Date | null,
  current: unknown,
  type: ColumnType | undefined,
): Date | string | null {
  if (date === null) {
    return null;
  }
  return typeof current === "string" ? formatFilterOperand(date, type) : date;
}

/** What a date cell holding `current` takes for `day`: that day at local midnight. */
export function cellOfPlainDate(
  day: PlainDate | null,
  current: unknown,
  type: ColumnType | undefined,
): Date | string | null {
  return cellOfDate(
    day === null ? null : dateFromPlainDate(day),
    current,
    type,
  );
}

/** What a date-time cell holding `current` takes for `moment`. */
export function cellOfInstant(
  moment: Instant | null,
  current: unknown,
  type: ColumnType | undefined,
): Date | string | null {
  return cellOfDate(
    moment === null ? null : dateFromInstant(moment),
    current,
    type,
  );
}
