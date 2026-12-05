import type { ChangeCause } from "../field/plan";
import type { FieldState } from "../field/state";
import type { FormsMessages } from "../messages/formsMessages";
import {
  parsed,
  unreadable,
  type FormatContext,
  type ParseContext,
  type ParseResult,
} from "../parse";
import {
  dateTimeFormat,
  formatDate,
  formatDateTime,
  formatInstant,
  formatTime,
} from "./format";
import {
  dateLayout,
  formatSegments,
  segmentSpans,
  shownHour,
  splitSegments,
  type DateLayout,
  type DateLayoutFields,
  type DateSegmentType,
  type SegmentType,
} from "./layout";
import {
  readDateField,
  type DateReadingInfo,
  type DateTextReading,
  type DateUnreadableReason,
} from "./reading";
import {
  dateFromInstant,
  dateFromPlainDate,
  dateFromPlainDateTime,
  dateParts,
  epochOfInstant,
  epochOfWallClock,
  instantFromEpoch,
  plainDateTime,
  plainTime,
  splitDateTime,
  timeParts,
  type Instant,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
} from "./values";
import {
  instantOf,
  offsetOf,
  wallClockOf,
  type TimeZoneDisambiguation,
} from "./zone";

/** What a date input adds to every event it fires. */
export interface DateDetails {
  /** The day as a JS `Date` at local midnight, as the grid reads a day; `null` when empty. */
  readonly date: Date | null;
  /** The value as display mode writes it; `""` when empty. */
  readonly formatted: string;
  /** The segment the edit was in; `null` for a paste, a pick or a change from code. */
  readonly segment: DateSegmentType | null;
  /** The shortcut typed ("t", "+3", "-1me"); `null` otherwise. */
  readonly shortcut: string | null;
  /** How the text on screen reads; `null` while it shows the value. */
  readonly reading: DateReadingInfo | null;
}

/** What a time input adds to every event. */
export type TimeDetails = Omit<DateDetails, "date" | "shortcut">;

/** What a date-time input adds to every event. */
export interface DateTimeDetails extends DateDetails {
  /** For an instant: how the wall clock was read in the zone; `null` for a local date-time. */
  readonly zone: {
    readonly reading: "exact" | "skipped" | "repeated";
    readonly offset: string;
  } | null;
}

/** What every date, time and date-time field is told. */
interface SegmentedFieldOptions {
  /** The field's locale unless given. */
  readonly locale?: Intl.LocalesArgument;
  /** The digits segments show; the locale's by default. */
  readonly numberingSystem?: string | undefined;
  /** How display mode writes the value; `Intl` styles by default. */
  readonly displayFormat?: Intl.DateTimeFormatOptions | undefined;
  /** The segment the user is typing in, if any, which a renderer knows: a short year there is not pivoted yet. */
  readonly activeSegment?: (() => number | null) | undefined;
}

/** How a date field reads and writes. */
export interface DateFieldOptions extends SegmentedFieldOptions {
  /** Today in the field's zone: shortcuts count from it, and the year pivot. */
  readonly today: () => PlainDate;
  /** Typing "t", "+3", "-1w", "s", "e"; on by default. */
  readonly shortcuts?: boolean | undefined;
  /** The limits, which the two-digit year pivot respects. */
  readonly min?: PlainDate | null | undefined;
  readonly max?: PlainDate | null | undefined;
}

/** How a time field reads and writes. */
export interface TimeFieldOptions extends SegmentedFieldOptions {
  /** The locale's hour cycle unless given. */
  readonly hourCycle?: "h12" | "h23" | undefined;
  /** `"minute"` by default; `"second"` keeps seconds. */
  readonly precision?: "minute" | "second" | undefined;
}

/** How a local date-time field reads and writes. */
export interface DateTimeFieldOptions
  extends
    Omit<DateFieldOptions, "min" | "max">,
    Omit<TimeFieldOptions, keyof SegmentedFieldOptions> {
  /** The time a date gets when its time is left empty; "00:00" by default. */
  readonly defaultTime?: PlainTime | undefined;
  readonly min?: PlainDateTime | null | undefined;
  readonly max?: PlainDateTime | null | undefined;
}

