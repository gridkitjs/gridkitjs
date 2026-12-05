import { describe, expect, test } from "vitest";

import { createFieldState } from "../field/state";
import { defaultFormsMessages as messages } from "../messages/formsMessages";
import type { ParseContext } from "../parse";
import {
  convertDuration,
  durationDetails,
  durationFormatter,
  durationParser,
  formatDuration,
  maxDurationRule,
  minDurationRule,
  parseDuration,
  type DurationOptions,
} from "./duration";

function read(
  text: string,
  options: DurationOptions = {},
  locale = "en-US",
): number | null | string {
  const parse = durationParser(options);
  const context: ParseContext<number> = {
    defaultParse: (typed) => parse(typed, context),
    locale,
    messages,
  };
  const result = parse(text, context);
  return result.kind === "value"
    ? result.value
    : `unreadable: ${result.message}`;
}

/** What Intl.DurationFormat writes, narrow. */
function narrow(
  locale: string,
  value: Partial<Record<Intl.DurationFormatUnit, number>>,
): string {
  return new Intl.DurationFormat(locale, { style: "narrow" }).format(value);
}

describe("parseDuration", () => {
  test("reads every form of an hour and a half as 90 minutes", () => {
    for (const text of [
      "1h 30m",
      "1h30m",
      "1:30",
      "1.5",
      "90m",
      "1h30",
      "1 hr 30 min",
      "1 hour, 30 minutes",
    ]) {
      expect([text, read(text)]).toEqual([text, 90]);
    }
  });

  test("reads the design's examples", () => {
    expect(read("0:45")).toBe(45);
    expect(read("1.25h")).toBe(75);
    expect(read("1h 75m")).toBe(135);
    expect(read("26:15")).toBe(1575);
    expect(read("1:30:15", { precision: "second" })).toBe(90.25);
    expect(read("1:30:15")).toBe(90);
    expect(read("2d")).toBe(2880);
    expect(read("2d", { hoursPerDay: 8 })).toBe(960);
    expect(read("2d 4h")).toBe(3120);
    expect(read("45")).toBe(2700);
    expect(read("45", { inputUnit: "minute" })).toBe(45);
    expect(read("1,5", {}, "de-DE")).toBe(90);
    expect(read("\u{0661}:\u{0663}\u{0660}", {}, "ar-EG")).toBe(90);
    expect(read("")).toBe(null);
  });

  test("a negative needs allowNegative", () => {
    expect(read("-30m")).toBe(`unreadable: ${messages.durationNegative}`);
    expect(read("-30m", { allowNegative: true })).toBe(-30);
    expect(read("\u{2212}1:30", { allowNegative: true })).toBe(-90);
  });

  test("anything else is unreadable, with 90 minutes as the field writes them", () => {
    const example = narrow("en-US", { hours: 1, minutes: 30 });
    for (const text of ["1:75", "abc", "1h abc", "1,5", "30 1h", "h"]) {
      expect([text, read(text)]).toEqual([
        text,
        `unreadable: ${messages.durationUnreadable(example)}`,
      ]);
    }
    expect(read("x", { notation: "clock" })).toBe(
      `unreadable: ${messages.durationUnreadable("1:30")}`,
    );
  });

  test("holds the value in the value unit, rounded half up to the precision", () => {
    expect(parseDuration("1:30", { valueUnit: "hour" })).toEqual({
      kind: "duration",
      value: 1.5,
    });
    expect(parseDuration("1m 30s", { valueUnit: "second" })).toEqual({
      kind: "duration",
      value: 120,
    });
    expect(
      parseDuration("1m 30s", { valueUnit: "second", precision: "second" }),
    ).toEqual({ kind: "duration", value: 90 });
    expect(parseDuration("1m 29s")).toEqual({ kind: "duration", value: 1 });
  });
});

describe("formatDuration", () => {
  test("writes units through Intl.DurationFormat, narrow", () => {
    for (const locale of ["en-US", "de-DE", "ja-JP", "ar-EG"]) {
      expect(formatDuration(90, { locale })).toBe(
        narrow(locale, { hours: 1, minutes: 30 }),
      );
    }
    expect(formatDuration(1575, { locale: "en-US" })).toBe(
      narrow("en-US", { hours: 26, minutes: 15 }),
    );
    expect(formatDuration(0, { locale: "en-US" })).toBe(
      new Intl.DurationFormat("en-US", {
        style: "narrow",
        minutesDisplay: "always",
      }).format({ hours: 0, minutes: 0 }),
    );
    expect(formatDuration(-90, { locale: "en-US" })).toBe(
      narrow("en-US", { hours: -1, minutes: -30 }),
    );
  });

  test("writes a clock and decimal hours", () => {
    expect(formatDuration(90, { notation: "clock" })).toBe("1:30");
    expect(formatDuration(1575, { notation: "clock" })).toBe("26:15");
    expect(
      formatDuration(90.25, { notation: "clock", precision: "second" }),
    ).toBe("1:30:15");
    expect(formatDuration(-90, { notation: "clock" })).toBe("-1:30");
    expect(formatDuration(90, { notation: "decimal", locale: "en-US" })).toBe(
      "1.5",
    );
    expect(formatDuration(90, { notation: "decimal", locale: "de-DE" })).toBe(
      "1,5",
    );
    expect(formatDuration(100, { notation: "decimal", locale: "en-US" })).toBe(
      "1.67",
    );
  });

  test("what it writes reads back as the same value", () => {
    for (const locale of ["en-US", "de-DE", "ja-JP", "ar-EG"]) {
      for (const notation of ["units", "clock", "decimal"] as const) {
        const options = { locale, notation };
        expect([
          locale,
          notation,
          read(formatDuration(135, options), options, locale),
        ]).toEqual([locale, notation, 135]);
      }
    }
  });
});

describe("the duration field", () => {
  test("its formatter writes the same whatever the purpose", () => {
    const format = durationFormatter({ notation: "clock" });
    const context = {
      defaultFormat: () => "",
      locale: "en-US",
      messages,
    };
    expect(format(90, { ...context, purpose: "edit" })).toBe("1:30");
    expect(format(90, { ...context, purpose: "display" })).toBe("1:30");
    expect(format(null, { ...context, purpose: "display" })).toBe("");
  });

  test("converts between value units", () => {
    expect(convertDuration(90, "minute", "hour")).toBe(1.5);
    expect(convertDuration(1.5, "hour", "second")).toBe(5400);
    expect(convertDuration(15, "minute", "millisecond")).toBe(900_000);
  });

  test("min and max say the limit as the field writes durations", () => {
    const context = { text: "", locale: "en-US", messages };
    const min = minDurationRule(15);
    const max = maxDurationRule(8, { valueUnit: "hour", notation: "clock" });
    expect(min(10, context)).toEqual({
      text: messages.rangeUnderflow(narrow("en-US", { hours: 0, minutes: 15 })),
      code: "rangeUnderflow",
    });
    expect(min(15, context)).toBe(null);
    expect(min(null, context)).toBe(null);
    expect(max(8.25, context)).toEqual({
      text: messages.rangeOverflow("8:00"),
      code: "rangeOverflow",
    });
    expect(max(8, context)).toBe(null);
  });

  test("its details give display mode's text and the value in minutes", () => {
    expect(
      durationDetails(createFieldState(1.5, []), {
        valueUnit: "hour",
        locale: "en-US",
      }),
    ).toEqual({
      formatted: narrow("en-US", { hours: 1, minutes: 30 }),
      minutes: 90,
    });
    expect(durationDetails(createFieldState<number>(null, []), {})).toEqual({
      formatted: "",
      minutes: null,
    });
  });
});
