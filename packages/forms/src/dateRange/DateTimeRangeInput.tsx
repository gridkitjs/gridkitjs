import {
  addDays,
  availableDateRule,
  compareDates,
  compareDateTimes,
  compareInstants,
  dateLayout,
  dateTimeDetails,
  dateTimeFormatter,
  dateTimeParser,
  dateTimeRangeKind,
  daysToDateTimeRange,
  daysToInstantRange,
  exactInstantOf,
  formatDateTimeRange,
  formatInstantRange,
  formatTimeSpan,
  instantDetails,
  instantFormatter,
  instantParser,
  instantRangeKind,
  maxDateTimeRule,
  maxInstantRule,
  minDateTimeRule,
  minInstantRule,
  pickedDays,
  pivotYear,
  resolveRange,
  runtimeTimeZone,
  segmentsTime,
  spanOf,
  wallClockOf,
  weekInfo,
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
  type PopupOpenChange,
  type Range,
  type RangeEnd,
  type RangeKind,
  type RangeValue,
  type RelativeDateRule,
  type TimeZoneDisambiguation,
  type Validator,
  type ValidatorContext,
  type ZonedRangeContext,
} from "@gridkitjs/forms-core";
import { useMemo, useState } from "react";
import type { CalendarSettings } from "../calendar/calendarProps";
import { rangeOfDays } from "../calendar/useRangePicking";
import { todayFor } from "../date/DateInput";
import type {
  DateTimeValue,
  DateTimeValueType,
  DateTimeZoneProps,
} from "../date/DateTimeInput";
import type { DayLimits, TimeSettings } from "../date/segmentedProps";
import {
  createSegmentsAccess,
  typedSegments,
  typingSegment,
  type SegmentTyping,
} from "../date/useSegmentedInput";
import { useFieldContext } from "../field/fieldContext";
import { InputFrame } from "../text/parts";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { dateRangePicker } from "./rangePicker";
import type { SegmentedRangeDetails, SegmentedRangeProps } from "./rangeProps";
import { rangeRules } from "./rangeRules";
import {
  SegmentedRangeControl,
  type SegmentedRangeKind,
} from "./SegmentedRangeControl";

/** What a date-time range input of `T` holds: fixed wall clocks or moments, or a rule. */
export type DateTimeRangeValue<T extends DateTimeValueType = "local"> =
  RangeValue<DateTimeValue<T>, NoFlags, RelativeDateRule>;

/** What `DateTimeRangeInput` adds to every event: the range's details, the span in milliseconds measured in the zone, and each end's date-time details. */
export type DateTimeRangeDetails<T extends DateTimeValueType = "local"> =
  SegmentedRangeDetails<
    DateTimeValue<T>,
    NoFlags,
    RelativeDateRule,
    DateTimeDetails
  >;

/** What both kinds of date-time range input take, for ends of `V`. */
interface DateTimeRangeBaseProps<V extends PlainDateTime | Instant>
  extends
    SegmentedRangeProps<
      RangeValue<V, NoFlags, RelativeDateRule>,
      SegmentedRangeDetails<V, NoFlags, RelativeDateRule, DateTimeDetails>
    >,
    Omit<DayLimits, "min" | "max" | "timeZone">,
    CalendarSettings,
    TimeSettings {
  /** The earliest moment either end may be, inclusive. */
  readonly min?: V | undefined;
  /** The latest moment either end may be, inclusive. */
  readonly max?: V | undefined;
  /**
   * The times days get when only the days are given: picked in the
   * calendar, or typed with the time left empty. The start of the first
   * day and the start of the day after the last by default.
   */
  readonly defaultTimes?: DefaultTimes | undefined;
  /** Which moment a wall clock in a skipped or repeated hour means, for both ends; `"compatible"` by default. */
  readonly disambiguation?: TimeZoneDisambiguation | undefined;
  /** The calendar button and its range calendar popup; on by default. */
  readonly picker?: boolean | undefined;
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** The month a fiscal year starts in, 1 to 12, for rules counted in fiscal quarters and years; 1 by default. */
  readonly fiscalYearStart?: number | undefined;
}

interface DateTimeRangeOwnProps<
  T extends DateTimeValueType,
> extends DateTimeRangeBaseProps<DateTimeValue<T>> {
  /** `"local"` (default): wall clocks, `PlainDateTime`. `"instant"`: exact moments, typed in `timeZone`. */
  readonly valueType?: T | undefined;
}

export type DateTimeRangeInputProps<T extends DateTimeValueType = "local"> =
  DateTimeRangeOwnProps<T> & DateTimeZoneProps<T>;

type LocalProps = DateTimeRangeInputProps;
type InstantProps = DateTimeRangeInputProps<"instant">;

