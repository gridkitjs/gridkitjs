import { describe, expect, test } from "vitest";

import { defaultFormsMessages } from "../messages/formsMessages";
import {
  formatDateSegments,
  formatDateTimeSegments,
  formatTimeSegments,
} from "./dateField";
import {
  dateLayout,
  joinSegments,
  segmentRuns,
  segmentSpans,
  splitSegments,
  type DateLayout,
  type DateLayoutOptions,
} from "./layout";

const SAMPLE = Date.UTC(2026, 2, 14, 15, 5, 9);

function layout(
  locale: string,
  fields: DateLayoutOptions["fields"],
  options: Partial<DateLayoutOptions> = {},
): DateLayout {
  return dateLayout({ locale, fields, ...options }, defaultFormsMessages);
}

/**
 * What Intl itself writes for the sample with the options a layout is
 * read with, from its parts: Node's `format()` writes a plain space where
 * `formatToParts()` gives U+202F before AM/PM.
 */
function intl(locale: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    timeZone: "UTC",
    ...options,
  })
    .formatToParts(SAMPLE)
    .map((part) => part.value)
    .join("");
}

const DATE: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
};
const TIME: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };

const types = (of: DateLayout) =>
  of.segments.map((segment) => segment.type).join(" ");

// Each row: the locale, its date segments, its time segments, its hour cycle.
const LOCALES: readonly (readonly [string, string, string, string])[] = [
  ["en-US", "month day year", "hour minute dayPeriod", "h12"],
  ["en-GB", "day month year", "hour minute", "h23"],
  ["de-DE", "day month year", "hour minute", "h23"],
  ["fr-FR", "day month year", "hour minute", "h23"],
  ["ja-JP", "year month day", "hour minute", "h23"],
  ["ar-EG", "day month year", "hour minute dayPeriod", "h12"],
  ["he-IL", "day month year", "hour minute", "h23"],
  ["fa-IR", "year month day", "hour minute", "h23"],
  ["ko-KR", "year month day", "dayPeriod hour minute", "h12"],
  ["en-CA", "year month day", "hour minute dayPeriod", "h12"],
  ["fr-CA", "year month day", "hour minute", "h23"],
];

describe("dateLayout", () => {
  test.each(LOCALES)("%s", (locale, date, time, hourCycle) => {
    const dates = layout(locale, "date");
    const times = layout(locale, "time");
    const both = layout(locale, "dateTime");

    expect(types(dates)).toBe(date);
    expect(types(times)).toBe(time);
    expect(times.hourCycle).toBe(hourCycle);
    expect(formatDateSegments(dates, "2026-03-14")).toBe(intl(locale, DATE));
    expect(formatTimeSegments(times, "15:05")).toBe(intl(locale, TIME));
    expect(formatDateTimeSegments(both, "2026-03-14T15:05")).toBe(
      intl(locale, { ...DATE, ...TIME }),
    );
  });

  test("pads a segment as the locale does", () => {
    const short = Date.UTC(2026, 0, 2, 3, 4, 5);
    const hourWidth = (locale: string) =>
      new Intl.DateTimeFormat(locale, { ...TIME, timeZone: "UTC" })
        .formatToParts(short)
        .find((part) => part.type === "hour")?.value.length;
    for (const locale of ["en-US", "de-DE", "ja-JP"]) {
      const hour = layout(locale, "time").segments.find(
        (segment) => segment.type === "hour",
      );
      expect([locale, hour?.width]).toEqual([locale, hourWidth(locale)]);
    }
    expect(layout("en-US", "date").segments.map((s) => s.width)).toEqual([
      2, 2, 4,
    ]);
  });

  test("takes the hour cycle given, as Intl's hourCycle", () => {
    const japanese = layout("ja-JP", "time", { hourCycle: "h12" });
    expect(types(japanese)).toBe("dayPeriod hour minute");
    expect(japanese.hourCycle).toBe("h12");
    expect(formatTimeSegments(japanese, "15:05")).toBe(
      intl("ja-JP", { ...TIME, hourCycle: "h12" }),
    );
    const american = layout("en-US", "time", { hourCycle: "h23" });
    expect(types(american)).toBe("hour minute");
    expect(american.segments[0]).toMatchObject({ min: 0, max: 23 });
  });

  test("gives each segment its range, placeholder and name", () => {
    const [hour, minute, dayPeriod] = layout("en-US", "time").segments;
    expect(hour).toMatchObject({ min: 1, max: 12, label: "hour" });
    expect(minute).toMatchObject({ min: 0, max: 59, placeholder: "--" });
    expect(dayPeriod).toMatchObject({ min: 0, max: 1, label: "AM/PM" });
    const [month, day, year] = layout("en-US", "date").segments;
    expect(month).toMatchObject({ min: 1, max: 12, placeholder: "mm" });
    expect(day).toMatchObject({ min: 1, max: 31, placeholder: "dd" });
    expect(year).toMatchObject({ min: 1, max: 9999, placeholder: "yyyy" });
  });

  test("adds seconds with precision second", () => {
    const seconds = layout("de-DE", "time", { precision: "second" });
    expect(types(seconds)).toBe("hour minute second");
    expect(formatTimeSegments(seconds, "15:05:09")).toBe(
      intl("de-DE", { ...TIME, second: "2-digit" }),
    );
  });

  test("lays out a month alone and a year alone", () => {
    expect(types(layout("en-US", "month"))).toBe("month year");
    expect(types(layout("ja-JP", "month"))).toBe("year month");
    expect(types(layout("en-US", "year"))).toBe("year");
  });

  test("reads the locale's digits and day periods, or the numbering system given", () => {
    const arabic = new Intl.NumberFormat("ar-EG", { useGrouping: false });
    const digits = Array.from({ length: 10 }, (_, digit) =>
      arabic.format(digit),
    ).join("");
    expect(layout("ar-EG", "date").digits).toBe(digits);
    expect(layout("ar-EG", "date", { numberingSystem: "latn" }).digits).toBe(
      "0123456789",
    );
    expect(
      formatDateSegments(
        layout("ar-EG", "date", { numberingSystem: "latn" }),
        "2026-03-14",
      ),
    ).toBe(intl("ar-EG", { ...DATE, numberingSystem: "latn" }));
    const period = (locale: string, moment: number) =>
      new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        hourCycle: "h12",
        timeZone: "UTC",
      })
        .formatToParts(moment)
        .find((part) => part.type === "dayPeriod")?.value;
    for (const locale of ["en-US", "ar-EG", "ko-KR"]) {
      expect(layout(locale, "time").dayPeriods).toEqual([
        period(locale, Date.UTC(2026, 0, 2, 3)),
        period(locale, SAMPLE),
      ]);
    }
    expect(layout("de-DE", "time").dayPeriods).toHaveLength(2);
  });

  test("is cached per locale, options and messages", () => {
    expect(layout("en-US", "date")).toBe(layout("en-US", "date"));
    expect(layout("en-US", "date")).not.toBe(layout("en-GB", "date"));
  });
});

