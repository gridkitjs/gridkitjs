import type { FormsMessages } from "../messages/formsMessages";
import {
  resolveRange,
  type NoFlags,
  type Range,
  type RangeBounds,
  type RangeKind,
  type RangeValue,
} from "../range/range";
import type { SpanFormatter } from "../range/rules";
import { dateTimeFormat, formatDate, formatTime } from "./format";
import {
  resolveDateRule,
  sameRule,
  type DateRuleContext,
  type RelativeDateRule,
} from "./relative";
import {
  addDays,
  compareDates,
  compareDateTimes,
  compareInstants,
  compareTimes,
  daysBetween,
  epochOfInstant,
  epochOfWallClock,
  minutesOfDay,
  plainDateTime,
  type Instant,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
} from "./values";
import {
  exactInstantOf,
  startOfDayIn,
  type TimeZoneDisambiguation,
} from "./zone";

/** A range of days, stored half-open: `end` is the day after the last. */
export type DateRange = Range<PlainDate>;

/** A time range's flag: its end is on the day after its start (22:00 to 06:00). */
export interface OvernightFlags {
  readonly overnight: boolean;
}

/** A range of times of day, which may cross midnight. */
export type TimeRange = Range<PlainTime, OvernightFlags>;

/** What a time range kind is told: whether an end before its start means the next day. */
export interface TimeRangeContext {
  readonly overnight: boolean;
}

/** A date-time range's one zone, with what its rules need. */
export interface ZonedRangeContext extends DateRuleContext {
  readonly timeZone: string;
  readonly disambiguation: TimeZoneDisambiguation;
}

/**
 * Days, stored half-open: the end shown is the last day, the end stored
 * the day after, so 1 to 31 March stores `end: "2026-04-01"` and one day
 * shown is not an empty range. Span in days. Its rules resolve against
 * today; two rules are one when they are equal by value.
 */
export const dateRangeKind: RangeKind<
  PlainDate,
  NoFlags,
  number,
  DateRuleContext,
  RelativeDateRule
> = {
  compare: compareDates,
  orient: (start, end) =>
    compareDates(end, start) >= 0
      ? { kind: "ordered", flags: {} }
      : { kind: "reversed" },
  openFlags: {},
  span: (start, end) => daysBetween(start, end),
  compareSpans: (a, b) => a - b,
  toStoredEnd: (shown) => addDays(shown, 1),
  toShownEnd: (stored) => addDays(stored, -1),
  resolve: resolveDateRule,
  sameRule,
};

/**
 * Times of day. An end before its start is the next day ("overnight")
 * when the context allows it, else reversed; a range ending at midnight
 * crosses into the next day too. The end shown is the end stored
 * (09:00 to 17:00 stores `end: "17:00"`). Span in wall-clock minutes.
 */
export const timeRangeKind: RangeKind<
  PlainTime,
  OvernightFlags,
  number,
  TimeRangeContext
> = {
  compare: compareTimes,
  orient: (start, end, { overnight }) => {
    if (compareTimes(end, start) >= 0) {
      return { kind: "ordered", flags: { overnight: false } };
    }
    return overnight
      ? { kind: "ordered", flags: { overnight: true } }
      : { kind: "reversed" };
  },
  openFlags: { overnight: false },
  span: (start, end, { overnight }) =>
    minutesOfDay(end) - minutesOfDay(start) + (overnight ? 24 * 60 : 0),
  compareSpans: (a, b) => a - b,
};

/** Milliseconds between two wall clocks in a zone: 23 hours across the night clocks go forward. */
function zonedSpan(
  start: PlainDateTime,
  end: PlainDateTime,
  { timeZone, disambiguation }: ZonedRangeContext,
): number {
  return (
    epochOfInstant(exactInstantOf(end, timeZone, disambiguation)) -
    epochOfInstant(exactInstantOf(start, timeZone, disambiguation))
  );
}

/**
 * Wall clocks, measured in the range's one zone: 29 March 2026 in Berlin,
 * midnight to midnight, is 23 hours. The end shown is the end stored. A
 * rule resolves to the start of its days. Span in milliseconds.
 */
export const dateTimeRangeKind: RangeKind<
  PlainDateTime,
  NoFlags,
  number,
  ZonedRangeContext,
  RelativeDateRule
> = {
  compare: compareDateTimes,
  orient: (start, end) =>
    compareDateTimes(end, start) >= 0
      ? { kind: "ordered", flags: {} }
      : { kind: "reversed" },
  openFlags: {},
  span: (start, end, _flags, context) => zonedSpan(start, end, context),
  compareSpans: (a, b) => a - b,
  resolve: (rule, context) => {
    const { start, end } = resolveDateRule(rule, context);
    return {
      start: start === null ? null : plainDateTime(start, "00:00"),
      end: end === null ? null : plainDateTime(end, "00:00"),
    };
  },
  sameRule,
};

