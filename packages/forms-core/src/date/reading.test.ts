import { describe, expect, test } from "vitest";

import { defaultFormsMessages as messages } from "../messages/formsMessages";
import type { ParseContext, ParseResult } from "../parse";
import {
  dateParser,
  dateTimeParser,
  formatDateSegments,
  formatDateTimeSegments,
  formatTimeSegments,
  instantParser,
  timeParser,
  type DateFieldOptions,
} from "./dateField";
import { dateLayout, joinSegments, splitSegments } from "./layout";
import {
  pivotYear,
  readDateSegments,
  readDateText,
  readTimeText,
  segmentsTime,
  type DateReadOptions,
} from "./reading";
import type { PlainDate } from "./values";

const TODAY: PlainDate = "2026-11-25";

/** Reads `text` with `parser` as a field in `locale` would. */
function readWith<V>(
  parser: (text: string, context: ParseContext<V>) => ParseResult<V>,
  locale: string,
  text: string,
): V | null | string {
  const context: ParseContext<V> = {
    defaultParse: (typed) => parser(typed, context),
    locale,
    messages,
  };
  const result = parser(text, context);
  return result.kind === "value"
    ? result.value
    : `unreadable: ${result.message}`;
}

function readDate(
  locale: string,
  text: string,
  options: Partial<DateFieldOptions> = {},
): string | null {
  return readWith(dateParser({ today: () => TODAY, ...options }), locale, text);
}

const refused = (message: string) => `unreadable: ${message}`;

describe("pasted dates, per locale", () => {
  // Each row: the locale, then texts that read as 14 March 2026, then texts it refuses.
  const TABLE: readonly (readonly [
    string,
    readonly string[],
    readonly string[],
  ])[] = [
    [
      "en-US",
      [
        "3/14/2026",
        "March 14, 2026",
        "2026-03-14",
        "20260314",
        "03142026",
        "Sat, 14 Mar 2026",
        "Mar. 14 2026",
        "2026/03/14",
      ],
      ["14/3/2026"],
    ],
    ["en-GB", ["14/03/2026", "14 Mar 2026", "14032026"], ["03/14/2026"]],
    ["de-DE", ["14.3.26", "14. März 2026", "14.03.2026", "14 MARZ 2026"], []],
    ["fr-FR", ["14 mars 2026", "14/3/2026"], []],
    ["ja-JP", ["2026年3月14日", "2026/3/14", "２０２６/３/１４"], []],
    ["ar-EG", ["١٤/٣/٢٠٢٦", "2026-03-14", "14/3/2026"], []],
    ["he-IL", ["14.3.2026", "14 במרץ 2026"], []],
    ["fa-IR", ["۲۰۲۶/۳/۱۴", "2026/3/14"], []],
    ["ko-KR", ["2026. 3. 14.", "2026. 03. 14."], []],
    ["en-CA", ["2026-03-14"], []],
    ["ru-RU", ["14 марта 2026", "14.03.2026"], []],
  ];

  test.each(TABLE)("%s", (locale, reads, refusals) => {
    for (const text of reads) {
      expect([text, readDate(locale, text)]).toEqual([text, "2026-03-14"]);
    }
    for (const text of refusals) {
      expect(readDate(locale, text)).toMatch(/^unreadable/);
    }
  });

  test("a Persian-calendar date reads as that Gregorian year, a stated limit", () => {
    expect(readDate("fa-IR", "۱۴۰۴/۱۲/۲۳")).toBe("1404-12-23");
  });
});

