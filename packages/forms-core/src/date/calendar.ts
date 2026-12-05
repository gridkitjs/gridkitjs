import { dateTimeFormat } from "./format";
import {
  defaultWeekNumbering,
  startOfWeek,
  weekOf,
  type WeekNumbering,
  type WeekOfYear,
} from "./week";
import {
  addDays,
  compareDates,
  dateOfDayNumber,
  dateParts,
  dayNumberOf,
  dayOfWeek,
  daysInMonth,
  epochOfWallClock,
  MAX_YEAR,
  MIN_YEAR,
  plainDate,
  plainDateTime,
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

/** A month a calendar shows, as `yyyy-mm`: "2026-03". */
export type CalendarMonth = `${number}-${number}`;

const MONTH_TEXT = /^(\d{4})-(\d{2})$/;

// A month's six weeks reach into the months either side, so a calendar
// shows no month before February of the year 1 or after November of 9999:
// its grid never leaves the days a PlainDate holds.
const FIRST_MONTH = monthIndexOf(MIN_YEAR, 2);
const LAST_MONTH = monthIndexOf(MAX_YEAR, 11);
const FIRST_DAY = dayNumberOf(MIN_YEAR, 2, 1);
const LAST_DAY = dayNumberOf(MAX_YEAR, 11, 30);

/** Months since the start of the year 0, so months add as numbers. */
function monthIndexOf(year: number, month: number): number {
  return year * 12 + month - 1;
}

function monthIndex(month: CalendarMonth): number {
  const parts = calendarMonthParts(month);
  return monthIndexOf(parts.year, parts.month);
}

function monthAt(index: number): CalendarMonth {
  const year = Math.floor(index / 12);
  return calendarMonth(year, index - year * 12 + 1);
}

function dayNumber(date: PlainDate): number {
  const { year, month, day } = dateParts(date);
  return dayNumberOf(year, month, day);
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

/** Whether `value` is a month as a calendar holds one: "2026-03", years 1 to 9999. */
export function isCalendarMonth(value: unknown): value is CalendarMonth {
  if (typeof value !== "string") {
    return false;
  }
  const match = MONTH_TEXT.exec(value);
  const year = Number(match?.[1]);
  const month = Number(match?.[2]);
  return year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12;
}

/** The month `month` (1 to 12) of `year`. Throws a `RangeError` for a month that does not exist. */
export function calendarMonth(year: number, month: number): CalendarMonth {
  const text = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
  if (!Number.isInteger(year) || !isCalendarMonth(text)) {
    throw new RangeError(`${String(year)}-${String(month)} is not a month`);
  }
  return text;
}

/** A month's year and its number, 1 to 12. */
export function calendarMonthParts(month: CalendarMonth): {
  readonly year: number;
  readonly month: number;
} {
  return { year: Number(month.slice(0, -3)), month: Number(month.slice(-2)) };
}

/** The month `date` falls in. */
export function monthOfDate(date: PlainDate): CalendarMonth {
  return date.slice(0, 7) as CalendarMonth;
}

/** Negative when `a` comes first, 0 for the same month, positive after. */
export function compareCalendarMonths(
  a: CalendarMonth,
  b: CalendarMonth,
): number {
  return monthIndex(a) - monthIndex(b);
}

/** The days a calendar lets a user reach and choose. */
export interface CalendarLimits {
  /** The first day that can be chosen, inclusive. */
  readonly min?: PlainDate | undefined;
  /** The last day that can be chosen, inclusive. */
  readonly max?: PlainDate | undefined;
  /** Days that show but cannot be chosen. */
  readonly isDateDisabled?: ((date: PlainDate) => boolean) | undefined;
}

/** The first and last days focus can reach, as day numbers: the calendar's reach within `min` and `max`. */
function dayReach(limits: CalendarLimits): {
  readonly first: number;
  readonly last: number;
} {
  const first = Math.max(
    FIRST_DAY,
    limits.min === undefined ? FIRST_DAY : dayNumber(limits.min),
  );
  const last = Math.min(
    LAST_DAY,
    limits.max === undefined ? LAST_DAY : dayNumber(limits.max),
  );
  return { first: Math.min(first, LAST_DAY), last: Math.max(first, last) };
}

/** The first and last months that hold a day focus can reach, as month indexes. */
function monthReach(limits: CalendarLimits): {
  readonly first: number;
  readonly last: number;
} {
  const { first, last } = dayReach(limits);
  return {
    first: monthIndex(monthOfDate(dateOfDayNumber(first))),
    last: monthIndex(monthOfDate(dateOfDayNumber(last))),
  };
}

/**
 * Whether a calendar shows `date` as one that cannot be chosen: before
 * `min`, after `max`, marked by `isDateDisabled`, or outside the months a
 * calendar shows (before February of the year 1, after November of 9999).
 */
export function isCalendarDayDisabled(
  date: PlainDate,
  limits: CalendarLimits,
): boolean {
  const day = dayNumber(date);
  return (
    day < FIRST_DAY ||
    day > LAST_DAY ||
    (limits.min !== undefined && compareDates(date, limits.min) < 0) ||
    (limits.max !== undefined && compareDates(date, limits.max) > 0) ||
    limits.isDateDisabled?.(date) === true
  );
}

/** Whether month `month` of `year` holds no day within the calendar's limits, so its month view disables it. */
export function isCalendarMonthDisabled(
  year: number,
  month: number,
  limits: CalendarLimits,
): boolean {
  const { first, last } = monthReach(limits);
  const index = monthIndexOf(year, month);
  return index < first || index > last;
}

/**
 * `month` moved where a calendar showing `visibleMonths` months from it
 * can be: no earlier than the month of `min`, and its last month no later
 * than the month of `max`, nor than November of 9999.
 */
export function clampCalendarMonth(
  month: CalendarMonth,
  limits: CalendarLimits,
  visibleMonths = 1,
): CalendarMonth {
  return clampMonthIndex(monthIndex(month), limits, visibleMonths);
}

/** `clampCalendarMonth` for a month index, which may lie outside the years a month holds. */
function clampMonthIndex(
  index: number,
  limits: CalendarLimits,
  visibleMonths: number,
): CalendarMonth {
  const { first, last } = monthReach(limits);
  const lastStart = Math.min(
    Math.max(first, last - (visibleMonths - 1)),
    LAST_MONTH - (visibleMonths - 1),
  );
  return monthAt(clamp(index, Math.min(first, lastStart), lastStart));
}

/** `date` moved into the days focus can reach. */
export function clampCalendarDate(
  date: PlainDate,
  limits: CalendarLimits,
): PlainDate {
  const { first, last } = dayReach(limits);
  return dateOfDayNumber(clamp(dayNumber(date), first, last));
}

/** `date`'s day of the month in `month`, clamped to the month's length: the 31st in February is the 28th or 29th. */
export function sameDayIn(month: CalendarMonth, date: PlainDate): PlainDate {
  const parts = calendarMonthParts(month);
  const { day } = dateParts(date);
  return plainDate(
    parts.year,
    parts.month,
    Math.min(day, daysInMonth(parts.year, parts.month)),
  );
}

/** The years a calendar's month view lists: from `min` to `max`, else 100 either side of `year`. */
export function calendarYears(
  year: number,
  limits: CalendarLimits,
): { readonly first: number; readonly last: number } {
  const { first, last } = monthReach(limits);
  const firstYear = Math.floor(first / 12);
  const lastYear = Math.floor(last / 12);
  return {
    first:
      limits.min === undefined ? Math.max(firstYear, year - 100) : firstYear,
    last: limits.max === undefined ? Math.min(lastYear, year + 100) : lastYear,
  };
}

/** Where a key moves focus in a calendar's grid. */
export type CalendarMove =
  | "previousDay"
  | "nextDay"
  | "previousWeek"
  | "nextWeek"
  | "startOfWeek"
  | "endOfWeek"
  | "previousMonth"
  | "nextMonth"
  | "previousYear"
  | "nextYear";

/**
 * The day `move` takes focus to from `date`, weeks starting on
 * `firstDayOfWeek`: a day or a week on, the week's first or last day, or
 * the same day of the month or year before or after (clamped to the
 * month's length). Clamped to the days focus can reach, so at the edge a
 * key does nothing.
 */
export function moveCalendarDate(
  date: PlainDate,
  move: CalendarMove,
  firstDayOfWeek: Weekday,
  limits: CalendarLimits,
): PlainDate {
  const day = dayNumber(date);
  const { year, month, day: dayOfMonth } = dateParts(date);
  const sameDayMonthsOn = (months: number): number => {
    const index = monthIndexOf(year, month) + months;
    const nextYear = Math.floor(index / 12);
    const nextMonth = index - nextYear * 12 + 1;
    return dayNumberOf(
      nextYear,
      nextMonth,
      Math.min(dayOfMonth, daysInMonth(nextYear, nextMonth)),
    );
  };
  const intoWeek = (dayOfWeek(date) - firstDayOfWeek + 7) % 7;
  const targets: Readonly<Record<CalendarMove, () => number>> = {
    previousDay: () => day - 1,
    nextDay: () => day + 1,
    previousWeek: () => day - 7,
    nextWeek: () => day + 7,
    startOfWeek: () => day - intoWeek,
    endOfWeek: () => day + 6 - intoWeek,
    previousMonth: () => sameDayMonthsOn(-1),
    nextMonth: () => sameDayMonthsOn(1),
    previousYear: () => sameDayMonthsOn(-12),
    nextYear: () => sameDayMonthsOn(12),
  };
  const { first, last } = dayReach(limits);
  return dateOfDayNumber(clamp(targets[move](), first, last));
}

/** What a calendar's panel shows: the days of its months, or its months and years to jump to. */
export type CalendarView =
  | { readonly kind: "days" }
  | {
      readonly kind: "months";
      /** The year whose months show. */
      readonly year: number;
      /** Which of the months shown the jump replaces, 0 for the first. */
      readonly panel: number;
    };

/** Where a calendar is: the months it shows, the day focus is on, its view. */
export interface CalendarState {
  /** The first month shown. */
  readonly month: CalendarMonth;
  /** The day that takes focus in the grid: always in a month shown. */
  readonly focused: PlainDate;
  readonly view: CalendarView;
}

/** What the calendar reducer is told. */
export interface CalendarContext {
  readonly firstDayOfWeek: Weekday;
  /** How many months show side by side. */
  readonly visibleMonths: number;
  readonly limits: CalendarLimits;
}

/** What can happen to a calendar. */
export type CalendarAction =
  /** A key moved focus in the grid. */
  | { readonly type: "move"; readonly move: CalendarMove }
  /** A day took focus: a click, or a day of another month chosen. */
  | { readonly type: "focus"; readonly date: PlainDate }
  /** The previous or next month button: the months shown move by `months`. */
  | { readonly type: "page"; readonly months: number }
  /** The app's `month`: shown first. */
  | { readonly type: "show"; readonly month: CalendarMonth }
  /** A month's title: the month view opens in its place. */
  | { readonly type: "openMonths"; readonly panel: number }
  /** A year chosen in the month view. */
  | { readonly type: "showYear"; readonly year: number }
  /** A month (1 to 12) of the view's year chosen: the days show again, from it. */
  | { readonly type: "chooseMonth"; readonly month: number }
  /** Escape in the month view: the days show again, unchanged. */
  | { readonly type: "closeMonths" };

const DAYS: CalendarView = { kind: "days" };

/** `focused` with the first month moved, as little as it takes, for `focused` to be shown. */
function reveal(
  month: CalendarMonth,
  focused: PlainDate,
  context: CalendarContext,
): Pick<CalendarState, "month" | "focused"> {
  const start = monthIndex(month);
  const index = monthIndex(monthOfDate(focused));
  const visible = context.visibleMonths;
  const first =
    index < start
      ? index
      : index > start + visible - 1
        ? index - visible + 1
        : start;
  return {
    month: clampMonthIndex(first, context.limits, visible),
    focused,
  };
}

/** Whether `date` falls in one of the months shown from `month`. */
function isShown(
  date: PlainDate,
  month: CalendarMonth,
  visibleMonths: number,
): boolean {
  const offset = monthIndex(monthOfDate(date)) - monthIndex(month);
  return offset >= 0 && offset < visibleMonths;
}

/**
 * Where a calendar starts: showing `month` (the app's), else the month of
 * `focus`, with focus on `focus` when it is shown, else on its day of the
 * month in the first month shown.
 */
export function calendarStart(
  focus: PlainDate,
  month: CalendarMonth | undefined,
  context: CalendarContext,
): CalendarState {
  const { limits, visibleMonths } = context;
  const target = clampCalendarDate(focus, limits);
  const first = clampCalendarMonth(
    month ?? monthOfDate(target),
    limits,
    visibleMonths,
  );
  const focused = isShown(target, first, visibleMonths)
    ? target
    : clampCalendarDate(sameDayIn(first, target), limits);
  return { ...reveal(first, focused, context), view: DAYS };
}

/**
 * The calendar after `action`: every way focus moves between days and
 * months, and the month view opens and closes. Focus stays on a day in a
 * month shown and within the limits; the months shown move as little as
 * it takes.
 */
export function calendarReducer(
  state: CalendarState,
  action: CalendarAction,
  context: CalendarContext,
): CalendarState {
  const { limits, firstDayOfWeek, visibleMonths } = context;
  switch (action.type) {
    case "move": {
      const focused = moveCalendarDate(
        state.focused,
        action.move,
        firstDayOfWeek,
        limits,
      );
      return { ...state, ...reveal(state.month, focused, context) };
    }
    case "focus":
      return {
        ...state,
        ...reveal(state.month, clampCalendarDate(action.date, limits), context),
      };
    case "page": {
      const month = clampMonthIndex(
        monthIndex(state.month) + action.months,
        limits,
        visibleMonths,
      );
      const panel =
        monthIndex(monthOfDate(state.focused)) - monthIndex(state.month);
      const focused = clampCalendarDate(
        sameDayIn(monthAt(monthIndex(month) + panel), state.focused),
        limits,
      );
      return { ...state, ...reveal(month, focused, context) };
    }
    case "show": {
      const month = clampCalendarMonth(action.month, limits, visibleMonths);
      const focused = isShown(state.focused, month, visibleMonths)
        ? state.focused
        : clampCalendarDate(sameDayIn(month, state.focused), limits);
      return { ...state, ...reveal(month, focused, context) };
    }
    case "openMonths": {
      const panel = clamp(action.panel, 0, visibleMonths - 1);
      const { year } = calendarMonthParts(
        monthAt(monthIndex(state.month) + panel),
      );
      return { ...state, view: { kind: "months", year, panel } };
    }
    case "showYear":
      return state.view.kind === "months"
        ? {
            ...state,
            view: {
              ...state.view,
              year: clamp(action.year, MIN_YEAR, MAX_YEAR),
            },
          }
        : state;
    case "chooseMonth": {
      if (state.view.kind !== "months") {
        return state;
      }
      const { year, panel } = state.view;
      const chosen = monthAt(
        clamp(monthIndexOf(year, action.month), FIRST_MONTH, LAST_MONTH),
      );
      const month = clampMonthIndex(
        monthIndex(chosen) - panel,
        limits,
        visibleMonths,
      );
      const focused = clampCalendarDate(
        sameDayIn(chosen, state.focused),
        limits,
      );
      return { ...reveal(month, focused, context), view: DAYS };
    }
    case "closeMonths":
      return state.view.kind === "days" ? state : { ...state, view: DAYS };
  }
}

/** A wall clock's day at midnight, as `Intl` formats it in UTC. */
function formatDay(
  date: PlainDate,
  locale: Intl.LocalesArgument,
  options: Intl.DateTimeFormatOptions,
): string {
  return dateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    epochOfWallClock(plainDateTime(date, "00:00")),
  );
}

// A Monday, so weekday `n` is `n - 1` days after it.
const A_MONDAY: PlainDate = "2026-03-09";

/** A month as a calendar's title writes it: "March 2026", "März 2026". */
export function formatCalendarMonth(
  month: CalendarMonth,
  locale: Intl.LocalesArgument,
): string {
  return formatDay(sameDayIn(month, "2026-01-01"), locale, {
    month: "long",
    year: "numeric",
  });
}

/** A month's name alone: "Mar", "March". */
export function formatMonthName(
  month: number,
  locale: Intl.LocalesArgument,
  width: "short" | "long",
): string {
  return formatDay(plainDate(2026, month, 1), locale, { month: width });
}

/** A weekday's name: "M", "Mon", "Monday". */
export function formatWeekday(
  weekday: Weekday,
  locale: Intl.LocalesArgument,
  width: "narrow" | "short" | "long",
): string {
  return formatDay(addDays(A_MONDAY, weekday - 1), locale, {
    weekday: width,
  });
}

/** A day of the month as a calendar's cell writes it, in the locale's digits: "14". */
export function formatDayOfMonth(
  date: PlainDate,
  locale: Intl.LocalesArgument,
): string {
  return formatDay(date, locale, { day: "numeric" });
}

/** A year as a calendar's year list writes it, in the locale's digits. */
export function formatCalendarYear(
  year: number,
  locale: Intl.LocalesArgument,
): string {
  return formatDay(plainDate(year, 6, 1), locale, { year: "numeric" });
}
