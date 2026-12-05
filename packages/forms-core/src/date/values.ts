// Calendar arithmetic runs on a `Date`'s UTC fields only, so the process
// zone never enters it. Days become day numbers through `setUTCFullYear`,
// never `Date.UTC`, which reads the years 0 to 99 as 1900 to 1999.

/** A calendar day, no time, no zone: "2026-03-14". */
export type PlainDate = `${number}-${number}-${number}`;
/** A time of day, no date, no zone: "15:05", "15:05:09", "15:05:09.250". */
export type PlainTime = `${number}:${number}` | `${number}:${number}:${number}`;
/** A wall-clock date and time, no zone: "2026-03-14T15:05". */
export type PlainDateTime = `${PlainDate}T${PlainTime}`;
/** An exact moment, always written in UTC: "2026-03-14T14:05:00.000Z". */
export type Instant = `${PlainDate}T${PlainTime}Z`;
/** ISO weekday: 1 is Monday, 7 Sunday, as `Intl.Locale#getWeekInfo` numbers them. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** A day's fields: month 1 to 12, day 1 to 31. */
export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** A time's fields: hour 0 to 23. */
export interface TimeParts {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
}

const DAY_MS = 86_400_000;
export const MIN_YEAR = 1;
export const MAX_YEAR = 9999;

const DATE_TEXT = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_TEXT = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?$/;
const OFFSET_TEXT = /^(?:Z|([+-])(\d{2}):?(\d{2}))$/i;

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

/** Whether `year` has a 29 February in the proleptic Gregorian calendar. */
export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** The days in `month` of `year`: 28 to 31. A month outside 1 to 12 counts on into the years either side. */
export function daysInMonth(year: number, month: number): number {
  const index = year * 12 + month - 1;
  const fullYear = Math.floor(index / 12);
  const monthIndex = index - fullYear * 12;
  const length = MONTH_LENGTHS[monthIndex] ?? 31;
  return monthIndex === 1 && isLeapYear(fullYear) ? length + 1 : length;
}

function isDay(year: number, month: number, day: number): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    year >= MIN_YEAR &&
    year <= MAX_YEAR &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

function isTime(parts: TimeParts): boolean {
  const { hour, minute, second, millisecond } = parts;
  return (
    [hour, minute, second, millisecond].every(Number.isInteger) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59 &&
    millisecond >= 0 &&
    millisecond <= 999
  );
}

