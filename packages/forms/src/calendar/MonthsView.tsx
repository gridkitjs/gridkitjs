import {
  calendarYears,
  formatCalendarYear,
  formatMonthName,
  isCalendarMonthDisabled,
  type CalendarLimits,
  type FormsMessages,
} from "@gridkitjs/forms-core";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { classNames } from "../field/parts";
import { isRightToLeft } from "./useCalendarNavigation";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
const COLUMNS = 3;

/** Moves focus among `buttons` from `index` by the key, or returns `null` for a key that moves nothing. */
export function nextIndex(
  event: KeyboardEvent,
  index: number,
  count: number,
  steps: { readonly row: number; readonly column: number },
): number | null {
  const rtl = isRightToLeft(event.currentTarget);
  const moves: Readonly<Record<string, number>> = {
    ArrowLeft: rtl ? steps.column : -steps.column,
    ArrowRight: rtl ? -steps.column : steps.column,
    ArrowUp: -steps.row,
    ArrowDown: steps.row,
    Home: -index,
    End: count - 1 - index,
  };
  const move = moves[event.key];
  if (move === undefined || move === 0) {
    return move === 0 ? index : null;
  }
  return Math.min(Math.max(index + move, 0), count - 1);
}

/**
 * A calendar's month view, in place of one month's days: its year's
 * twelve months as a grid of buttons, and the years to choose from as a
 * scrolling list. Each is one Tab stop moved through with the arrows; a
 * month chosen goes back to the days, Escape goes back unchanged.
 */
export function MonthsView({
  year,
  shownMonth,
  shownYear,
  limits,
  locale,
  strings,
  labelId,
  onYear,
  onMonth,
  onClose,
}: {
  readonly year: number;
  /** The month and year of the days this view replaced. */
  readonly shownMonth: number;
  readonly shownYear: number;
  readonly limits: CalendarLimits;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** The title's id, which names the months. */
  readonly labelId: string;
  readonly onYear: (year: number) => void;
  readonly onMonth: (month: number) => void;
  readonly onClose: () => void;
}) {
  const monthsRef = useRef<HTMLDivElement>(null);
  const yearsRef = useRef<HTMLDivElement>(null);
  const [monthFocus, setMonthFocus] = useState(() =>
    year === shownYear
      ? shownMonth
      : (MONTHS.find(
          (month) => !isCalendarMonthDisabled(year, month, limits),
        ) ?? 1),
  );
  // The list stays around the year it opened on, so choosing a year never scrolls it away.
  const [listYear] = useState(year);
  const range = calendarYears(listYear, limits);
  const years = Array.from(
    { length: range.last - range.first + 1 },
    (_, index) => range.first + index,
  );

  // On opening, focus goes to the month shown, and the year list scrolls to its year.
  useLayoutEffect(() => {
    monthsRef.current
      ?.querySelector<HTMLElement>('[tabindex="0"]')
      ?.focus({ preventScroll: true });
    const years = yearsRef.current;
    const chosen = years?.querySelector<HTMLElement>('[tabindex="0"]');
    if (years !== null && chosen !== null && chosen !== undefined) {
      years.scrollTop =
        chosen.offsetTop - (years.clientHeight - chosen.offsetHeight) / 2;
    }
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  function focusButton(container: HTMLElement | null, index: number) {
    container?.querySelectorAll<HTMLElement>("button")[index]?.focus();
  }

  return (
    <div onKeyDown={onKeyDown}>
      <div
        ref={monthsRef}
        className="gridkit-forms-calendar-months"
        role="group"
        aria-labelledby={labelId}
        onKeyDown={(event) => {
          const next = nextIndex(event, monthFocus - 1, 12, {
            row: COLUMNS,
            column: 1,
          });
          if (next !== null) {
            event.preventDefault();
            setMonthFocus(next + 1);
            focusButton(monthsRef.current, next);
          }
        }}
      >
        {MONTHS.map((month) => {
          const current = month === shownMonth && year === shownYear;
          return (
            <button
              key={month}
              type="button"
              className={classNames(
                "gridkit-forms-calendar-month",
                current && "is-selected",
              )}
              tabIndex={month === monthFocus ? 0 : -1}
              aria-current={current || undefined}
              disabled={isCalendarMonthDisabled(year, month, limits)}
              onClick={() => {
                onMonth(month);
              }}
            >
              {formatMonthName(month, locale, "long")}
            </button>
          );
        })}
      </div>
      <div
        ref={yearsRef}
        className="gridkit-forms-calendar-years"
        role="group"
        aria-label={strings.calendarYears}
        onKeyDown={(event) => {
          const index = years.indexOf(year);
          const next = nextIndex(event, index, years.length, {
            row: 1,
            column: 0,
          });
          if (next !== null && next !== index) {
            event.preventDefault();
            const chosen = years[next];
            if (chosen !== undefined) {
              onYear(chosen);
            }
            focusButton(yearsRef.current, next);
          }
        }}
      >
        {years.map((listed) => (
          <button
            key={listed}
            type="button"
            className={classNames(
              "gridkit-forms-calendar-year",
              listed === year && "is-selected",
            )}
            tabIndex={listed === year ? 0 : -1}
            aria-pressed={listed === year}
            onClick={() => {
              onYear(listed);
            }}
          >
            {formatCalendarYear(listed, locale)}
          </button>
        ))}
      </div>
    </div>
  );
}
