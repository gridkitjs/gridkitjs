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
 * A condition's draft holds each operand as canonical text, as
 * `parseFilterOperand` reads it and `formatFilterOperand` writes it: a
 * point for decimals, `yyyy-mm-dd` for a day, the local `yyyy-mm-ddThh:mm`
 * for a moment. The forms boxes read and show values in the user's locale,
 * so each converts between its value and that text here, at its edge.
 */

/** A number box's value for `text`, `null` when it holds none. */
export function numberFromText(
  text: string,
  type: ColumnType | undefined,
): number | null {
  const value = parseFilterOperand(text, type);
  return typeof value === "number" ? value : null;
}

/** The text a number box's `value` stands for. */
export function textFromNumber(
  value: number | null,
  type: ColumnType | undefined,
): string {
  return value === null ? "" : formatFilterOperand(value, type);
}

/** A date box's day for `text`, `null` when it holds none. */
export function plainDateFromText(
  text: string,
  type: ColumnType | undefined,
): PlainDate | null {
  const value = parseFilterOperand(text, type);
  return value instanceof Date ? plainDateFromDate(value) : null;
}

/** The text a date box's day stands for: that day, at local midnight. */
export function textFromPlainDate(
  value: PlainDate | null,
  type: ColumnType | undefined,
): string {
  return value === null
    ? ""
    : formatFilterOperand(dateFromPlainDate(value), type);
}

/** A date-and-time box's moment for `text`, `null` when it holds none. */
export function instantFromText(
  text: string,
  type: ColumnType | undefined,
): Instant | null {
  const value = parseFilterOperand(text, type);
  return value instanceof Date ? instantFromDate(value) : null;
}

/**
 * The text a date-and-time box's moment stands for, written in the
 * runtime's zone whatever zone the box shows it in: the moment is the same.
 */
export function textFromInstant(
  value: Instant | null,
  type: ColumnType | undefined,
): string {
  return value === null
    ? ""
    : formatFilterOperand(dateFromInstant(value), type);
}
