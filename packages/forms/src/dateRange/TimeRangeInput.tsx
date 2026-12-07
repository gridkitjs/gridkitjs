import {
  compareTimes,
  dateLayout,
  formatTimeRange,
  formatTimeSpan,
  maxTimeRule,
  minTimeRule,
  spanOf,
  timeDetails,
  timeFormatter,
  timeParser,
  timeRangeKind,
  type OvernightFlags,
  type PlainTime,
  type PopupOpenChange,
  type TimeDetails,
  type TimeFieldOptions,
  type TimeRange,
  type TimeRangeContext,
  type ValidatorContext,
} from "@gridkitjs/forms-core";
import { useMemo, useState } from "react";
import type { TimeSettings } from "../date/segmentedProps";
import { NO_DAY } from "../date/TimeInput";
import {
  createSegmentsAccess,
  type SegmentTyping,
} from "../date/useSegmentedInput";
import { useFieldContext } from "../field/fieldContext";
import { InputFrame } from "../text/parts";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import type { SegmentedRangeDetails, SegmentedRangeProps } from "./rangeProps";
import { rangeRules } from "./rangeRules";
import {
  SegmentedRangeControl,
  type SegmentedRangeKind,
} from "./SegmentedRangeControl";

/** What `TimeRangeInput` adds to every event: the range's details, the span in minutes, and each end's time details. */
export type TimeRangeDetails = SegmentedRangeDetails<
  PlainTime,
  OvernightFlags,
  never,
  TimeDetails
>;

export interface TimeRangeInputProps
  extends SegmentedRangeProps<TimeRange, TimeRangeDetails>, TimeSettings {
  /**
   * An end before its start means the next day: 22:00 to 06:00 is a
   * night, shown "06:00 +1" and held with `overnight: true`, as is a range
   * ending at 00:00. Without it, such an end is reversed.
   */
  readonly overnight?: boolean | undefined;
  /** The earliest time either end may be, inclusive: a window such as 08:00 to 20:00. */
  readonly min?: PlainTime | undefined;
  /** The latest time either end may be, inclusive. */
  readonly max?: PlainTime | undefined;
  /** The presets popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
}

/** A span in minutes as words: "8 hr", "1 hr, 30 min". */
function formatMinutes(minutes: number, context: ValidatorContext): string {
  return formatTimeSpan(minutes * 60_000, context);
}

function TimeRangeControl({
  overnight = false,
  onOpenChange,
  min,
  max,
  hourCycle,
  precision,
  minuteStep,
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
}: TimeRangeInputProps) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const [segments] = useState(() => ({
    start: createSegmentsAccess(),
    end: createSegmentsAccess(),
  }));
  const context: TimeRangeContext = useMemo(() => ({ overnight }), [overnight]);
  const options: TimeFieldOptions = {
    hourCycle,
    precision,
    numberingSystem,
    displayFormat,
  };
  const inLimits = (value: PlainTime) =>
    (min === undefined || compareTimes(value, min) >= 0) &&
    (max === undefined || compareTimes(value, max) <= 0);
  const typing: SegmentTyping<PlainTime> = {
    layout: dateLayout(
      { locale, fields: "time", hourCycle, precision, numberingSystem },
      messages,
    ),
    defaultParse: timeParser(options),
    defaultFormat: timeFormatter(options),
    inLimits,
    shortcuts: false,
    minuteStep,
    today: () => NO_DAY,
    pivot: (digits) => digits,
  };
  const kind: SegmentedRangeKind<
    PlainTime,
    OvernightFlags,
    TimeRangeContext,
    never,
    TimeDetails
  > = {
    rangeKind: timeRangeKind,
    context,
    bounds,
    reversed,
    allowEmpty,
    ends: { start: typing, end: typing },
    endAllowed: inLimits,
    endDetails: (state, cause) =>
      timeDetails(state, cause, { ...options, locale, messages }),
    display: (range) =>
      formatTimeRange(range, { locale, messages, displayFormat }),
    formatSpan: (span) => formatMinutes(span, { text: "", locale, messages }),
    nextDay: (range) => range.overnight,
  };

  const needsValue = required === true || field?.required === true;
  const validators = useMemo(
    () => [
      ...rangeRules({
        kind: timeRangeKind,
        context,
        bounds,
        required: needsValue,
        endRules: [
          ...(min === undefined ? [] : [minTimeRule(min, displayFormat)]),
          ...(max === undefined ? [] : [maxTimeRule(max, displayFormat)]),
        ],
        minSpan: minSpan === undefined ? undefined : spanOf(minSpan, "minute"),
        maxSpan: maxSpan === undefined ? undefined : spanOf(maxSpan, "minute"),
        formatSpan: formatMinutes,
      }),
      ...validatorsOf(validate),
    ],
    [
      context,
      bounds,
      needsValue,
      min,
      max,
      displayFormat,
      minSpan,
      maxSpan,
      validate,
    ],
  );

  return (
    <SegmentedRangeControl
      props={{ ...props, required, validate: validators }}
      kind={kind}
      rootClassName="gridkit-forms-time-range-input"
      segments={segments}
      onOpenChange={onOpenChange}
    />
  );
}

/**
 * Two times of day typed in segments in one box, holding one range: each
 * end types as a `TimeInput`, Tab moves from the start to the end and on,
 * and the range commits once, when focus leaves both ends, or on Enter.
 * Its value is `{ start, end, overnight }`, the end shown being the end
 * stored, so 09:00 to 17:00 is `{ start: "09:00", end: "17:00", overnight:
 * false }`. With `overnight`, an end before its start (or at 00:00) is on
 * the next day, marked "+1" after the end and held with `overnight:
 * true`; without it the ends are swapped, or with `reversed="error"`
 * refused. Equal ends hold nothing and are refused unless `allowEmpty`.
 * `min` and `max` bound each end to a window of the day; `minSpan`,
 * `maxSpan` and `showSpan` take the span in minutes. Every event carries
 * `TimeRangeDetails`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function TimeRangeInput(props: TimeRangeInputProps) {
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
      <TimeRangeControl {...props} />
    </InputFrame>
  );
}
