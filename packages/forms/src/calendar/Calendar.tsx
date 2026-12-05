import {
  availableDateRule,
  dateDetails,
  dateFormatter,
  formatDate,
  isCalendarDayDisabled,
  isPlainDate,
  maxDateRule,
  minDateRule,
  requiredRule,
  weekInfo,
  type CalendarLimits,
  type CalendarMonth,
  type DateDetails,
  type DateFieldOptions,
  type PlainDate,
} from "@gridkitjs/forms-core";
import { useCallback, useMemo, type RefCallback } from "react";
import { todayFor } from "../date/DateInput";
import { DisplayValue } from "../DisplayValue";
import { useFieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import { joinIds, OwnMessages, useOwnMessagesId } from "../text/parts";
import { useInputSettings, validatorsOf } from "../useFieldInput";
import { CalendarBody } from "./CalendarBody";
import type {
  CalendarBaseProps,
  CalendarLimitProps,
  CalendarSettings,
} from "./calendarProps";
import { NO_MARKS, titleId, type CalendarLook } from "./MonthPanel";
import { useCalendarNavigation, useToday } from "./useCalendarNavigation";
import {
  hiddenInputs,
  usePickerField,
  type PickerKind,
} from "./usePickerField";

export interface CalendarProps
  extends
    CalendarBaseProps<PlainDate, DateDetails>,
    CalendarLimitProps,
    CalendarSettings {
  /** The month shown, `"2026-03"`; present means controlled. The value's month, else today's, by default. */
  readonly month?: CalendarMonth | undefined;
  /** The month shown first, uncontrolled. */
  readonly defaultMonth?: CalendarMonth | undefined;
  /** The month shown changed: the month buttons, the keys, the month view. */
  readonly onMonthChange?: ((month: CalendarMonth) => void) | undefined;
}

/** The day in a calendar that takes focus from code: its one Tab stop in the grid. */
export function focusedDayIn(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]');
}

const SELECTED = { ...NO_MARKS, selected: true };

/**
 * A month grid to choose one day from, following the APG date picker:
 * the arrows move by day and week, Home and End to the week's ends,
 * PageUp and PageDown by month (with Shift, by year), Enter or Space
 * chooses, and the month buttons and the title's month and year view jump
 * further. Weeks start on the locale's first day and may show their
 * numbers; days outside `min` and `max` and those `isDateDisabled` marks
 * take focus but cannot be chosen.
 *
 * Its value is a `PlainDate`, `null` when nothing is chosen. Choosing a
 * day fires the change and commit events with `source` and `trigger`
 * `"picker"` and `DateDetails`; moving between days fires only
 * `onMonthChange` when the month changes. It takes the shared input props:
 * display mode, `readOnly` (days take focus, none can be chosen),
 * `disabled`, messages, `name` and the events of `@gridkitjs/forms`.
 */
export function Calendar({
  min,
  max,
  isDateDisabled,
  timeZone,
  firstDayOfWeek,
  weekNumbers = false,
  weekNumbering,
  month,
  defaultMonth,
  onMonthChange,
  required,
  validate,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: CalendarProps) {
  const field = useFieldContext();
  const { locale, messages } = useInputSettings(props);
  const needsValue = required === true || field?.required === true;
  const today = todayFor(timeZone);
  const options: DateFieldOptions = { today, shortcuts: false, min, max };
  const kind: PickerKind<PlainDate, DateDetails> = {
    name: "Calendar",
    defaultFormat: dateFormatter(),
    details: (current, _previous, cause) =>
      dateDetails(current, cause, { ...options, locale, messages }),
    display: (value) => formatDate(value, locale),
    isValue: isPlainDate,
  };
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<PlainDate>()] : []),
      ...(min === undefined ? [] : [minDateRule(min)]),
      ...(max === undefined ? [] : [maxDateRule(max)]),
      ...(isDateDisabled === undefined
        ? []
        : [availableDateRule<PlainDate>(isDateDisabled)]),
      ...validatorsOf(validate),
    ],
    [needsValue, min, max, isDateDisabled, validate],
  );
  const picker = usePickerField(
    { ...props, required, validate: validators },
    kind,
    focusedDayIn,
  );
  const { rootId, readOnly, disabled } = picker;
  const { value } = picker.state;

  const limits: CalendarLimits = useMemo(
    () => ({ min, max, isDateDisabled }),
    [min, max, isDateDisabled],
  );
  const firstDay = firstDayOfWeek ?? weekInfo(locale).firstDay;
  const nav = useCalendarNavigation({
    focus: value ?? today(),
    month,
    defaultMonth,
    onMonthChange,
    context: { firstDayOfWeek: firstDay, visibleMonths: 1, limits },
  });
  const { setRoot } = picker;
  const navSetRoot = nav.setRoot;
  const rootRef = useCallback<RefCallback<HTMLDivElement>>(
    (element) => {
      navSetRoot(element);
      setRoot(element);
    },
    [navSetRoot, setRoot],
  );
  const shownToday = useToday(timeZone);
  const ownMessagesId = useOwnMessagesId(rootId);
  const hidden = hiddenInputs(props.name, props.form, disabled, [
    ["", value ?? ""],
  ]);

  if (picker.mode === "display") {
    return (
      <div
        className={classNames(
          "gridkit-forms-calendar",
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

  function choose(date: PlainDate, nativeEvent: Event) {
    if (!readOnly && !disabled && !isCalendarDayDisabled(date, limits)) {
      picker.pick(date, nativeEvent);
    }
  }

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
    range: false,
    marks: (date) => (date === value ? SELECTED : NO_MARKS),
  };

  return (
    <div
      ref={rootRef}
      id={rootId}
      className={classNames(
        "gridkit-forms-calendar",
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
    >
      <CalendarBody
        nav={nav}
        look={look}
        visibleMonths={1}
        onDayClick={(date, event) => {
          choose(date, event.nativeEvent);
        }}
        onChooseKey={(date, event) => {
          choose(date, event.nativeEvent);
        }}
      />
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
