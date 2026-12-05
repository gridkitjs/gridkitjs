import { localeKey } from "../localeKey";
import { dateTimeFormat } from "./format";
import {
  dayPeriodOf,
  segmentIndex,
  segmentValue,
  splitSegments,
  type DateLayout,
  type SegmentType,
} from "./layout";
import { readDateShortcut } from "./shortcuts";
import { cleanDateText, foldWord } from "./text";
import {
  dateParts,
  daysInMonth,
  plainDate,
  plainTime,
  type PlainDate,
  type PlainTime,
} from "./values";

/** How a text was read as a date or time. */
export type DateReadingInfo =
  | { readonly kind: "segments" }
  | { readonly kind: "iso" }
  | {
      readonly kind: "numeric";
      /** The order the numbers were read in: `"mdy"`, `"dmy"`, `"ymd"`. */
      readonly order: string;
      /** A one- or two-digit year took its century from the pivot. */
      readonly pivotedYear: boolean;
    }
  | { readonly kind: "monthName"; readonly pivotedYear: boolean }
  | { readonly kind: "shortcut"; readonly shortcut: string }
  /** A time of day from pasted or free text: "3:05 PM", "1505". */
  | { readonly kind: "time" };

/** Why a text cannot be read as a date or time. */
export type DateUnreadableReason =
  | "dateIncomplete"
  | "timeIncomplete"
  | "nonexistent"
  | "yearDigits"
  | "unreadable";

/**
 * What a text reads as, before a field makes its value from it: nothing;
 * a day and a time of day (either may be absent), with the offset a
 * pasted ISO text named; or why it cannot be read.
 */
export type DateTextReading =
  | { readonly kind: "empty" }
  | {
      readonly kind: "read";
      readonly date: PlainDate | null;
      readonly time: PlainTime | null;
      /** Minutes east of UTC a pasted text gave ("Z", "+01:00"); `null` without one. */
      readonly offset: number | null;
      readonly info: DateReadingInfo;
    }
  | { readonly kind: "unreadable"; readonly reason: DateUnreadableReason };

/** What the two-digit year pivot is told. */
export interface PivotOptions {
  /** Its year is the current year. */
  readonly today: PlainDate;
  /** A year after `max`'s takes the century before. */
  readonly max?: PlainDate | null | undefined;
  /** A year before `min`'s takes the century after. */
  readonly min?: PlainDate | null | undefined;
}

/** What the readers need to know about the field. */
export interface DateReadOptions extends PivotOptions {
  /** What the field holds: a day, a time of day, or both. */
  readonly fields: "date" | "time" | "dateTime";
  /** The field's layout: its order and day periods. */
  readonly layout: DateLayout;
  /** For month and weekday names; English names are read too. */
  readonly locale: Intl.LocalesArgument;
  /** Whether `t`, `+3` and the rest read. */
  readonly shortcuts: boolean;
  /**
   * The segment the user is typing in, if any: a short year there is
   * still being typed, so it reads as incomplete rather than pivoted.
   */
  readonly activeSegment?: number | null | undefined;
}

const EMPTY: DateTextReading = { kind: "empty" };

function unreadableBecause(reason: DateUnreadableReason): DateTextReading {
  return { kind: "unreadable", reason };
}

function read(
  date: PlainDate | null,
  time: PlainTime | null,
  info: DateReadingInfo,
  offset: number | null = null,
): DateTextReading {
  return { kind: "read", date, time, offset, info };
}

/**
 * The year ending in `digits` (one or two digits) within the hundred
 * years from 80 before the current year (ICU's rule): in 2026, 26 is 2026,
 * 45 is 2045, 46 is 1946. A year after `max`'s takes the century before,
 * one before `min`'s the century after, so a birthday field whose `max`
 * is today reads 36 as 1936.
 */
export function pivotYear(digits: number, options: PivotOptions): number {
  const current = dateParts(options.today).year;
  const start = current - 80;
  let year = start + ((((digits - start) % 100) + 100) % 100);
  if (options.max != null && year > dateParts(options.max).year) {
    year -= 100;
  } else if (options.min != null && year < dateParts(options.min).year) {
    year += 100;
  }
  return year;
}

