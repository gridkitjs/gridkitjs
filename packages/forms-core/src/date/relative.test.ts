import { describe, expect, test } from "vitest";

import { defaultFormsMessages as messages } from "../messages/formsMessages";
import { sameRange, type RangeValue } from "../range/range";
import { dateRangeKind, resolveDateRange } from "./dateRange";
import {
  commonDatePresets,
  datePresetLabel,
  isRelativeDateRule,
  relativePreset,
  resolveDateRule,
  sameRule,
  type DateRuleContext,
  type RelativeDateRule,
} from "./relative";
import type { PlainDate, Weekday } from "./values";
import { todayIn } from "./zone";

const context = (
  today: PlainDate,
  firstDayOfWeek: Weekday = 7,
  fiscalYearStart = 4,
): DateRuleContext => ({ today: () => today, firstDayOfWeek, fiscalYearStart });

/** "[11-25, 11-26)", years 2026 left out as the design's table writes them. */
function written(rule: RelativeDateRule, at: DateRuleContext): string {
  const { start, end } = resolveDateRule(rule, at);
  const short = (date: PlainDate | null) =>
    String(date).startsWith("2026-") ? String(date).slice(5) : String(date);
  return `[${short(start)}, ${short(end)})`;
}

describe("resolveDateRule", () => {
  // Each row: the rule, its first day of week, and the days at 2026-11-25 and at 2026-01-01.
  const TABLE: readonly (readonly [
    string,
    RelativeDateRule,
    Weekday,
    string,
    string,
  ])[] = [
    [
      "today",
      { kind: "period", unit: "day", offset: 0 },
      7,
      "[11-25, 11-26)",
      "[01-01, 01-02)",
    ],
    [
      "yesterday",
      { kind: "period", unit: "day", offset: -1 },
      7,
      "[11-24, 11-25)",
      "[2025-12-31, 01-01)",
    ],
    [
      "this week, Sunday first",
      { kind: "period", unit: "week", offset: 0 },
      7,
      "[11-22, 11-29)",
      "[2025-12-28, 01-04)",
    ],
    [
      "this week, Monday first",
      { kind: "period", unit: "week", offset: 0 },
      1,
      "[11-23, 11-30)",
      "[2025-12-29, 01-05)",
    ],
    [
      "last week, Sunday first",
      { kind: "period", unit: "week", offset: -1 },
      7,
      "[11-15, 11-22)",
      "[2025-12-21, 2025-12-28)",
    ],
    [
      "last week, Monday first",
      { kind: "period", unit: "week", offset: -1 },
      1,
      "[11-16, 11-23)",
      "[2025-12-22, 2025-12-29)",
    ],
    [
      "this month",
      { kind: "period", unit: "month", offset: 0 },
      7,
      "[11-01, 12-01)",
      "[01-01, 02-01)",
    ],
    [
      "last month",
      { kind: "period", unit: "month", offset: -1 },
      7,
      "[10-01, 11-01)",
      "[2025-12-01, 01-01)",
    ],
    [
      "this quarter",
      { kind: "period", unit: "quarter", offset: 0 },
      7,
      "[10-01, 2027-01-01)",
      "[01-01, 04-01)",
    ],
    [
      "last quarter",
      { kind: "period", unit: "quarter", offset: -1 },
      7,
      "[07-01, 10-01)",
      "[2025-10-01, 01-01)",
    ],
    [
      "this year",
      { kind: "period", unit: "year", offset: 0 },
      7,
      "[01-01, 2027-01-01)",
      "[01-01, 2027-01-01)",
    ],
    [
      "last 7 days, today included",
      { kind: "last", unit: "day", count: 7, includeToday: true },
      7,
      "[11-19, 11-26)",
      "[2025-12-26, 01-02)",
    ],
    [
      "last 7 days, today excluded",
      { kind: "last", unit: "day", count: 7, includeToday: false },
      7,
      "[11-18, 11-25)",
      "[2025-12-25, 01-01)",
    ],
    [
      "last 30 days, today included",
      { kind: "last", unit: "day", count: 30, includeToday: true },
      7,
      "[10-27, 11-26)",
      "[2025-12-03, 01-02)",
    ],
    [
      "last 3 months, today included",
      { kind: "last", unit: "month", count: 3, includeToday: true },
      7,
      "[08-26, 11-26)",
      "[2025-10-02, 01-02)",
    ],
    [
      "next 7 days, today excluded",
      { kind: "next", unit: "day", count: 7, includeToday: false },
      7,
      "[11-26, 12-03)",
      "[01-02, 01-09)",
    ],
    [
      "month to date",
      { kind: "toDate", unit: "month" },
      7,
      "[11-01, 11-26)",
      "[01-01, 01-02)",
    ],
    [
      "quarter to date",
      { kind: "toDate", unit: "quarter" },
      7,
      "[10-01, 11-26)",
      "[01-01, 01-02)",
    ],
    [
      "year to date",
      { kind: "toDate", unit: "year" },
      7,
      "[01-01, 11-26)",
      "[01-01, 01-02)",
    ],
    [
      "this fiscal year (April)",
      { kind: "period", unit: "year", offset: 0, fiscal: true },
      7,
      "[04-01, 2027-04-01)",
      "[2025-04-01, 04-01)",
    ],
    [
      "this fiscal quarter (April)",
      { kind: "period", unit: "quarter", offset: 0, fiscal: true },
      7,
      "[10-01, 2027-01-01)",
      "[01-01, 04-01)",
    ],
  ];

  test.each(TABLE)("%s", (_name, rule, firstDay, late, early) => {
    expect(written(rule, context("2026-11-25", firstDay))).toBe(late);
    expect(written(rule, context("2026-01-01", firstDay))).toBe(early);
  });

  test("fiscal years and quarters to date count from the fiscal start", () => {
    expect(
      written(
        { kind: "toDate", unit: "year", fiscal: true },
        context("2026-11-25"),
      ),
    ).toBe("[04-01, 11-26)");
    expect(
      written(
        { kind: "period", unit: "year", offset: -1, fiscal: true },
        context("2026-02-14", 7, 10),
      ),
    ).toBe("[2024-10-01, 2025-10-01)");
    expect(
      written(
        { kind: "next", unit: "week", count: 2, includeToday: true },
        context("2026-11-25"),
      ),
    ).toBe("[11-25, 12-09)");
  });
});