describe("splitSegments and joinSegments", () => {
  const american = layout("en-US", "date");

  test("join segments by the literals, an empty one as nothing", () => {
    expect(joinSegments(american, ["03", "14", "2026"])).toBe("03/14/2026");
    expect(joinSegments(american, ["03", "", "2026"])).toBe("03//2026");
    expect(joinSegments(american, ["", "", ""])).toBe("");
  });

  test("split segments back, or refuse text that is not segments", () => {
    expect(splitSegments(american, "03/14/2026")).toEqual(["03", "14", "2026"]);
    expect(splitSegments(american, "03//2026")).toEqual(["03", "", "2026"]);
    expect(splitSegments(american, "3/14/26")).toEqual(["3", "14", "26"]);
    expect(splitSegments(american, "")).toEqual(["", "", ""]);
    expect(splitSegments(american, "+3")).toBe(null);
    expect(splitSegments(american, "March 14")).toBe(null);
    expect(splitSegments(american, "003/14/2026")).toBe(null);
    expect(splitSegments(american, "2026/03/14")).toBe(null);
  });

  test("handle day periods, right-to-left marks and trailing literals", () => {
    const time = layout("en-US", "time");
    const [, pm] = time.dayPeriods;
    const text = formatTimeSegments(time, "15:05");
    expect(splitSegments(time, text)).toEqual(["3", "05", pm]);
    expect(splitSegments(time, text.replace(pm, pm.toLowerCase()))).toEqual([
      "3",
      "05",
      pm.toLowerCase(),
    ]);
    const arabic = layout("ar-EG", "date");
    const arabicText = formatDateSegments(arabic, "2026-03-14");
    expect(joinSegments(arabic, splitSegments(arabic, arabicText) ?? [])).toBe(
      arabicText,
    );
    const korean = layout("ko-KR", "date");
    const koreanText = formatDateSegments(korean, "2026-03-14");
    expect(splitSegments(korean, koreanText)).toEqual(["2026", "03", "14"]);
  });

  test("segmentSpans says where each segment sits", () => {
    expect(segmentSpans(american, "03/14/2026")).toEqual([
      [0, 2],
      [3, 5],
      [6, 10],
    ]);
    expect(segmentSpans(american, "03//2026")).toEqual([
      [0, 2],
      [3, 3],
      [4, 8],
    ]);
  });
});

describe("segmentRuns", () => {
  const segmentsOf = (of: DateLayout, run: { parts: readonly number[] }) =>
    run.parts
      .map((index) => of.parts[index])
      .map((part) =>
        part?.kind === "segment" ? of.segments[part.index]?.type : "·",
      )
      .join(" ");

  test("is one run left to right", () => {
    const american = layout("en-US", "date");
    expect(segmentRuns(american, "ltr")).toEqual([
      { parts: [0, 1, 2, 3, 4], leftToRight: false },
    ]);
  });

  test("keeps a Hebrew or Persian date in one left-to-right run", () => {
    for (const locale of ["he-IL", "fa-IR"]) {
      const date = layout(locale, "date");
      const runs = segmentRuns(date, "rtl");
      expect(runs).toHaveLength(1);
      expect(runs[0]?.leftToRight).toBe(true);
    }
  });

  test("lets an Arabic date run right to left, and keeps its time's digits together", () => {
    const date = layout("ar-EG", "date");
    const dateRuns = segmentRuns(date, "rtl");
    expect(dateRuns).toHaveLength(5);
    expect(dateRuns.some((run) => run.leftToRight)).toBe(false);

    const time = layout("ar-EG", "time");
    const timeRuns = segmentRuns(time, "rtl");
    expect(timeRuns.map((run) => segmentsOf(time, run))).toEqual([
      "hour · minute",
      "·",
      "dayPeriod",
    ]);
    expect(timeRuns.map((run) => run.leftToRight)).toEqual([
      true,
      false,
      false,
    ]);
  });

  test("keeps an English time with its day period in one run", () => {
    const time = layout("en-US", "time");
    expect(segmentRuns(time, "rtl")).toEqual([
      { parts: [0, 1, 2, 3, 4], leftToRight: true },
    ]);
  });
});
