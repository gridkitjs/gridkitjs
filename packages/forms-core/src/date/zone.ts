import {
  epochOfInstant,
  epochOfWallClock,
  instantFromEpoch,
  plainDateTime,
  splitDateTime,
  wallClockOfEpoch,
  type Instant,
  type PlainDate,
  type PlainDateTime,
} from "./values";

/** Which moment a wall clock in a skipped or repeated hour means: Temporal's four answers. */
export type TimeZoneDisambiguation =
  "compatible" | "earlier" | "later" | "reject";

/**
 * How a wall clock met a zone: as typed (`exact`); in an hour the clocks
 * skipped, read as `wallClock` (`skipped`); in an hour that happens twice,
 * read as one moment with the `other` beside it (`repeated`); or, with
 * `"reject"`, refused, with why.
 */
export type ZonedReading =
  | { readonly kind: "exact"; readonly instant: Instant }
  | {
      readonly kind: "skipped";
      readonly instant: Instant;
      readonly wallClock: PlainDateTime;
    }
  | {
      readonly kind: "repeated";
      readonly instant: Instant;
      readonly other: Instant;
    }
  | { readonly kind: "rejected"; readonly reason: "skipped" | "repeated" };

const DAY_MS = 86_400_000;

/** Formatters per zone: building an `Intl.DateTimeFormat` costs far more than using one. */
const zoneFormats = new Map<string, Intl.DateTimeFormat>();

function zoneFormat(timeZone: string): Intl.DateTimeFormat {
  let format = zoneFormats.get(timeZone);
  if (format === undefined) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      calendar: "gregory",
      numberingSystem: "latn",
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    zoneFormats.set(timeZone, format);
  }
  return format;
}

/** The wall clock `timeZone` shows at `epoch`, as the epoch of that wall clock read as UTC. */
function wallEpochAt(epoch: number, timeZone: string): number {
  const whole = Math.floor(epoch / 1000) * 1000;
  const fields: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const part of zoneFormat(timeZone).formatToParts(whole)) {
    fields[part.type] = Number(part.value);
  }
  const wall = new Date(0);
  wall.setUTCFullYear(
    fields.year ?? 1970,
    (fields.month ?? 1) - 1,
    fields.day ?? 1,
  );
  wall.setUTCHours(fields.hour ?? 0, fields.minute ?? 0, fields.second ?? 0);
  return wall.getTime() + (epoch - whole);
}

/** Milliseconds `timeZone`'s clocks are ahead of UTC at `epoch`. */
function offsetAt(epoch: number, timeZone: string): number {
  return wallEpochAt(epoch, timeZone) - epoch;
}

/**
 * The zone the runtime runs in. The one place forms-core reads it: only
 * an input whose prop says it defaults to the runtime's zone asks.
 */
export function runtimeTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Whether `name` is a time zone `Intl` knows ("Europe/Berlin", "UTC"). */
export function isTimeZone(name: string): boolean {
  try {
    zoneFormat(name);
    return true;
  } catch {
    return false;
  }
}

/** The day it is in `timeZone` at `now` (milliseconds since the epoch). */
export function todayIn(timeZone: string, now: number): PlainDate {
  return splitDateTime(nowIn(timeZone, now)).date;
}

/** The wall clock in `timeZone` at `now` (milliseconds since the epoch). */
export function nowIn(timeZone: string, now: number): PlainDateTime {
  return wallClockOfEpoch(wallEpochAt(now, timeZone));
}

/** The wall clock `timeZone` shows at `instant`. */
export function wallClockOf(instant: Instant, timeZone: string): PlainDateTime {
  return nowIn(timeZone, epochOfInstant(instant));
}

/** How far `timeZone` is from UTC at `instant`: "+01:00", "-08:00", "+05:30" (with seconds when it has them). */
export function offsetOf(instant: Instant, timeZone: string): string {
  const offset = offsetAt(epochOfInstant(instant), timeZone) / 1000;
  const size = Math.abs(offset);
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = pad(Math.floor(size / 3600));
  const minutes = pad(Math.floor(size / 60) % 60);
  const seconds = size % 60;
  return `${offset < 0 ? "-" : "+"}${hours}:${minutes}${
    seconds === 0 ? "" : `:${pad(seconds)}`
  }`;
}

