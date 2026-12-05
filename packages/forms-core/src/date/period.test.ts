import { describe, expect, expectTypeOf, test } from "vitest";

import { createFieldState } from "../field/state";
import { defaultFormsMessages as messages } from "../messages/formsMessages";
import type { ParseContext } from "../parse";
import {
  addPeriods,
  comparePeriods,
  formatPeriod,
  formatPeriodPage,
  formatPeriodPlace,
  formatPeriodSegments,
  isPeriod,
  periodDetails,
  periodGranularity,
  periodLayout,
  periodOf,
  periodPage,
  periodPageYears,
  periodParser,
  periodParts,
  periodRange,
  toPeriod,
  type FiscalYear,
  type MonthPeriod,
  type Period,
  type PeriodGranularity,
} from "./period";
import { pivotYear } from "./reading";
import { idleSegments, segmentReducer, type SegmentContext } from "./segments";
import type { PlainDate } from "./values";

const TODAY: PlainDate = "2026-11-25";
const APRIL: FiscalYear = { start: 4, namedBy: "end" };

function read<G extends PeriodGranularity>(
  granularity: G,
  text: string,
  fiscalYear: FiscalYear = APRIL,
  locale = "en-US",
): Period<G> | null | string {
  const parse = periodParser({ granularity, fiscalYear, today: () => TODAY });
  const context: ParseContext<Period<G>> = {
    defaultParse: (typed) => parse(typed, context),
    locale,
    messages,
  };
  const result = parse(text, context);
  return result.kind === "value"
    ? result.value
    : `unreadable: ${result.message}`;
}

describe("period values", () => {
  test("each granularity is its own type", () => {
    expectTypeOf<"2026-11">().toExtend<MonthPeriod>();
    expectTypeOf<"2026-Q3">().not.toExtend<MonthPeriod>();
    expectTypeOf<"2026-11">().not.toExtend<PlainDate>();
    expectTypeOf<"2026">().not.toExtend<MonthPeriod>();
    expectTypeOf<"FY2026-P04">().toExtend<Period<"fiscalMonth">>();
    expectTypeOf<"FY2026-P04">().not.toExtend<Period<"fiscalQuarter">>();
  });

  test("read strictly, know their granularity, compare and step", () => {
    expect(toPeriod("2026-11", "month")).toBe("2026-11");
    expect(toPeriod("2026-13", "month")).toBe(null);
    expect(toPeriod("2026-Q3", "month")).toBe(null);
    expect(toPeriod("FY2026-P04", "fiscalMonth")).toBe("FY2026-P04");
    expect(isPeriod("2026-Q5")).toBe(false);
    expect(isPeriod("FY2026", "fiscalYear")).toBe(true);
    expect(periodGranularity("FY2026-Q1")).toBe("fiscalQuarter");
    expect(comparePeriods("2026-11", "2027-01")).toBeLessThan(0);
    expect(comparePeriods("2026-Q3", "2026-Q3")).toBe(0);
    expect(addPeriods("2026-11", 2)).toBe("2027-01");
    expect(addPeriods("2026-Q1", -1)).toBe("2025-Q4");
    expect(addPeriods("FY2026-P12", 1)).toBe("FY2027-P01");
    expect(addPeriods("2026", -1)).toBe("2025");
    expect(periodParts("2026-Q3")).toEqual({
      granularity: "quarter",
      year: 2026,
      index: 3,
    });
    expect(periodParts("FY2026-P04")).toMatchObject({ year: 2026, index: 4 });
    expect(periodParts("2026")).toMatchObject({ year: 2026, index: 1 });
    expect(() => periodParts("2026-Q5")).toThrow(RangeError);
  });
});

describe("periodPage", () => {
  test("holds a year's months, quarters or fiscal periods", () => {
    expect(periodPage("month", 2026)).toEqual(
      Array.from(
        { length: 12 },
        (_, index) => `2026-${String(index + 1).padStart(2, "0")}`,
      ),
    );
    expect(periodPage("quarter", 2026)).toEqual([
      "2026-Q1",
      "2026-Q2",
      "2026-Q3",
      "2026-Q4",
    ]);
    expect(periodPage("fiscalQuarter", 2026)[0]).toBe("FY2026-Q1");
    expect(periodPage("fiscalMonth", 2026)[11]).toBe("FY2026-P12");
    expect(periodPageYears("month")).toBe(1);
  });

  test("holds the twelve years around a year for a year granularity", () => {
    expect(periodPage("year", 2026)).toEqual(
      Array.from({ length: 12 }, (_, index) => String(2017 + index)),
    );
    expect(periodPage("year", 2017)[0]).toBe("2017");
    expect(periodPage("year", 2028)[0]).toBe("2017");
    expect(periodPage("fiscalYear", 2029)[0]).toBe("FY2029");
    expect(periodPageYears("fiscalYear")).toBe(12);
  });

  test("stops at the year 9999", () => {
    expect(periodPage("year", 9999).at(-1)).toBe("9999");
    expect(periodPage("year", 9999)).toHaveLength(3);
    expect(periodPage("year", 1)[0]).toBe("0001");
  });
});