/** How an instant field reads and writes: wall clocks in `timeZone`. */
export interface InstantFieldOptions extends Omit<
  DateTimeFieldOptions,
  "min" | "max"
> {
  readonly timeZone: string;
  /** Which moment a wall clock in a skipped or repeated hour means; `"compatible"` by default. */
  readonly disambiguation?: TimeZoneDisambiguation | undefined;
  readonly min?: Instant | null | undefined;
  readonly max?: Instant | null | undefined;
}

type AnyFieldOptions = SegmentedFieldOptions &
  Partial<Pick<DateFieldOptions, "today" | "shortcuts">> &
  Partial<Pick<TimeFieldOptions, "hourCycle" | "precision">>;

/** The layout a field of `fields` uses, in the field's locale unless its options name one. */
function layoutFor(
  fields: DateLayoutFields,
  options: AnyFieldOptions,
  locale: Intl.LocalesArgument,
  messages: FormsMessages,
): DateLayout {
  return dateLayout(
    {
      locale: options.locale ?? locale,
      fields,
      hourCycle: options.hourCycle,
      precision: options.precision,
      numberingSystem: options.numberingSystem,
    },
    messages,
  );
}

/** The hours, minutes and seconds each segment type shows for a time of day. */
function timeValues(
  time: PlainTime,
  hourCycle: DateLayout["hourCycle"],
): Partial<Record<SegmentType, number>> {
  const { hour, minute, second } = timeParts(time);
  return {
    hour: shownHour(hour, hourCycle),
    minute,
    second,
    dayPeriod: hour >= 12 ? 1 : 0,
  };
}

/** A day written in a date layout's segments: "03/14/2026", "14.03.2026". */
export function formatDateSegments(
  layout: DateLayout,
  date: PlainDate,
): string {
  return formatSegments(layout, dateParts(date));
}

/** A time of day written in a time layout's segments: "3:05 PM", "15:05". */
export function formatTimeSegments(
  layout: DateLayout,
  time: PlainTime,
): string {
  return formatSegments(layout, timeValues(time, layout.hourCycle));
}

/** A wall clock written in a date-time layout's segments: "03/14/2026, 3:05 PM". */
export function formatDateTimeSegments(
  layout: DateLayout,
  dateTime: PlainDateTime,
): string {
  const { date, time } = splitDateTime(dateTime);
  return formatSegments(layout, {
    ...dateParts(date),
    ...timeValues(time, layout.hourCycle),
  });
}

/** `time` at the field's precision: seconds dropped unless it keeps them, milliseconds always. */
function atPrecision(
  time: PlainTime,
  precision: TimeFieldOptions["precision"],
): PlainTime {
  const { hour, minute, second } = timeParts(time);
  return plainTime(hour, minute, precision === "second" ? second : 0);
}

/** The message for text a field cannot read; `example` writes the example the field gives. */
function messageFor(
  reason: DateUnreadableReason,
  messages: FormsMessages,
  example: () => string,
  fields: "date" | "time" | "dateTime",
): string {
  switch (reason) {
    case "dateIncomplete":
      return messages.dateIncomplete;
    case "timeIncomplete":
      return messages.timeIncomplete;
    case "nonexistent":
      return messages.dateNonexistent;
    case "yearDigits":
      return messages.dateYearDigits;
    case "unreadable":
      return fields === "time"
        ? messages.timeUnreadable(example())
        : messages.dateUnreadable(example());
  }
}

/** How a state's typed text reads; `null` while it shows its value or cannot be read. */
function readState<V>(
  state: FieldState<V>,
  reader: (text: string) => DateTextReading,
): DateReadingInfo | null {
  if (state.draft.kind !== "text") {
    return null;
  }
  const reading = reader(state.draft.text);
  return reading.kind === "read" ? reading.info : null;
}

/**
 * The segment an edit was in, from where the cause says it happened in
 * the field's text; `null` for a paste or drop, a change from code, or
 * text that is not segments.
 */
