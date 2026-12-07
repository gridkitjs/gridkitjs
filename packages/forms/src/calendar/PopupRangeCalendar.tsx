import {
  isCalendarDayDisabled,
  weekInfo,
  type CalendarLimits,
  type FormsMessages,
  type PickedDays,
} from "@gridkitjs/forms-core";
import { useLayoutEffect, useMemo, useState } from "react";
import { todayFor } from "../date/DateInput";
import { classNames } from "../field/parts";
import type { CalendarLimitProps, CalendarSettings } from "./calendarProps";
import { CalendarBody } from "./CalendarBody";
import { titleId, type CalendarLook } from "./MonthPanel";
import { useCalendarNavigation, useToday } from "./useCalendarNavigation";
import { marksIn, useRangePicking } from "./useRangePicking";

/** What a range calendar in a picker popup reads. */
export interface PopupRangeCalendarProps
  extends CalendarLimitProps, CalendarSettings {
  /** The popup's `id`, the prefix of the calendar's own ids. */
  readonly id: string;
  /** The days shown chosen, where focus starts; today when `null`. */
  readonly selected: PickedDays | null;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** A range finished by click, tap, Enter, Space or a drag; never one with a disabled end. */
  readonly onChoose: (days: PickedDays, nativeEvent: Event) => void;
  /** Takes Escape while the month view shows, or a range is half picked. */
  readonly setEscapeHandler: (handler: (() => boolean) | null) => void;
}

/** Two months where the window is wide enough for them side by side, read as the popup opens. */
function monthsThatFit(): 1 | 2 {
  return window.matchMedia("(min-width: 40rem)").matches ? 2 : 1;
}

/**
 * The calendar a date range input's popup shows: `RangeCalendar`'s
 * picking, keys and month view without a field of its own. A finished
 * range calls `onChoose` with its days, which the input turns into its
 * value and commits as a pick. Escape first goes back from the month
 * view, then drops a range half picked, before the popup takes it.
 */
export function PopupRangeCalendar({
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
}: PopupRangeCalendarProps) {
  const limits: CalendarLimits = useMemo(
    () => ({ min, max, isDateDisabled }),
    [min, max, isDateDisabled],
  );
  const firstDay = firstDayOfWeek ?? weekInfo(locale).firstDay;
  const [visibleMonths] = useState(monthsThatFit);
  const nav = useCalendarNavigation({
    focus: selected?.first ?? todayFor(timeZone)(),
    context: { firstDayOfWeek: firstDay, visibleMonths, limits },
  });
  const shownToday = useToday(timeZone);
  const picking = useRangePicking({
    nav,
    selectable: (date) => !isCalendarDayDisabled(date, limits),
    onPicked: (days, nativeEvent) => {
      if (nativeEvent !== null) {
        onChoose(days, nativeEvent);
      }
    },
  });

  const { setRoot } = nav;

  useLayoutEffect(() => {
    setEscapeHandler(() => {
      if (nav.state.view.kind === "months") {
        nav.dispatch({ type: "closeMonths" });
        nav.focusDay();
        return true;
      }
      if (picking.isPicking()) {
        picking.cancel(null);
        return true;
      }
      return false;
    });
    return () => {
      setEscapeHandler(null);
    };
  });

  const { preview } = picking;
  const shown = preview ?? selected;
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
    range: true,
    marks: (date) => marksIn(shown, date, preview !== null),
  };

  return (
    <div
      ref={setRoot}
      id={rootId}
      className={classNames(
        "gridkit-forms-range-calendar",
        picking.pick.kind !== "idle" && "is-picking",
      )}
      role="group"
      aria-labelledby={titleId(rootId, 0)}
      {...picking.pointer}
    >
      <CalendarBody
        nav={nav}
        look={look}
        visibleMonths={visibleMonths}
        {...picking.body}
      />
    </div>
  );
}