/** A year typed with `length` digits: four as written, one or two pivoted; `null` for three or more than four. */
function yearOf(
  value: number,
  length: number,
  options: PivotOptions,
): { readonly year: number; readonly pivoted: boolean } | null {
  if (length === 4) {
    return { year: value, pivoted: false };
  }
  return length === 1 || length === 2
    ? { year: pivotYear(value, options), pivoted: true }
    : null;
}

/** A day from its numbers: the day, or why there is none. */
function dayReading(
  year: number,
  month: number,
  day: number,
  info: DateReadingInfo,
): DateTextReading {
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1) {
    return unreadableBecause("unreadable");
  }
  return day > daysInMonth(year, month)
    ? unreadableBecause("nonexistent")
    : read(plainDate(year, month, day), null, info);
}

/** The hour of the day for a 12-hour cycle's hour and its day period, or another cycle's hour; `null` out of range. */
function hourOfDay(
  hour: number,
  dayPeriod: 0 | 1 | null,
  hourCycle: DateLayout["hourCycle"],
): number | null {
  if (dayPeriod !== null) {
    const twelve = hourCycle === "h11" ? hour : hour === 12 ? 0 : hour;
    return twelve >= 0 && twelve <= 11 ? twelve + dayPeriod * 12 : null;
  }
  if (hourCycle === "h24") {
    return hour >= 1 && hour <= 24 ? hour % 24 : null;
  }
  return hour >= 0 && hour <= 23 ? hour : null;
}

const TIME_TYPES: ReadonlySet<SegmentType> = new Set<SegmentType>([
  "hour",
  "minute",
  "second",
  "dayPeriod",
]);

/** The order of the layout's date segments, as `"mdy"`; `"ymd"` without them. */
export function dateOrder(layout: DateLayout): string {
  const order = layout.segments
    .map((segment) => segment.type)
    .filter((type) => type === "year" || type === "month" || type === "day")
    .map((type) => type.charAt(0))
    .join("");
  return order.length === 3 ? order : "ymd";
}

/**
 * Segment texts read strictly, as the field holds them while typed:
 * every segment empty is nothing; a date with an empty segment, or a year
 * still being typed (`activeSegment`), is incomplete; a year left with one
 * or two digits is pivoted, with three it is refused; a day the month does
 * not have does not exist; a 12-hour time without its day period is
 * incomplete. A date-time whose time segments are all empty reads with no
 * time, which the field fills with its default.
 */
export function readDateSegments(
  texts: readonly string[],
  options: DateReadOptions,
): DateTextReading {
  const { layout } = options;
  if (texts.every((text) => text === "")) {
    return EMPTY;
  }
  const value = (type: SegmentType): number | null => {
    const index = segmentIndex(layout, type);
    return index < 0 ? null : segmentValue(layout, index, texts[index] ?? "");
  };
  const filled = (index: number) => (texts[index] ?? "") !== "";
  const indexes = layout.segments.map((_, index) => index);
  const dateIndexes = indexes.filter(
    (index) => !TIME_TYPES.has(layout.segments[index]?.type ?? "hour"),
  );
  const timeIndexes = indexes.filter((index) => !dateIndexes.includes(index));

  let date: PlainDate | null = null;
  let info: DateReadingInfo = { kind: "segments" };
  if (dateIndexes.length > 0) {
    const yearIndex = segmentIndex(layout, "year");
    const yearLength = (texts[yearIndex] ?? "").length;
    if (
      !dateIndexes.every(filled) ||
      (options.activeSegment === yearIndex && yearLength < 4)
    ) {
      return unreadableBecause("dateIncomplete");
    }
    const year = yearOf(value("year") ?? 0, yearLength, options);
    if (year === null) {
      return unreadableBecause("yearDigits");
    }
    if (year.pivoted) {
      info = { kind: "numeric", order: dateOrder(layout), pivotedYear: true };
    }
    const day = dayReading(
      year.year,
      value("month") ?? 0,
      value("day") ?? 0,
      info,
    );
    if (day.kind !== "read") {
      return day;
    }
    date = day.date;
  }
  if (timeIndexes.length === 0) {
    return read(date, null, info);
  }
  const filledTimes = timeIndexes.filter(filled).length;
  if (filledTimes === 0 && options.fields === "dateTime") {
    return read(date, null, info);
  }
  if (filledTimes < timeIndexes.length) {
    return unreadableBecause("timeIncomplete");
  }
  const time = timeOfSegments(texts, layout);
  return time === null
    ? unreadableBecause("unreadable")
    : read(date, time, info);
}