/**
 * Exact moments; the zone is the one they are typed in, and where a
 * rule's days start. Span in milliseconds.
 */
export const instantRangeKind: RangeKind<
  Instant,
  NoFlags,
  number,
  ZonedRangeContext,
  RelativeDateRule
> = {
  compare: compareInstants,
  orient: (start, end) =>
    compareInstants(end, start) >= 0
      ? { kind: "ordered", flags: {} }
      : { kind: "reversed" },
  openFlags: {},
  span: (start, end) => epochOfInstant(end) - epochOfInstant(start),
  compareSpans: (a, b) => a - b,
  resolve: (rule, context) => {
    const { start, end } = resolveDateRule(rule, context);
    return {
      start: start === null ? null : startOfDayIn(start, context.timeZone),
      end: end === null ? null : startOfDayIn(end, context.timeZone),
    };
  },
  sameRule,
};

/**
 * The days a date range input's value stands for now: its ends, or its
 * rule resolved against `context.today()`. For code that needs the days
 * outside an event (a grid filter at filter time), and to turn a rule
 * into fixed dates: `setValue(resolveDateRange(value, context))`.
 */
export function resolveDateRange(
  value: RangeValue<PlainDate, NoFlags, RelativeDateRule>,
  context: DateRuleContext,
): DateRange {
  return resolveRange(dateRangeKind, value, context);
}

/** The times days picked in a calendar get: the start of the first day and the start of the day after the last, by default. */
export interface DefaultTimes {
  readonly start: PlainTime;
  readonly end: PlainTime;
}

const MIDNIGHTS: DefaultTimes = { start: "00:00", end: "00:00" };

/**
 * Days picked as a wall-clock range: the first day at `times.start`, the
 * stored end (the day after the last) at `times.end`. 29 March picked
 * alone is 29 March 00:00 to 30 March 00:00.
 */
export function daysToDateTimeRange(
  days: DateRange,
  times: DefaultTimes = MIDNIGHTS,
): Range<PlainDateTime> {
  return {
    start: days.start === null ? null : plainDateTime(days.start, times.start),
    end: days.end === null ? null : plainDateTime(days.end, times.end),
  };
}

/** Days picked as a range of moments in `timeZone`, as `daysToDateTimeRange` picks the wall clocks. */
export function daysToInstantRange(
  days: DateRange,
  timeZone: string,
  times: DefaultTimes = MIDNIGHTS,
  disambiguation: TimeZoneDisambiguation = "compatible",
): Range<Instant> {
  const { start, end } = daysToDateTimeRange(days, times);
  return {
    start:
      start === null ? null : exactInstantOf(start, timeZone, disambiguation),
    end: end === null ? null : exactInstantOf(end, timeZone, disambiguation),
  };
}

/** How a range writes its display text. */
export interface RangeTextOptions {
  readonly locale: Intl.LocalesArgument;
  readonly messages: FormsMessages;
  readonly displayFormat?: Intl.DateTimeFormatOptions | undefined;
}

/**
 * A date range as display mode writes it, inclusive: `formatRange` of the
 * start and the end shown ("Mar 1 – 31, 2026"), one day once ("Mar 14,
 * 2026"), and an open end as `messages.rangeFrom` or `rangeUpTo`.
 */
export function formatDateRange(
  range: DateRange,
  options: RangeTextOptions & { readonly bounds?: RangeBounds | undefined },
): string {
  const { locale, messages, displayFormat } = options;
  const write = (date: PlainDate) => formatDate(date, locale, displayFormat);
  const { start } = range;
  const end =
    range.end !== null && (options.bounds ?? "[)") === "[)"
      ? addDays(range.end, -1)
      : range.end;
  if (start === null || end === null) {
    if (start !== null) {
      return messages.rangeFrom(write(start));
    }
    return end === null ? "" : messages.rangeUpTo(write(end));
  }
  if (compareDates(start, end) === 0) {
    return write(start);
  }
  const at = (date: PlainDate) =>
    epochOfWallClock(plainDateTime(date, "00:00"));
  return dateTimeFormat(locale, {
    ...(displayFormat ?? { dateStyle: "medium" }),
    timeZone: "UTC",
  }).formatRange(at(start), at(end));
}

/**
 * A time range as display mode writes it: the two times joined by
 * `messages.rangeSeparator`, with `messages.rangeNextDay` after an
 * overnight end ("22:00 – 06:00 +1"); an open end as `rangeFrom` or
 * `rangeUpTo`. `formatRange` is not used: for times on two days it writes
 * the dates too.
 */