describe("typed segments, read strictly", () => {
  const layout = dateLayout({ locale: "en-US", fields: "date" }, messages);
  const options = (activeSegment: number | null = null): DateReadOptions => ({
    fields: "date",
    layout,
    locale: "en-US",
    shortcuts: true,
    today: TODAY,
    activeSegment,
  });
  const strict = (texts: readonly string[], active: number | null = null) =>
    readDateSegments(texts, options(active));

  test("every segment empty is nothing, every one present a day", () => {
    expect(strict(["", "", ""])).toEqual({ kind: "empty" });
    expect(strict(["03", "14", "2026"])).toMatchObject({
      kind: "read",
      date: "2026-03-14",
      info: { kind: "segments" },
    });
  });

  test("an empty segment is incomplete; a day the month lacks does not exist", () => {
    expect(strict(["03", "", "2026"])).toEqual({
      kind: "unreadable",
      reason: "dateIncomplete",
    });
    expect(strict(["02", "31", "2026"])).toEqual({
      kind: "unreadable",
      reason: "nonexistent",
    });
    expect(readDate("en-US", "03//2026")).toBe(refused("Complete the date"));
    expect(readDate("en-US", "02/31/2026")).toBe(
      refused("This date doesn't exist"),
    );
  });

  test("a year still being typed is incomplete; once left it pivots, or three digits are refused", () => {
    for (const year of ["2", "20", "202"]) {
      expect(strict(["03", "14", year], 2)).toMatchObject({
        reason: "dateIncomplete",
      });
    }
    expect(strict(["03", "14", "26"])).toMatchObject({
      date: "2026-03-14",
      info: { kind: "numeric", order: "mdy", pivotedYear: true },
    });
    expect(strict(["03", "14", "202"])).toMatchObject({ reason: "yearDigits" });
    expect(
      readWith(
        dateParser({ today: () => TODAY, activeSegment: () => 2 }),
        "en-US",
        "03/14/2",
      ),
    ).toBe(refused("Complete the date"));
    expect(readDate("en-US", "03/14/202")).toBe(
      refused("Enter the year with 2 or 4 digits"),
    );
  });

  test("a 12-hour time with no AM or PM is incomplete", () => {
    const time = dateLayout({ locale: "en-US", fields: "time" }, messages);
    expect(
      readWith(timeParser(), "en-US", joinSegments(time, ["3", "05", ""])),
    ).toBe(refused("Complete the time"));
    const [, pm] = time.dayPeriods;
    expect(readWith(timeParser(), "en-US", `3:05 ${pm}`)).toBe("15:05");
    expect(
      readWith(timeParser(), "en-US", formatTimeSegments(time, "00:30")),
    ).toBe("00:30");
  });

  test("a date-time with every time segment empty takes the default time; partly filled is incomplete", () => {
    const both = dateLayout({ locale: "de-DE", fields: "dateTime" }, messages);
    const parse = dateTimeParser({ today: () => TODAY, defaultTime: "09:00" });
    const empty = formatDateTimeSegments(both, "2026-03-14T15:05").replace(
      /15:05$/,
      ":",
    );
    expect(splitSegments(both, empty)).toEqual(["14", "03", "2026", "", ""]);
    expect(readWith(parse, "de-DE", empty)).toBe("2026-03-14T09:00");
    expect(readWith(parse, "de-DE", empty.replace(/:$/, "15:"))).toBe(
      refused("Complete the time"),
    );
    expect(
      readWith(dateTimeParser({ today: () => TODAY }), "de-DE", empty),
    ).toBe("2026-03-14T00:00");
  });
});