/** The day `year-month-day`. Throws a `RangeError` for a day that does not exist or a year outside 1 to 9999. */
export function plainDate(year: number, month: number, day: number): PlainDate {
  if (!isDay(year, month, day)) {
    throw new RangeError(`${[year, month, day].join("-")} is not a day`);
  }
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}` as PlainDate;
}

/**
 * The time `hour:minute`, with seconds when they or the milliseconds are
 * set, and milliseconds when set: "15:05", "15:05:09", "15:05:09.250".
 * Throws a `RangeError` for a time that does not exist (24:00 included).
 */
export function plainTime(
  hour: number,
  minute: number,
  second = 0,
  millisecond = 0,
): PlainTime {
  if (!isTime({ hour, minute, second, millisecond })) {
    throw new RangeError(
      `${[hour, minute, second].join(":")} is not a time of day`,
    );
  }
  const base = `${pad(hour, 2)}:${pad(minute, 2)}`;
  if (second === 0 && millisecond === 0) {
    return base as PlainTime;
  }
  const seconds = `${base}:${pad(second, 2)}`;
  return (
    millisecond === 0 ? seconds : `${seconds}.${pad(millisecond, 3)}`
  ) as PlainTime;
}

/** `date` at `time`. */
export function plainDateTime(date: PlainDate, time: PlainTime): PlainDateTime {
  return `${date}T${time}`;
}

function datePartsOf(text: string): DateParts | null {
  const match = DATE_TEXT.exec(text);
  if (match === null) {
    return null;
  }
  const parts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  return isDay(parts.year, parts.month, parts.day) ? parts : null;
}

function timePartsOf(text: string): TimeParts | null {
  const match = TIME_TEXT.exec(text);
  if (match === null) {
    return null;
  }
  const parts = {
    hour: Number(match[1]),
    minute: Number(match[2]),
    second: Number(match[3] ?? 0),
    millisecond: Number((match[4] ?? "").padEnd(3, "0").slice(0, 3)),
  };
  return isTime(parts) ? parts : null;
}

/** `text` as a day when it is one in ISO form ("2026-03-14"); `null` otherwise. */
export function toPlainDate(text: string): PlainDate | null {
  const parts = datePartsOf(text);
  return parts === null ? null : plainDate(parts.year, parts.month, parts.day);
}

/**
 * `text` as a time of day when it is one in ISO form, in its shortest
 * form ("15:05:00" is "15:05"; digits past milliseconds are dropped);
 * `null` otherwise.
 */
export function toPlainTime(text: string): PlainTime | null {
  const parts = timePartsOf(text);
  return parts === null
    ? null
    : plainTime(parts.hour, parts.minute, parts.second, parts.millisecond);
}

/** `text` as a wall clock when it is one in ISO form ("2026-03-14T15:05"), its time shortest; `null` otherwise. */
export function toPlainDateTime(text: string): PlainDateTime | null {
  const [date = "", time = "", ...rest] = text.split("T");
  if (rest.length > 0) {
    return null;
  }
  const day = toPlainDate(date);
  const clock = toPlainTime(time);
  return day === null || clock === null ? null : plainDateTime(day, clock);
}

/**
 * `text` as an exact moment when it is an ISO date and time with `Z` or
 * an offset (`+01:00`), written as `Date#toISOString` writes it; `null`
 * otherwise.
 */
