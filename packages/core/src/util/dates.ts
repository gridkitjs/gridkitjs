/**
 * A day as a date input gives it, `yyyy-mm-dd`, or a moment as a date-time
 * input does, `yyyy-mm-ddThh:mm` with optional seconds and milliseconds.
 */
const DATE_INPUT =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/;

/** A day without a time, which `new Date` would read as midnight in UTC. */
const BARE_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * An ISO 8601 day, or day and time with an optional offset, as
 * `toISOString()`, a date input or a forms date value writes it.
 */
const ISO_DATE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

/**
 * The local day or moment `text` names, in `DATE_INPUT`'s form — local, as
 * an input means it — or `undefined` when it names none, such as
 * `"2026-02-30"`.
 */
export function parseLocalDate(text: string): Date | undefined {
  const match = DATE_INPUT.exec(text);
  if (match === null) {
    return undefined;
  }
  const [
    ,
    year,
    month,
    day,
    hours = "0",
    minutes = "0",
    seconds = "0",
    fraction = "",
  ] = match;
  if (Number(hours) > 23 || Number(minutes) > 59 || Number(seconds) > 59) {
    return undefined;
  }
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hours),
    Number(minutes),
    Number(seconds),
    Number(fraction.padEnd(3, "0")),
  );
  // A day past the month's end rolls into the next month, and a year below
  // 100 reads as 19xx: either way the date reads back changed.
  return date.getFullYear() === Number(year) &&
    date.getMonth() === Number(month) - 1 &&
    date.getDate() === Number(day)
    ? date
    : undefined;
}

/**
 * `value` as a `Date`, when it is one or a string that reads as one —
 * `undefined` otherwise, an invalid date included, so an unparseable value
 * never compares as a date.
 *
 * A string without a time, `"2026-03-01"`, is that day at local midnight,
 * the day a filter menu's date input names, where `new Date` reads it as
 * midnight in UTC, the day before west of it. Any other string reads as
 * `new Date` reads it: with an offset or `Z` as that moment, with a time
 * but no offset as that local time.
 */
export function toDate(value: unknown): Date | undefined {
  const date =
    value instanceof Date
      ? value
      : typeof value === "string"
        ? readDateString(value)
        : undefined;
  return date === undefined || Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * The date an ISO string names, read as `toDate` reads it, or `undefined`
 * for any other string. Narrower than `toDate`, which takes whatever
 * `new Date` reads, so text such as `"March 1"` is never taken for a date.
 */
export function isoDate(text: string): Date | undefined {
  return ISO_DATE.test(text.trim()) ? toDate(text) : undefined;
}

function readDateString(text: string): Date | undefined {
  const trimmed = text.trim();
  return BARE_DATE.test(trimmed) ? parseLocalDate(trimmed) : new Date(text);
}
