import { localeKey } from "../localeKey";
import {
  epochOfInstant,
  epochOfWallClock,
  plainDateTime,
  timeParts,
  type Instant,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
} from "./values";

// Wall clocks are formatted as the UTC moment of the same wall clock, with
// `timeZone: "UTC"`, so the process zone never shifts the text; an instant
// is formatted in the zone its input names. Every format passes
// `calendar: "gregory"`: the forms read the Gregorian calendar only.

/** Formatters already built, by locale and options. */
const formats = new Map<string, Intl.DateTimeFormat>();

/** A Gregorian `Intl.DateTimeFormat` for `locale` and `options`, cached. */
export function dateTimeFormat(
  locale: Intl.LocalesArgument,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${localeKey(locale)}|${JSON.stringify(options)}`;
  let format = formats.get(key);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(locale, {
      ...options,
      calendar: "gregory",
    });
    formats.set(key, format);
  }
  return format;
}

const DATE_STYLE: Intl.DateTimeFormatOptions = { dateStyle: "medium" };

/** `timeStyle: "short"`, or `"medium"` when `time` has seconds. */
function timeStyleFor(time: PlainTime): Intl.DateTimeFormatOptions {
  const { second, millisecond } = timeParts(time);
  return { timeStyle: second === 0 && millisecond === 0 ? "short" : "medium" };
}

/** `options` for a wall clock: the caller's, written in UTC. */
function inUtc(
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormatOptions {
  return { ...options, timeZone: "UTC" };
}

/** A day as display mode writes it: `dateStyle: "medium"` unless `options` say otherwise ("Mar 14, 2026", "14.03.2026"). */
export function formatDate(
  date: PlainDate,
  locale: Intl.LocalesArgument,
  options: Intl.DateTimeFormatOptions = DATE_STYLE,
): string {
  return dateTimeFormat(locale, inUtc(options)).format(
    epochOfWallClock(plainDateTime(date, "00:00")),
  );
}

/** A time of day as display mode writes it: `timeStyle: "short"`, `"medium"` with seconds, unless `options` say otherwise. */
export function formatTime(
  time: PlainTime,
  locale: Intl.LocalesArgument,
  options: Intl.DateTimeFormatOptions = timeStyleFor(time),
): string {
  return dateTimeFormat(locale, inUtc(options)).format(
    epochOfWallClock(plainDateTime("1970-01-01", time)),
  );
}

/** A wall clock as display mode writes it: the date and time styles together unless `options` say otherwise. */
export function formatDateTime(
  dateTime: PlainDateTime,
  locale: Intl.LocalesArgument,
  options?: Intl.DateTimeFormatOptions,
): string {
  const time = dateTime.slice(11) as PlainTime;
  return dateTimeFormat(
    locale,
    inUtc(options ?? { ...DATE_STYLE, ...timeStyleFor(time) }),
  ).format(epochOfWallClock(dateTime));
}

/** A moment as display mode writes it in `timeZone`, as `formatDateTime` writes its wall clock. */
export function formatInstant(
  instant: Instant,
  timeZone: string,
  locale: Intl.LocalesArgument,
  options?: Intl.DateTimeFormatOptions,
): string {
  const time = instant.slice(11, -1) as PlainTime;
  return dateTimeFormat(locale, {
    ...(options ?? { ...DATE_STYLE, ...timeStyleFor(time) }),
    timeZone,
  }).format(epochOfInstant(instant));
}