function segmentOf(
  layout: DateLayout,
  text: string,
  cause: ChangeCause<unknown> | null,
): DateSegmentType | null {
  const at = cause?.input?.selectionStart ?? null;
  if (
    cause === null ||
    at === null ||
    cause.source === "paste" ||
    cause.source === "drop"
  ) {
    return null;
  }
  const spans = segmentSpans(layout, text);
  if (spans === null) {
    return null;
  }
  const starting = spans.findIndex(([start]) => start === at);
  const index =
    starting >= 0
      ? starting
      : spans.findIndex(([start, end]) => start <= at && at <= end);
  const type = layout.segments[index]?.type;
  return type === undefined || type === "quarter" || type === "period"
    ? null
    : type;
}

/** The text a state shows: its draft, or its value written by `write`. */
function shownText<V>(
  state: FieldState<V>,
  write: (value: V) => string,
): string {
  if (state.draft.kind === "text") {
    return state.draft.text;
  }
  return state.value === null ? "" : write(state.value);
}

/**
 * A date field's own reading: its segments strictly, pasted and free text
 * leniently (shortcuts, ISO, numbers in the locale's order, month names),
 * empty as `null`, with the messages for text that is incomplete, a day
 * that does not exist, a three-digit year, or text that is no date ("Enter
 * a date such as 03/14/2026", today in the field's segments).
 */
export function dateParser(
  options: DateFieldOptions,
): (text: string, context: ParseContext<PlainDate>) => ParseResult<PlainDate> {
  return (text, { locale, messages }) => {
    const layout = layoutFor("date", options, locale, messages);
    const reading = readDate(text, "date", layout, options, locale);
    if (reading.kind === "unreadable") {
      return unreadable(
        messageFor(
          reading.reason,
          messages,
          () => formatDateSegments(layout, options.today()),
          "date",
        ),
      );
    }
    return parsed(reading.kind === "empty" ? null : reading.date);
  };
}

function readDate(
  text: string,
  fields: "date" | "time" | "dateTime",
  layout: DateLayout,
  options: AnyFieldOptions & {
    readonly min?: PlainDate | null | undefined;
    readonly max?: PlainDate | null | undefined;
  },
  locale: Intl.LocalesArgument,
): DateTextReading {
  return readDateField(text, splitSegments(layout, text), {
    fields,
    layout,
    locale: options.locale ?? locale,
    shortcuts: fields !== "time" && options.shortcuts !== false,
    // A time field reads no day, so it has no today to pass.
    today: options.today?.() ?? "2000-01-01",
    min: options.min,
    max: options.max,
    activeSegment: options.activeSegment?.(),
  });
}

/** A date field's own writing: the day in its segments, whatever the purpose; `""` for `null`. */
export function dateFormatter(
  options: Pick<DateFieldOptions, "locale" | "numberingSystem"> = {},
): (value: PlainDate | null, context: FormatContext<PlainDate>) => string {
  return (value, { locale, messages }) =>
    value === null
      ? ""
      : formatDateSegments(layoutFor("date", options, locale, messages), value);
}

/** What a date field's events carry, for its state and the event's cause. */
export function dateDetails(
  state: FieldState<PlainDate>,
  cause: ChangeCause<unknown> | null,
  options: DateFieldOptions & {
    readonly locale: Intl.LocalesArgument;
    readonly messages: FormsMessages;
  },
): DateDetails {
  const { locale, messages } = options;
  const layout = layoutFor("date", options, locale, messages);
  const reading = readState(state, (text) =>
    readDate(text, "date", layout, options, locale),
  );
  const { value } = state;
  return {
    date: value === null ? null : dateFromPlainDate(value),
    formatted:
      value === null ? "" : formatDate(value, locale, options.displayFormat),
    segment: segmentOf(
      layout,
      shownText(state, (date) => formatDateSegments(layout, date)),
      cause,
    ),
    shortcut: reading?.kind === "shortcut" ? reading.shortcut : null,
    reading,
  };
}

/** A sample time an unreadable time's message gives: 15:05 in the field's segments. */
const EXAMPLE_TIME: PlainTime = "15:05";