describe("pasted and free text, read leniently", () => {
  test("shortcuts read when on, and are unreadable when off", () => {
    expect(readDate("en-US", "t")).toBe(TODAY);
    expect(readDate("en-US", "+3")).toBe("2026-11-28");
    expect(readDate("en-US", "t", { shortcuts: false })).toMatch(/^unreadable/);
  });

  test("ISO: a date field takes the day, a local date-time the wall clock, an instant the moment", () => {
    expect(readDate("en-US", "2026-03-14T15:05:09+01:00")).toBe("2026-03-14");
    expect(
      readWith(
        dateTimeParser({ today: () => TODAY }),
        "en-US",
        "2026-03-14T15:05+01:00",
      ),
    ).toBe("2026-03-14T15:05");
    const berlin = instantParser({
      today: () => TODAY,
      timeZone: "Europe/Berlin",
    });
    expect(readWith(berlin, "en-US", "2026-03-14T15:05+00:00")).toBe(
      "2026-03-14T15:05:00.000Z",
    );
    expect(readWith(berlin, "en-US", "2026-03-14T15:05")).toBe(
      "2026-03-14T14:05:00.000Z",
    );
    expect(readDate("en-US", "2026-02-30")).toBe(
      refused("This date doesn't exist"),
    );
  });

  test("eight digits read as YYYYMMDD when that is a day, else in the locale's order", () => {
    expect(readDate("en-US", "20260314")).toBe("2026-03-14");
    expect(readDate("en-US", "03142026")).toBe("2026-03-14");
    expect(readDate("de-DE", "14032026")).toBe("2026-03-14");
  });

  test("a time after the date is read in a date-time field and dropped in a date field", () => {
    const time = dateLayout({ locale: "en-US", fields: "time" }, messages);
    const [, pm] = time.dayPeriods;
    const local = dateTimeParser({ today: () => TODAY });
    expect(readWith(local, "en-US", `March 14, 2026 3:05 ${pm}`)).toBe(
      "2026-03-14T15:05",
    );
    expect(readWith(local, "en-US", "3/14/2026, 15:05")).toBe(
      "2026-03-14T15:05",
    );
    expect(readWith(local, "de-DE", "14.03.2026, 15:05")).toBe(
      "2026-03-14T15:05",
    );
    expect(readDate("en-US", "March 14, 2026 3:05 pm")).toBe("2026-03-14");
  });

  test("a time reads in every common form", () => {
    const american = dateLayout({ locale: "en-US", fields: "time" }, messages);
    const korean = dateLayout({ locale: "ko-KR", fields: "time" }, messages);
    const canadian = dateLayout({ locale: "fr-CA", fields: "time" }, messages);
    for (const text of [
      "15:05",
      "15.05",
      "1505",
      "3:05 PM",
      "3:05pm",
      "3:05 p.m.",
    ]) {
      expect([text, readTimeText(text, american)]).toEqual([text, "15:05"]);
    }
    expect(readTimeText("3 pm", american)).toBe("15:00");
    expect(readTimeText("12 am", american)).toBe("00:00");
    expect(readTimeText("15:05:09.25", american)).toBe("15:05:09.250");
    expect(readTimeText(`${korean.dayPeriods[1]} 3:05`, korean)).toBe("15:05");
    expect(readTimeText("15 h 05", canadian)).toBe("15:05");
    for (const text of ["15", "25:00", "3:5", "13 pm", "abc", "3:05 xm"]) {
      expect([text, readTimeText(text, american)]).toEqual([text, null]);
    }
  });

  test("a time field reads pasted text at its precision", () => {
    expect(readWith(timeParser(), "fr-CA", "15 h 05")).toBe("15:05");
    expect(readWith(timeParser(), "de-DE", "15:05:09")).toBe("15:05");
    expect(
      readWith(timeParser({ precision: "second" }), "de-DE", "15:05:09"),
    ).toBe("15:05:09");
    expect(readWith(timeParser(), "de-DE", "2026-03-14T08:30")).toBe("08:30");
  });

  test("anything else is unreadable, with today in the field's segments as the example", () => {
    const layout = dateLayout({ locale: "en-US", fields: "date" }, messages);
    expect(readDate("en-US", "next tuesday")).toBe(
      refused(messages.dateUnreadable(formatDateSegments(layout, TODAY))),
    );
    const time = dateLayout({ locale: "de-DE", fields: "time" }, messages);
    expect(readWith(timeParser(), "de-DE", "soon")).toBe(
      refused(messages.timeUnreadable(formatTimeSegments(time, "15:05"))),
    );
  });

  test("readDateText says how it read", () => {
    const layout = dateLayout({ locale: "en-US", fields: "date" }, messages);
    const options: DateReadOptions = {
      fields: "date",
      layout,
      locale: "en-US",
      shortcuts: true,
      today: TODAY,
    };
    expect(readDateText("+3", options)).toMatchObject({
      info: { kind: "shortcut", shortcut: "+3" },
    });
    expect(readDateText("2026-03-14", options)).toMatchObject({
      info: { kind: "iso" },
    });
    expect(readDateText("3/14/26", options)).toMatchObject({
      date: "2026-03-14",
      info: { kind: "numeric", order: "mdy", pivotedYear: true },
    });
    expect(readDateText("March 14, 2026", options)).toMatchObject({
      info: { kind: "monthName", pivotedYear: false },
    });
    expect(readDateText("  ", options)).toEqual({ kind: "empty" });
  });
});

