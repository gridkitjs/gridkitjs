import {
  dateRangeKind,
  formatDate,
  formatDateRange,
  isCalendarDayDisabled,
  isPlainDate,
  rangeDetails,
  requiredRule,
  sameRange,
  weekInfo,
  type CalendarLimits,
  type DateRange,
  type DateRuleContext,
  type NoFlags,
  type PlainDate,
  type RangeBounds,
  type RangeDetails,
  type RelativeDateRule,
} from "@gridkitjs/forms-core";
import { attachFitCount } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  type RefCallback,
} from "react";
import { todayFor } from "../date/DateInput";
import { DisplayValue } from "../DisplayValue";
import { useFieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import { joinIds, OwnMessages, useOwnMessagesId } from "../text/parts";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { focusedDayIn } from "./Calendar";
import { CalendarBody } from "./CalendarBody";
import type {
  CalendarBaseProps,
  CalendarLimitProps,
  CalendarSettings,
} from "./calendarProps";
import { titleId, type CalendarLook } from "./MonthPanel";
import { useCalendarNavigation, useToday } from "./useCalendarNavigation";
import {
  hiddenInputs,
  usePickerField,
  type PickerKind,
} from "./usePickerField";
import {
  daysOf,
  lastDayOf,
  marksIn,
  rangeOfDays,
  useRangePicking,
} from "./useRangePicking";

/**
 * What a range calendar adds to every event: the range's details, with
 * `changedEnd` always `"both"` and `rule` always `null` (a calendar holds
 * fixed days).
 */
export type RangeCalendarDetails = RangeDetails<
  PlainDate,
  NoFlags,
  number,
  RelativeDateRule
>;

export interface RangeCalendarProps
  extends
    CalendarBaseProps<DateRange, RangeCalendarDetails>,
    CalendarLimitProps,
    CalendarSettings {
  /** Months side by side; by default 2 where two fit beside each other, else 1. */
  readonly visibleMonths?: 1 | 2 | 3 | undefined;
  /** `"[)"` by default: the value's `end` is the day after the last day picked. `"[]"` stores the last day. */
  readonly bounds?: RangeBounds | undefined;
}

/** Whether `value` is a range of days a range calendar can hold. */
function isDateRange(value: unknown): value is DateRange {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { start, end } = value as Record<string, unknown>;
  const isEnd = (end: unknown) => end === null || isPlainDate(end);
  return isEnd(start) && isEnd(end) && (start !== null || end !== null);
}

/**
 * Months side by side to pick a range of days from: a first day chosen
 * (click, tap, Enter or Space) anchors the range, moving the pointer or
 * focus previews it, and a second choice finishes it; an end before the
 * start swaps them. With a mouse or pen, a press dragged across days
 * picks the range in one gesture. Escape drops a range in progress. Keys,
 * limits, week numbers and the month view are `Calendar`'s.
 *
 * Its value is a `DateRange`, stored half-open: picking 1 to 14 March
 * gives `{ start: "2026-03-01", end: "2026-03-15" }`, and the days shown
 * are the 1st to the 14th. The range commits once, when its end is
 * chosen, with `source` and `trigger` `"picker"`.
 */
export function RangeCalendar({
  min,
  max,
  isDateDisabled,
  timeZone,
  firstDayOfWeek,
  weekNumbers = false,
  weekNumbering,
  visibleMonths,
  bounds = "[)",
  required,
  validate,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: RangeCalendarProps) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const needsValue = required === true || field?.required === true;
  const today = todayFor(timeZone);
  const firstDay = firstDayOfWeek ?? weekInfo(locale).firstDay;
  const ruleContext: DateRuleContext = {
    today,
    firstDayOfWeek: firstDay,
    fiscalYearStart: 1,
  };
  const write = (range: DateRange) =>
    formatDateRange(range, { locale, messages, bounds });
  const writeEnd = (date: PlainDate | null) =>
    date === null ? "" : formatDate(date, locale);
  const kind: PickerKind<DateRange, RangeCalendarDetails> = {
    name: "RangeCalendar",
    defaultFormat: (range) => (range === null ? "" : write(range)),
    details: ({ value: range }) =>
      rangeDetails(
        dateRangeKind,
        range,
        "all",
        {
          start: writeEnd(range?.start ?? null),
          end: writeEnd(range === null ? null : lastDayOf(range, bounds)),
        },
        bounds,
        ruleContext,
      ),
    display: write,
    isValue: isDateRange,
    equals: (a, b) => sameRange(dateRangeKind, a, b),
  };
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<DateRange>()] : []),
      ...validatorsOf(validate),
    ],
    [needsValue, validate],
  );
  const picker = usePickerField(
    { ...props, required, validate: validators },
    kind,
    focusedDayIn,
  );
  const { rootId, readOnly, disabled } = picker;
  const { value } = picker.state;

  const [fitted, setFitted] = useState(2);
  const shownMonths = visibleMonths ?? fitted;
  const limits: CalendarLimits = useMemo(
    () => ({ min, max, isDateDisabled }),
    [min, max, isDateDisabled],
  );
  const nav = useCalendarNavigation({
    focus: value?.start ?? value?.end ?? today(),
    context: { firstDayOfWeek: firstDay, visibleMonths: shownMonths, limits },
  });

  const [announcement, setAnnouncement] = useState("");
  const selectable = (date: PlainDate) =>
    !readOnly && !disabled && !isCalendarDayDisabled(date, limits);

  const picking = useRangePicking({
    nav,
    selectable,
    onPicked: (days, nativeEvent) => {
      const range = rangeOfDays(days, bounds);
      if (nativeEvent !== null) {
        picker.pick(range, nativeEvent);
      }
      setAnnouncement(
        formatDateRange(range, {
          locale,
          messages: picker.strings,
          bounds,
          displayFormat: { dateStyle: "long" },
        }),
      );
    },
  });

  const [root, setRootElement] = useState<HTMLDivElement | null>(null);
  const { setRoot } = picker;
  const navSetRoot = nav.setRoot;
  const rootRef = useCallback<RefCallback<HTMLDivElement>>(
    (element) => {
      navSetRoot(element);
      setRoot(element);
      setRootElement(element);
    },
    [navSetRoot, setRoot],
  );
  const automatic = visibleMonths === undefined;
  useLayoutEffect(() => {
    if (root === null || !automatic) {
      return undefined;
    }
    const watch = attachFitCount(root, { max: 2, onCount: setFitted });
    return () => {
      watch.detach();
    };
  }, [root, automatic]);

  const shownToday = useToday(timeZone);
  const ownMessagesId = useOwnMessagesId(rootId);
  const hidden = hiddenInputs(props.name, props.form, disabled, [
    [".start", value?.start ?? ""],
    [".end", value?.end ?? ""],
  ]);

  if (picker.mode === "display") {
    return (
      <div
        className={classNames(
          "gridkit-forms-range-calendar",
          "is-display",
          className,
        )}
        style={style}
      >
        <DisplayValue
          text={picker.displayText}
          emptyText={picker.strings.emptyValue}
        />
        {hidden}
      </div>
    );
  }

  const { pick, preview } = picking;
  const shown = preview ?? (value === null ? null : daysOf(value, bounds));
  const look: CalendarLook = {
    rootId,
    locale,
    strings: picker.strings,
    firstDayOfWeek: firstDay,
    weekNumbering,
    weekNumbers,
    weekend: weekInfo(locale).weekend,
    limits,
    today: shownToday,
    focused: nav.state.focused,
    disabled,
    readOnly,
    range: true,
    marks: (date) => marksIn(shown, date, preview !== null),
  };

  return (
    <div
      ref={rootRef}
      id={rootId}
      className={classNames(
        "gridkit-forms-range-calendar",
        pick.kind !== "idle" && "is-picking",
        disabled && "is-disabled",
        readOnly && "is-read-only",
        picker.invalid && "is-invalid",
        className,
      )}
      style={style}
      role="group"
      aria-label={ariaLabel}
      aria-labelledby={
        ariaLabelledBy ??
        (ariaLabel === undefined
          ? joinIds(picker.fieldLabelId, titleId(rootId, 0))
          : undefined)
      }
      aria-describedby={joinIds(
        picker.describedBy,
        ownMessagesId,
        ariaDescribedBy,
      )}
      {...picking.pointer}
    >
      <CalendarBody
        nav={nav}
        look={look}
        visibleMonths={shownMonths}
        {...picking.body}
      />
      <span className="gridkit-forms-sr-only" aria-live="polite">
        {announcement}
      </span>
      {hidden}
      <OwnMessages
        id={`${rootId}-messages`}
        messages={picker.messages}
        strings={picker.strings}
        named
      />
    </div>
  );
}