/**
 * A time field's own reading: its segments strictly, pasted and free text
 * leniently ("15:05", "3:05 PM", "1505", an ISO date-time's time), at the
 * field's precision; empty as `null`.
 */
export function timeParser(
  options: TimeFieldOptions = {},
): (text: string, context: ParseContext<PlainTime>) => ParseResult<PlainTime> {
  return (text, { locale, messages }) => {
    const layout = layoutFor("time", options, locale, messages);
    const reading = readDate(text, "time", layout, options, locale);
    if (reading.kind === "unreadable") {
      return unreadable(
        messageFor(
          reading.reason,
          messages,
          () => formatTimeSegments(layout, EXAMPLE_TIME),
          "time",
        ),
      );
    }
    return parsed(
      reading.kind === "empty" || reading.time === null
        ? null
        : atPrecision(reading.time, options.precision),
    );
  };
}

/** A time field's own writing: the time in its segments; `""` for `null`. */
export function timeFormatter(
  options: TimeFieldOptions = {},
): (value: PlainTime | null, context: FormatContext<PlainTime>) => string {
  return (value, { locale, messages }) =>
    value === null
      ? ""
      : formatTimeSegments(layoutFor("time", options, locale, messages), value);
}

/** What a time field's events carry. */
export function timeDetails(
  state: FieldState<PlainTime>,
  cause: ChangeCause<unknown> | null,
  options: TimeFieldOptions & {
    readonly locale: Intl.LocalesArgument;
    readonly messages: FormsMessages;
  },
): TimeDetails {
  const { locale, messages } = options;
  const layout = layoutFor("time", options, locale, messages);
  const { value } = state;
  return {
    formatted:
      value === null ? "" : formatTime(value, locale, options.displayFormat),
    segment: segmentOf(
      layout,
      shownText(state, (time) => formatTimeSegments(layout, time)),
      cause,
    ),
    reading: readState(state, (text) =>
      readDate(text, "time", layout, options, locale),
    ),
  };
}

/** The date part of a wall-clock limit, for the year pivot. */
function dayOf(limit: string | null | undefined): PlainDate | null {
  return limit == null ? null : (limit.slice(0, 10) as PlainDate);
}

/** A date-time text read as a wall clock: a date without a time takes `defaultTime`. */
function readWallClock(
  text: string,
  layout: DateLayout,
  options: DateTimeFieldOptions | InstantFieldOptions,
  locale: Intl.LocalesArgument,
  limits: { readonly min: PlainDate | null; readonly max: PlainDate | null },
):
  | { readonly kind: "empty" }
  | {
      readonly kind: "read";
      readonly dateTime: PlainDateTime;
      readonly offset: number | null;
      readonly info: DateReadingInfo;
    }
  | { readonly kind: "unreadable"; readonly reason: DateUnreadableReason } {
  const reading = readDate(
    text,
    "dateTime",
    layout,
    { ...options, ...limits },
    locale,
  );
  if (reading.kind !== "read") {
    return reading;
  }
  if (reading.date === null) {
    return { kind: "unreadable", reason: "dateIncomplete" };
  }
  const time = atPrecision(
    reading.time ?? options.defaultTime ?? "00:00",
    options.precision,
  );
  return {
    kind: "read",
    dateTime: plainDateTime(reading.date, time),
    offset: reading.offset,
    info: reading.info,
  };
}

/** The example an unreadable date-time's message gives: today at the default time, in the field's segments. */
function dateTimeExample(
  layout: DateLayout,
  options: DateTimeFieldOptions | InstantFieldOptions,
): string {
  return formatDateTimeSegments(
    layout,
    plainDateTime(options.today(), options.defaultTime ?? "00:00"),
  );
}

/**
 * A local date-time field's own reading: as `dateParser` reads the date
 * and `timeParser` the time; a date whose time is left empty takes
 * `defaultTime`; a pasted offset is dropped, the wall clock kept.
 */
