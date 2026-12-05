import { shownHour, writeSegment, type DateLayout } from "./layout";
import {
  compareDates,
  plainTime,
  splitDateTime,
  timeParts,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
  type TimeParts,
} from "./values";

/** A column of a time picker: one per time segment of the field's layout. */
export type TimeColumnType = "hour" | "minute" | "second" | "dayPeriod";

/** One choice in a time picker's column. */
export interface TimeColumnOption {
  /**
   * What the column sets: the hour of the day (0 to 23), or of the half
   * day (0 to 11) in a 12-hour cycle; the minute; the second; 0 for the
   * morning and 1 for the afternoon.
   */
  readonly value: number;
  /** As the field's segment writes it: "12", "03", "PM", in the locale's digits. */
  readonly text: string;
  /** No time it would give is within the limits. */
  readonly disabled: boolean;
}

/** A time picker's column, in the order the field's segments are. */
export interface TimeColumn {
  readonly type: TimeColumnType;
  /** The segment's name, which names the column: "hour". */
  readonly label: string;
  readonly options: readonly TimeColumnOption[];
  /** The value of the option the time holds; `null` while there is no time, or for minutes off the step. */
  readonly selected: number | null;
}

/**
 * The first and last time allowed, inclusive; `null` for no limit. With
 * `min` after `max` no time of day is allowed.
 */
export interface TimeLimits {
  readonly min: PlainTime | null;
  readonly max: PlainTime | null;
}

/** What a time picker's columns are drawn from. */
export interface TimeColumnsOptions extends TimeLimits {
  /** The field's layout: which columns, the hour cycle, the texts and digits. */
  readonly layout: DateLayout;
  /** The minutes offered, every `minuteStep` from 0; 1 by default. */
  readonly minuteStep?: number | undefined;
}

/** No limits: every time of day. */
export const ALL_DAY: TimeLimits = { min: null, max: null };

/** Limits no time of day meets, for a day outside a date-time field's limits. */
export const NO_TIME: TimeLimits = { min: "23:59:59.999", max: "00:00" };

const SECOND_MS = 1000;
const DAY_MS = 86_400_000;
const COLUMN_TYPES: ReadonlySet<string> = new Set<TimeColumnType>([
  "hour",
  "minute",
  "second",
  "dayPeriod",
]);

/** A whole minute step from 1 to 59; anything else is 1. */
function stepOf(minuteStep: number | undefined): number {
  return minuteStep !== undefined &&
    Number.isInteger(minuteStep) &&
    minuteStep >= 1 &&
    minuteStep < 60
    ? minuteStep
    : 1;
}

function msOf({ hour, minute, second, millisecond }: TimeParts): number {
  return ((hour * 60 + minute) * 60 + second) * SECOND_MS + millisecond;
}

/** The limits in milliseconds into the day; `null` when no time is allowed. */
function windowOf({
  min,
  max,
}: TimeLimits): { readonly low: number; readonly high: number } | null {
  const low = min === null ? 0 : msOf(timeParts(min));
  const high = max === null ? DAY_MS - 1 : msOf(timeParts(max));
  return low <= high ? { low, high } : null;
}

function isTwelveHour(layout: DateLayout): boolean {
  return layout.hourCycle === "h11" || layout.hourCycle === "h12";
}

function hasSeconds(layout: DateLayout): boolean {
  return layout.segments.some((segment) => segment.type === "second");
}

/** Where a picker starts from while the field is empty: `min`, else midnight. */
function startOf(limits: TimeLimits): TimeParts {
  return timeParts(limits.min ?? "00:00");
}

/** `count / every` values from 0, `every` apart. */
function values(count: number, every = 1): number[] {
  return Array.from(
    { length: Math.ceil(count / every) },
    (_, index) => index * every,
  );
}

/**
 * A time picker's columns for `time`: hours, minutes every `minuteStep`,
 * seconds when the layout has them, and the day period in a 12-hour cycle,
 * in the layout's order, each option written as its segment writes it.
 * An option is disabled when every time it would give, at the other
 * columns' values (`min`, else midnight, while `time` is `null`), falls
 * outside `min` and `max`.
 */