const MIDNIGHTS: DefaultTimes = { start: "00:00", end: "00:00" };

/** The day of a wall clock. */
function dayOf(dateTime: PlainDateTime): PlainDate {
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
function daysOfWallClocks(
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
interface DateTimeFlavour<V extends PlainDateTime | Instant> {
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

const LOCAL: DateTimeFlavour<PlainDateTime> = {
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
function instantFlavour(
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

/**
 * The control behind both kinds of date-time range input: `flavour` says
 * how its ends read and are checked; the rest is shared.
 */
function DateTimeRangeControl<V extends PlainDateTime | Instant>({
  flavour,
  zone,
  props: {
    min,
    max,
    isDateDisabled,
    shortcuts = true,
    firstDayOfWeek,
    weekNumbers,
    weekNumbering,
    hourCycle,
    precision,
    minuteStep,
    defaultTimes = MIDNIGHTS,
    disambiguation = "compatible",
    fiscalYearStart = 1,
    picker = true,
    onOpenChange,
    bounds = "[)",
    reversed = "swap",
    allowEmpty = false,
    minSpan,
    maxSpan,
    displayFormat,
    numberingSystem,
    required,
    validate,
    ...props
  },
}: {
  readonly flavour: DateTimeFlavour<V>;
  /** The range's one zone: where "today" is, spans are measured and an instant is typed. */
  readonly zone: string;
  readonly props: DateTimeRangeBaseProps<V>;
}) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const [segments] = useState(() => ({
    start: createSegmentsAccess(),
    end: createSegmentsAccess(),
  }));
  const firstDay = firstDayOfWeek ?? weekInfo(locale).firstDay;
  const context: ZonedRangeContext = useMemo(
    () => ({
      today: todayFor(zone),
      firstDayOfWeek: firstDay,
      fiscalYearStart,
      timeZone: zone,
      disambiguation,
    }),
    [zone, firstDay, fiscalYearStart, disambiguation],
  );
  const { today } = context;
  const layout = dateLayout(
    { locale, fields: "dateTime", hourCycle, precision, numberingSystem },
    messages,
  );
  const base = {
    today,
    shortcuts,
    hourCycle,
    precision,
    numberingSystem,
    displayFormat,
  } satisfies DateTimeFieldOptions;
  const wallMin = min === undefined ? undefined : flavour.toWall(min);
  const wallMax = max === undefined ? undefined : flavour.toWall(max);
  // The time a date typed alone gets: the time already typed in that
  // end's segments, else the end's default time.
  const options = (end: RangeEnd | null): DateTimeFieldOptions => ({
    ...base,
    min: wallMin,
    max: wallMax,
    defaultTime:
      end === null
        ? defaultTimes.start
        : (segmentsTime(layout, typedSegments(segments[end])) ??
          defaultTimes[end]),
    activeSegment: () =>
      end === null
        ? (typingSegment(segments.start) ?? typingSegment(segments.end))
        : typingSegment(segments[end]),
  });
  const inLimits = (value: V) =>
    (min === undefined || flavour.compare(value, min) >= 0) &&
    (max === undefined || flavour.compare(value, max) <= 0);
  const typing = (end: RangeEnd): SegmentTyping<V> => ({
    layout,
    defaultParse: (text, parseContext) =>
      flavour.parser(options(end))(text, parseContext),
    defaultFormat: flavour.formatter(base),
    inLimits,
    shortcuts,
    minuteStep,
    today,
    pivot: (digits) =>
      pivotYear(digits, {
        today: today(),
        min: wallMin === undefined ? null : dayOf(wallMin),
        max: wallMax === undefined ? null : dayOf(wallMax),
      }),
  });
  const kind: SegmentedRangeKind<
    V,
    NoFlags,
    ZonedRangeContext,
    RelativeDateRule,
    DateTimeDetails
  > = {
    rangeKind: flavour.rangeKind,
    context,
    bounds,
    reversed,
    allowEmpty,
    ends: { start: typing("start"), end: typing("end") },
    endAllowed: (value) =>
      inLimits(value) &&
      isDateDisabled?.(dayOf(flavour.toWall(value))) !== true,
    endDetails: (state, cause) =>
      flavour.details(state, cause, { ...options(null), locale, messages }),
    display: (range) =>
      flavour.display(range, { locale, messages, displayFormat }),
    formatSpan: (span) =>
      formatTimeSpan(span, {
        text: "",
        locale,
        messages,
      } satisfies ValidatorContext),
  };

  const needsValue = required === true || field?.required === true;
  const validators = useMemo(() => {
    const available: Validator<V> | null =
      isDateDisabled === undefined
        ? null
        : (value, validatorContext) =>
            availableDateRule<PlainDateTime>(isDateDisabled)(
              value === null ? null : flavour.toWall(value),
              validatorContext,
            );
    return [
      ...rangeRules({
        kind: flavour.rangeKind,
        context,
        bounds,
        required: needsValue,
        endRules: [
          ...(min === undefined ? [] : [flavour.minRule(min, displayFormat)]),
          ...(max === undefined ? [] : [flavour.maxRule(max, displayFormat)]),
          ...(available === null ? [] : [available]),
        ],
        minSpan:
          minSpan === undefined ? undefined : spanOf(minSpan, "millisecond"),
        maxSpan:
          maxSpan === undefined ? undefined : spanOf(maxSpan, "millisecond"),
        formatSpan: formatTimeSpan,
      }),
      ...validatorsOf(validate),
    ];
  }, [
    flavour,
    context,
    bounds,
    needsValue,
    min,
    max,
    displayFormat,
    isDateDisabled,
    minSpan,
    maxSpan,
    validate,
  ]);

  return (
    <SegmentedRangeControl
      props={{ ...props, required, validate: validators }}
      kind={kind}
      rootClassName="gridkit-forms-date-time-range-input"
      segments={segments}
      picker={
        picker
          ? dateRangePicker<RangeValue<V, NoFlags, RelativeDateRule>>({
              locale,
              strings: messages,
              onOpenChange,
              selected: (value) => {
                if (value === null) {
                  return null;
                }
                const { start, end } = resolveRange(
                  flavour.rangeKind,
                  value,
                  context,
                );
                return daysOfWallClocks(
                  {
                    start: start === null ? null : flavour.toWall(start),
                    end: end === null ? null : flavour.toWall(end),
                  },
                  defaultTimes.end,
                );
              },
              toValue: (days) =>
                flavour.fromDays(rangeOfDays(days, "[)"), defaultTimes),
              calendar: {
                min: wallMin === undefined ? undefined : dayOf(wallMin),
                max: wallMax === undefined ? undefined : dayOf(wallMax),
                isDateDisabled,
                timeZone: zone,
                firstDayOfWeek: firstDay,
                weekNumbers,
                weekNumbering,
              },
            })
          : undefined
      }
    />
  );
}

/** Whether `props` are an instant range input's. */
function isInstantProps(
  props: LocalProps | InstantProps,
): props is InstantProps {
  return props.valueType === "instant";
}

function InstantRangeControl(props: InstantProps) {
  const { timeZone, disambiguation, ...rest } = props;
  const flavour = useMemo(
    () => instantFlavour(timeZone, disambiguation),
    [timeZone, disambiguation],
  );
  return (
    <DateTimeRangeControl
      flavour={flavour}
      zone={timeZone}
      props={{ ...rest, disambiguation }}
    />
  );
}

function LocalRangeControl(props: LocalProps) {
  const { timeZone, ...rest } = props;
  return (
    <DateTimeRangeControl
      flavour={LOCAL}
      zone={timeZone ?? runtimeTimeZone()}
      props={rest}
    />
  );
}

/**
 * Two dates and times typed in segments in one box, holding one range in
 * one zone: each end types as a `DateTimeInput`, Tab moves from the start
 * to the end and on, and the range commits once, when focus leaves both
 * ends, or on Enter. The calendar button, F4 or Alt+ArrowDown opens a
 * range calendar: days picked there start at `defaultTimes.start` on the
 * first day and end at `defaultTimes.end` on the day after the last
 * (midnight to midnight by default), as a date typed with its time left
 * empty does. The end shown is the end stored. Its value is wall clocks
 * (`PlainDateTime`), or with `valueType="instant"` exact moments
 * (`Instant`) typed and shown in the `timeZone` it requires; either way
 * the span is measured in that one zone, so the day clocks go forward is
 * 23 hours long. Reversed ends, open ends, `min`, `max`, `minSpan`,
 * `maxSpan` and `showSpan` are `DateRangeInput`'s. Every event carries
 * `DateTimeRangeDetails`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function DateTimeRangeInput<T extends DateTimeValueType = "local">(
  props: DateTimeRangeInputProps<T>,
) {
  // `T` is decided by `valueType` alone, so it tells the two apart.
  const known = props as unknown as LocalProps | InstantProps;
  return (
    <InputFrame
      label={props.label}
      description={props.description}
      id={props.id}
      mode={props.mode}
      density={props.density}
      readOnly={props.readOnly}
      disabled={props.disabled}
    >
      {isInstantProps(known) ? (
        <InstantRangeControl {...known} />
      ) : (
        <LocalRangeControl {...known} />
      )}
    </InputFrame>
  );
}