/** The time of day filled time segments hold; `null` for an hour outside the cycle or minutes past 59. */
function timeOfSegments(
  texts: readonly string[],
  layout: DateLayout,
): PlainTime | null {
  const value = (type: SegmentType): number | null => {
    const index = segmentIndex(layout, type);
    return index < 0 ? null : segmentValue(layout, index, texts[index] ?? "");
  };
  const dayPeriod = value("dayPeriod");
  const hour = hourOfDay(
    value("hour") ?? -1,
    dayPeriod === null ? null : dayPeriod === 0 ? 0 : 1,
    layout.hourCycle,
  );
  const minute = value("minute") ?? 0;
  const second = value("second") ?? 0;
  return hour === null || minute > 59 || second > 59
    ? null
    : plainTime(hour, minute, second);
}

/**
 * The time of day a field's segments hold once every time segment is
 * filled, whatever its date segments hold: a date-time field keeps it when
 * a shortcut sets the date. `null` for text that is not segments, a layout
 * without time segments, or a time not yet complete.
 */
export function segmentsTime(
  layout: DateLayout,
  text: string,
): PlainTime | null {
  const texts = splitSegments(layout, text);
  const timeIndexes = layout.segments
    .map((segment, index) => (TIME_TYPES.has(segment.type) ? index : -1))
    .filter((index) => index >= 0);
  if (
    texts === null ||
    timeIndexes.length === 0 ||
    timeIndexes.some((index) => (texts[index] ?? "") === "")
  ) {
    return null;
  }
  return timeOfSegments(texts, layout);
}

const ISO =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/** Minutes east of UTC for an ISO offset: `Z`, `+01:00`, `-0800`, `+05`. */
function offsetMinutes(text: string): number {
  if (text.toUpperCase() === "Z") {
    return 0;
  }
  const sign = text.startsWith("-") ? -1 : 1;
  const digits = text.slice(1).replace(":", "");
  return (
    sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2) || 0))
  );
}

/** An ISO date or date-time, or `null` for text in another form. */
function readIso(text: string): DateTextReading | null {
  const match = ISO.exec(text);
  if (match === null) {
    return null;
  }
  const [, year, month, day, hour, minute, second, fraction, offset] = match;
  const iso: DateReadingInfo = { kind: "iso" };
  const date = dayReading(Number(year), Number(month), Number(day), iso);
  if (date.kind !== "read") {
    return date;
  }
  if (hour === undefined || minute === undefined) {
    return date;
  }
  const clock = [Number(hour), Number(minute), Number(second ?? 0)] as const;
  if (clock[0] > 23 || clock[1] > 59 || clock[2] > 59) {
    return unreadableBecause("unreadable");
  }
  const time = plainTime(
    ...clock,
    Number((fraction ?? "").padEnd(3, "0").slice(0, 3)),
  );
  return read(
    date.date,
    time,
    iso,
    offset === undefined ? null : offsetMinutes(offset),
  );
}

/** Three numbers in `order` ("mdy") as a day; the year one, two or four digits. */
function readNumbers(
  numbers: readonly string[],
  order: string,
  options: PivotOptions,
): DateTextReading {
  const byType = new Map(
    Array.from(order, (type, index) => [type, numbers[index] ?? ""]),
  );
  const yearText = byType.get("y") ?? "";
  const monthText = byType.get("m") ?? "";
  const dayText = byType.get("d") ?? "";
  if (monthText.length > 2 || dayText.length > 2) {
    return unreadableBecause("unreadable");
  }
  const year = yearOf(Number(yearText), yearText.length, options);
  if (year === null) {
    return unreadableBecause(
      yearText.length === 3 ? "yearDigits" : "unreadable",
    );
  }
  return dayReading(year.year, Number(monthText), Number(dayText), {
    kind: "numeric",
    order,
    pivotedYear: year.pivoted,
  });
}