export function timeColumns(
  time: PlainTime | null,
  options: TimeColumnsOptions,
): readonly TimeColumn[] {
  const { layout } = options;
  const step = stepOf(options.minuteStep);
  const twelve = isTwelveHour(layout);
  const limits = windowOf(options);
  const current = time === null ? startOf(options) : timeParts(time);
  const held = time === null ? null : current;
  const afternoon = current.hour >= 12 ? 12 : 0;
  const lastMinute = 60 - step;
  const lastSecond = hasSeconds(layout) ? 59 : 0;
  const at = (hour: number, minute: number, second: number) =>
    msOf({ hour, minute, second, millisecond: 0 });

  const columns: TimeColumn[] = [];
  layout.segments.forEach((segment, index) => {
    if (!COLUMN_TYPES.has(segment.type)) {
      return;
    }
    const type = segment.type as TimeColumnType;
    // An option stands for the times from `start` to `end` the columns can give.
    const option = (
      value: number,
      shown: number,
      start: number,
      end: number,
    ): TimeColumnOption => ({
      value,
      text: writeSegment(layout, index, shown),
      disabled: limits === null || start > limits.high || end < limits.low,
    });
    let list: TimeColumnOption[];
    let selected: number | null;
    switch (type) {
      case "hour":
        list = values(twelve ? 12 : 24).map((value) => {
          const hour = twelve ? value + afternoon : value;
          return option(
            value,
            shownHour(hour, layout.hourCycle),
            at(hour, 0, 0),
            at(hour, lastMinute, lastSecond),
          );
        });
        selected = held === null ? null : held.hour - (twelve ? afternoon : 0);
        break;
      case "minute":
        list = values(60, step).map((minute) =>
          option(
            minute,
            minute,
            at(current.hour, minute, 0),
            at(current.hour, minute, lastSecond),
          ),
        );
        selected =
          held !== null && held.minute % step === 0 ? held.minute : null;
        break;
      case "second":
        list = values(60).map((second) => {
          const start = at(current.hour, current.minute, second);
          return option(second, second, start, start);
        });
        selected = held?.second ?? null;
        break;
      case "dayPeriod":
        list = [0, 1].map((period) =>
          option(
            period,
            period,
            at(period * 12, 0, 0),
            at(period * 12 + 11, lastMinute, lastSecond),
          ),
        );
        selected = held === null ? null : held.hour >= 12 ? 1 : 0;
        break;
    }
    columns.push({ type, label: segment.label, options: list, selected });
  });
  return columns;
}

/**
 * `time` within `limits`: the nearer limit when it is outside them, and
 * `time` itself when no time of day is allowed.
 */
export function clampTime(time: PlainTime, limits: TimeLimits): PlainTime {
  const window = windowOf(limits);
  if (window === null) {
    return time;
  }
  const ms = msOf(timeParts(time));
  if (limits.min !== null && ms < window.low) {
    return limits.min;
  }
  if (limits.max !== null && ms > window.high) {
    return limits.max;
  }
  return time;
}

/**
 * The time choosing `value` in the column `type` gives: `time` (`min`,
 * else midnight, while it is `null`) with that part set, then brought
 * within the limits. An hour keeps the half of the day in a 12-hour
 * cycle; a day period keeps the hour shown (3 AM becomes 3 PM).
 */
export function setTimeColumn(
  time: PlainTime | null,
  type: TimeColumnType,
  value: number,
  options: TimeColumnsOptions,
): PlainTime {
  const current = time === null ? startOf(options) : timeParts(time);
  let { hour, minute, second } = current;
  switch (type) {
    case "hour":
      hour = isTwelveHour(options.layout)
        ? (value % 12) + (current.hour >= 12 ? 12 : 0)
        : value;
      break;
    case "minute":
      minute = value;
      break;
    case "second":
      second = value;
      break;
    case "dayPeriod":
      hour = (current.hour % 12) + (value === 0 ? 0 : 12);
      break;
  }
  return clampTime(
    plainTime(hour, minute, second, current.millisecond),
    options,
  );
}

/**
 * `time` as the columns can show it, for a "Now" button: the minutes down
 * to the step, no seconds unless the layout has them, no milliseconds,
 * within the limits.
 */
export function snapTime(
  time: PlainTime,
  options: TimeColumnsOptions,
): PlainTime {
  const step = stepOf(options.minuteStep);
  const { hour, minute, second } = timeParts(time);
  return clampTime(
    plainTime(
      hour,
      Math.floor(minute / step) * step,
      hasSeconds(options.layout) ? second : 0,
    ),
    options,
  );
}

/**
 * The times a date-time field allows on `day`, for its time columns: from
 * `min`'s time on `min`'s day, to `max`'s time on `max`'s day, all day in
 * between, and none (`NO_TIME`) on a day before `min`'s or after `max`'s.
 */
export function dayTimeLimits(
  day: PlainDate,
  min: PlainDateTime | null,
  max: PlainDateTime | null,
): TimeLimits {
  const first = min === null ? null : splitDateTime(min);
  const last = max === null ? null : splitDateTime(max);
  const fromFirst = first === null ? 1 : compareDates(day, first.date);
  const toLast = last === null ? -1 : compareDates(day, last.date);
  if (fromFirst < 0 || toLast > 0) {
    return NO_TIME;
  }
  return {
    min: fromFirst === 0 && first !== null ? first.time : null,
    max: toLast === 0 && last !== null ? last.time : null,
  };
}
