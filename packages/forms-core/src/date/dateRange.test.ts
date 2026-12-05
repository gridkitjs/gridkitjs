import { describe, expect, test } from "vitest";

import { defaultFormsMessages as messages } from "../messages/formsMessages";
import {
  orderRange,
  rangeIncludes,
  rangeSpan,
  resolveRange,
} from "../range/range";
import type { ValidatorContext } from "../validation/validators";
import {
  dateRangeKind,
  dateTimeRangeKind,
  daysToDateTimeRange,
  daysToInstantRange,
  formatDateRange,
  formatDaySpan,
  formatTimeRange,
  formatTimeSpan,
  instantRangeKind,
  spanOf,
  timeRangeKind,
  type ZonedRangeContext,
} from "./dateRange";
import { formatDate, formatTime } from "./format";
import type { DateRuleContext } from "./relative";
import type { PlainDateTime } from "./values";

const HOUR = 3_600_000;
const rules: DateRuleContext = {
  today: () => "2026-11-25",
  firstDayOfWeek: 7,
  fiscalYearStart: 1,
};
const zone = (
  timeZone: string,
  disambiguation: ZonedRangeContext["disambiguation"] = "compatible",
): ZonedRangeContext => ({ ...rules, timeZone, disambiguation });

/** What Intl writes for a day range in `locale`, as display mode writes it. */
function intlRange(start: number, end: number, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
    calendar: "gregory",
  }).formatRange(start, end);
}

describe("date ranges: stored half-open, shown inclusive", () => {
  test("1 to 31 March stores the day after, spans 31 days and shows the last day", () => {
    const reading = orderRange(
      dateRangeKind,
      "2026-03-01",
      "2026-03-31",
      {},
      rules,
    );
    expect(reading).toEqual({
      kind: "range",
      range: { start: "2026-03-01", end: "2026-04-01" },
      swapped: false,
    });
    const range = { start: "2026-03-01", end: "2026-04-01" } as const;
    expect(rangeSpan(dateRangeKind, range, rules)).toBe(31);
    expect(formatDateRange(range, { locale: "en-US", messages })).toBe(
      intlRange(Date.UTC(2026, 2, 1), Date.UTC(2026, 2, 31)),
    );
    expect(formatDateRange(range, { locale: "de-DE", messages })).toBe(
      intlRange(Date.UTC(2026, 2, 1), Date.UTC(2026, 2, 31), "de-DE"),
    );
    expect(rangeIncludes(dateRangeKind, range, "2026-03-31", "[)")).toBe(true);
    expect(rangeIncludes(dateRangeKind, range, "2026-04-01", "[)")).toBe(false);
  });

  test("one day is not empty, and shows once", () => {
    const reading = orderRange(
      dateRangeKind,
      "2026-03-14",
      "2026-03-14",
      {},
      rules,
    );
    expect(reading).toMatchObject({
      range: { start: "2026-03-14", end: "2026-03-15" },
    });
    const range = { start: "2026-03-14", end: "2026-03-15" } as const;
    expect(rangeSpan(dateRangeKind, range, rules)).toBe(1);
    expect(formatDateRange(range, { locale: "en-US", messages })).toBe(
      formatDate("2026-03-14", "en-US"),
    );
  });

  test("a leap February spans 29 days", () => {
    expect(
      orderRange(dateRangeKind, "2028-02-01", "2028-02-29", {}, rules),
    ).toMatchObject({ range: { start: "2028-02-01", end: "2028-03-01" } });
    expect(
      rangeSpan(
        dateRangeKind,
        { start: "2028-02-01", end: "2028-03-01" } as const,
        rules,
      ),
    ).toBe(29);
  });

  test("an open end has no span and shows as from or up to", () => {
    const from = { start: "2026-03-01", end: null } as const;
    const upTo = { start: null, end: "2026-04-01" } as const;
    expect(rangeSpan(dateRangeKind, from, rules)).toBe(null);
    expect(formatDateRange(from, { locale: "en-US", messages })).toBe(
      messages.rangeFrom(formatDate("2026-03-01", "en-US")),
    );
    expect(formatDateRange(upTo, { locale: "en-US", messages })).toBe(
      messages.rangeUpTo(formatDate("2026-03-31", "en-US")),
    );
    expect(
      orderRange(dateRangeKind, null, "2026-03-31", {}, rules),
    ).toMatchObject({ range: upTo });
  });

  test("a reversed entry is swapped, or refused", () => {
    expect(
      orderRange(dateRangeKind, "2026-03-31", "2026-03-01", {}, rules),
    ).toEqual({
      kind: "range",
      range: { start: "2026-03-01", end: "2026-04-01" },
      swapped: true,
    });
    expect(
      orderRange(
        dateRangeKind,
        "2026-03-31",
        "2026-03-01",
        { reversed: "error" },
        rules,
      ),
    ).toEqual({ kind: "unreadable", reason: "reversed" });
  });

  test("closed bounds store the end as shown", () => {
    const range = { start: "2026-03-01", end: "2026-03-31" } as const;
    expect(
      orderRange(
        dateRangeKind,
        "2026-03-01",
        "2026-03-31",
        { bounds: "[]" },
        rules,
      ),
    ).toMatchObject({ range });
    expect(rangeSpan(dateRangeKind, range, rules)).toBe(30);
    expect(
      formatDateRange(range, { locale: "en-US", messages, bounds: "[]" }),
    ).toBe(intlRange(Date.UTC(2026, 2, 1), Date.UTC(2026, 2, 31)));
  });
});

