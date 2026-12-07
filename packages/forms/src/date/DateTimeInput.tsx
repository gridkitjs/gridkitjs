import {
  availableDateRule,
  compareDateTimes,
  compareInstants,
  dateLayout,
  dateTimeDetails,
  dateTimeFormatter,
  dateTimeParser,
  exactInstantOf,
  formatDateTime,
  formatInstant,
  instantDetails,
  instantFormatter,
  instantParser,
  instantZoneMessage,
  isInstant,
  isPlainDateTime,
  maxDateTimeRule,
  maxInstantRule,
  minDateTimeRule,
  minInstantRule,
  pivotYear,
  requiredRule,
  segmentsTime,
  wallClockOf,
  type DateTimeDetails,
  type DateTimeFieldOptions,
  type FieldMessageInput,
  type Instant,
  type InstantFieldOptions,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
  type PopupOpenChange,
  type TimeZoneDisambiguation,
  type Validator,
} from "@gridkitjs/forms-core";
import { useMemo, useState } from "react";
import type { CalendarSettings } from "../calendar/calendarProps";
import type { FieldChangeEvent } from "../events";
import { useFieldContext } from "../field/fieldContext";
import { CalendarIcon, InputFrame } from "../text/parts";
import { DateTimePicker } from "../time/DateTimePicker";
import { segmentTimeOption } from "../time/TimeColumns";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { focusedDay, nowFor, todayFor } from "./DateInput";
import type { SegmentedPicker } from "../picker/useFieldPicker";
import { SegmentedControl } from "./SegmentedControl";
import type {
  DayLimits,
  SegmentedInputProps,
  TimeSettings,
} from "./segmentedProps";
import {
  createSegmentsAccess,
  typedSegments,
  typingSegment,
  type SegmentedKind,
} from "./useSegmentedInput";

/** What a date-time input holds: a wall clock (`"local"`) or an exact moment (`"instant"`). */
export type DateTimeValueType = "local" | "instant";

/** The value of a date-time input of `T`. */
export type DateTimeValue<T extends DateTimeValueType> = T extends "instant"
  ? Instant
  : PlainDateTime;

interface DateTimeOwnProps<T extends DateTimeValueType>
  extends
    SegmentedInputProps<DateTimeValue<T>, DateTimeDetails>,
    Omit<DayLimits, "min" | "max" | "timeZone">,
    CalendarSettings,
    TimeSettings {
  /** The calendar button and its popup of a calendar and time columns; on by default. */
  readonly picker?: boolean | undefined;
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** The earliest moment allowed, inclusive. */
  readonly min?: DateTimeValue<T> | undefined;
  /** The latest moment allowed, inclusive. */
  readonly max?: DateTimeValue<T> | undefined;
  /** The time a date gets when its time is left empty; `"00:00"` by default. */
  readonly defaultTime?: PlainTime | undefined;
  /** Which moment a wall clock in a skipped or repeated hour means; `"compatible"` by default, as Temporal's. */
  readonly disambiguation?: TimeZoneDisambiguation | undefined;
  /** `"local"` (default): a wall clock, `PlainDateTime`. `"instant"`: an exact moment, typed in `timeZone`. */
  readonly valueType?: T | undefined;
}

/** The zone a value is typed and shown in: required for an instant, where "today" is for a wall clock. */
export type DateTimeZoneProps<T extends DateTimeValueType> = T extends "instant"
  ? { readonly timeZone: string }
  : { readonly timeZone?: string | undefined };

export type DateTimeInputProps<T extends DateTimeValueType = "local"> =
  DateTimeOwnProps<T> & DateTimeZoneProps<T>;

type LocalProps = DateTimeInputProps;
type InstantProps = DateTimeInputProps<"instant">;

/** The day of a wall clock. */
function dayOf(dateTime: PlainDateTime): PlainDate {
  return dateTime.slice(0, 10) as PlainDate;
}

/**
 * What both kinds of date-time input share: settings, the layout, today,
 * and the time a date gets when only the date was given, which is the
 * time already typed in the segments, else `defaultTime`. So a shortcut
 * (`t`, `+3`) or a pasted date sets the date and keeps the time.
 */
function useDateTimeSetup(
  props: LocalProps | InstantProps,
  todayZone: string | undefined,
) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const [segments] = useState(createSegmentsAccess);
  const { hourCycle, precision, numberingSystem, displayFormat } = props;
  const layout = dateLayout(
    { locale, fields: "dateTime", hourCycle, precision, numberingSystem },
    messages,
  );
  const today = todayFor(todayZone);
  const base = {
    today,
    shortcuts: props.shortcuts ?? true,
    hourCycle,
    precision,
    numberingSystem,
    displayFormat,
    activeSegment: () => typingSegment(segments),
  } satisfies Partial<DateTimeFieldOptions>;
  const keptTime = (): PlainTime =>
    segmentsTime(layout, typedSegments(segments)) ??
    props.defaultTime ??
    "00:00";
  return {
    locale,
    messages,
    segments,
    layout,
    today,
    base,
    keptTime,
    needsValue: props.required === true || field?.required === true,
  };
}

