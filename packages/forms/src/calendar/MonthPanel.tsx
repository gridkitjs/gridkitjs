import {
  calendarMonthParts,
  formatCalendarMonth,
  formatDate,
  formatDayOfMonth,
  formatWeekday,
  isCalendarDayDisabled,
  monthGrid,
  type CalendarLimits,
  type CalendarMonth,
  type FormsMessages,
  type PlainDate,
  type Weekday,
  type WeekNumbering,
} from "@gridkitjs/forms-core";
import {
  useMemo,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { classNames } from "../field/parts";

/** How a day shows: chosen, an end or the middle of a range, a range previewed. */
export interface DayMarks {
  readonly selected: boolean;
  readonly rangeStart: boolean;
  readonly rangeEnd: boolean;
  readonly inRange: boolean;
  readonly preview: boolean;
}

export const NO_MARKS: DayMarks = {
  selected: false,
  rangeStart: false,
  rangeEnd: false,
  inRange: false,
  preview: false,
};

/** What every month of one calendar shares. */
export interface CalendarLook {
  readonly rootId: string;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  readonly firstDayOfWeek: Weekday;
  readonly weekNumbering: WeekNumbering | undefined;
  readonly weekNumbers: boolean;
  readonly weekend: readonly Weekday[];
  readonly limits: CalendarLimits;
  readonly today: PlainDate | null;
  /** The day that takes focus in the grid. */
  readonly focused: PlainDate;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  /** A range calendar's grid selects several days. */
  readonly range: boolean;
  readonly marks: (date: PlainDate) => DayMarks;
}

/** The id of a month's title, which names its grid. */
export function titleId(rootId: string, panel: number): string {
  return `${rootId}-title-${String(panel)}`;
}

/** The date of the day cell an event happened in, if any. */
export function dateOf(target: EventTarget | null): PlainDate | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const cell = target.closest<HTMLElement>("[data-gridkit-forms-date]");
  return (cell?.dataset.gridkitFormsDate as PlainDate | undefined) ?? null;
}