/** Month and weekday names a locale writes, folded, with English beside them. */
interface Names {
  readonly months: ReadonlyMap<string, number>;
  readonly weekdays: ReadonlySet<string>;
}

const namesByLocale = new Map<string, Names>();

/** The letters glued to a literal's end or start next to a name: Hebrew writes "במרץ" in "14 במרץ". */
function glued(text: string | undefined, end: "start" | "end"): string {
  const match = (end === "end" ? /\p{L}+$/u : /^\p{L}+/u).exec(text ?? "");
  return match?.[0] ?? "";
}

/**
 * Month names alone and inside a date, where some languages change the
 * word (Russian writes the genitive "марта"), long and short; weekday
 * names long and short; in `locale` and in English.
 */
function namesOf(locale: Intl.LocalesArgument): Names {
  const key = localeKey(locale);
  const known = namesByLocale.get(key);
  if (known !== undefined) {
    return known;
  }
  const months = new Map<string, number>();
  const weekdays = new Set<string>();
  for (const language of [locale, "en"]) {
    for (const width of ["long", "short"] as const) {
      const alone = dateTimeFormat(language, { month: width, timeZone: "UTC" });
      const inDate = dateTimeFormat(language, {
        day: "numeric",
        month: width,
        timeZone: "UTC",
      });
      const weekday = dateTimeFormat(language, {
        weekday: width,
        timeZone: "UTC",
      });
      for (let month = 1; month <= 12; month += 1) {
        const moment = Date.UTC(2026, month - 1, 15);
        months.set(foldWord(alone.format(moment)), month);
        const parts = inDate.formatToParts(moment);
        const at = parts.findIndex((part) => part.type === "month");
        const name = parts[at]?.value ?? "";
        months.set(foldWord(name), month);
        months.set(
          foldWord(
            glued(parts[at - 1]?.value, "end") +
              name +
              glued(parts[at + 1]?.value, "start"),
          ),
          month,
        );
      }
      // 9 to 15 March 2026 run from Monday to Sunday.
      for (let day = 9; day <= 15; day += 1) {
        weekdays.add(foldWord(weekday.format(Date.UTC(2026, 2, day))));
      }
    }
  }
  months.delete("");
  const names = { months, weekdays };
  namesByLocale.set(key, names);
  return names;
}

/** The month a word names in `locale` or in English, long or short, without case, accents or a trailing dot; `null` for none. */
export function monthOfName(
  word: string,
  locale: Intl.LocalesArgument,
): number | null {
  return namesOf(locale).months.get(foldWord(word)) ?? null;
}

const TOKENS = /\p{L}[\p{L}\p{M}]*\.?|\d+/gu;

/**
 * A date written with numbers and words: a month name (long or short, in
 * the locale or in English, without case, accents or a trailing dot),
 * four digits for the year, and the day; of two short numbers, the
 * locale's order decides which is the day. Weekday names and words of one
 * or two letters ("de", "of", a CJK "年") are passed over, so
 * "2026年3月14日" is three numbers. `null` when a longer word is no name,
 * or there is no month name and not three numbers either.
 */
function readWords(
  text: string,
  options: DateReadOptions,
): DateTextReading | null {
  const { months, weekdays } = namesOf(options.locale);
  const numbers: string[] = [];
  let month: number | null = null;
  for (const token of text.match(TOKENS) ?? []) {
    if (/^\d/.test(token)) {
      numbers.push(token);
      continue;
    }
    const word = foldWord(token);
    const named = months.get(word);
    if (named !== undefined) {
      if (month !== null && month !== named) {
        return unreadableBecause("unreadable");
      }
      month = named;
    } else if (!weekdays.has(word) && Array.from(word).length > 2) {
      return null;
    }
  }
  const order = dateOrder(options.layout);
  if (month === null) {
    return numbers.length === 3 ? readNumbers(numbers, order, options) : null;
  }
  const long = numbers.filter((number) => number.length === 4);
  const short = numbers.filter((number) => number.length <= 2);
  if (long.length + short.length !== numbers.length) {
    return unreadableBecause(
      numbers.some((number) => number.length === 3)
        ? "yearDigits"
        : "unreadable",
    );
  }
  const dayFirst = order.indexOf("d") < order.indexOf("y");
  const [dayText, yearText] =
    long.length === 1 && short.length === 1
      ? [short[0], long[0]]
      : long.length === 0 && short.length === 2
        ? dayFirst
          ? [short[0], short[1]]
          : [short[1], short[0]]
        : [undefined, undefined];
  if (dayText === undefined || yearText === undefined) {
    return unreadableBecause("unreadable");
  }
  const year = yearOf(Number(yearText), yearText.length, options);
  return year === null
    ? unreadableBecause("unreadable")
    : dayReading(year.year, month, Number(dayText), {
        kind: "monthName",
        pivotedYear: year.pivoted,
      });
}