describe("rules as values", () => {
  const last7: RelativeDateRule = {
    kind: "last",
    unit: "day",
    count: 7,
    includeToday: true,
  };

  test("serialize as JSON and read back", () => {
    const value: RangeValue<
      PlainDate,
      Record<never, never>,
      RelativeDateRule
    > = { kind: "relative", rule: last7 };
    const copy: unknown = JSON.parse(JSON.stringify(value));
    expect(copy).toEqual({
      kind: "relative",
      rule: { kind: "last", unit: "day", count: 7, includeToday: true },
    });
    expect(isRelativeDateRule((copy as { rule: unknown }).rule)).toBe(true);
  });

  test("isRelativeDateRule refuses what is not a rule", () => {
    expect(
      isRelativeDateRule({ kind: "period", unit: "month", offset: -1 }),
    ).toBe(true);
    expect(
      isRelativeDateRule({ kind: "toDate", unit: "year", fiscal: true }),
    ).toBe(true);
    expect(
      isRelativeDateRule({ kind: "period", unit: "decade", offset: 0 }),
    ).toBe(false);
    expect(
      isRelativeDateRule({
        kind: "last",
        unit: "quarter",
        count: 2,
        includeToday: true,
      }),
    ).toBe(false);
    expect(
      isRelativeDateRule({
        kind: "last",
        unit: "day",
        count: -1,
        includeToday: true,
      }),
    ).toBe(false);
    expect(isRelativeDateRule({ kind: "toDate", unit: "day" })).toBe(false);
    expect(
      isRelativeDateRule({ kind: "period", unit: "day", offset: 0.5 }),
    ).toBe(false);
    expect(isRelativeDateRule(null)).toBe(false);
  });

  test("sameRule compares by value, fiscal absent as false", () => {
    expect(sameRule(last7, { ...last7 })).toBe(true);
    expect(sameRule(last7, { ...last7, includeToday: false })).toBe(false);
    expect(
      sameRule(
        { kind: "period", unit: "year", offset: 0 },
        { kind: "period", unit: "year", offset: 0, fiscal: false },
      ),
    ).toBe(true);
    expect(
      sameRule(
        { kind: "toDate", unit: "year" },
        { kind: "toDate", unit: "year", fiscal: true },
      ),
    ).toBe(false);
    expect(
      sameRule(last7, {
        kind: "next",
        unit: "day",
        count: 7,
        includeToday: true,
      }),
    ).toBe(false);
  });

  test("a range kind compares a rule written inline as the value held", () => {
    expect(
      sameRange(
        dateRangeKind,
        { kind: "relative", rule: last7 },
        {
          kind: "relative",
          rule: { kind: "last", unit: "day", count: 7, includeToday: true },
        },
      ),
    ).toBe(true);
  });

  test("resolveDateRange fixes a rule's days, and gives fixed ends back", () => {
    const at = context("2026-11-25");
    expect(resolveDateRange({ kind: "relative", rule: last7 }, at)).toEqual({
      start: "2026-11-19",
      end: "2026-11-26",
    });
    const fixed = { start: "2026-03-01", end: "2026-04-01" } as const;
    expect(resolveDateRange(fixed, at)).toBe(fixed);
  });
});