export function formatTimeRange(
  range: TimeRange,
  options: RangeTextOptions,
): string {
  const { locale, messages, displayFormat } = options;
  const write = (time: PlainTime) => formatTime(time, locale, displayFormat);
  const { start, end } = range;
  if (start === null || end === null) {
    if (start !== null) {
      return messages.rangeFrom(write(start));
    }
    return end === null ? "" : messages.rangeUpTo(write(end));
  }
  const text = `${write(start)} ${messages.rangeSeparator} ${write(end)}`;
  return range.overnight ? `${text} ${messages.rangeNextDay}` : text;
}

/**
 * Two moments as one text through `formatRange` (the date written once
 * when both share it), or an open end as `rangeFrom` or `rangeUpTo`. The
 * date and time styles together unless `displayFormat` says otherwise.
 */
function formatMoments(
  start: number | null,
  end: number | null,
  timeZone: string,
  { locale, messages, displayFormat }: RangeTextOptions,
): string {
  const format = dateTimeFormat(locale, {
    ...(displayFormat ?? { dateStyle: "medium", timeStyle: "short" }),
    timeZone,
  });
  if (start === null || end === null) {
    if (start !== null) {
      return messages.rangeFrom(format.format(start));
    }
    return end === null ? "" : messages.rangeUpTo(format.format(end));
  }
  return format.formatRange(start, end);
}

/**
 * A wall-clock range as display mode writes it, the end as stored: "Mar
 * 29, 2026, 12:00 AM – Mar 30, 2026, 12:00 AM", "Mar 14, 2026, 9:00 –
 * 17:00"; an open end as `rangeFrom` or `rangeUpTo`.
 */
export function formatDateTimeRange(
  range: Range<PlainDateTime>,
  options: RangeTextOptions,
): string {
  const at = (dateTime: PlainDateTime | null) =>
    dateTime === null ? null : epochOfWallClock(dateTime);
  return formatMoments(at(range.start), at(range.end), "UTC", options);
}

/** A range of moments as display mode writes it in `timeZone`, as `formatDateTimeRange` writes wall clocks. */
export function formatInstantRange(
  range: Range<Instant>,
  timeZone: string,
  options: RangeTextOptions,
): string {
  const at = (instant: Instant | null) =>
    instant === null ? null : epochOfInstant(instant);
  return formatMoments(at(range.start), at(range.end), timeZone, options);
}

/** A length of time for span limits, a day being 24 hours: `{ days: 31 }`, `{ hours: 1 }`. */
export interface DurationLike {
  readonly weeks?: number | undefined;
  readonly days?: number | undefined;
  readonly hours?: number | undefined;
  readonly minutes?: number | undefined;
}

/** `duration` in minutes. */
function minutesIn(duration: DurationLike): number {
  return (
    (duration.weeks ?? 0) * 7 * 24 * 60 +
    (duration.days ?? 0) * 24 * 60 +
    (duration.hours ?? 0) * 60 +
    (duration.minutes ?? 0)
  );
}

/**
 * `duration` in the span unit of a range kind, for `minSpan` and
 * `maxSpan`: days for a date range, minutes for a time range,
 * milliseconds for a date-time or instant range.
 */
export function spanOf(
  duration: DurationLike,
  unit: "day" | "minute" | "millisecond",
): number {
  const minutes = minutesIn(duration);
  switch (unit) {
    case "day":
      return minutes / (24 * 60);
    case "minute":
      return minutes;
    case "millisecond":
      return minutes * 60_000;
  }
}

/** A number of days as words in the validator's locale: "31 days", "31 Tage". A `SpanFormatter` for date ranges. */
export const formatDaySpan: SpanFormatter<number> = (days, { locale }) =>
  new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(days);

/**
 * A length of time in milliseconds as words, through `Intl.DurationFormat`
 * with `style: "short"`: hours and minutes under 48 hours ("8 hr", "1 hr,
 * 30 min"), days and hours from 48 ("3 days, 2 hr"). A `SpanFormatter`
 * for date-time and instant ranges; a time range's minutes times 60,000.
 */
export const formatTimeSpan: SpanFormatter<number> = (
  milliseconds,
  { locale },
) => {
  const minutes = Math.round(Math.abs(milliseconds) / 60_000);
  const hours = Math.floor(minutes / 60);
  const parts =
    hours >= 48
      ? { days: Math.floor(hours / 24), hours: hours % 24 }
      : { hours, minutes: minutes % 60 };
  return new Intl.DurationFormat(locale, { style: "short" }).format(
    minutes === 0 ? { minutes: 0 } : parts,
  );
};