describe("pivotYear", () => {
  test("takes the century within 80 years back and 19 ahead", () => {
    const at = (digits: number) => pivotYear(digits, { today: TODAY });
    expect([at(26), at(45), at(46), at(99), at(0), at(5)]).toEqual([
      2026, 2045, 1946, 1999, 2000, 2005,
    ]);
  });

  test("moves a century back past max, or forward before min", () => {
    expect(pivotYear(36, { today: TODAY, max: TODAY })).toBe(1936);
    expect(pivotYear(26, { today: TODAY, max: TODAY })).toBe(2026);
    expect(pivotYear(99, { today: TODAY, min: "2000-01-01" })).toBe(2099);
    expect(readDate("en-US", "3/14/36", { max: TODAY })).toBe("1936-03-14");
  });
});

describe("instants in a zone", () => {
  test("a skipped wall clock reads as the hour after, or is refused with reject", () => {
    const options = { today: () => TODAY, timeZone: "Europe/Berlin" };
    expect(readWith(instantParser(options), "de-DE", "2026-03-29T02:30")).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    const time = new Intl.DateTimeFormat("de-DE", {
      timeStyle: "short",
      timeZone: "UTC",
    }).format(Date.UTC(1970, 0, 1, 2, 30));
    expect(
      readWith(
        instantParser({ ...options, disambiguation: "reject" }),
        "de-DE",
        "2026-03-29T02:30",
      ),
    ).toBe(refused(messages.timeNonexistent(time)));
    expect(
      readWith(
        instantParser({ ...options, disambiguation: "reject" }),
        "de-DE",
        "2026-10-25T02:30",
      ),
    ).toBe(refused(messages.timeAmbiguous(time)));
  });
});

describe("segmentsTime", () => {
  test("reads the time segments once all are filled, whatever the date holds", () => {
    const layout = dateLayout(
      { locale: "en-US", fields: "dateTime" },
      messages,
    );
    const texts = splitSegments(
      layout,
      formatDateTimeSegments(layout, "2026-03-14T15:05"),
    );
    const timeOnly = (texts ?? []).map((text, index) =>
      ["year", "month", "day"].includes(layout.segments[index]?.type ?? "")
        ? ""
        : text,
    );
    expect(segmentsTime(layout, joinSegments(layout, timeOnly))).toBe("15:05");
    expect(
      segmentsTime(layout, formatDateTimeSegments(layout, "2026-03-14T00:30")),
    ).toBe("00:30");
  });

  test("is null for an incomplete time, free text, or a layout with no time", () => {
    const layout = dateLayout(
      { locale: "de-DE", fields: "dateTime" },
      messages,
    );
    const texts = layout.segments.map((segment) =>
      segment.type === "hour" ? "15" : "",
    );
    expect(segmentsTime(layout, joinSegments(layout, texts))).toBeNull();
    expect(segmentsTime(layout, "+3")).toBeNull();
    const date = dateLayout({ locale: "de-DE", fields: "date" }, messages);
    expect(segmentsTime(date, "14.03.2026")).toBeNull();
  });
});