export function toInstant(text: string): Instant | null {
  const match = /^(.+T[\d:.]+)(Z|[+-]\d{2}:?\d{2})$/i.exec(text);
  const local = match?.[1] === undefined ? null : toPlainDateTime(match[1]);
  const offset = OFFSET_TEXT.exec(match?.[2] ?? "");
  if (local === null || offset === null) {
    return null;
  }
  const [, sign, hours = "0", minutes = "0"] = offset;
  const offsetMs =
    (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60_000;
  const epoch = epochOfWallClock(local) - offsetMs;
  return inYears(epoch) ? instantFromEpoch(epoch) : null;
}

/** Whether the moment `epoch` falls in the years 1 to 9999, in UTC. */
function inYears(epoch: number): boolean {
  const year = new Date(epoch).getUTCFullYear();
  return year >= MIN_YEAR && year <= MAX_YEAR;
}

/** Whether `value` is a day in canonical form. */
export function isPlainDate(value: unknown): value is PlainDate {
  return typeof value === "string" && toPlainDate(value) === value;
}

/** Whether `value` is a time of day in canonical (shortest) form. */
export function isPlainTime(value: unknown): value is PlainTime {
  return typeof value === "string" && toPlainTime(value) === value;
}

/** Whether `value` is a wall clock in canonical form. */
export function isPlainDateTime(value: unknown): value is PlainDateTime {
  return typeof value === "string" && toPlainDateTime(value) === value;
}

/** Whether `value` is an exact moment in canonical form. */
export function isInstant(value: unknown): value is Instant {
  return typeof value === "string" && toInstant(value) === value;
}

/** A day's fields. Throws a `RangeError` for text that is not a day. */
export function dateParts(date: PlainDate): DateParts {
  const parts = datePartsOf(date);
  if (parts === null) {
    throw new RangeError(`${date} is not a day`);
  }
  return parts;
}

/** A time's fields. Throws a `RangeError` for text that is not a time of day. */
export function timeParts(time: PlainTime): TimeParts {
  const parts = timePartsOf(time);
  if (parts === null) {
    throw new RangeError(`${time} is not a time of day`);
  }
  return parts;
}

/** A wall clock's day and time. */
export function splitDateTime(dateTime: PlainDateTime): {
  readonly date: PlainDate;
  readonly time: PlainTime;
} {
  const [date = "", time = ""] = dateTime.split("T");
  return { date: date as PlainDate, time: time as PlainTime };
}

// Day numbers use Howard Hinnant's `days_from_civil` and `civil_from_days`
// (public domain, "chrono-Compatible Low-Level Date Algorithms", the
// algorithms behind C++20 <chrono>): whole numbers only, exact in the
// proleptic Gregorian calendar, counted in 400-year eras of 146 097 days
// that start on 1 March, with 719 468 the day number of 0000-03-01 from
// 1970-01-01. `Math.floor` keeps the division right for negative eras.
const DAYS_PER_ERA = 146_097;
const EPOCH_SHIFT = 719_468;

/**
 * Days since 1970-01-01 for a day's fields, any year. A month outside 1
 * to 12 counts on into the years either side, and a day outside the
 * month into the months either side, as `Date` would.
 */
export function dayNumberOf(year: number, month: number, day: number): number {
  const index = year * 12 + month - 1;
  const monthIndex = index - Math.floor(index / 12) * 12;
  // The year from 1 March, so 29 February ends it.
  const marchYear = Math.floor(index / 12) - (monthIndex < 2 ? 1 : 0);
  const era = Math.floor(marchYear / 400);
  const yearOfEra = marchYear - era * 400;
  const marchMonth = monthIndex < 2 ? monthIndex + 10 : monthIndex - 2;
  const dayOfYear = Math.floor((153 * marchMonth + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;
  return era * DAYS_PER_ERA + dayOfEra - EPOCH_SHIFT;
}

/** A day's fields for `dayNumber` days after 1970-01-01, any year. */
function fieldsOfDayNumber(dayNumber: number): DateParts {
  const shifted = Math.floor(dayNumber) + EPOCH_SHIFT;
  const era = Math.floor(shifted / DAYS_PER_ERA);
  const dayOfEra = shifted - era * DAYS_PER_ERA;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36_524) -
      Math.floor(dayOfEra / 146_096)) /
      365,
  );
  const dayOfYear =
    dayOfEra -
    (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const marchMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const month = marchMonth < 10 ? marchMonth + 3 : marchMonth - 9;
  return {
    year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0),
    month,
    day: dayOfYear - Math.floor((153 * marchMonth + 2) / 5) + 1,
  };
}

/** The day `dayNumber` days after 1970-01-01. Throws a `RangeError` outside the years 1 to 9999. */
export function dateOfDayNumber(dayNumber: number): PlainDate {
  const { year, month, day } = fieldsOfDayNumber(dayNumber);
  return plainDate(year, month, day);
}

function dayNumber(date: PlainDate): number {
  const { year, month, day } = dateParts(date);
  return dayNumberOf(year, month, day);
}

/** `days` days after `date` (before, when negative). */
export function addDays(date: PlainDate, days: number): PlainDate {
  return dateOfDayNumber(dayNumber(date) + days);
}

/** `months` months after `date`, the day clamped to the month's length: 31 January plus a month is the last day of February. */
export function addMonths(date: PlainDate, months: number): PlainDate {
  const { year, month, day } = dateParts(date);
  const index = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(index / 12);
  const nextMonth = index - nextYear * 12 + 1;
  return plainDate(
    nextYear,
    nextMonth,
    Math.min(day, daysInMonth(nextYear, nextMonth)),
  );
}

/** `years` years after `date`; 29 February becomes 28 February in a year that has none. */
export function addYears(date: PlainDate, years: number): PlainDate {
  return addMonths(date, years * 12);
}

/** Days from `start` to `end`: negative when `end` comes first. */
export function daysBetween(start: PlainDate, end: PlainDate): number {
  return dayNumber(end) - dayNumber(start);
}

/** The ISO weekday of `date`: 1 for Monday to 7 for Sunday. */
export function dayOfWeek(date: PlainDate): Weekday {
  // Day 0, 1970-01-01, was a Thursday (4). Adding 10 (3, then a week)
  // keeps the remainder of a day before 1970 from going negative.
  return ((((dayNumber(date) % 7) + 10) % 7) + 1) as Weekday;
}

