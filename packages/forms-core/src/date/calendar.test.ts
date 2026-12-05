import { describe, expect, test } from "vitest";

import {
  calendarMonth,
  calendarReducer,
  calendarStart,
  calendarYears,
  clampCalendarMonth,
  formatCalendarMonth,
  formatDayOfMonth,
  formatWeekday,
  isCalendarDayDisabled,
  isCalendarMonth,
  isCalendarMonthDisabled,
  monthGrid,
  moveCalendarDate,
  sameDayIn,
  type CalendarContext,
  type CalendarMove,
  type CalendarState,
} from "./calendar";
import type { PlainDate } from "./values";

const SUNDAY_FIRST: CalendarContext = {
  firstDayOfWeek: 7,
  visibleMonths: 1,
  limits: {},
};

function at(focused: PlainDate, context = SUNDAY_FIRST): CalendarState {
  return calendarStart(focused, undefined, context);
}

describe("calendar months", () => {
  test("are yyyy-mm in the years 1 to 9999", () => {
    expect(calendarMonth(2026, 3)).toBe("2026-03");
    expect(calendarMonth(1, 12)).toBe("0001-12");
    expect(isCalendarMonth("2026-03")).toBe(true);
    for (const value of ["2026-13", "0000-05", "2026-3", 202603, null]) {
      expect(isCalendarMonth(value)).toBe(false);
    }
    expect(() => calendarMonth(10_000, 1)).toThrow(RangeError);
    expect(() => calendarMonth(2026, 0)).toThrow(RangeError);
  });

  test("sameDayIn clamps the day to the month's length", () => {
    expect(sameDayIn("2026-02", "2026-01-31")).toBe("2026-02-28");
    expect(sameDayIn("2028-02", "2026-01-31")).toBe("2028-02-29");
    expect(sameDayIn("2026-04", "2026-03-14")).toBe("2026-04-14");
  });
});

describe("moveCalendarDate", () => {
  const MOVES: readonly (readonly [CalendarMove, PlainDate])[] = [
    ["previousDay", "2026-03-13"],
    ["nextDay", "2026-03-15"],
    ["previousWeek", "2026-03-07"],
    ["nextWeek", "2026-03-21"],
    ["startOfWeek", "2026-03-08"],
    ["endOfWeek", "2026-03-14"],
    ["previousMonth", "2026-02-14"],
    ["nextMonth", "2026-04-14"],
    ["previousYear", "2025-03-14"],
    ["nextYear", "2027-03-14"],
  ];

  test.each(MOVES)("%s from Saturday 14 March 2026", (move, expected) => {
    expect(moveCalendarDate("2026-03-14", move, 7, {})).toBe(expected);
  });

  test("the week's ends follow the first day of week", () => {
    expect(moveCalendarDate("2026-03-14", "startOfWeek", 1, {})).toBe(
      "2026-03-09",
    );
    expect(moveCalendarDate("2026-03-14", "endOfWeek", 1, {})).toBe(
      "2026-03-15",
    );
    expect(moveCalendarDate("2026-03-14", "startOfWeek", 6, {})).toBe(
      "2026-03-14",
    );
  });

  test("months and years clamp the day to the month's length", () => {
    expect(moveCalendarDate("2026-03-31", "previousMonth", 7, {})).toBe(
      "2026-02-28",
    );
    expect(moveCalendarDate("2028-02-29", "nextYear", 7, {})).toBe(
      "2029-02-28",
    );
  });

  test("stops at min and max", () => {
    const limits = { min: "2026-03-10", max: "2026-03-20" } as const;
    expect(moveCalendarDate("2026-03-12", "previousWeek", 7, limits)).toBe(
      "2026-03-10",
    );
    expect(moveCalendarDate("2026-03-18", "nextMonth", 7, limits)).toBe(
      "2026-03-20",
    );
  });

  test("stops at February of the year 1 and November of 9999", () => {
    expect(moveCalendarDate("0001-02-01", "previousDay", 7, {})).toBe(
      "0001-02-01",
    );
    expect(moveCalendarDate("0001-02-14", "previousMonth", 7, {})).toBe(
      "0001-02-01",
    );
    expect(moveCalendarDate("0001-03-14", "previousYear", 7, {})).toBe(
      "0001-02-01",
    );
    expect(moveCalendarDate("9999-11-30", "nextDay", 7, {})).toBe("9999-11-30");
    expect(moveCalendarDate("9999-11-14", "nextMonth", 7, {})).toBe(
      "9999-11-30",
    );
    expect(() => monthGrid(1, 2, { firstDayOfWeek: 1 })).not.toThrow();
    expect(() => monthGrid(9999, 11, { firstDayOfWeek: 7 })).not.toThrow();
  });
});

