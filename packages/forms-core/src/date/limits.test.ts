import { describe, expect, test } from "vitest";

import { defaultFormsMessages } from "../messages/formsMessages";
import type { ValidatorContext } from "../validation/validators";
import {
  formatDate,
  formatDateTime,
  formatInstant,
  formatTime,
} from "./format";
import {
  availableDateRule,
  maxDateRule,
  maxDateTimeRule,
  maxInstantRule,
  maxTimeRule,
  minDateRule,
  minDateTimeRule,
  minInstantRule,
  minTimeRule,
  maxPeriodRule,
  minPeriodRule,
} from "./limits";
import { formatPeriod } from "./period";

const context: ValidatorContext = {
  text: "",
  locale: "en-US",
  messages: defaultFormsMessages,
};

/** `options` in `locale` at the UTC moment given, as Intl writes it. */
function intl(
  utc: number,
  options: Intl.DateTimeFormatOptions,
  locale = "en-US",
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    calendar: "gregory",
    ...options,
  }).format(utc);
}

describe("display formats", () => {
  test("write a day, a time and a wall clock as Intl does, in any process zone", () => {
    expect(formatDate("2026-03-14", "en-US")).toBe(
      intl(Date.UTC(2026, 2, 14), { dateStyle: "medium" }),
    );
    expect(formatDate("2026-03-14", "de-DE")).toBe(
      intl(Date.UTC(2026, 2, 14), { dateStyle: "medium" }, "de-DE"),
    );
    expect(formatTime("15:05", "en-US")).toBe(
      intl(Date.UTC(1970, 0, 1, 15, 5), { timeStyle: "short" }),
    );
    expect(formatTime("15:05:09", "en-US")).toBe(
      intl(Date.UTC(1970, 0, 1, 15, 5, 9), { timeStyle: "medium" }),
    );
    expect(formatDateTime("2026-03-14T15:05", "en-US")).toBe(
      intl(Date.UTC(2026, 2, 14, 15, 5), {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    );
    expect(
      formatDate("2026-03-14", "en-US", { month: "long", year: "numeric" }),
    ).toBe(intl(Date.UTC(2026, 2, 14), { month: "long", year: "numeric" }));
  });

  test("write the Gregorian year whatever the locale's calendar", () => {
    expect(formatDate("2026-03-14", "th-TH", { year: "numeric" })).toContain(
      "2026",
    );
  });

  test("write a moment in the zone given", () => {
    expect(
      formatInstant("2026-03-14T14:05:00.000Z", "Europe/Berlin", "en-US"),
    ).toBe(
      intl(Date.UTC(2026, 2, 14, 15, 5), {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    );
  });
});

describe("limits", () => {
  test("a day outside min or max says the limit in display form", () => {
    const min = minDateRule("2026-03-01");
    const max = maxDateRule("2026-03-31");
    expect(min("2026-02-28", context)).toEqual({
      text: defaultFormsMessages.tooEarly(formatDate("2026-03-01", "en-US")),
      code: "tooEarly",
    });
    expect(min("2026-03-01", context)).toBe(null);
    expect(max("2026-04-01", context)).toEqual({
      text: defaultFormsMessages.tooLate(formatDate("2026-03-31", "en-US")),
      code: "tooLate",
    });
    expect(max("2026-03-31", context)).toBe(null);
    expect(min(null, context)).toBe(null);
  });

  test("the limit follows the field's display format and the validator's locale", () => {
    const rule = minDateRule("2026-03-01", { dateStyle: "long" });
    expect(rule("2026-02-01", { ...context, locale: "de-DE" })).toMatchObject({
      text: defaultFormsMessages.tooEarly(
        intl(Date.UTC(2026, 2, 1), { dateStyle: "long" }, "de-DE"),
      ),
    });
  });

  test("a period outside min or max says the limit as display mode writes it", () => {
    const min = minPeriodRule<"quarter">("2026-Q2");
    const max = maxPeriodRule<"fiscalMonth">("FY2026-P06");
    expect(min("2026-Q1", context)).toEqual({
      text: defaultFormsMessages.tooEarly(
        formatPeriod("2026-Q2", "en-US", defaultFormsMessages),
      ),
      code: "tooEarly",
    });
    expect(min("2026-Q2", context)).toBe(null);
    expect(max("FY2026-P07", context)).toEqual({
      text: defaultFormsMessages.tooLate("FY2026 P06"),
      code: "tooLate",
    });
    expect(max(null, context)).toBe(null);
    expect(
      minPeriodRule<"month">("2026-03")("2026-02", {
        ...context,
        locale: "de-DE",
      }),
    ).toMatchObject({
      text: defaultFormsMessages.tooEarly(
        intl(Date.UTC(2026, 2, 1), { month: "long", year: "numeric" }, "de-DE"),
      ),
    });
  });

  test("times, wall clocks and moments have their own", () => {
    expect(minTimeRule("09:00")("08:59", context)).toMatchObject({
      text: defaultFormsMessages.tooEarly(formatTime("09:00", "en-US")),
    });
    expect(maxTimeRule("17:00")("17:00", context)).toBe(null);
    expect(
      minDateTimeRule("2026-03-14T09:00")("2026-03-14T08:00", context),
    ).toMatchObject({
      text: defaultFormsMessages.tooEarly(
        formatDateTime("2026-03-14T09:00", "en-US"),
      ),
    });
    expect(
      maxDateTimeRule("2026-03-14T09:00")("2026-03-14T09:01", context),
    ).toMatchObject({ code: "tooLate" });
    const limit = "2026-03-14T08:00:00.000Z";
    expect(
      minInstantRule(limit, "Europe/Berlin")(
        "2026-03-14T07:00:00.000Z",
        context,
      ),
    ).toMatchObject({
      text: defaultFormsMessages.tooEarly(
        formatInstant(limit, "Europe/Berlin", "en-US"),
      ),
    });
    expect(maxInstantRule(limit, "Europe/Berlin")(limit, context)).toBe(null);
  });

  test("a disabled day is unavailable; a wall clock is checked by its day", () => {
    const weekdaysOnly = availableDateRule(
      (date) => date === "2026-03-14" || date === "2026-03-15",
    );
    expect(weekdaysOnly("2026-03-14", context)).toEqual({
      text: "This date isn't available",
      code: "dateUnavailable",
    });
    expect(weekdaysOnly("2026-03-16", context)).toBe(null);
    expect(weekdaysOnly("2026-03-15T10:00", context)).toMatchObject({
      code: "dateUnavailable",
    });
    expect(weekdaysOnly(null, context)).toBe(null);
  });
});