export function dateTimeParser(
  options: DateTimeFieldOptions,
): (
  text: string,
  context: ParseContext<PlainDateTime>,
) => ParseResult<PlainDateTime> {
  return (text, { locale, messages }) => {
    const layout = layoutFor("dateTime", options, locale, messages);
    const reading = readWallClock(text, layout, options, locale, {
      min: dayOf(options.min),
      max: dayOf(options.max),
    });
    if (reading.kind === "unreadable") {
      return unreadable(
        messageFor(
          reading.reason,
          messages,
          () => dateTimeExample(layout, options),
          "dateTime",
        ),
      );
    }
    return parsed(reading.kind === "empty" ? null : reading.dateTime);
  };
}

/** A local date-time field's own writing: the wall clock in its segments; `""` for `null`. */
export function dateTimeFormatter(
  options: Omit<TimeFieldOptions, "displayFormat"> = {},
): (
  value: PlainDateTime | null,
  context: FormatContext<PlainDateTime>,
) => string {
  return (value, { locale, messages }) =>
    value === null
      ? ""
      : formatDateTimeSegments(
          layoutFor("dateTime", options, locale, messages),
          value,
        );
}

/** What a local date-time field's events carry; `date` is the wall clock as a local `Date`. */
export function dateTimeDetails(
  state: FieldState<PlainDateTime>,
  cause: ChangeCause<unknown> | null,
  options: DateTimeFieldOptions & {
    readonly locale: Intl.LocalesArgument;
    readonly messages: FormsMessages;
  },
): DateTimeDetails {
  const { locale, messages } = options;
  const layout = layoutFor("dateTime", options, locale, messages);
  const limits = { min: dayOf(options.min), max: dayOf(options.max) };
  const reading = readState(state, (text) =>
    readDate(text, "dateTime", layout, { ...options, ...limits }, locale),
  );
  const { value } = state;
  return {
    date: value === null ? null : dateFromPlainDateTime(value),
    formatted:
      value === null
        ? ""
        : formatDateTime(value, locale, options.displayFormat),
    segment: segmentOf(
      layout,
      shownText(state, (dateTime) => formatDateTimeSegments(layout, dateTime)),
      cause,
    ),
    shortcut: reading?.kind === "shortcut" ? reading.shortcut : null,
    reading,
    zone: null,
  };
}

/**
 * An instant field's own reading: the wall clock as a local date-time
 * field reads it, then the moment it is in `timeZone` by
 * `disambiguation`; a pasted text with an offset is that moment exactly.
 * A wall clock `"reject"` refuses is unreadable ("02:30 doesn't exist
 * here: clocks go forward").
 */
export function instantParser(
  options: InstantFieldOptions,
): (text: string, context: ParseContext<Instant>) => ParseResult<Instant> {
  return (text, { locale, messages }) => {
    const layout = layoutFor("dateTime", options, locale, messages);
    const { timeZone } = options;
    const reading = readWallClock(text, layout, options, locale, {
      min:
        options.min == null ? null : dayOf(wallClockOf(options.min, timeZone)),
      max:
        options.max == null ? null : dayOf(wallClockOf(options.max, timeZone)),
    });
    if (reading.kind === "unreadable") {
      return unreadable(
        messageFor(
          reading.reason,
          messages,
          () => dateTimeExample(layout, options),
          "dateTime",
        ),
      );
    }
    if (reading.kind === "empty") {
      return parsed(null);
    }
    const { dateTime, offset } = reading;
    if (offset !== null) {
      return parsed(
        instantFromEpoch(epochOfWallClock(dateTime) - offset * 60_000),
      );
    }
    const zoned = instantOf(dateTime, timeZone, options.disambiguation);
    if (zoned.kind !== "rejected") {
      return parsed(zoned.instant);
    }
    const typed = formatTime(
      splitDateTime(dateTime).time,
      options.locale ?? locale,
    );
    return unreadable(
      zoned.reason === "skipped"
        ? messages.timeNonexistent(typed)
        : messages.timeAmbiguous(typed),
    );
  };
}

