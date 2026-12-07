import {
  compareTimes,
  dateLayout,
  formatTime,
  isPlainTime,
  maxTimeRule,
  minTimeRule,
  requiredRule,
  splitDateTime,
  timeDetails,
  timeFormatter,
  timeParser,
  type PlainDate,
  type PlainTime,
  type PopupOpenChange,
  type TimeDetails,
  type TimeFieldOptions,
} from "@gridkitjs/forms-core";
import { useEffect, useMemo, useState } from "react";
import { warnOnce } from "../dev";
import { useFieldContext } from "../field/fieldContext";
import { ClockIcon, InputFrame } from "../text/parts";
import { firstTimeOption, segmentTimeOption } from "../time/TimeColumns";
import { TimePicker } from "../time/TimePicker";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { nowFor } from "./DateInput";
import { SegmentedControl } from "./SegmentedControl";
import type { SegmentedInputProps, TimeSettings } from "./segmentedProps";
import { createSegmentsAccess, type SegmentedKind } from "./useSegmentedInput";

export interface TimeInputProps
  extends SegmentedInputProps<PlainTime, TimeDetails>, TimeSettings {
  /** The earliest time allowed, inclusive. */
  readonly min?: PlainTime | undefined;
  /** The latest time allowed, inclusive. */
  readonly max?: PlainTime | undefined;
  /** The clock button and its popup of time columns; on by default. */
  readonly picker?: boolean | undefined;
  /** The time columns' popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
}

/** A time field has no days; its segments step from 0. */
export const NO_DAY: PlainDate = "2000-01-01";

function TimeInputControl({
  min,
  max,
  hourCycle,
  precision,
  minuteStep,
  picker = true,
  onOpenChange,
  required,
  validate,
  ...props
}: TimeInputProps) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const [segments] = useState(createSegmentsAccess);
  const { numberingSystem, displayFormat } = props;
  const needsValue = required === true || field?.required === true;
  const overMidnight =
    min !== undefined && max !== undefined && compareTimes(min, max) > 0;
  useEffect(() => {
    if (overMidnight) {
      warnOnce(
        "time-input-window",
        "TimeInput's min is after its max, which no time of day satisfies. A window over midnight is a TimeRangeInput's.",
      );
    }
  }, [overMidnight]);

  const options: TimeFieldOptions = {
    hourCycle,
    precision,
    numberingSystem,
    displayFormat,
  };
  const kind: SegmentedKind<PlainTime, TimeDetails> = {
    name: "TimeInput",
    layout: dateLayout(
      { locale, fields: "time", hourCycle, precision, numberingSystem },
      messages,
    ),
    defaultParse: timeParser(options),
    defaultFormat: timeFormatter(options),
    details: (current, _previous, cause) =>
      timeDetails(current, cause, { ...options, locale, messages }),
    display: (value) => formatTime(value, locale, displayFormat),
    serialize: (value) => value,
    isValue: isPlainTime,
    inLimits: (value) =>
      (min === undefined || compareTimes(value, min) >= 0) &&
      (max === undefined || compareTimes(value, max) <= 0),
    shortcuts: false,
    minuteStep,
    today: () => NO_DAY,
    pivot: (digits) => digits,
  };
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<PlainTime>()] : []),
      ...(min === undefined ? [] : [minTimeRule(min, displayFormat)]),
      ...(max === undefined ? [] : [maxTimeRule(max, displayFormat)]),
      ...validatorsOf(validate),
    ],
    [needsValue, min, max, displayFormat, validate],
  );

  return (
    <SegmentedControl
      props={{ ...props, required, validate: validators }}
      kind={kind}
      rootClassName="gridkit-forms-time-input"
      segments={segments}
      picker={
        picker
          ? {
              label: messages.chooseTime,
              icon: <ClockIcon />,
              buttonClassName: "gridkit-forms-time-button",
              popupClassName: "gridkit-forms-time-popup",
              onOpenChange,
              initialFocus: (panel) =>
                segmentTimeOption(panel) ?? firstTimeOption(panel),
              tabOut: true,
              content: ({ value, id, pick, close }) => (
                <TimePicker
                  id={id}
                  value={value}
                  options={{
                    layout: kind.layout,
                    minuteStep,
                    min: min ?? null,
                    max: max ?? null,
                  }}
                  strings={messages}
                  now={() => splitDateTime(nowFor(undefined)()).time}
                  onPick={pick}
                  close={close}
                />
              ),
            }
          : undefined
      }
    />
  );
}

/**
 * A time of day typed in segments, in the locale's hour cycle (`3:05 PM`
 * in en-US, `15:05` in de-DE) unless `hourCycle` sets one: typing moves on
 * by itself, the arrow keys move between segments and step them (minutes
 * by `minuteStep`), `a` and `p` set the day period, and a pasted time in
 * any common form is read whole. The clock button, F4 or Alt+ArrowDown
 * opens columns of hours, minutes, seconds and day periods to choose from,
 * each choice set at once. Its value is a `PlainTime`, an ISO string
 * (`"15:05"`, with seconds under `precision="second"`), `null` when empty.
 * `min` and `max` add their messages. It takes every shared input prop and
 * the events of `@gridkitjs/forms` with `TimeDetails`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function TimeInput(props: TimeInputProps) {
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
      <TimeInputControl {...props} />
    </InputFrame>
  );
}
