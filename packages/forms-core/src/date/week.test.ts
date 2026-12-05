import { describe, expect, test } from "vitest";

import { monthGrid } from "./calendar";
import { dayOfWeek, daysInMonth, type PlainDate, type Weekday } from "./values";
import {
  defaultWeekNumbering,
  startOfWeek,
  weekInfo,
  weekInfoOf,
  weekOf,
  type WeekOfYear,
} from "./week";

describe("weekInfo", () => {
  test("reads the first day of week from the locale", () => {
    for (const locale of [
      "en-US",
      "ja-JP",
      "he-IL",
      "ko-KR",
      "hi-IN",
      "pt-BR",
      "ar-SA",
    ]) {
      expect([locale, weekInfo(locale).firstDay]).toEqual([locale, 7]);
    }
    for (const locale of [
      "en-GB",
      "de-DE",
      "fr-FR",
      "zh-CN",
      "sv-SE",
      "es-ES",
    ]) {
      expect([locale, weekInfo(locale).firstDay]).toEqual([locale, 1]);
    }
    for (const locale of ["ar-EG", "fa-IR"]) {
      expect([locale, weekInfo(locale).firstDay]).toEqual([locale, 6]);
    }
    expect(weekInfo("en-US").weekend).toEqual([6, 7]);
  });

  test("falls back to the getter, then to the region", () => {
    const region = (code: string | undefined) => () => ({ region: code });
    expect(
      weekInfoOf({
        getWeekInfo: () => ({ firstDay: 7, weekend: [6, 7] }),
        weekInfo: { firstDay: 1, weekend: [6, 7] },
        maximize: region("DE"),
      }),
    ).toEqual({ firstDay: 7, weekend: [6, 7] });
    expect(
      weekInfoOf({
        weekInfo: { firstDay: 6, weekend: [5, 6] },
        maximize: region("US"),
      }),
    ).toEqual({ firstDay: 6, weekend: [5, 6] });
    expect(weekInfoOf({ maximize: region("BR") })).toEqual({
      firstDay: 7,
      weekend: [6, 7],
    });
    expect(weekInfoOf({ maximize: region("EG") })).toEqual({
      firstDay: 6,
      weekend: [5, 6],
    });
    expect(weekInfoOf({ maximize: region("DE") })).toEqual({
      firstDay: 1,
      weekend: [6, 7],
    });
    expect(weekInfoOf({ maximize: region(undefined) }).firstDay).toBe(1);
  });
});

describe("weekOf", () => {
  // Each row: the day, then its week in ISO, simple Sunday-first and simple Saturday-first.
  const TABLE: readonly (readonly [PlainDate, string, string, string])[] = [
    ["2026-01-01", "2026-W01", "2026-W01", "2026-W01"],
    ["2026-01-04", "2026-W01", "2026-W02", "2026-W02"],
    ["2026-03-14", "2026-W11", "2026-W11", "2026-W12"],
    ["2026-12-27", "2026-W52", "2027-W01", "2027-W01"],
    ["2026-12-31", "2026-W53", "2027-W01", "2027-W01"],
    ["2025-12-29", "2026-W01", "2026-W01", "2026-W01"],
    ["2021-01-03", "2020-W53", "2021-W02", "2021-W02"],
  ];
  const named = ({ year, week }: WeekOfYear) =>
    `${String(year)}-W${String(week).padStart(2, "0")}`;

  test.each(TABLE)("%s", (date, iso, sunday, saturday) => {
    expect([
      named(weekOf(date, "iso", 1)),
      named(weekOf(date, "simple", 7)),
      named(weekOf(date, "simple", 6)),
    ]).toEqual([iso, sunday, saturday]);
  });

  test("numbers ISO weeks where they start on Monday, simply otherwise", () => {
    expect(defaultWeekNumbering(1)).toBe("iso");
    expect(defaultWeekNumbering(7)).toBe("simple");
    expect(defaultWeekNumbering(6)).toBe("simple");
  });

  test("startOfWeek goes back to the first day of week", () => {
    expect(startOfWeek("2026-03-14", 7)).toBe("2026-03-08");
    expect(startOfWeek("2026-03-14", 1)).toBe("2026-03-09");
    expect(startOfWeek("2026-03-14", 6)).toBe("2026-03-14");
  });
});

describe("monthGrid", () => {
  // 2026's months starting on each weekday: June on Monday ... February on Sunday.
  const MONTHS: readonly (readonly [number, Weekday])[] = [
    [6, 1],
    [9, 2],
    [4, 3],
    [1, 4],
    [5, 5],
    [8, 6],
    [2, 7],
  ];

  test.each(MONTHS)("month %i, starting on weekday %i", (month, weekday) => {
    for (const firstDayOfWeek of [7, 1] as const) {
      const grid = monthGrid(2026, month, { firstDayOfWeek });
      const days = grid.weeks.flatMap((week) => week.days);
      const leading = (weekday - firstDayOfWeek + 7) % 7;

      expect(grid.weeks).toHaveLength(6);
      expect(grid.weeks.every((week) => week.days.length === 7)).toBe(true);
      expect(days.findIndex((day) => day.inMonth)).toBe(leading);
      expect(days.filter((day) => day.inMonth)).toHaveLength(
        daysInMonth(2026, month),
      );
      expect(days[leading]?.date).toBe(
        `2026-${String(month).padStart(2, "0")}-01`,
      );
      expect(days.map((day) => day.weekday)).toEqual(
        days.map((day) => dayOfWeek(day.date)),
      );
      expect(days[0]?.weekday).toBe(firstDayOfWeek);
      expect(grid.weekdays[0]).toBe(firstDayOfWeek);
    }
  });

  test("numbers each week, simply from Sunday and ISO from Monday", () => {
    const sunday = monthGrid(2026, 3, { firstDayOfWeek: 7 });
    expect(sunday.weekdays).toEqual([7, 1, 2, 3, 4, 5, 6]);
    expect(sunday.weeks.map((row) => row.week.week)).toEqual([
      10, 11, 12, 13, 14, 15,
    ]);
    const monday = monthGrid(2026, 3, { firstDayOfWeek: 1 });
    expect(monday.weeks[0]?.days[0]?.date).toBe("2026-02-23");
    expect(monday.weeks.map((row) => row.week.week)).toEqual([
      9, 10, 11, 12, 13, 14,
    ]);
    const isoOnSunday = monthGrid(2026, 3, {
      firstDayOfWeek: 7,
      weekNumbering: "iso",
    });
    expect(isoOnSunday.weeks[0]?.week).toEqual({ year: 2026, week: 10 });
  });

  test("a year's last week can belong to the next year", () => {
    const december = monthGrid(2026, 12, { firstDayOfWeek: 1 });
    expect(december.weeks.map((row) => row.week)).toContainEqual({
      year: 2026,
      week: 53,
    });
    expect(december.weeks.at(-1)?.week).toEqual({ year: 2027, week: 1 });
  });
});
