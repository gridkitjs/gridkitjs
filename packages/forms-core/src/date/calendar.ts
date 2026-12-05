import {
  defaultWeekNumbering,
  startOfWeek,
  weekOf,
  type WeekNumbering,
  type WeekOfYear,
} from "./week";
import {
  addDays,
  dateParts,
  dayOfWeek,
  plainDate,
  type PlainDate,
  type Weekday,
} from "./values";

/** One day in a month grid. */
export interface CalendarDay {
  readonly date: PlainDate;
  readonly weekday: Weekday;
  /** False for the days of the months before and after that fill the first and last weeks. */
  readonly inMonth: boolean;
}

/** One row of a month grid: seven days and the week they make. */
export interface CalendarWeek {
  readonly week: WeekOfYear;
  readonly days: readonly CalendarDay[];
}

/** A month laid out for a calendar. */
export interface MonthGrid {
  readonly year: number;
  readonly month: number;
  /** The weekdays in column order, `firstDayOfWeek` first. */
  readonly weekdays: readonly Weekday[];
  /** Always six, so a calendar's height never changes from month to month. */
  readonly weeks: readonly CalendarWeek[];
}

export interface MonthGridOptions {
  readonly firstDayOfWeek: Weekday;
  /** By default `"iso"` when weeks start on Monday, `"simple"` otherwise. */
  readonly weekNumbering?: WeekNumbering | undefined;
}

/**
 * `month` of `year` as six weeks of days from `firstDayOfWeek`, with the
 * days of the months either side filling the first and last weeks, and
 * each week's number. A row's number is its fourth day's week, which is
 * the week most of its days belong to even when the numbering's weeks
 * start on another day (ISO weeks in a Sunday-first grid). Throws a
 * `RangeError` for a month whose six weeks reach before 0001-01-01 or
 * after 9999-12-31.
 */
export function monthGrid(
  year: number,
  month: number,
  options: MonthGridOptions,
): MonthGrid {
  const { firstDayOfWeek } = options;
  const numbering =
    options.weekNumbering ?? defaultWeekNumbering(firstDayOfWeek);
  const first = startOfWeek(plainDate(year, month, 1), firstDayOfWeek);
  const weeks = Array.from({ length: 6 }, (_, row): CalendarWeek => {
    const days = Array.from({ length: 7 }, (_, column): CalendarDay => {
      const date = addDays(first, row * 7 + column);
      const parts = dateParts(date);
      return {
        date,
        weekday: dayOfWeek(date),
        inMonth: parts.year === year && parts.month === month,
      };
    });
    const middle = days[3]?.date ?? first;
    return { week: weekOf(middle, numbering, firstDayOfWeek), days };
  });
  const weekdays = Array.from(
    { length: 7 },
    (_, column) => (((firstDayOfWeek - 1 + column) % 7) + 1) as Weekday,
  );
  return { year, month, weekdays, weeks };
}