/** `text` cut into numbers of the given widths. */
function cut(text: string, widths: readonly number[]): string[] {
  let at = 0;
  return widths.map((width) => {
    const piece = text.slice(at, at + width);
    at += width;
    return piece;
  });
}

/** A day alone, read leniently: ISO, eight digits, three numbers, or a month name. */
function readDay(text: string, options: DateReadOptions): DateTextReading {
  const iso = readIso(text);
  if (iso !== null) {
    return iso.kind === "read" ? read(iso.date, null, iso.info) : iso;
  }
  const order = dateOrder(options.layout);
  if (/^\d{8}$/.test(text)) {
    const compact = readNumbers(cut(text, [4, 2, 2]), "ymd", options);
    if (compact.kind === "read" || order === "ymd") {
      return compact;
    }
    const widths = Array.from(order, (type) => (type === "y" ? 4 : 2));
    return readNumbers(cut(text, widths), order, options);
  }
  if (/^\d+(?:\D+\d+){2}$/u.test(text) && !/\p{L}/u.test(text)) {
    const numbers = text.split(/\D+/u);
    return readNumbers(
      numbers,
      numbers[0]?.length === 4 ? "ymd" : order,
      options,
    );
  }
  return readWords(text, options) ?? unreadableBecause("unreadable");
}

const TIME_CORE = /^(\D*?)\s*(\d(?:[\d\s:.,hH]*\d)?)\s*(\D*)$/u;
const TIME_SEPARATOR = /^\s*(?:[:.,hH]|\s)\s*$/;

/** The numbers of a time's core: "1505" is 15 and 05, "15:05:09.250" four numbers. */
function clockNumbers(core: string, hasDayPeriod: boolean): string[] | null {
  const separators = core.split(/\d+/).slice(1, -1);
  if (separators.some((separator) => !TIME_SEPARATOR.test(separator))) {
    return null;
  }
  const groups = core.split(/\D+/);
  const [only = ""] = groups;
  if (groups.length > 1) {
    return groups.length <= 4 ? groups : null;
  }
  if (only.length === 3 || only.length === 4) {
    return cut(only, [only.length - 2, 2]);
  }
  if (only.length === 6) {
    return cut(only, [2, 2, 2]);
  }
  return hasDayPeriod && only.length <= 2 ? [only] : null;
}

/**
 * A time of day read leniently: "15:05", "15.05", "1505", "15 h 05",
 * "3:05 PM", "3:05pm", "3 pm", "15:05:09.250", the locale's day-period
 * texts before or after it ("오후 3:05") or English `am`, `pm`, `a`, `p`.
 * An hour alone needs its day period. `null` for anything else.
 */