describe("calendar limits", () => {
  test("disable days outside min and max and the days isDateDisabled marks", () => {
    const limits = {
      min: "2026-03-10",
      max: "2026-03-20",
      isDateDisabled: (date: PlainDate) => date === "2026-03-15",
    } as const;
    expect(isCalendarDayDisabled("2026-03-09", limits)).toBe(true);
    expect(isCalendarDayDisabled("2026-03-10", limits)).toBe(false);
    expect(isCalendarDayDisabled("2026-03-15", limits)).toBe(true);
    expect(isCalendarDayDisabled("2026-03-20", limits)).toBe(false);
    expect(isCalendarDayDisabled("2026-03-21", limits)).toBe(true);
    expect(isCalendarDayDisabled("0001-01-31", {})).toBe(true);
    expect(isCalendarDayDisabled("9999-12-01", {})).toBe(true);
  });

  test("disable months with no day in reach", () => {
    const limits = { min: "2026-03-10", max: "2026-05-01" } as const;
    expect(isCalendarMonthDisabled(2026, 2, limits)).toBe(true);
    expect(isCalendarMonthDisabled(2026, 3, limits)).toBe(false);
    expect(isCalendarMonthDisabled(2026, 5, limits)).toBe(false);
    expect(isCalendarMonthDisabled(2026, 6, limits)).toBe(true);
    expect(isCalendarMonthDisabled(1, 1, {})).toBe(true);
    expect(isCalendarMonthDisabled(9999, 12, {})).toBe(true);
  });

  test("keep every month shown within reach", () => {
    const limits = { min: "2026-03-10", max: "2026-05-01" } as const;
    expect(clampCalendarMonth("2026-01", limits)).toBe("2026-03");
    expect(clampCalendarMonth("2026-07", limits)).toBe("2026-05");
    expect(clampCalendarMonth("2026-07", limits, 2)).toBe("2026-04");
    expect(clampCalendarMonth("9999-12", {}, 2)).toBe("9999-10");
    expect(clampCalendarMonth("0001-01", {})).toBe("0001-02");
  });

  test("list the years within the limits, else a hundred either side", () => {
    expect(calendarYears(2026, {})).toEqual({ first: 1926, last: 2126 });
    expect(calendarYears(50, {})).toEqual({ first: 1, last: 150 });
    expect(
      calendarYears(2026, { min: "2020-01-01", max: "2030-12-31" }),
    ).toEqual({ first: 2020, last: 2030 });
  });
});

