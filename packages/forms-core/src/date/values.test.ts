import { describe, expect, expectTypeOf, test } from "vitest";

import {
  addDays,
  addMonths,
  addYears,
  compareDates,
  compareDateTimes,
  compareInstants,
  compareTimes,
  dateFromInstant,
  dateFromPlainDate,
  dateFromPlainDateTime,
  dateParts,
  dayOfWeek,
  daysBetween,
  daysInMonth,
  endOfMonth,
  instantFromDate,
  isInstant,
  isPlainDate,
  isPlainDateTime,
  isPlainTime,
  minutesOfDay,
  plainDate,
  plainDateFromDate,
  plainDateTime,
  plainTime,
  startOfMonth,
  timeParts,
  toInstant,
  toPlainDate,
  toPlainDateTime,
  toPlainTime,
  type Instant,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
} from "./values";

describe("the value types", () => {
  test("keep a date, a time, a wall clock and a moment apart", () => {
    expectTypeOf<"2026-03-14">().toExtend<PlainDate>();
    expectTypeOf<"15:05">().toExtend<PlainTime>();
    expectTypeOf<"15:05:09.250">().toExtend<PlainTime>();
    expectTypeOf<"2026-03-14T15:05">().toExtend<PlainDateTime>();
    expectTypeOf<"2026-03-14T14:05:00.000Z">().toExtend<Instant>();

    expectTypeOf<"2026-03-14T15:05">().not.toExtend<PlainDate>();
    expectTypeOf<"2026-03-14T14:05:00.000Z">().not.toExtend<PlainDateTime>();
    expectTypeOf<"15:05">().not.toExtend<PlainDate>();
    expectTypeOf<"2026-03-14">().not.toExtend<PlainTime>();
    expectTypeOf<string>().not.toExtend<PlainDate>();
  });

  test("are JSON as they stand", () => {
    const values = {
      date: plainDate(2026, 3, 14),
      time: plainTime(15, 5),
      dateTime: plainDateTime(plainDate(2026, 3, 14), plainTime(15, 5, 9)),
      instant: toInstant("2026-03-14T14:05:00Z"),
    };
    const copy = JSON.parse(JSON.stringify(values)) as typeof values;
    expect(copy).toEqual({
      date: "2026-03-14",
      time: "15:05",
      dateTime: "2026-03-14T15:05:09",
      instant: "2026-03-14T14:05:00.000Z",
    });
    expect(isPlainDate(copy.date)).toBe(true);
    expect(isPlainTime(copy.time)).toBe(true);
    expect(isPlainDateTime(copy.dateTime)).toBe(true);
    expect(isInstant(copy.instant)).toBe(true);
  });
});

describe("constructors", () => {
  test("write the canonical form, with four-digit years from 1", () => {
    expect(plainDate(2026, 3, 14)).toBe("2026-03-14");
    expect(plainDate(50, 1, 2)).toBe("0050-01-02");
    expect(plainTime(9, 5)).toBe("09:05");
    expect(plainTime(15, 5, 9)).toBe("15:05:09");
    expect(plainTime(15, 5, 0, 250)).toBe("15:05:00.250");
    expect(plainDateTime("2026-03-14", "15:05")).toBe("2026-03-14T15:05");
  });

  test("throw a RangeError for what does not exist", () => {
    expect(() => plainDate(2026, 2, 29)).toThrow(RangeError);
    expect(() => plainDate(2026, 13, 1)).toThrow(RangeError);
    expect(() => plainDate(0, 1, 1)).toThrow(RangeError);
    expect(() => plainDate(10000, 1, 1)).toThrow(RangeError);
    expect(() => plainTime(24, 0)).toThrow(RangeError);
    expect(() => plainTime(12, 60)).toThrow(RangeError);
    expect(() => plainTime(12, 0, 0, 1000)).toThrow(RangeError);
  });
});