/**
 * The moment `dateTime` is in `timeZone`. A candidate is the wall clock
 * less an offset the zone has on the day before or the day after it, kept
 * when the zone really has that offset at the candidate: two candidates
 * are a repeated hour, none a skipped one. `disambiguation` picks as
 * Temporal does: `"compatible"` (the default) takes the earlier of a
 * repeated hour and reads a skipped one with the offset from before the
 * change, so 02:30 on the night clocks go from 02:00 to 03:00 is 03:30;
 * `"earlier"` reads it with the offset after (01:30); `"later"` takes the
 * later of a repeated hour; `"reject"` refuses both. Throws a
 * `RangeError` for a moment outside the years 1 to 9999.
 */
export function instantOf(
  dateTime: PlainDateTime,
  timeZone: string,
  disambiguation: TimeZoneDisambiguation = "compatible",
): ZonedReading {
  const meeting = meet(dateTime, timeZone);
  const { candidates } = meeting;
  const [first, second] = candidates;
  if (first !== undefined && second === undefined) {
    return { kind: "exact", instant: instantFromEpoch(first) };
  }
  if (disambiguation === "reject") {
    return {
      kind: "rejected",
      reason: first === undefined ? "skipped" : "repeated",
    };
  }
  const epoch = chosen(meeting, disambiguation);
  if (first !== undefined && second !== undefined) {
    return {
      kind: "repeated",
      instant: instantFromEpoch(epoch),
      other: instantFromEpoch(epoch === first ? second : first),
    };
  }
  return {
    kind: "skipped",
    instant: instantFromEpoch(epoch),
    wallClock: wallClockOfEpoch(wallEpochAt(epoch, timeZone)),
  };
}

/** A wall clock met with a zone: the offsets either side of it, and the moments it can be. */
interface Meeting {
  readonly local: number;
  readonly before: number;
  readonly after: number;
  /** Earliest first: one when the wall clock is plain, two when repeated, none when skipped. */
  readonly candidates: readonly number[];
}

function meet(dateTime: PlainDateTime, timeZone: string): Meeting {
  const local = epochOfWallClock(dateTime);
  const before = offsetAt(local - DAY_MS, timeZone);
  const after = offsetAt(local + DAY_MS, timeZone);
  const candidates = [...new Set([before, after])]
    .map((offset) => local - offset)
    .filter((epoch) => offsetAt(epoch, timeZone) === local - epoch)
    .sort((a, b) => a - b);
  return { local, before, after, candidates };
}

/** The moment a disambiguation that does not refuse picks, as epoch milliseconds. */
function chosen(
  { local, before, after, candidates }: Meeting,
  disambiguation: Exclude<TimeZoneDisambiguation, "reject">,
): number {
  const [first, second] = candidates;
  if (first !== undefined) {
    return disambiguation === "later" ? (second ?? first) : first;
  }
  return local - (disambiguation === "earlier" ? after : before);
}

/**
 * The moment `dateTime` is in `timeZone`, by `disambiguation`; where it
 * would refuse (`"reject"`), as `"compatible"` reads it. For measuring a
 * span between wall clocks, which needs a moment either way.
 */
export function exactInstantOf(
  dateTime: PlainDateTime,
  timeZone: string,
  disambiguation: TimeZoneDisambiguation = "compatible",
): Instant {
  return instantFromEpoch(
    chosen(
      meet(dateTime, timeZone),
      disambiguation === "reject" ? "compatible" : disambiguation,
    ),
  );
}

/**
 * The moment `date` starts in `timeZone`: its midnight, or the first
 * moment after it when the clocks skipped midnight (01:00 that day).
 */
export function startOfDayIn(date: PlainDate, timeZone: string): Instant {
  return exactInstantOf(plainDateTime(date, "00:00"), timeZone);
}