/** How a date-time input's value reads as a wall clock in its zone, and back. */
interface WallClockView<V> {
  readonly toWall: (value: V) => PlainDateTime;
  readonly fromWall: (wall: PlainDateTime) => V;
  readonly zone: string | undefined;
}

/**
 * A date-time input's picker: a calendar and time columns working on the
 * wall clock its value shows, unless `picker` is `false`.
 */
function dateTimePicker<V>(
  props: LocalProps | InstantProps,
  setup: ReturnType<typeof useDateTimeSetup>,
  view: WallClockView<V>,
  limits: { readonly min: V | undefined; readonly max: V | undefined },
): SegmentedPicker<V> | undefined {
  if (props.picker === false) {
    return undefined;
  }
  const { locale, messages, layout, today, keptTime } = setup;
  const wallOf = (value: V | undefined) =>
    value === undefined ? null : view.toWall(value);
  return {
    label: messages.chooseDateTime,
    icon: <CalendarIcon />,
    buttonClassName: "gridkit-forms-calendar-button",
    popupClassName: "gridkit-forms-date-time-popup",
    onOpenChange: props.onOpenChange,
    initialFocus: (panel) => segmentTimeOption(panel) ?? focusedDay(panel),
    content: ({ value, id, pick, close, setEscapeHandler }) => (
      <DateTimePicker
        id={id}
        value={value === null ? null : view.toWall(value)}
        layout={layout}
        minuteStep={props.minuteStep}
        min={wallOf(limits.min)}
        max={wallOf(limits.max)}
        isDateDisabled={props.isDateDisabled}
        timeZone={view.zone}
        firstDayOfWeek={props.firstDayOfWeek}
        weekNumbers={props.weekNumbers}
        weekNumbering={props.weekNumbering}
        locale={locale}
        strings={messages}
        today={today}
        now={nowFor(view.zone)}
        keptTime={keptTime}
        onPick={(wall, nativeEvent) => {
          pick(view.fromWall(wall), nativeEvent);
        }}
        close={close}
        setEscapeHandler={setEscapeHandler}
      />
    ),
  };
}

function LocalDateTimeControl(props: LocalProps) {
  const { min, max, isDateDisabled, validate, minuteStep, timeZone } = props;
  const setup = useDateTimeSetup(props, timeZone);
  const { locale, messages, base, today } = setup;
  const { displayFormat } = props;
  const options = (): DateTimeFieldOptions => ({
    ...base,
    min,
    max,
    defaultTime: setup.keptTime(),
  });
  const kind: SegmentedKind<PlainDateTime, DateTimeDetails> = {
    name: "DateTimeInput",
    layout: setup.layout,
    defaultParse: (text, context) => dateTimeParser(options())(text, context),
    defaultFormat: dateTimeFormatter(base),
    details: (current, _previous, cause) =>
      dateTimeDetails(current, cause, { ...options(), locale, messages }),
    display: (value) => formatDateTime(value, locale, displayFormat),
    serialize: (value) => value,
    isValue: isPlainDateTime,
    inLimits: (value) =>
      (min === undefined || compareDateTimes(value, min) >= 0) &&
      (max === undefined || compareDateTimes(value, max) <= 0),
    shortcuts: base.shortcuts,
    minuteStep,
    today,
    pivot: (digits) =>
      pivotYear(digits, {
        today: today(),
        min: min === undefined ? null : dayOf(min),
        max: max === undefined ? null : dayOf(max),
      }),
  };
  const { needsValue } = setup;
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<PlainDateTime>()] : []),
      ...(min === undefined ? [] : [minDateTimeRule(min, displayFormat)]),
      ...(max === undefined ? [] : [maxDateTimeRule(max, displayFormat)]),
      ...(isDateDisabled === undefined
        ? []
        : [availableDateRule<PlainDateTime>(isDateDisabled)]),
      ...validatorsOf(validate),
    ],
    [needsValue, min, max, displayFormat, isDateDisabled, validate],
  );

  return (
    <SegmentedControl
      props={{ ...props, validate: validators }}
      kind={kind}
      rootClassName="gridkit-forms-date-time-input"
      segments={setup.segments}
      picker={dateTimePicker(
        props,
        setup,
        {
          toWall: (value: PlainDateTime) => value,
          fromWall: (wall) => wall,
          zone: timeZone,
        },
        { min, max },
      )}
    />
  );
}

/** The info message for a wall clock read across a daylight-saving change, while the field holds what it was read as. */
interface ZoneNote {
  readonly value: Instant | null;
  readonly message: FieldMessageInput;
}

