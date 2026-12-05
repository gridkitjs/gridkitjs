import {
  isCalendarDayDisabled,
  weekInfo,
  type CalendarLimits,
  type FormsMessages,
  type PlainDate,
} from "@gridkitjs/forms-core";
import { useLayoutEffect, useMemo } from "react";
import { todayFor } from "../date/DateInput";
import type { CalendarLimitProps, CalendarSettings } from "./calendarProps";
import { CalendarBody } from "./CalendarBody";
import { NO_MARKS, titleId, type CalendarLook } from "./MonthPanel";
import { useCalendarNavigation, useToday } from "./useCalendarNavigation";

const SELECTED = { ...NO_MARKS, selected: true };

/** What a calendar in a picker popup reads. */
export interface PopupCalendarProps
  extends CalendarLimitProps, CalendarSettings {
  /** The popup's `id`, the prefix of the calendar's own ids. */
  readonly id: string;
  /** The day shown chosen, and where focus starts; today when `null`. */
  readonly selected: PlainDate | null;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** A day chosen by click, tap, Enter or Space; never a disabled one. */
  readonly onChoose: (date: PlainDate, nativeEvent: Event) => void;
  /** Takes Escape while the month view shows, which goes back to the days. */
  readonly setEscapeHandler: (handler: (() => boolean) | null) => void;
}

/**
 * The calendar a date input's popup shows: one month, the keys, the month
 * buttons and the month and year view of `Calendar`, without a field of
 * its own. Choosing a day calls `onChoose`, which the input turns into a
 * pick; focus starts on the chosen day, else today.
 */
export function PopupCalendar({
  id,
  selected,
  min,
  max,
  isDateDisabled,
  timeZone,
  firstDayOfWeek,
  weekNumbers = false,
  weekNumbering,
  locale,
  strings,
  onChoose,
  setEscapeHandler,
}: PopupCalendarProps) {
  const limits: CalendarLimits = useMemo(
    () => ({ min, max, isDateDisabled }),
    [min, max, isDateDisabled],
  );
  const firstDay = firstDayOfWeek ?? weekInfo(locale).firstDay;
  const nav = useCalendarNavigation({
    focus: selected ?? todayFor(timeZone)(),
    context: { firstDayOfWeek: firstDay, visibleMonths: 1, limits },
  });
  const shownToday = useToday(timeZone);
  const { setRoot } = nav;

  useLayoutEffect(() => {
    setEscapeHandler(() => {
      if (nav.state.view.kind !== "months") {
        return false;
      }
      nav.dispatch({ type: "closeMonths" });
      nav.focusDay();
      return true;
    });
    return () => {
      setEscapeHandler(null);
    };
  });

  function choose(date: PlainDate, nativeEvent: Event) {
    if (!isCalendarDayDisabled(date, limits)) {
      onChoose(date, nativeEvent);
    }
  }

  const rootId = `${id}-calendar`;
  const look: CalendarLook = {
    rootId,
    locale,
    strings,
    firstDayOfWeek: firstDay,
    weekNumbering,
    weekNumbers,
    weekend: weekInfo(locale).weekend,
    limits,
    today: shownToday,
    focused: nav.state.focused,
    disabled: false,
    readOnly: false,
    range: false,
    marks: (date) => (date === selected ? SELECTED : NO_MARKS),
  };

  return (
    <div
      ref={setRoot}
      id={rootId}
      className="gridkit-forms-calendar"
      role="group"
      aria-labelledby={titleId(rootId, 0)}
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
    </div>
  );
}
