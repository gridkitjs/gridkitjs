import type { Validator, ValidatorContext } from "../validation/validators";
import {
  formatDate,
  formatDateTime,
  formatInstant,
  formatTime,
} from "./format";
import {
  comparePeriods,
  formatPeriod,
  type Period,
  type PeriodGranularity,
} from "./period";
import {
  compareDates,
  compareDateTimes,
  compareInstants,
  compareTimes,
  type Instant,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
} from "./values";

/** How one value type orders and writes its limits. */
interface LimitType<V> {
  readonly compare: (a: V, b: V) => number;
  readonly write: (limit: V, context: ValidatorContext) => string;
}

/** A value before `min` is `messages.tooEarly`, after `max` `messages.tooLate`, the limit written by `type`. */
function limitRule<V>(
  type: LimitType<V>,
  limit: V,
  side: "min" | "max",
): Validator<V> {
  return (value, context) => {
    if (value === null) {
      return null;
    }
    const order = type.compare(value, limit);
    if (side === "min" && order < 0) {
      return {
        text: context.messages.tooEarly(type.write(limit, context)),
        code: "tooEarly",
      };
    }
    if (side === "max" && order > 0) {
      return {
        text: context.messages.tooLate(type.write(limit, context)),
        code: "tooLate",
      };
    }
    return null;
  };
}

const dates = (options?: Intl.DateTimeFormatOptions): LimitType<PlainDate> => ({
  compare: compareDates,
  write: (limit, { locale }) => formatDate(limit, locale, options),
});

const times = (options?: Intl.DateTimeFormatOptions): LimitType<PlainTime> => ({
  compare: compareTimes,
  write: (limit, { locale }) => formatTime(limit, locale, options),
});

const dateTimes = (
  options?: Intl.DateTimeFormatOptions,
): LimitType<PlainDateTime> => ({
  compare: compareDateTimes,
  write: (limit, { locale }) => formatDateTime(limit, locale, options),
});

const instants = (
  timeZone: string,
  options?: Intl.DateTimeFormatOptions,
): LimitType<Instant> => ({
  compare: compareInstants,
  write: (limit, { locale }) => formatInstant(limit, timeZone, locale, options),
});

/**
 * A day before `min` is `messages.tooEarly`, "Enter Mar 1, 2026 or later",
 * the limit in display form (`displayFormat`, the field's, else
 * `dateStyle: "medium"`) in the validator's locale. Inclusive; `null`
 * passes.
 */
export function minDateRule(
  min: PlainDate,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<PlainDate> {
  return limitRule(dates(displayFormat), min, "min");
}

/** A day after `max` is `messages.tooLate`, "Enter Mar 31, 2026 or earlier"; otherwise as `minDateRule`. */
export function maxDateRule(
  max: PlainDate,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<PlainDate> {
  return limitRule(dates(displayFormat), max, "max");
}

/** A time of day before `min` is `messages.tooEarly`; as `minDateRule`. */
export function minTimeRule(
  min: PlainTime,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<PlainTime> {
  return limitRule(times(displayFormat), min, "min");
}

/** A time of day after `max` is `messages.tooLate`; as `maxDateRule`. */
export function maxTimeRule(
  max: PlainTime,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<PlainTime> {
  return limitRule(times(displayFormat), max, "max");
}

/** A wall clock before `min` is `messages.tooEarly`; as `minDateRule`. */
export function minDateTimeRule(
  min: PlainDateTime,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<PlainDateTime> {
  return limitRule(dateTimes(displayFormat), min, "min");
}

/** A wall clock after `max` is `messages.tooLate`; as `maxDateRule`. */
export function maxDateTimeRule(
  max: PlainDateTime,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<PlainDateTime> {
  return limitRule(dateTimes(displayFormat), max, "max");
}

/** A moment before `min` is `messages.tooEarly`, the limit written in `timeZone`; as `minDateRule`. */
export function minInstantRule(
  min: Instant,
  timeZone: string,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<Instant> {
  return limitRule(instants(timeZone, displayFormat), min, "min");
}

/** A moment after `max` is `messages.tooLate`, the limit written in `timeZone`; as `maxDateRule`. */
export function maxInstantRule(
  max: Instant,
  timeZone: string,
  displayFormat?: Intl.DateTimeFormatOptions,
): Validator<Instant> {
  return limitRule(instants(timeZone, displayFormat), max, "max");
}

const periods = <G extends PeriodGranularity>(): LimitType<Period<G>> => ({
  compare: comparePeriods,
  write: (limit, { locale, messages }) => formatPeriod(limit, locale, messages),
});

/**
 * A period before `min` is `messages.tooEarly`, "Enter Q2 2026 or later",
 * the limit as display mode writes it, in the validator's locale.
 * Inclusive; `null` passes.
 */
export function minPeriodRule<G extends PeriodGranularity>(
  min: Period<G>,
): Validator<Period<G>> {
  return limitRule(periods<G>(), min, "min");
}

/** A period after `max` is `messages.tooLate`; as `minPeriodRule`. */
export function maxPeriodRule<G extends PeriodGranularity>(
  max: Period<G>,
): Validator<Period<G>> {
  return limitRule(periods<G>(), max, "max");
}

/**
 * A day `isDateDisabled` marks is `messages.dateUnavailable`, "This date
 * isn't available". For a wall clock, its day is checked. `null` passes.
 */
export function availableDateRule<V extends PlainDate | PlainDateTime>(
  isDateDisabled: (date: PlainDate) => boolean,
): Validator<V> {
  return (value, { messages }) =>
    value !== null && isDateDisabled(value.slice(0, 10) as PlainDate)
      ? { text: messages.dateUnavailable, code: "dateUnavailable" }
      : null;
}