describe("readers", () => {
  test("read strict ISO and nothing else", () => {
    expect(toPlainDate("2026-03-14")).toBe("2026-03-14");
    expect(toPlainDate("2028-02-29")).toBe("2028-02-29");
    expect(toPlainDate("2026-02-29")).toBe(null);
    expect(toPlainDate("2026-3-14")).toBe(null);
    expect(toPlainDate("2026-03-14T15:05")).toBe(null);
    expect(toPlainDate("0000-01-01")).toBe(null);
  });

  test("normalize a time to its shortest form", () => {
    expect(toPlainTime("15:05:00")).toBe("15:05");
    expect(toPlainTime("15:05:00.000")).toBe("15:05");
    expect(toPlainTime("15:05:09")).toBe("15:05:09");
    expect(toPlainTime("15:05:09.25")).toBe("15:05:09.250");
    expect(toPlainTime("15:05:09.123456")).toBe("15:05:09.123");
    expect(toPlainTime("24:00")).toBe(null);
    expect(toPlainTime("3:05")).toBe(null);
    expect(toPlainDateTime("2026-03-14T15:05:00")).toBe("2026-03-14T15:05");
    expect(toPlainDateTime("2026-03-14 15:05")).toBe(null);
  });

  test("read a moment with Z or an offset, written in UTC", () => {
    expect(toInstant("2026-03-14T15:05+01:00")).toBe(
      "2026-03-14T14:05:00.000Z",
    );
    expect(toInstant("2026-03-14T15:05:09.5-08:00")).toBe(
      "2026-03-14T23:05:09.500Z",
    );
    expect(toInstant("2026-03-14T14:05:00.000Z")).toBe(
      "2026-03-14T14:05:00.000Z",
    );
    expect(toInstant("2026-03-14T15:05")).toBe(null);
    expect(toInstant("0001-01-01T00:00+01:00")).toBe(null);
  });

  test("the guards accept canonical forms only", () => {
    expect(isPlainDate("2026-03-14")).toBe(true);
    expect(isPlainDate("2026-02-30")).toBe(false);
    expect(isPlainTime("15:05:00")).toBe(false);
    expect(isPlainDateTime("2026-03-14T15:05")).toBe(true);
    expect(isInstant("2026-03-14T14:05Z")).toBe(false);
    expect(isPlainDate(20260314)).toBe(false);
  });

  test("give a value's fields", () => {
    expect(dateParts("2026-03-14")).toEqual({ year: 2026, month: 3, day: 14 });
    expect(timeParts("15:05:09.250")).toEqual({
      hour: 15,
      minute: 5,
      second: 9,
      millisecond: 250,
    });
    expect(() => dateParts("2026-02-30")).toThrow(RangeError);
  });
});

describe("comparisons", () => {
  test("order each type", () => {
    expect(compareDates("2026-03-14", "2026-03-15")).toBeLessThan(0);
    expect(compareDates("2026-03-14", "2026-03-14")).toBe(0);
    expect(compareTimes("09:00", "08:59:59.999")).toBeGreaterThan(0);
    expect(compareTimes("15:05", "15:05:00")).toBe(0);
    expect(
      compareDateTimes("2026-03-14T23:59", "2026-03-15T00:00"),
    ).toBeLessThan(0);
    expect(
      compareInstants("2026-03-14T14:05:00.000Z", "2026-03-14T14:04:59.999Z"),
    ).toBeGreaterThan(0);
    expect(minutesOfDay("01:30")).toBe(90);
    expect(minutesOfDay("00:00:30")).toBe(0.5);
  });
});

describe("day arithmetic", () => {
  test("adds days across months, years and the years below 100", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("0099-12-31", 1)).toBe("0100-01-01");
    expect(addDays("0050-03-01", -1)).toBe("0050-02-28");
    expect(daysBetween("2026-03-01", "2026-04-01")).toBe(31);
    expect(daysBetween("2026-04-01", "2026-03-01")).toBe(-31);
  });

  test("clamps months and years to the month's length", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-25", 2)).toBe("2027-01-25");
    expect(addMonths("2026-01-31", -2)).toBe("2025-11-30");
    expect(addYears("2028-02-29", 1)).toBe("2029-02-28");
    expect(addYears("2028-02-29", -1)).toBe("2027-02-28");
    expect(() => addYears("9999-06-01", 1)).toThrow(RangeError);
  });

  test("knows weekdays and month edges", () => {
    expect(dayOfWeek("2026-03-14")).toBe(6);
    expect(dayOfWeek("2026-03-15")).toBe(7);
    expect(dayOfWeek("2026-03-16")).toBe(1);
    expect(dayOfWeek("0001-01-01")).toBe(1);
    expect(startOfMonth("2026-03-14")).toBe("2026-03-01");
    expect(endOfMonth("2028-02-14")).toBe("2028-02-29");
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(4, 2)).toBe(29);
  });
});

describe("bridges to Date", () => {
  test("a day is local midnight, as the grid reads one", () => {
    const date = dateFromPlainDate("2026-03-01");
    expect([
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
    ]).toEqual([2026, 2, 1, 0, 0]);
    expect(plainDateFromDate(date)).toBe("2026-03-01");
    expect(plainDateFromDate(dateFromPlainDate("0050-06-15"))).toBe(
      "0050-06-15",
    );
  });

  test("a wall clock is that local time", () => {
    const date = dateFromPlainDateTime("2026-03-14T15:05:09");
    expect([date.getHours(), date.getMinutes(), date.getSeconds()]).toEqual([
      15, 5, 9,
    ]);
  });

  test("a moment is exact", () => {
    const instant: Instant = "2026-03-14T14:05:00.000Z";
    expect(dateFromInstant(instant).getTime()).toBe(
      Date.UTC(2026, 2, 14, 14, 5),
    );
    expect(instantFromDate(dateFromInstant(instant))).toBe(instant);
  });
});