describe("periodRange", () => {
  // Each row: the period, its fiscal year, and the days it covers.
  const TABLE: readonly (readonly [
    Period,
    FiscalYear | undefined,
    string,
    string,
  ])[] = [
    ["2026-11", undefined, "2026-11-01", "2026-12-01"],
    ["2026-Q3", undefined, "2026-07-01", "2026-10-01"],
    ["2026", undefined, "2026-01-01", "2027-01-01"],
    ["FY2026", APRIL, "2025-04-01", "2026-04-01"],
    ["FY2026-Q1", APRIL, "2025-04-01", "2025-07-01"],
    ["FY2026-P04", APRIL, "2025-07-01", "2025-08-01"],
    ["FY2026-P12", APRIL, "2026-03-01", "2026-04-01"],
    ["FY2026", { start: 4, namedBy: "start" }, "2026-04-01", "2027-04-01"],
    ["FY2026", { start: 10, namedBy: "end" }, "2025-10-01", "2026-10-01"],
    ["FY2026-Q1", { start: 10, namedBy: "end" }, "2025-10-01", "2026-01-01"],
    ["FY2026", { start: 1, namedBy: "end" }, "2026-01-01", "2027-01-01"],
  ];

  test.each(TABLE)("%s", (period, fiscal, start, end) => {
    expect(periodRange(period, fiscal)).toEqual({ start, end });
  });

  test("periodOf names the period a day falls in", () => {
    expect(periodOf("2026-02-14", "fiscalMonth", APRIL)).toBe("FY2026-P11");
    expect(periodOf("2026-04-01", "fiscalMonth", APRIL)).toBe("FY2027-P01");
    expect(
      periodOf("2026-02-14", "fiscalMonth", { start: 4, namedBy: "start" }),
    ).toBe("FY2025-P11");
    expect(periodOf("2026-11-25", "quarter")).toBe("2026-Q4");
    expect(periodOf("2026-11-25", "fiscalQuarter", APRIL)).toBe("FY2027-Q3");
    expect(periodOf("2026-11-25", "month")).toBe("2026-11");
    expect(periodOf("2026-11-25", "year")).toBe("2026");
    expect(periodOf("2026-11-25", "fiscalYear", APRIL)).toBe("FY2027");
  });
});

