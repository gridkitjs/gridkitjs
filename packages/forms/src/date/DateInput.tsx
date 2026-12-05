import {
  availableDateRule,
  compareDates,
  dateDetails,
  dateFormatter,
  dateLayout,
  dateParser,
  formatDate,
  isPlainDate,
  maxDateRule,
  minDateRule,
  pivotYear,
  requiredRule,
  runtimeTimeZone,
  todayIn,
  type DateDetails,
  type DateFieldOptions,
  type PlainDate,
} from "@gridkitjs/forms-core";
import { useMemo, useState } from "react";
import { useFieldContext } from "../field/fieldContext";
import { InputFrame } from "../text/parts";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { SegmentedControl } from "./SegmentedControl";
import type { DayLimits, SegmentedInputProps } from "./segmentedProps";
import {
  createSegmentsAccess,
  typingSegment,
  type SegmentedKind,
} from "./useSegmentedInput";

export interface DateInputProps
  extends SegmentedInputProps<PlainDate, DateDetails>, DayLimits {}

/** Today in `timeZone`, or the runtime's zone, read when it is asked for. */
export function todayFor(timeZone: string | undefined): () => PlainDate {
  return () => todayIn(timeZone ?? runtimeTimeZone(), Date.now());
}

function DateInputControl({
  min,
  max,
  isDateDisabled,
  shortcuts = true,
  timeZone,
  required,
  validate,
  ...props
}: DateInputProps) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const [segments] = useState(createSegmentsAccess);
  const { numberingSystem, displayFormat } = props;
  const needsValue = required === true || field?.required === true;

  const today = todayFor(timeZone);
  const options: DateFieldOptions = {
    today,
    shortcuts,
    min,
    max,
    numberingSystem,
    displayFormat,
    activeSegment: () => typingSegment(segments),
  };
  const kind: SegmentedKind<PlainDate, DateDetails> = {
    name: "DateInput",
    layout: dateLayout({ locale, fields: "date", numberingSystem }, messages),
    defaultParse: dateParser(options),
    defaultFormat: dateFormatter({ numberingSystem }),
    details: (current, _previous, cause) =>
      dateDetails(current, cause, { ...options, locale, messages }),
    display: (value) => formatDate(value, locale, displayFormat),
    serialize: (value) => value,
    isValue: isPlainDate,
    inLimits: (value) =>
      (min === undefined || compareDates(value, min) >= 0) &&
      (max === undefined || compareDates(value, max) <= 0),
    shortcuts,
    today,
    pivot: (digits) => pivotYear(digits, { today: today(), min, max }),
  };
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<PlainDate>()] : []),
      ...(min === undefined ? [] : [minDateRule(min, displayFormat)]),
      ...(max === undefined ? [] : [maxDateRule(max, displayFormat)]),
      ...(isDateDisabled === undefined
        ? []
        : [availableDateRule<PlainDate>(isDateDisabled)]),
      ...validatorsOf(validate),
    ],
    [needsValue, min, max, displayFormat, isDateDisabled, validate],
  );

  return (
    <SegmentedControl
      props={{ ...props, required, validate: validators }}
      kind={kind}
      rootClassName="gridkit-forms-date-input"
      segments={segments}
    />
  );
}

/**
 * A date typed in segments in the locale's order (`03/14/2026` in en-US,
 * `14.03.2026` in de-DE, `2026/03/14` in ja-JP): typing moves on by
 * itself, the arrow keys move between segments and step them, separators
 * are optional, and the whole field is one Tab stop. A letter or a sign
 * opens a box for shortcuts (`t` today, `+3`, `-1w`, `s` and `e` for the
 * month's start and end), and a pasted date in any common form is read
 * whole. Its value is a `PlainDate`, an ISO string (`"2026-03-14"`),
 * `null` when empty; text that is incomplete or no date keeps the last
 * value and says why. `min`, `max` and `isDateDisabled` add their
 * messages. It takes every shared input prop: display mode, `readOnly`,
 * `disabled`, messages with their severity, density, prefix and suffix,
 * and the events of `@gridkitjs/forms` with `DateDetails`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function DateInput(props: DateInputProps) {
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
      <DateInputControl {...props} />
    </InputFrame>
  );
}