describe("time ranges across midnight", () => {
  const on = { overnight: true };
  const off = { overnight: false };

  test("09:00 to 17:00 is a day's range either way", () => {
    for (const context of [on, off]) {
      expect(
        orderRange(timeRangeKind, "09:00", "17:00", {}, context),
      ).toMatchObject({
        range: { start: "09:00", end: "17:00", overnight: false },
      });
    }
    expect(
      rangeSpan(
        timeRangeKind,
        { start: "09:00", end: "17:00", overnight: false } as const,
        off,
      ),
    ).toBe(480);
  });

  test("22:00 to 06:00 is overnight when allowed, else swapped or refused", () => {
    const overnight = {
      start: "22:00",
      end: "06:00",
      overnight: true,
    } as const;
    expect(orderRange(timeRangeKind, "22:00", "06:00", {}, on)).toMatchObject({
      range: overnight,
      swapped: false,
    });
    expect(rangeSpan(timeRangeKind, overnight, on)).toBe(480);
    expect(formatTimeRange(overnight, { locale: "de-DE", messages })).toBe(
      `${formatTime("22:00", "de-DE")} – ${formatTime("06:00", "de-DE")} +1`,
    );
    const swapped = orderRange(timeRangeKind, "22:00", "06:00", {}, off);
    expect(swapped).toMatchObject({
      range: { start: "06:00", end: "22:00", overnight: false },
      swapped: true,
    });
    expect(
      rangeSpan(
        timeRangeKind,
        { start: "06:00", end: "22:00", overnight: false } as const,
        off,
      ),
    ).toBe(960);
    expect(
      orderRange(timeRangeKind, "22:00", "06:00", { reversed: "error" }, off),
    ).toEqual({ kind: "unreadable", reason: "reversed" });
  });

  test("a range ending at midnight needs overnight", () => {
    expect(orderRange(timeRangeKind, "18:00", "00:00", {}, on)).toMatchObject({
      range: { start: "18:00", end: "00:00", overnight: true },
    });
    expect(
      rangeSpan(
        timeRangeKind,
        { start: "18:00", end: "00:00", overnight: true } as const,
        on,
      ),
    ).toBe(360);
    expect(
      orderRange(timeRangeKind, "18:00", "00:00", { reversed: "error" }, off),
    ).toEqual({ kind: "unreadable", reason: "reversed" });
  });

  test("a range from a time to itself is empty unless allowEmpty", () => {
    for (const context of [on, off]) {
      expect(orderRange(timeRangeKind, "09:00", "09:00", {}, context)).toEqual({
        kind: "unreadable",
        reason: "empty",
      });
    }
    const empty = { start: "09:00", end: "09:00", overnight: false } as const;
    expect(
      orderRange(timeRangeKind, "09:00", "09:00", { allowEmpty: true }, on),
    ).toMatchObject({ range: empty });
    expect(rangeSpan(timeRangeKind, empty, on)).toBe(0);
  });

  test("an overnight range holds the night's times", () => {
    const night = { start: "22:00", end: "06:00", overnight: true } as const;
    expect(rangeIncludes(timeRangeKind, night, "23:30", "[)")).toBe(true);
    expect(rangeIncludes(timeRangeKind, night, "05:59", "[)")).toBe(true);
    expect(rangeIncludes(timeRangeKind, night, "12:00", "[)")).toBe(false);
  });
});

