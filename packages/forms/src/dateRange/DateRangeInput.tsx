import {
  availableDateRule,
  compareDates,
  dateDetails,
  dateFormatter,
  dateLayout,
  dateParser,
  dateRangeKind,
  formatDateRange,
  formatDaySpan,
  maxDateRule,
  minDateRule,
  pivotYear,
  resolveDateRange,
  spanOf,
  weekInfo,
  type DateDetails,
  type DateFieldOptions,
  type DateRuleContext,
  type NoFlags,
  type PlainDate,
  type PopupOpenChange,
  type RangeEnd,
  type RangeValue,
  type RelativeDateRule,
  type ValidatorContext,
} from "@gridkitjs/forms-core";
import { useMemo, useState } from "react";
import type { CalendarSettings } from "../calendar/calendarProps";
import { daysOf, rangeOfDays } from "../calendar/useRangePicking";
import { todayFor } from "../date/DateInput";
import type { DayLimits } from "../date/segmentedProps";
import {
  createSegmentsAccess,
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

/** What a date range input holds: fixed days, stored half-open, or a rule such as "the last 7 days". */
export type DateRangeValue = RangeValue<PlainDate, NoFlags, RelativeDateRule>;

/** What `DateRangeInput` adds to every event: the range's details, the span in days, and each end's date details. */
export type DateRangeDetails = SegmentedRangeDetails<
  PlainDate,
  NoFlags,
  RelativeDateRule,
  DateDetails
>;

export interface DateRangeInputProps
  extends
    SegmentedRangeProps<DateRangeValue, DateRangeDetails>,
    DayLimits,
    CalendarSettings {
  /** The calendar button and its range calendar popup; on by default. */
  readonly picker?: boolean | undefined;
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** The month a fiscal year starts in, 1 to 12, for rules counted in fiscal quarters and years; 1 by default. */
  readonly fiscalYearStart?: number | undefined;
}

/** Each end's segments, held for its reading. */
function useEndSegments() {
  const [segments] = useState(() => ({
    start: createSegmentsAccess(),
    end: createSegmentsAccess(),
  }));
  return segments;
}

function DateRangeControl({
  min,
  max,
  isDateDisabled,
  shortcuts = true,
  timeZone,
  firstDayOfWeek,
  weekNumbers,
  weekNumbering,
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
}: DateRangeInputProps) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const segments = useEndSegments();
  const firstDay = firstDayOfWeek ?? weekInfo(locale).firstDay;
  const context: DateRuleContext = useMemo(
    () => ({
      today: todayFor(timeZone),
      firstDayOfWeek: firstDay,
      fiscalYearStart,
    }),
    [timeZone, firstDay, fiscalYearStart],
  );
  const { today } = context;
  const options = (end: RangeEnd | null): DateFieldOptions => ({
    today,
    shortcuts,
    min,
    max,
    numberingSystem,
    displayFormat,
    activeSegment: () =>
      end === null
        ? (typingSegment(segments.start) ?? typingSegment(segments.end))
        : typingSegment(segments[end]),
  });
  const layout = dateLayout(
    { locale, fields: "date", numberingSystem },
    messages,
  );
  const inLimits = (value: PlainDate) =>
    (min === undefined || compareDates(value, min) >= 0) &&
    (max === undefined || compareDates(value, max) <= 0);
  const typing = (end: RangeEnd): SegmentTyping<PlainDate> => ({
    layout,
    defaultParse: dateParser(options(end)),
    defaultFormat: dateFormatter({ numberingSystem }),
    inLimits,
    shortcuts,
    today,
    pivot: (digits) => pivotYear(digits, { today: today(), min, max }),
  });
  const kind: SegmentedRangeKind<
    PlainDate,
    NoFlags,
    DateRuleContext,
    RelativeDateRule,
    DateDetails
  > = {
    rangeKind: dateRangeKind,
    context,
    bounds,
    reversed,
    allowEmpty,
    ends: { start: typing("start"), end: typing("end") },
    endAllowed: (value) => inLimits(value) && isDateDisabled?.(value) !== true,
    endDetails: (state, cause) =>
      dateDetails(state, cause, { ...options(null), locale, messages }),
    display: (range) =>
      formatDateRange(range, { locale, messages, displayFormat, bounds }),
    formatSpan: (span) =>
      formatDaySpan(span, {
        text: "",
        locale,
        messages,
      } satisfies ValidatorContext),
    ruleLabel: (rule) => messages.relativeRangeLabel(rule),
  };

  const needsValue = required === true || field?.required === true;
  const validators = useMemo(
    () => [
      ...rangeRules({
        kind: dateRangeKind,
        context,
        bounds,
        required: needsValue,
        endRules: [
          ...(min === undefined ? [] : [minDateRule(min, displayFormat)]),
          ...(max === undefined ? [] : [maxDateRule(max, displayFormat)]),
          ...(isDateDisabled === undefined
            ? []
            : [availableDateRule<PlainDate>(isDateDisabled)]),
        ],
        minSpan: minSpan === undefined ? undefined : spanOf(minSpan, "day"),
        maxSpan: maxSpan === undefined ? undefined : spanOf(maxSpan, "day"),
        formatSpan: formatDaySpan,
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
      isDateDisabled,
      minSpan,
      maxSpan,
      validate,
    ],
  );

  return (
    <SegmentedRangeControl
      props={{ ...props, required, validate: validators }}
      kind={kind}
      rootClassName="gridkit-forms-date-range-input"
      segments={segments}
      onOpenChange={onOpenChange}
      picker={
        picker
          ? dateRangePicker<DateRangeValue>({
              locale,
              strings: messages,
              onOpenChange,
              selected: (value) => {
                return value === null
                  ? null
                  : daysOf(resolveDateRange(value, context), bounds);
              },
              toValue: (days) => rangeOfDays(days, bounds),
              calendar: {
                min,
                max,
                isDateDisabled,
                timeZone,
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

/**
 * Two dates typed in segments in one box, holding one range of days:
 * stored half-open, so 1 to 31 March is `{ start: "2026-03-01", end:
 * "2026-04-01" }` while the ends show the 1st and the 31st, and either end
 * may stay open. Each end types, pastes and takes shortcuts as a
 * `DateInput`; Tab moves from the start to the end and on, and the range
 * commits once, when focus leaves both ends, or on Enter. An end typed
 * before its start is swapped as the range commits, or with
 * `reversed="error"` refused with a message. The calendar button, F4 or
 * Alt+ArrowDown opens a range calendar whose finished range commits whole.
 * `min`, `max` and `isDateDisabled` bound both ends; `minSpan` and
 * `maxSpan` the span in days, which `showSpan` writes after the end. Its
 * value may also be a rule (`{ kind: "relative", rule }`), shown as the
 * days it stands for today. Every event carries `DateRangeDetails`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function DateRangeInput(props: DateRangeInputProps) {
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
      <DateRangeControl {...props} />
    </InputFrame>
  );
}