describe("presets", () => {
  test("the common presets are rules, named by the messages", () => {
    expect(commonDatePresets.map((preset) => preset.id)).toEqual([
      "today",
      "yesterday",
      "thisWeek",
      "last7Days",
      "thisMonth",
      "lastMonth",
      "thisQuarter",
      "yearToDate",
    ]);
    expect(
      commonDatePresets.map((preset) => datePresetLabel(preset, messages)),
    ).toEqual([
      "Today",
      "Yesterday",
      "This week",
      "Last 7 days",
      "This month",
      "Last month",
      "This quarter",
      "Year to date",
    ]);
  });

  test("resolve at one moment to different days in two zones", () => {
    // 05:00 UTC on 1 March 2026 is still 28 February in Los Angeles.
    const now = Date.UTC(2026, 2, 1, 5);
    const resolved = (timeZone: string) =>
      commonDatePresets.map((preset) =>
        resolveDateRule(preset.value.rule, {
          today: () => todayIn(timeZone, now),
          firstDayOfWeek: 7,
          fiscalYearStart: 1,
        }),
      );
    expect(resolved("Europe/Berlin")).toEqual([
      { start: "2026-03-01", end: "2026-03-02" },
      { start: "2026-02-28", end: "2026-03-01" },
      { start: "2026-03-01", end: "2026-03-08" },
      { start: "2026-02-23", end: "2026-03-02" },
      { start: "2026-03-01", end: "2026-04-01" },
      { start: "2026-02-01", end: "2026-03-01" },
      { start: "2026-01-01", end: "2026-04-01" },
      { start: "2026-01-01", end: "2026-03-02" },
    ]);
    expect(resolved("America/Los_Angeles")).toEqual([
      { start: "2026-02-28", end: "2026-03-01" },
      { start: "2026-02-27", end: "2026-02-28" },
      { start: "2026-02-22", end: "2026-03-01" },
      { start: "2026-02-22", end: "2026-03-01" },
      { start: "2026-02-01", end: "2026-03-01" },
      { start: "2026-01-01", end: "2026-02-01" },
      { start: "2026-01-01", end: "2026-04-01" },
      { start: "2026-01-01", end: "2026-03-01" },
    ]);
  });

  test("an app preset is a rule or fixed ends, its label its own", () => {
    const lastQuarter = relativePreset("lastQuarter", {
      kind: "period",
      unit: "quarter",
      offset: -1,
    });
    expect(lastQuarter).toEqual({
      id: "lastQuarter",
      value: {
        kind: "relative",
        rule: { kind: "period", unit: "quarter", offset: -1 },
      },
    });
    expect(datePresetLabel(lastQuarter, messages)).toBe("Last quarter");
    expect(
      datePresetLabel(
        {
          id: "fy26q1",
          label: "FY26 Q1",
          value: { start: "2025-04-01", end: "2025-07-01" },
        },
        messages,
      ),
    ).toBe("FY26 Q1");
    expect(
      datePresetLabel(
        { id: "custom", value: { start: "2025-04-01", end: null } },
        messages,
      ),
    ).toBe("custom");
  });
});