/** The first day of `date`'s month. */
export function startOfMonth(date: PlainDate): PlainDate {
  const { year, month } = dateParts(date);
  return plainDate(year, month, 1);
}

/** The last day of `date`'s month. */
export function endOfMonth(date: PlainDate): PlainDate {
  const { year, month } = dateParts(date);
  return plainDate(year, month, daysInMonth(year, month));
}

/** Negative when `a` comes first, 0 for the same day, positive after. */
export function compareDates(a: PlainDate, b: PlainDate): number {
  return dayNumber(a) - dayNumber(b);
}

/** Milliseconds into the day. */
function millisecondsOfDay(time: PlainTime): number {
  const { hour, minute, second, millisecond } = timeParts(time);
  return ((hour * 60 + minute) * 60 + second) * 1000 + millisecond;
}

/** Minutes into the day, seconds as a fraction: "01:30" is 90. */
export function minutesOfDay(time: PlainTime): number {
  return millisecondsOfDay(time) / 60_000;
}

/** Negative when `a` comes first in the day, 0 for the same time, positive after. */
export function compareTimes(a: PlainTime, b: PlainTime): number {
  return millisecondsOfDay(a) - millisecondsOfDay(b);
}

/** Milliseconds since the epoch of `dateTime` read as if it were UTC. */
export function epochOfWallClock(dateTime: PlainDateTime): number {
  const { date, time } = splitDateTime(dateTime);
  return dayNumber(date) * DAY_MS + millisecondsOfDay(time);
}

/** The wall clock `epoch` milliseconds since the epoch shows in UTC. */
export function wallClockOfEpoch(epoch: number): PlainDateTime {
  const date = new Date(epoch);
  return plainDateTime(
    plainDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()),
    plainTime(
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

/** Negative when `a` comes first, 0 for the same wall clock, positive after. */
export function compareDateTimes(a: PlainDateTime, b: PlainDateTime): number {
  return epochOfWallClock(a) - epochOfWallClock(b);
}

/** Milliseconds since the epoch. */
export function epochOfInstant(instant: Instant): number {
  return Date.parse(instant);
}

/** The moment `epoch` milliseconds since the epoch. Throws a `RangeError` outside the years 1 to 9999. */
export function instantFromEpoch(epoch: number): Instant {
  if (!inYears(epoch)) {
    throw new RangeError(`${String(epoch)} is outside the years 1 to 9999`);
  }
  return new Date(epoch).toISOString() as Instant;
}

/** Negative when `a` comes first, 0 for the same moment, positive after. */
export function compareInstants(a: Instant, b: Instant): number {
  return epochOfInstant(a) - epochOfInstant(b);
}

/**
 * `date` as a `Date` at local midnight, as the grid reads a `yyyy-mm-dd`
 * cell, where `new Date("2026-03-01")` would be midnight in UTC: the day
 * before west of UTC.
 */
export function dateFromPlainDate(date: PlainDate): Date {
  const { year, month, day } = dateParts(date);
  const local = new Date(0);
  local.setFullYear(year, month - 1, day);
  local.setHours(0, 0, 0, 0);
  return local;
}

/** `dateTime` as a `Date` at that local wall clock. */
export function dateFromPlainDateTime(dateTime: PlainDateTime): Date {
  const { date, time } = splitDateTime(dateTime);
  const local = dateFromPlainDate(date);
  const { hour, minute, second, millisecond } = timeParts(time);
  local.setHours(hour, minute, second, millisecond);
  return local;
}

/** The local day of a `Date`, as the grid writes a date cell. */
export function plainDateFromDate(date: Date): PlainDate {
  return plainDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** `instant` as a `Date`: exact. */
export function dateFromInstant(instant: Instant): Date {
  return new Date(epochOfInstant(instant));
}

/** A `Date` as an exact moment. */
export function instantFromDate(date: Date): Instant {
  return instantFromEpoch(date.getTime());
}
