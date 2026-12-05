import {
  comparePeriods,
  formatPeriod,
  isPeriod,
  maxPeriodRule,
  minPeriodRule,
  periodDetails,
  periodFormatter,
  periodLayout,
  periodOf,
  periodParser,
  periodParts,
  pivotYear,
  requiredRule,
  type FiscalYear,
  type Period,
  type PeriodDetails,
  type PeriodFieldOptions,
  type PeriodGranularity,
  type PopupOpenChange,
} from "@gridkitjs/forms-core";
import { useEffect, useMemo, useState } from "react";
import { todayFor } from "../date/DateInput";
import { SegmentedControl } from "../date/SegmentedControl";
import type { SegmentedInputProps } from "../date/segmentedProps";
import {
  createSegmentsAccess,
  typingSegment,
  type SegmentedKind,
} from "../date/useSegmentedInput";
import { warnOnce } from "../dev";
import { useFieldContext } from "../field/fieldContext";
import { CalendarIcon, InputFrame } from "../text/parts";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { focusedPeriod, PeriodPicker } from "./PeriodPicker";

export interface PeriodInputProps<
  G extends PeriodGranularity = "month",
> extends Omit<SegmentedInputProps<Period<G>, PeriodDetails>, "displayFormat"> {
  /** How long a period is: `"month"` by default. */
  readonly granularity?: G | undefined;
  /** The first period allowed, inclusive. */
  readonly min?: Period<G> | undefined;
  /** The last period allowed, inclusive. */
  readonly max?: Period<G> | undefined;
  /** The month a fiscal year starts in, 1 to 12; 1 by default. */
  readonly fiscalYearStart?: number | undefined;
  /** Whether "FY2026" names the year a fiscal year ends in (default) or starts in. */
  readonly fiscalYearNamedBy?: "start" | "end" | undefined;
  /** Typing `t`, `+1`, `-1`; on by default. */
  readonly shortcuts?: boolean | undefined;
  /** The zone "today" is in, for shortcuts, steps and the two-digit year: the runtime's by default. */
  readonly timeZone?: string | undefined;
  /** The calendar button and its popup, a grid of periods; on by default. */
  readonly picker?: boolean | undefined;
  /** The picker popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
}

/** The fiscal year the props name, January when `start` is no month. */
function useFiscalYear(
  start: number | undefined,
  namedBy: "start" | "end",
): FiscalYear {
  const month =
    start !== undefined && Number.isInteger(start) && start >= 1 && start <= 12
      ? start
      : 1;
  const stray = start !== undefined && month !== start;
  useEffect(() => {
    if (stray) {
      warnOnce(
        "PeriodInput-fiscalYearStart",
        "PeriodInput: fiscalYearStart is a month from 1 to 12, so the fiscal year starts in January.",
      );
    }
  }, [stray]);
  return useMemo(() => ({ start: month, namedBy }), [month, namedBy]);
}

function PeriodInputControl<G extends PeriodGranularity>({
  granularity: granularityProp,
  min,
  max,
  fiscalYearStart,
  fiscalYearNamedBy = "end",
  shortcuts = true,
  timeZone,
  picker = true,
  onOpenChange,
  required,
  validate,
  ...props
}: PeriodInputProps<G>) {
  // Without `granularity`, `G` is its default, "month".
  const granularity = granularityProp ?? ("month" as G);
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const [segments] = useState(createSegmentsAccess);
  const fiscalYear = useFiscalYear(fiscalYearStart, fiscalYearNamedBy);
  const { numberingSystem } = props;
  const needsValue = required === true || field?.required === true;

  const today = todayFor(timeZone);
  const options: PeriodFieldOptions<G> = {
    granularity,
    fiscalYear,
    numberingSystem,
    today,
    shortcuts,
    activeSegment: () => typingSegment(segments),
  };
  const kind: SegmentedKind<Period<G>, PeriodDetails> = {
    name: "PeriodInput",
    layout: periodLayout({ locale, granularity, numberingSystem }, messages),
    defaultParse: periodParser(options),
    defaultFormat: periodFormatter({ granularity, numberingSystem }),
    details: (current, _previous, cause) =>
      periodDetails(current, cause, { ...options, locale, messages }),
    display: (value) => formatPeriod(value, locale, messages),
    serialize: (value) => value,
    isValue: (value): value is Period<G> => isPeriod(value, granularity),
    inLimits: (value) =>
      (min === undefined || comparePeriods(value, min) >= 0) &&
      (max === undefined || comparePeriods(value, max) <= 0),
    shortcuts,
    today,
    reference: (type) => {
      const current = periodParts(periodOf(today(), granularity, fiscalYear));
      return type === "year" ? current.year : current.index;
    },
    pivot: (digits) => pivotYear(digits, { today: today() }),
  };
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<Period<G>>()] : []),
      ...(min === undefined ? [] : [minPeriodRule<G>(min)]),
      ...(max === undefined ? [] : [maxPeriodRule<G>(max)]),
      ...validatorsOf(validate),
    ],
    [needsValue, min, max, validate],
  );

  return (
    <SegmentedControl
      props={{ ...props, required, validate: validators }}
      kind={kind}
      rootClassName="gridkit-forms-period-input"
      segments={segments}
      picker={
        picker
          ? {
              label: messages.choosePeriod,
              icon: <CalendarIcon />,
              buttonClassName: "gridkit-forms-period-button",
              popupClassName: "gridkit-forms-period-popup",
              onOpenChange,
              initialFocus: focusedPeriod,
              content: ({ value, id, pick, close }) => (
                <PeriodPicker<G>
                  id={id}
                  granularity={granularity}
                  fiscalYear={fiscalYear}
                  selected={value}
                  min={min}
                  max={max}
                  today={today}
                  locale={locale}
                  strings={messages}
                  onChoose={(period, nativeEvent) => {
                    pick(period, nativeEvent);
                    close("picker");
                  }}
                />
              ),
            }
          : undefined
      }
    />
  );
}

/**
 * An accounting or reporting period typed in segments: a month as the
 * locale writes one (`11/2026` in en-US, `2026/11` in ja-JP), a quarter
 * (`Q3 2026`), a year, or a fiscal year, quarter or month (`FY2026`,
 * `FY2026 Q1`, `FY2026 P04`) counted from `fiscalYearStart` and named by
 * the year it ends in unless `fiscalYearNamedBy="start"`. Typing moves on
 * by itself, the arrow keys move between segments and step them, and the
 * field is one Tab stop. A letter or a sign opens a box for shortcuts (`t`
 * this period, `+1` the next, `-1` the previous), and a pasted period in
 * any common form (`2026-Q3`, `Nov 2026`, `FY26 P4`) is read whole. The
 * calendar button, F4 or Alt+ArrowDown opens a grid of the year's periods
 * (twelve years for a year granularity) to choose one from. Its
 * value is a `Period` string of the granularity (`"2026-11"`,
 * `"FY2026-P04"`), `null` when empty, and every event's
 * `PeriodDetails.range` holds the days it covers, half-open. `min` and
 * `max` add their messages. It takes every shared input prop: display
 * mode, `readOnly`, `disabled`, messages with their severity, density,
 * prefix and suffix, and the events of `@gridkitjs/forms`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function PeriodInput<G extends PeriodGranularity = "month">(
  props: PeriodInputProps<G>,
) {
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
      <PeriodInputControl<G> {...props} />
    </InputFrame>
  );
}