describe("calendarReducer", () => {
  test("starts on the given day's month, or the app's month", () => {
    expect(at("2026-03-14")).toEqual({
      month: "2026-03",
      focused: "2026-03-14",
      view: { kind: "days" },
    });
    expect(calendarStart("2026-03-31", "2026-02", SUNDAY_FIRST)).toMatchObject({
      month: "2026-02",
      focused: "2026-02-28",
    });
    expect(
      calendarStart("2026-03-14", undefined, {
        ...SUNDAY_FIRST,
        limits: { min: "2026-05-02" },
      }),
    ).toMatchObject({ month: "2026-05", focused: "2026-05-02" });
  });

  test("a key moves focus and the month with it", () => {
    const next = calendarReducer(
      at("2026-03-31"),
      { type: "move", move: "nextDay" },
      SUNDAY_FIRST,
    );
    expect(next).toMatchObject({ month: "2026-04", focused: "2026-04-01" });
  });

  test("a click on another month's day shows that month", () => {
    const next = calendarReducer(
      at("2026-03-14"),
      { type: "focus", date: "2026-02-28" },
      SUNDAY_FIRST,
    );
    expect(next).toMatchObject({ month: "2026-02", focused: "2026-02-28" });
  });

  test("the month buttons page, focus keeping its day", () => {
    const next = calendarReducer(
      at("2026-01-31"),
      { type: "page", months: 1 },
      SUNDAY_FIRST,
    );
    expect(next).toMatchObject({ month: "2026-02", focused: "2026-02-28" });
    const back = calendarReducer(
      at("0001-02-14"),
      { type: "page", months: -1 },
      SUNDAY_FIRST,
    );
    expect(back).toMatchObject({ month: "0001-02", focused: "0001-02-14" });
  });

  test("with two months, focus moves within both before the months move", () => {
    const two = { ...SUNDAY_FIRST, visibleMonths: 2 };
    const start = calendarStart("2026-03-31", undefined, two);
    const inSecond = calendarReducer(
      start,
      { type: "move", move: "nextDay" },
      two,
    );
    expect(inSecond).toMatchObject({
      month: "2026-03",
      focused: "2026-04-01",
    });
    const past = calendarReducer(
      inSecond,
      { type: "move", move: "nextMonth" },
      two,
    );
    expect(past).toMatchObject({ month: "2026-04", focused: "2026-05-01" });
    const paged = calendarReducer(inSecond, { type: "page", months: 1 }, two);
    expect(paged).toMatchObject({ month: "2026-04", focused: "2026-05-01" });
  });

  test("the app's month shows, focus moving into it", () => {
    const next = calendarReducer(
      at("2026-03-14"),
      { type: "show", month: "2026-06" },
      SUNDAY_FIRST,
    );
    expect(next).toMatchObject({ month: "2026-06", focused: "2026-06-14" });
  });

  test("the month view picks a year and a month", () => {
    const opened = calendarReducer(
      at("2026-03-14"),
      { type: "openMonths", panel: 0 },
      SUNDAY_FIRST,
    );
    expect(opened.view).toEqual({ kind: "months", year: 2026, panel: 0 });
    const year = calendarReducer(
      opened,
      { type: "showYear", year: 2030 },
      SUNDAY_FIRST,
    );
    expect(year.view).toEqual({ kind: "months", year: 2030, panel: 0 });
    const chosen = calendarReducer(
      year,
      { type: "chooseMonth", month: 2 },
      SUNDAY_FIRST,
    );
    expect(chosen).toEqual({
      month: "2030-02",
      focused: "2030-02-14",
      view: { kind: "days" },
    });
    const closed = calendarReducer(
      opened,
      { type: "closeMonths" },
      SUNDAY_FIRST,
    );
    expect(closed).toEqual({ ...at("2026-03-14"), view: { kind: "days" } });
  });

  test("a month chosen for the second panel shows second", () => {
    const two = { ...SUNDAY_FIRST, visibleMonths: 2 };
    const opened = calendarReducer(
      calendarStart("2026-03-14", undefined, two),
      { type: "openMonths", panel: 1 },
      two,
    );
    expect(opened.view).toEqual({ kind: "months", year: 2026, panel: 1 });
    const chosen = calendarReducer(
      opened,
      { type: "chooseMonth", month: 1 },
      two,
    );
    expect(chosen).toMatchObject({ month: "2025-12", focused: "2026-01-14" });
    const first = calendarReducer(
      { ...opened, view: { kind: "months", year: 1, panel: 1 } },
      { type: "chooseMonth", month: 1 },
      two,
    );
    expect(first).toMatchObject({ month: "0001-02", focused: "0001-02-14" });
  });

  test("the month view's actions do nothing in the days view", () => {
    const state = at("2026-03-14");
    expect(
      calendarReducer(state, { type: "showYear", year: 2030 }, SUNDAY_FIRST),
    ).toBe(state);
    expect(
      calendarReducer(state, { type: "chooseMonth", month: 1 }, SUNDAY_FIRST),
    ).toBe(state);
    expect(calendarReducer(state, { type: "closeMonths" }, SUNDAY_FIRST)).toBe(
      state,
    );
  });
});

describe("calendar text", () => {
  test("comes from Intl in the locale", () => {
    const title = (locale: string) =>
      new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(Date.UTC(2026, 2, 1));
    expect(formatCalendarMonth("2026-03", "en-US")).toBe(title("en-US"));
    expect(formatCalendarMonth("2026-03", "de-DE")).toBe(title("de-DE"));
    expect(formatWeekday(1, "en-US", "long")).toBe("Monday");
    expect(formatWeekday(7, "en-US", "short")).toBe("Sun");
    expect(formatWeekday(7, "en-US", "narrow")).toBe("S");
    expect(formatDayOfMonth("2026-03-04", "en-US")).toBe("4");
    expect(formatDayOfMonth("2026-03-04", "ar-EG")).toBe(
      new Intl.NumberFormat("ar-EG").format(4),
    );
  });
});