export function ChevronIcon({ side }: { readonly side: "start" | "end" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={side === "start" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

/**
 * A month's header: the previous and next buttons where `canPage` says
 * this month has them, and the title, a button that opens the month view
 * (`expanded` while it shows), read politely as it changes.
 */
export function MonthHeader({
  look,
  panel,
  title,
  expanded,
  previous,
  next,
  onTitle,
}: {
  readonly look: CalendarLook;
  readonly panel: number;
  readonly title: string;
  readonly expanded: boolean;
  /** The previous month button, or `null` where this month has none. */
  readonly previous: NavButton | null;
  readonly next: NavButton | null;
  readonly onTitle: () => void;
}) {
  const { strings, disabled } = look;
  return (
    <div className="gridkit-forms-calendar-header">
      {previous !== null && (
        <button
          type="button"
          className="gridkit-forms-calendar-nav is-previous"
          aria-label={strings.previousMonth}
          disabled={disabled || !previous.enabled}
          onClick={previous.onClick}
        >
          <ChevronIcon side="start" />
        </button>
      )}
      <button
        type="button"
        className="gridkit-forms-calendar-title"
        id={titleId(look.rootId, panel)}
        aria-live="polite"
        aria-expanded={expanded}
        disabled={disabled}
        onClick={onTitle}
      >
        {title}
      </button>
      {next !== null && (
        <button
          type="button"
          className="gridkit-forms-calendar-nav is-next"
          aria-label={strings.nextMonth}
          disabled={disabled || !next.enabled}
          onClick={next.onClick}
        >
          <ChevronIcon side="end" />
        </button>
      )}
    </div>
  );
}

/** A month button in a header: whether it can move, and what it does. */
export interface NavButton {
  readonly enabled: boolean;
  readonly onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

/** A day's accessible name: the full date, and its place in a range. */
function dayLabel(look: CalendarLook, date: PlainDate, marks: DayMarks) {
  const full = formatDate(date, look.locale, { dateStyle: "full" });
  if (!look.range) {
    return full;
  }
  const ends = [
    marks.rangeStart && look.strings.calendarRangeStart,
    marks.rangeEnd && look.strings.calendarRangeEnd,
  ].filter(Boolean);
  return [full, ...ends].join(", ");
}

const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * How weekday headers are written: the short names ("Mon", "Mo."), unless
 * one is longer than four characters, as Arabic's are, which would not
 * fit a cell; then the narrow ones.
 */
function weekdayHeaderWidth(locale: Intl.LocalesArgument): "short" | "narrow" {
  return WEEKDAYS.every(
    (weekday) => formatWeekday(weekday, locale, "short").length <= 4,
  )
    ? "short"
    : "narrow";
}

/**
 * One month as a grid (the APG date picker's): weekday headers from
 * `Intl`, week numbers when asked, six weeks of days with the days of the
 * months either side, the focused day the grid's one Tab stop.
 */
export function MonthGridTable({
  look,
  month,
  panel,
  onKeyDown,
  onDayClick,
}: {
  readonly look: CalendarLook;
  readonly month: CalendarMonth;
  readonly panel: number;
  readonly onKeyDown: (event: KeyboardEvent<HTMLTableElement>) => void;
  readonly onDayClick: (date: PlainDate, event: MouseEvent) => void;
}) {
  const { firstDayOfWeek, weekNumbering } = look;
  // The month's 42 days are laid out again only when the month or the week settings change.
  const grid = useMemo(() => {
    const { year, month: monthNumber } = calendarMonthParts(month);
    return monthGrid(year, monthNumber, { firstDayOfWeek, weekNumbering });
  }, [month, firstDayOfWeek, weekNumbering]);
  const weekNumber = new Intl.NumberFormat(look.locale, { useGrouping: false });
  const headerWidth = weekdayHeaderWidth(look.locale);
  return (
    <table
      className="gridkit-forms-calendar-grid"
      role="grid"
      aria-labelledby={titleId(look.rootId, panel)}
      aria-multiselectable={look.range || undefined}
      aria-readonly={look.readOnly || undefined}
      aria-disabled={look.disabled || undefined}
      onKeyDown={onKeyDown}
    >
      <thead>
        <tr>
          {look.weekNumbers && (
            <th className="gridkit-forms-calendar-week-number" scope="col">
              <span className="gridkit-forms-sr-only">
                {look.strings.weekColumn}
              </span>
            </th>
          )}
          {grid.weekdays.map((weekday) => (
            <th
              key={weekday}
              className="gridkit-forms-calendar-weekday"
              scope="col"
              abbr={formatWeekday(weekday, look.locale, "long")}
            >
              {formatWeekday(weekday, look.locale, headerWidth)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {grid.weeks.map(({ week, days }) => (
          <tr key={`${String(week.year)}-${String(week.week)}`}>
            {look.weekNumbers && (
              <th
                className="gridkit-forms-calendar-week-number"
                scope="row"
                aria-label={look.strings.weekLabel(week.week)}
              >
                {weekNumber.format(week.week)}
              </th>
            )}
            {days.map(({ date, weekday, inMonth }) => (
              <Day
                key={date}
                look={look}
                date={date}
                weekday={weekday}
                inMonth={inMonth}
                onClick={onDayClick}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Day({
  look,
  date,
  weekday,
  inMonth,
  onClick,
}: {
  readonly look: CalendarLook;
  readonly date: PlainDate;
  readonly weekday: Weekday;
  readonly inMonth: boolean;
  readonly onClick: (date: PlainDate, event: MouseEvent) => void;
}): ReactNode {
  const marks = look.marks(date);
  const disabled = isCalendarDayDisabled(date, look.limits);
  const today = date === look.today;
  const tabStop = inMonth && date === look.focused;
  return (
    <td
      role="gridcell"
      className={classNames(
        "gridkit-forms-calendar-day",
        today && "is-today",
        marks.selected && "is-selected",
        !inMonth && "is-outside",
        disabled && "is-disabled",
        look.weekend.includes(weekday) && "is-weekend",
        marks.rangeStart && "is-range-start",
        marks.rangeEnd && "is-range-end",
        marks.inRange && "is-in-range",
        marks.preview && "is-preview",
      )}
      data-gridkit-forms-date={date}
      tabIndex={look.disabled ? undefined : tabStop ? 0 : -1}
      aria-selected={marks.selected}
      aria-disabled={disabled || undefined}
      aria-current={today ? "date" : undefined}
      aria-label={dayLabel(look, date, marks)}
      onClick={(event) => {
        onClick(date, event);
      }}
    >
      {formatDayOfMonth(date, look.locale)}
    </td>
  );
}

/** A month's title: "March 2026". */
export function monthTitle(look: CalendarLook, month: CalendarMonth): string {
  return formatCalendarMonth(month, look.locale);
}