/** An instant field's own writing: its wall clock in `timeZone`, in the field's segments; `""` for `null`. */
export function instantFormatter(
  options: Pick<InstantFieldOptions, "timeZone"> &
    Omit<TimeFieldOptions, "displayFormat">,
): (value: Instant | null, context: FormatContext<Instant>) => string {
  return (value, { locale, messages }) =>
    value === null
      ? ""
      : formatDateTimeSegments(
          layoutFor("dateTime", options, locale, messages),
          wallClockOf(value, options.timeZone),
        );
}

/**
 * What an instant field's events carry: `date` is the exact `Date`;
 * `zone` says how the wall clock shown was read in the zone (a skipped
 * hour read as the hour after, a repeated one) and the offset it has.
 */
export function instantDetails(
  state: FieldState<Instant>,
  cause: ChangeCause<unknown> | null,
  options: InstantFieldOptions & {
    readonly locale: Intl.LocalesArgument;
    readonly messages: FormsMessages;
  },
): DateTimeDetails {
  const { locale, messages, timeZone } = options;
  const layout = layoutFor("dateTime", options, locale, messages);
  const typed =
    state.draft.kind === "text"
      ? readWallClock(state.draft.text, layout, options, locale, {
          min: null,
          max: null,
        })
      : null;
  const { value } = state;
  const wallClock =
    typed?.kind === "read" && typed.offset === null
      ? typed.dateTime
      : value === null
        ? null
        : wallClockOf(value, timeZone);
  const zoned =
    wallClock === null
      ? null
      : instantOf(wallClock, timeZone, options.disambiguation);
  return {
    date: value === null ? null : dateFromInstant(value),
    formatted:
      value === null
        ? ""
        : formatInstant(value, timeZone, locale, options.displayFormat),
    segment: segmentOf(
      layout,
      shownText(state, (instant) =>
        formatDateTimeSegments(layout, wallClockOf(instant, timeZone)),
      ),
      cause,
    ),
    shortcut:
      typed?.kind === "read" && typed.info.kind === "shortcut"
        ? typed.info.shortcut
        : null,
    reading: typed?.kind === "read" ? typed.info : null,
    zone:
      value === null || zoned === null || zoned.kind === "rejected"
        ? null
        : { reading: zoned.kind, offset: offsetOf(value, timeZone) },
  };
}

/** The zone's offset at `instant` as `locale` names it: "GMT+02:00". */
function offsetName(
  instant: Instant,
  timeZone: string,
  locale: Intl.LocalesArgument,
): string {
  return (
    dateTimeFormat(locale, { timeZone, timeZoneName: "longOffset" })
      .formatToParts(epochOfInstant(instant))
      .find((part) => part.type === "timeZoneName")?.value ??
    offsetOf(instant, timeZone)
  );
}

/**
 * The info message an instant field shows while the wall clock in `text`
 * falls in an hour its zone skips ("Clocks go forward here: 02:30 is read
 * as 03:30") or repeats ("02:30 happens twice; read as GMT+02:00"), times
 * as display mode writes them; `null` for any other text, a text with an
 * offset of its own included.
 */
export function instantZoneMessage(
  text: string,
  options: InstantFieldOptions & {
    readonly locale: Intl.LocalesArgument;
    readonly messages: FormsMessages;
  },
): string | null {
  const { messages, timeZone } = options;
  const locale = options.locale;
  const layout = layoutFor("dateTime", options, locale, messages);
  const typed = readWallClock(text, layout, options, locale, {
    min: null,
    max: null,
  });
  if (typed.kind !== "read" || typed.offset !== null) {
    return null;
  }
  const timeOf = (dateTime: PlainDateTime) =>
    formatTime(splitDateTime(dateTime).time, locale);
  const zoned = instantOf(typed.dateTime, timeZone, options.disambiguation);
  switch (zoned.kind) {
    case "skipped":
      return messages.timeSkipped(
        timeOf(typed.dateTime),
        timeOf(zoned.wallClock),
      );
    case "repeated":
      return messages.timeRepeated(
        timeOf(typed.dateTime),
        offsetName(zoned.instant, timeZone, locale),
      );
    default:
      return null;
  }
}