/** Keeps the info message an instant's typed wall clock earns, from the change that read it until the value changes. */
function useZoneNote(
  options: () => InstantFieldOptions,
  locale: Intl.LocalesArgument,
  messages: ReturnType<typeof useInputSettings>["messages"],
  onChange: InstantProps["onChange"],
) {
  const [note, setNote] = useState<ZoneNote | null>(null);
  return {
    note: (value: Instant | null) =>
      note !== null && note.value === value ? note.message : null,
    onChange: (event: FieldChangeEvent<Instant, DateTimeDetails>) => {
      const text = instantZoneMessage(event.text, {
        ...options(),
        locale,
        messages,
      });
      setNote(
        text === null
          ? null
          : { value: event.value, message: { text, severity: "info" } },
      );
      onChange?.(event);
    },
  };
}

function InstantControl(props: InstantProps) {
  const {
    min,
    max,
    isDateDisabled,
    validate,
    minuteStep,
    timeZone,
    disambiguation,
  } = props;
  const setup = useDateTimeSetup(props, timeZone);
  const { locale, messages, base, today } = setup;
  const { displayFormat } = props;
  const options = (): InstantFieldOptions => ({
    ...base,
    timeZone,
    disambiguation,
    min,
    max,
    defaultTime: setup.keptTime(),
  });
  const zone = useZoneNote(options, locale, messages, props.onChange);
  const wallDay = (limit: Instant | undefined) =>
    limit === undefined ? null : dayOf(wallClockOf(limit, timeZone));
  const kind: SegmentedKind<Instant, DateTimeDetails> = {
    name: "DateTimeInput",
    layout: setup.layout,
    defaultParse: (text, context) => instantParser(options())(text, context),
    defaultFormat: instantFormatter({ ...base, timeZone }),
    details: (current, _previous, cause) =>
      instantDetails(current, cause, { ...options(), locale, messages }),
    display: (value) => formatInstant(value, timeZone, locale, displayFormat),
    serialize: (value) => value,
    isValue: isInstant,
    inLimits: (value) =>
      (min === undefined || compareInstants(value, min) >= 0) &&
      (max === undefined || compareInstants(value, max) <= 0),
    shortcuts: base.shortcuts,
    minuteStep,
    today,
    pivot: (digits) =>
      pivotYear(digits, {
        today: today(),
        min: wallDay(min),
        max: wallDay(max),
      }),
    note: zone.note,
  };
  const { needsValue } = setup;
  const validators = useMemo(() => {
    const available: Validator<PlainDateTime> | null =
      isDateDisabled === undefined ? null : availableDateRule(isDateDisabled);
    return [
      ...(needsValue ? [requiredRule<Instant>()] : []),
      ...(min === undefined
        ? []
        : [minInstantRule(min, timeZone, displayFormat)]),
      ...(max === undefined
        ? []
        : [maxInstantRule(max, timeZone, displayFormat)]),
      ...(available === null
        ? []
        : [
            ((value, context) =>
              available(
                value === null ? null : wallClockOf(value, timeZone),
                context,
              )) satisfies Validator<Instant>,
          ]),
      ...validatorsOf(validate),
    ];
  }, [needsValue, min, max, timeZone, displayFormat, isDateDisabled, validate]);

  return (
    <SegmentedControl
      props={{ ...props, validate: validators, onChange: zone.onChange }}
      kind={kind}
      rootClassName="gridkit-forms-date-time-input"
      segments={setup.segments}
      picker={dateTimePicker(
        props,
        setup,
        {
          toWall: (value: Instant) => wallClockOf(value, timeZone),
          fromWall: (wall) => exactInstantOf(wall, timeZone, disambiguation),
          zone: timeZone,
        },
        { min, max },
      )}
    />
  );
}

/** Whether `props` are an instant input's. */
function isInstantProps(
  props: LocalProps | InstantProps,
): props is InstantProps {
  return props.valueType === "instant";
}

/**
 * A date and a time typed in segments in the locale's order
 * (`03/14/2026, 3:05 PM` in en-US): `DateInput`'s keys and shortcuts for
 * the date, `TimeInput`'s for the time, one Tab stop for both. A shortcut
 * or a pasted date sets the date and keeps a time already typed; a date
 * whose time is left empty takes `defaultTime`. The calendar button, F4 or
 * Alt+ArrowDown opens a calendar with time columns beside it, to choose
 * both with the mouse alone. Its value is a wall clock,
 * a `PlainDateTime` (`"2026-03-14T15:05"`), or with `valueType="instant"`
 * an exact moment, an `Instant` (`"2026-03-14T14:05:00.000Z"`) typed and
 * shown in the `timeZone` it requires. A wall clock in an hour the zone
 * skips or repeats is read as `disambiguation` says, with an info message
 * until the value changes. It takes every shared input prop and the
 * events of `@gridkitjs/forms` with `DateTimeDetails`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function DateTimeInput<T extends DateTimeValueType = "local">(
  props: DateTimeInputProps<T>,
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
        <InstantControl {...known} />
      ) : (
        <LocalDateTimeControl {...known} />
      )}
    </InputFrame>
  );
}