describe("date-time ranges in one zone", () => {
  const span = (
    start: PlainDateTime,
    end: PlainDateTime,
    context: ZonedRangeContext,
  ) => rangeSpan(dateTimeRangeKind, { start, end }, context);

  test("the days clocks change are 23 and 25 hours long, in Berlin and Los Angeles", () => {
    const berlin = zone("Europe/Berlin");
    const losAngeles = zone("America/Los_Angeles");
    expect(span("2026-03-29T00:00", "2026-03-30T00:00", berlin)).toBe(
      23 * HOUR,
    );
    expect(span("2026-10-25T00:00", "2026-10-26T00:00", berlin)).toBe(
      25 * HOUR,
    );
    expect(span("2026-03-08T00:00", "2026-03-09T00:00", losAngeles)).toBe(
      23 * HOUR,
    );
    expect(span("2026-11-01T00:00", "2026-11-02T00:00", losAngeles)).toBe(
      25 * HOUR,
    );
    expect(span("2026-03-14T00:00", "2026-03-15T00:00", berlin)).toBe(
      24 * HOUR,
    );
  });

  test("across the changed hour, by the disambiguation", () => {
    const berlin = zone("Europe/Berlin");
    expect(span("2026-03-29T01:30", "2026-03-29T03:30", berlin)).toBe(HOUR);
    expect(span("2026-10-25T01:30", "2026-10-25T02:30", berlin)).toBe(HOUR);
    expect(
      span(
        "2026-10-25T01:30",
        "2026-10-25T02:30",
        zone("Europe/Berlin", "later"),
      ),
    ).toBe(2 * HOUR);
  });

  test("days picked fill the default times: one day is midnight to the next midnight", () => {
    const picked = daysToDateTimeRange({
      start: "2026-03-29",
      end: "2026-03-30",
    });
    expect(picked).toEqual({
      start: "2026-03-29T00:00",
      end: "2026-03-30T00:00",
    });
    expect(rangeSpan(dateTimeRangeKind, picked, zone("Europe/Berlin"))).toBe(
      23 * HOUR,
    );
    expect(
      daysToDateTimeRange(
        { start: "2026-03-01", end: "2026-03-04" },
        { start: "09:00", end: "17:00" },
      ),
    ).toEqual({ start: "2026-03-01T09:00", end: "2026-03-04T17:00" });
    expect(
      daysToInstantRange(
        { start: "2026-03-29", end: "2026-03-30" },
        "Europe/Berlin",
      ),
    ).toEqual({
      start: "2026-03-28T23:00:00.000Z",
      end: "2026-03-29T22:00:00.000Z",
    });
  });

  test("a rule resolves to the start of its days, in the zone for instants", () => {
    const rule = { kind: "period", unit: "day", offset: 0 } as const;
    const berlin = {
      ...zone("Europe/Berlin"),
      today: () => "2026-03-29" as const,
    };
    expect(
      resolveRange(dateTimeRangeKind, { kind: "relative", rule }, berlin),
    ).toEqual({ start: "2026-03-29T00:00", end: "2026-03-30T00:00" });
    const instants = resolveRange(
      instantRangeKind,
      { kind: "relative", rule },
      berlin,
    );
    expect(instants).toEqual({
      start: "2026-03-28T23:00:00.000Z",
      end: "2026-03-29T22:00:00.000Z",
    });
    expect(rangeSpan(instantRangeKind, instants, berlin)).toBe(23 * HOUR);
  });
});

describe("spans", () => {
  const validator = (locale: string): ValidatorContext => ({
    text: "",
    locale,
    messages,
  });

  test("a duration-like converts to each kind's span unit, a day being 24 hours", () => {
    expect(spanOf({ days: 31 }, "day")).toBe(31);
    expect(spanOf({ weeks: 1, hours: 12 }, "day")).toBe(7.5);
    expect(spanOf({ hours: 1, minutes: 30 }, "minute")).toBe(90);
    expect(spanOf({ hours: 1 }, "millisecond")).toBe(HOUR);
  });

  test("days are written by Intl's unit format, times by its duration format", () => {
    expect(formatDaySpan(31, validator("de-DE"))).toBe(
      new Intl.NumberFormat("de-DE", {
        style: "unit",
        unit: "day",
        unitDisplay: "long",
      }).format(31),
    );
    const short = (value: Partial<Record<Intl.DurationFormatUnit, number>>) =>
      new Intl.DurationFormat("en-US", { style: "short" }).format(value);
    expect(formatTimeSpan(8 * HOUR, validator("en-US"))).toBe(
      short({ hours: 8, minutes: 0 }),
    );
    expect(formatTimeSpan(23 * HOUR, validator("en-US"))).toBe(
      short({ hours: 23, minutes: 0 }),
    );
    expect(formatTimeSpan(1.5 * HOUR, validator("en-US"))).toBe(
      short({ hours: 1, minutes: 30 }),
    );
    expect(formatTimeSpan(74 * HOUR, validator("en-US"))).toBe(
      short({ days: 3, hours: 2 }),
    );
    expect(formatTimeSpan(0, validator("en-US"))).toBe(short({ minutes: 0 }));
  });
});
