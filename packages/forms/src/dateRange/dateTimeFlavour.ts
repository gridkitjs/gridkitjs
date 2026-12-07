import {
  addDays,
  compareDates,
  compareDateTimes,
  compareInstants,
  dateTimeDetails,
  dateTimeFormatter,
  dateTimeParser,
  dateTimeRangeKind,
  daysToDateTimeRange,
  daysToInstantRange,
  exactInstantOf,
  formatDateTimeRange,
  formatInstantRange,
  instantDetails,
  instantFormatter,
  instantParser,
  instantRangeKind,
  maxDateTimeRule,
  maxInstantRule,
  minDateTimeRule,
  minInstantRule,
  pickedDays,
  wallClockOf,
  type ChangeCause,
  type DateTimeDetails,
  type DateTimeFieldOptions,
  type DefaultTimes,
  type FieldState,
  type FormatContext,
  type FormsMessages,
  type Instant,
  type NoFlags,
  type ParseContext,
  type ParseResult,
  type PickedDays,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
  type Range,
  type RangeKind,
  type RelativeDateRule,
  type TimeZoneDisambiguation,
  type Validator,
  type ZonedRangeContext,
} from "@gridkitjs/forms-core";

/** The day of a wall clock. */
export function dayOf(dateTime: PlainDateTime): PlainDate {
  return dateTime.slice(0, 10) as PlainDate;
}

/** The time of a wall clock. */
function timeOf(dateTime: PlainDateTime): PlainTime {
  return dateTime.slice(11) as PlainTime;
}

/**
 * The days a range calendar shows for wall clocks: the start's day to the
 * end's, or the day before an end at `endTime`, which days picked end on.
 */
export function daysOfWallClocks(
  range: Range<PlainDateTime>,
  endTime: PlainTime,
): PickedDays | null {
  const { start, end } = range;
  const lastDay =
    end === null
      ? null
      : timeOf(end) === endTime
        ? addDays(dayOf(end), -1)
        : dayOf(end);
  const first = start === null ? lastDay : dayOf(start);
  if (first === null) {
    return null;
  }
  const last =
    lastDay === null || compareDates(lastDay, first) < 0 ? first : lastDay;
  return pickedDays(first, last);
}

/** How one kind of date-time range reads, writes and checks its ends. */
export interface DateTimeFlavour<V extends PlainDateTime | Instant> {
  readonly rangeKind: RangeKind<
    V,
    NoFlags,
    number,
    ZonedRangeContext,
    RelativeDateRule
  >;
  readonly compare: (a: V, b: V) => number;
  readonly parser: (
    options: DateTimeFieldOptions,
  ) => (text: string, context: ParseContext<V>) => ParseResult<V>;
  readonly formatter: (
    options: DateTimeFieldOptions,
  ) => (value: V | null, context: FormatContext<V>) => string;
  readonly details: (
    state: FieldState<V>,
    cause: ChangeCause<Event> | null,
    options: DateTimeFieldOptions & {
      readonly locale: Intl.LocalesArgument;
      readonly messages: FormsMessages;
    },
  ) => DateTimeDetails;
  readonly display: (
    range: Range<V>,
    options: {
      readonly locale: Intl.LocalesArgument;
      readonly messages: FormsMessages;
      readonly displayFormat: Intl.DateTimeFormatOptions | undefined;
    },
  ) => string;
  readonly toWall: (value: V) => PlainDateTime;
  /** The ends days picked make, at `times`. */
  readonly fromDays: (days: Range<PlainDate>, times: DefaultTimes) => Range<V>;
  readonly minRule: (
    min: V,
    displayFormat: Intl.DateTimeFormatOptions | undefined,
  ) => Validator<V>;
  readonly maxRule: (
    max: V,
    displayFormat: Intl.DateTimeFormatOptions | undefined,
  ) => Validator<V>;
}

/** Wall clocks, `PlainDateTime`. */
export const LOCAL_FLAVOUR: DateTimeFlavour<PlainDateTime> = {
  rangeKind: dateTimeRangeKind,
  compare: compareDateTimes,
  parser: dateTimeParser,
  formatter: dateTimeFormatter,
  details: dateTimeDetails,
  display: formatDateTimeRange,
  toWall: (value) => value,
  fromDays: daysToDateTimeRange,
  minRule: minDateTimeRule,
  maxRule: maxDateTimeRule,
};

/** Moments typed and shown as wall clocks in `timeZone`. */
export function instantFlavour(
  timeZone: string,
  disambiguation: TimeZoneDisambiguation | undefined,
): DateTimeFlavour<Instant> {
  const moment = (wall: PlainDateTime | null | undefined) =>
    wall === null || wall === undefined
      ? wall
      : exactInstantOf(wall, timeZone, disambiguation);
  // The options name the limits as the wall clocks they show.
  const zoned = <O extends DateTimeFieldOptions>(options: O) => ({
    ...options,
    min: moment(options.min),
    max: moment(options.max),
    timeZone,
    disambiguation,
  });
  return {
    rangeKind: instantRangeKind,
    compare: compareInstants,
    parser: (options) => instantParser(zoned(options)),
    formatter: (options) => instantFormatter(zoned(options)),
    details: (state, cause, options) =>
      instantDetails(state, cause, zoned(options)),
    display: (range, options) => formatInstantRange(range, timeZone, options),
    toWall: (value) => wallClockOf(value, timeZone),
    fromDays: (days, times) =>
      daysToInstantRange(days, timeZone, times, disambiguation),
    minRule: (min, displayFormat) =>
      minInstantRule(min, timeZone, displayFormat),
    maxRule: (max, displayFormat) =>
      maxInstantRule(max, timeZone, displayFormat),
  };
}