describe("period layouts and text", () => {
  const layoutText = (
    granularity: PeriodGranularity,
    period: Period,
    locale = "en-US",
  ) =>
    formatPeriodSegments(
      periodLayout({ locale, granularity }, messages),
      period,
    );

  test("lay out each granularity", () => {
    expect(layoutText("month", "2026-11")).toBe(
      new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "2-digit",
        timeZone: "UTC",
      })
        .formatToParts(Date.UTC(2026, 10, 1))
        .map((part) => part.value)
        .join(""),
    );
    expect(layoutText("month", "2026-11", "ja-JP")).toBe("2026/11");
    expect(layoutText("quarter", "2026-Q3")).toBe("Q3 2026");
    expect(layoutText("year", "2026")).toBe("2026");
    expect(layoutText("fiscalYear", "FY2026")).toBe("FY2026");
    expect(layoutText("fiscalQuarter", "FY2026-Q1")).toBe("FY2026 Q1");
    expect(layoutText("fiscalMonth", "FY2026-P04")).toBe("FY2026 P04");
  });

  test("display mode writes a month by Intl and the rest with the prefixes", () => {
    expect(formatPeriod("2026-11", "en-US", messages)).toBe(
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(Date.UTC(2026, 10, 1)),
    );
    expect(formatPeriod("2026-Q3", "en-US", messages)).toBe("Q3 2026");
    expect(formatPeriod("FY2026", "en-US", messages)).toBe("FY2026");
    expect(formatPeriod("FY2026-Q1", "en-US", messages)).toBe("FY2026 Q1");
    expect(formatPeriod("FY2026-P04", "en-US", messages)).toBe("FY2026 P04");
  });

  test("a picker's button writes the period without its year", () => {
    expect(formatPeriodPlace("2026-11", "en-US", messages)).toBe(
      new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      }).format(Date.UTC(2026, 10, 1)),
    );
    expect(formatPeriodPlace("2026-Q3", "en-US", messages)).toBe("Q3");
    expect(formatPeriodPlace("FY2026-Q1", "en-US", messages)).toBe("Q1");
    expect(formatPeriodPlace("FY2026-P04", "en-US", messages)).toBe("P04");
    expect(formatPeriodPlace("2026", "en-US", messages)).toBe("2026");
    expect(formatPeriodPlace("FY2026", "en-US", messages)).toBe("FY2026");
    expect(formatPeriodPlace("FY2026-P04", "ar-EG", messages)).toBe(
      `P${new Intl.NumberFormat("ar-EG", { minimumIntegerDigits: 2 }).format(4)}`,
    );
  });

  test("a picker's page title is its year, or its first and last years", () => {
    expect(formatPeriodPage("month", 2026, "en-US", messages)).toBe("2026");
    expect(formatPeriodPage("fiscalMonth", 2026, "en-US", messages)).toBe(
      "FY2026",
    );
    expect(formatPeriodPage("year", 2026, "en-US", messages)).toBe(
      "2017 – 2028",
    );
    expect(formatPeriodPage("fiscalYear", 2026, "en-US", messages)).toBe(
      "FY2017 – FY2028",
    );
  });

  test("pasted text reads in the common forms", () => {
    const TABLE: readonly (readonly [
      PeriodGranularity,
      readonly string[],
      string,
    ])[] = [
      [
        "month",
        ["2026-11", "11/2026", "Nov 2026", "November 2026", "11/26", "2026/11"],
        "2026-11",
      ],
      [
        "quarter",
        ["2026-Q3", "Q3 2026", "3Q2026", "Q3/26", "q3 2026"],
        "2026-Q3",
      ],
      ["year", ["2026", "26"], "2026"],
      ["fiscalYear", ["FY2026", "FY26", "fy 26"], "FY2026"],
      ["fiscalQuarter", ["FY2026-Q1", "Q1 FY26", "FY2026 Q1"], "FY2026-Q1"],
      [
        "fiscalMonth",
        ["FY2026-P04", "FY26 P4", "P4 FY2026", "FY2026 P04"],
        "FY2026-P04",
      ],
    ];
    for (const [granularity, texts, period] of TABLE) {
      for (const text of texts) {
        expect([granularity, text, read(granularity, text)]).toEqual([
          granularity,
          text,
          period,
        ]);
      }
    }
    expect(read("month", "2026/11", APRIL, "ja-JP")).toBe("2026-11");
  });

  test("t, +1 and -1 are this, next and previous period", () => {
    expect(["t", "+1", "-1"].map((text) => read("month", text))).toEqual([
      "2026-11",
      "2026-12",
      "2026-10",
    ]);
    expect(["t", "+1", "-1"].map((text) => read("quarter", text))).toEqual([
      "2026-Q4",
      "2027-Q1",
      "2026-Q3",
    ]);
    expect(read("fiscalMonth", "t")).toBe("FY2027-P08");
  });

  test("unreadable text says so, with the current period as the example", () => {
    expect(read("quarter", "Q5 2026")).toBe(
      `unreadable: ${messages.periodUnreadable("Q4 2026")}`,
    );
    expect(read("quarter", "Q 2026")).toBe(
      `unreadable: ${messages.dateIncomplete}`,
    );
    expect(read("quarter", "Q3 202")).toBe(
      `unreadable: ${messages.dateYearDigits}`,
    );
    expect(read("month", "")).toBe(null);
  });
});

describe("periodDetails", () => {
  test("give the days covered, display mode's text and the segment edited", () => {
    const state = {
      ...createFieldState<Period<"fiscalMonth">>("FY2026-P04", []),
      draft: { kind: "text", text: "FY2026 P04", reading: { kind: "pending" } },
    } as const;
    expect(
      periodDetails(
        state,
        {
          source: "typing",
          nativeEvent: null,
          input: {
            inputType: "insertText",
            data: "4",
            selectionStart: 8,
            selectionEnd: 8,
            isComposing: false,
          },
        },
        {
          granularity: "fiscalMonth",
          fiscalYear: APRIL,
          today: () => TODAY,
          locale: "en-US",
          messages,
        },
      ),
    ).toEqual({
      range: { start: "2025-07-01", end: "2025-08-01" },
      formatted: "FY2026 P04",
      segment: "period",
    });
  });
});

describe("typing a period in segments", () => {
  test("goes through the date segment reducer", () => {
    const layout = periodLayout(
      { locale: "en-US", granularity: "quarter" },
      messages,
    );
    const context: SegmentContext = {
      layout,
      reference: () => 0,
      pivotYear: (digits) => pivotYear(digits, { today: TODAY }),
      shortcuts: true,
      readWhole: () => null,
    };
    let state = segmentReducer(
      idleSegments(""),
      { type: "focus", segment: 0 },
      context,
    ).state;
    for (const key of "326") {
      state = segmentReducer(state, { type: "key", text: key }, context).state;
    }
    state = segmentReducer(state, { type: "leave" }, context).state;
    expect(state.text).toBe("Q3 2026");
    expect(read("quarter", state.text)).toBe("2026-Q3");
  });
});