export function readTimeText(
  text: string,
  layout: DateLayout,
): PlainTime | null {
  const match = TIME_CORE.exec(cleanDateText(text));
  if (match === null) {
    return null;
  }
  const [, before = "", core = "", after = ""] = match;
  const words = [before.trim(), after.trim()].filter((word) => word !== "");
  const [word] = words;
  const dayPeriod = word === undefined ? null : dayPeriodOf(layout, word);
  if (words.length > 1 || (word !== undefined && dayPeriod === null)) {
    return null;
  }
  const numbers = clockNumbers(core, dayPeriod !== null);
  if (numbers === null) {
    return null;
  }
  const [hour = "", minute = "", second = "", fraction = ""] = numbers;
  if (
    hour.length > 2 ||
    (minute !== "" && minute.length !== 2) ||
    (second !== "" && second.length !== 2)
  ) {
    return null;
  }
  const hours = hourOfDay(
    Number(hour),
    dayPeriod,
    dayPeriod === null ? "h23" : layout.hourCycle === "h11" ? "h11" : "h12",
  );
  const minutes = Number(minute || 0);
  const seconds = Number(second || 0);
  if (hours === null || minutes > 59 || seconds > 59) {
    return null;
  }
  return plainTime(
    hours,
    minutes,
    seconds,
    Number(fraction.padEnd(3, "0").slice(0, 3)),
  );
}

/** Where a date-time text may split into its date and its time: at each space, comma or `T`. */
function splitPoints(text: string): number[] {
  const points: number[] = [];
  for (let index = 1; index < text.length; index += 1) {
    if (/[\s,T]/.test(text.charAt(index))) {
      points.push(index);
    }
  }
  return points;
}

/**
 * A pasted or free text read whole, leniently:
 *
 * 1. Cleaned: trimmed, digits in any script as ASCII, direction marks
 *    dropped, every kind of space a space.
 * 2. With shortcuts on, the shortcut grammar (`t`, `+3`, `-1me`).
 * 3. ISO: `2026-03-14`, `2026-03-14T15:05`, seconds and fractions
 *    optional, a trailing `Z` or offset. A date field takes the day, a
 *    time field the time.
 * 4. Eight digits: `YYYYMMDD` when that is a real day, else the locale's
 *    order as 2-2-4.
 * 5. Three numbers with anything between: in the locale's order, except
 *    that four digits first always means year, month, day.
 * 6. A month name with the day and year, weekday names passed over.
 * 7. A time after the date (or alone, in a time field): "15:05",
 *    "3:05 PM", "3 pm", the locale's day periods or English ones.
 *
 * One- and two-digit years pivot (`pivotYear`). Anything else is
 * unreadable.
 */
export function readDateText(
  text: string,
  options: DateReadOptions,
): DateTextReading {
  const clean = cleanDateText(text);
  if (clean === "") {
    return EMPTY;
  }
  const iso = readIso(clean);
  if (options.fields === "time") {
    if (iso?.kind === "read" && iso.time !== null) {
      return read(null, iso.time, iso.info);
    }
    const time = readTimeText(clean, options.layout);
    return time === null
      ? unreadableBecause("unreadable")
      : read(null, time, { kind: "time" });
  }
  if (options.shortcuts) {
    const shortcut = readDateShortcut(clean, options.today);
    if (shortcut !== null) {
      return read(shortcut, null, { kind: "shortcut", shortcut: clean });
    }
  }
  if (iso !== null) {
    return options.fields === "date" && iso.kind === "read"
      ? read(iso.date, null, iso.info)
      : iso;
  }
  const whole = readDay(clean, options);
  if (whole.kind === "read") {
    return whole;
  }
  for (const point of splitPoints(clean)) {
    const day = readDay(clean.slice(0, point).replace(/[\s,]+$/, ""), options);
    const time = readTimeText(clean.slice(point + 1), options.layout);
    if (day.kind === "read" && time !== null) {
      return read(day.date, options.fields === "date" ? null : time, day.info);
    }
  }
  return whole;
}

/**
 * The field's text read as the field reads it: its segments (`texts`,
 * `null` for text that is not segments) strictly, so a date still being
 * typed is incomplete; anything else, or segments that make no date but
 * a lenient reading does, by `readDateText`.
 */
export function readDateField(
  text: string,
  texts: readonly string[] | null,
  options: DateReadOptions,
): DateTextReading {
  if (texts === null) {
    return readDateText(text, options);
  }
  const strict = readDateSegments(texts, options);
  if (
    strict.kind !== "unreadable" ||
    strict.reason === "dateIncomplete" ||
    strict.reason === "timeIncomplete" ||
    strict.reason === "yearDigits"
  ) {
    return strict;
  }
  const lenient = readDateText(text, options);
  return lenient.kind === "read" ? lenient : strict;
}
