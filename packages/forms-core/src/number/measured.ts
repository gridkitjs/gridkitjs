import { unreadable, type ParseResult } from "../parse";
import {
  numberToDecimal,
  roundDecimal,
  type NumberLike,
  type RoundingMode,
} from "./decimal";

/** A number and the code of what it counts: an amount and its currency, a quantity and its unit. */
export interface Measured<V extends NumberLike> {
  readonly number: V;
  readonly code: string;
}

/** How `readMeasured` reads a number and a code. */
export interface MeasuredOptions {
  /** The most fraction digits a number in `code` keeps, or `null` for every digit. */
  readonly fractionDigits: (code: string) => number | null;
  /** `"halfExpand"` by default. */
  readonly roundingMode?: RoundingMode | undefined;
  /** The message for a number with no code: "Choose a currency". */
  readonly missingCode: string;
}

/**
 * `value` rounded to `fractionDigits` digits after the point by `mode`, in
 * its own type: a JS number stays a number, a decimal string a string.
 * `null` digits leave it as it is.
 */
export function roundNumberValue<V extends NumberLike>(
  value: V,
  fractionDigits: number | null,
  mode: RoundingMode = "halfExpand",
): V {
  if (fractionDigits === null) {
    return value;
  }
  if (typeof value === "number") {
    const rounded = roundDecimal(numberToDecimal(value), fractionDigits, mode);
    return (rounded === numberToDecimal(value) ? value : Number(rounded)) as V;
  }
  return roundDecimal(value, fractionDigits, mode) as V;
}

/**
 * The value a number and a code make: `null` while the number is empty,
 * whatever the code (a currency stays chosen for the next amount);
 * unreadable when a number has no code; otherwise the number rounded to
 * the code's fraction digits, so a change to a currency with fewer decimals
 * rounds the amount in the same change.
 */
export function readMeasured<V extends NumberLike>(
  number: V | null,
  code: string | null,
  options: MeasuredOptions,
): ParseResult<Measured<V>> {
  if (number === null) {
    return { kind: "value", value: null };
  }
  if (code === null) {
    return unreadable(options.missingCode);
  }
  return {
    kind: "value",
    value: {
      number: roundNumberValue(
        number,
        options.fractionDigits(code),
        options.roundingMode,
      ),
      code,
    },
  };
}

/** What Intl calls a currency: its sign and its name. */
export interface CurrencyNames {
  /** `"€"`, `"US$"` in `en-CA`; the code where the locale has no sign. */
  readonly symbol: string;
  /** `"Euro"`; the code where Intl has no name. */
  readonly name: string;
}

/**
 * A currency's sign and name in `locale`, from `Intl.NumberFormat` and
 * `Intl.DisplayNames`, for a currency picker's options. A code Intl does
 * not know gives itself for both.
 */
export function currencyNames(
  currency: string,
  locale: Intl.LocalesArgument,
): CurrencyNames {
  try {
    const symbol = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
    })
      .formatToParts(0)
      .find((part) => part.type === "currency")?.value;
    const name = new Intl.DisplayNames(locale, { type: "currency" }).of(
      currency,
    );
    return { symbol: symbol ?? currency, name: name ?? currency };
  } catch {
    return { symbol: currency, name: currency };
  }
}

/** What Intl calls a unit: its short sign and its long name. */
export interface UnitNames {
  /** `"kg"`. */
  readonly short: string;
  /** `"kilogram"`. */
  readonly long: string;
}

function unitText(
  unit: string,
  locale: Intl.LocalesArgument,
  unitDisplay: "short" | "long",
): string {
  return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay })
    .formatToParts(1)
    .filter((part) => part.type === "unit")
    .map((part) => part.value)
    .join("")
    .trim();
}

/**
 * An Intl unit's short sign and long name in `locale` ("kg", "kilogram"),
 * from Intl's unit formatting of one, for a unit picker's options. A unit
 * Intl does not know gives itself for both.
 */
export function unitNames(
  unit: string,
  locale: Intl.LocalesArgument,
): UnitNames {
  try {
    return {
      short: unitText(unit, locale, "short") || unit,
      long: unitText(unit, locale, "long") || unit,
    };
  } catch {
    return { short: unit, long: unit };
  }
}
