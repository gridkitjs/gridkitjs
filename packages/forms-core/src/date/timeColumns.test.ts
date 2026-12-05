import { describe, expect, test } from "vitest";

import { defaultFormsMessages as messages } from "../messages/formsMessages";
import { dateLayout } from "./layout";
import {
  ALL_DAY,
  clampTime,
  dayTimeLimits,
  NO_TIME,
  setTimeColumn,
  snapTime,
  timeColumns,
  type TimeColumn,
  type TimeColumnsOptions,
  type TimeColumnType,
} from "./timeColumns";

const twelveHour = dateLayout(
  { locale: "en-US", fields: "time", hourCycle: "h12" },
  messages,
);
const twentyFourHour = dateLayout(
  { locale: "de-DE", fields: "time" },
  messages,
);
const withSeconds = dateLayout(
  { locale: "de-DE", fields: "time", precision: "second" },
  messages,
);

const US: TimeColumnsOptions = { layout: twelveHour, ...ALL_DAY };
const DE: TimeColumnsOptions = { layout: twentyFourHour, ...ALL_DAY };

function column(
  columns: readonly TimeColumn[],
  type: TimeColumnType,
): TimeColumn {
  const found = columns.find((listed) => listed.type === type);
  if (found === undefined) {
    throw new Error(`no ${type} column`);
  }
  return found;
}

function enabled(found: TimeColumn): number[] {
  return found.options
    .filter((option) => !option.disabled)
    .map((option) => option.value);
}

describe("timeColumns", () => {
  test("a 12-hour layout has hours 12 to 11, minutes and the day period, in its order", () => {
    const columns = timeColumns("15:05", US);
    expect(columns.map((listed) => listed.type)).toEqual([
      "hour",
      "minute",
      "dayPeriod",
    ]);
    const hours = column(columns, "hour");
    expect(hours.options.map((option) => option.text)).toEqual([
      "12",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "10",
      "11",
    ]);
    expect(hours.selected).toBe(3);
    expect(hours.label).toBe(messages.dateSegmentName("hour"));
    expect(column(columns, "minute").options).toHaveLength(60);
    expect(column(columns, "minute").options[5]?.text).toBe("05");
    expect(column(columns, "minute").selected).toBe(5);
    expect(
      column(columns, "dayPeriod").options.map((option) => option.text),
    ).toEqual([...twelveHour.dayPeriods]);
    expect(column(columns, "dayPeriod").selected).toBe(1);
  });

  test("a 24-hour layout has hours 00 to 23 and no day period", () => {
    const columns = timeColumns("09:30", DE);
    expect(columns.map((listed) => listed.type)).toEqual(["hour", "minute"]);
    const hours = column(columns, "hour");
    expect(hours.options).toHaveLength(24);
    expect(hours.options[0]?.text).toMatch(/^0{1,2}$/);
    expect(hours.options[23]?.text).toBe("23");
    expect(hours.selected).toBe(9);
  });

  test("seconds show with a seconds segment", () => {
    const columns = timeColumns("09:30:15", {
      layout: withSeconds,
      ...ALL_DAY,
    });
    expect(columns.map((listed) => listed.type)).toEqual([
      "hour",
      "minute",
      "second",
    ]);
    expect(column(columns, "second").selected).toBe(15);
  });

  test("minutes come every minuteStep, and a minute off the step selects none", () => {
    const columns = timeColumns("09:20", { ...DE, minuteStep: 15 });
    expect(column(columns, "minute").options.map((o) => o.value)).toEqual([
      0, 15, 30, 45,
    ]);
    expect(column(columns, "minute").selected).toBeNull();
    expect(
      column(timeColumns("09:45", { ...DE, minuteStep: 15 }), "minute")
        .selected,
    ).toBe(45);
  });

  test("a minute step that is no whole minute below 60 is 1", () => {
    for (const minuteStep of [0, 60, 7.5, -5]) {
      expect(
        column(timeColumns(null, { ...DE, minuteStep }), "minute").options,
      ).toHaveLength(60);
    }
  });

  test("an empty field selects nothing", () => {
    for (const listed of timeColumns(null, US)) {
      expect(listed.selected).toBeNull();
    }
  });

  test("hours and minutes outside min and max are disabled", () => {
    const columns = timeColumns("09:00", {
      ...DE,
      min: "08:30",
      max: "17:15",
      minuteStep: 15,
    });
    expect(enabled(column(columns, "hour"))).toEqual([
      8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
    ]);
    expect(enabled(column(columns, "minute"))).toEqual([0, 15, 30, 45]);
    const atEight = timeColumns("08:45", {
      ...DE,
      min: "08:30",
      max: "17:15",
      minuteStep: 15,
    });
    expect(enabled(column(atEight, "minute"))).toEqual([30, 45]);
    const atFive = timeColumns("17:00", {
      ...DE,
      min: "08:30",
      max: "17:15",
      minuteStep: 15,
    });
    expect(enabled(column(atFive, "minute"))).toEqual([0, 15]);
  });

  test("a 12-hour layout disables hours by the half day the time is in", () => {
    const limits = { min: "13:00", max: "18:00" } as const;
    expect(
      enabled(column(timeColumns("15:00", { ...US, ...limits }), "hour")),
    ).toEqual([1, 2, 3, 4, 5, 6]);
    expect(
      enabled(column(timeColumns("09:00", { ...US, ...limits }), "hour")),
    ).toEqual([]);
    expect(
      enabled(column(timeColumns("15:00", { ...US, ...limits }), "dayPeriod")),
    ).toEqual([1]);
  });

  test("an empty field disables minutes by min's hour", () => {
    const columns = timeColumns(null, { ...DE, min: "09:40", max: null });
    expect(enabled(column(columns, "minute"))).toEqual(
      Array.from({ length: 20 }, (_, index) => index + 40),
    );
  });

  test("a minute with seconds stands for every second in it", () => {
    const columns = timeColumns("09:00:00", {
      layout: withSeconds,
      min: "09:10:30",
      max: null,
    });
    expect(enabled(column(columns, "minute"))[0]).toBe(10);
    const atTen = timeColumns("09:10:40", {
      layout: withSeconds,
      min: "09:10:30",
      max: null,
    });
    expect(enabled(column(atTen, "second"))[0]).toBe(30);
  });

  test("without seconds, a minute is its whole minute alone", () => {
    const columns = timeColumns("09:00", { ...DE, min: "09:10:30", max: null });
    expect(enabled(column(columns, "minute"))[0]).toBe(11);
  });

  test("min after max disables every option", () => {
    for (const listed of timeColumns("12:00", { ...DE, ...NO_TIME })) {
      expect(enabled(listed)).toEqual([]);
    }
    for (const listed of timeColumns("01:20", {
      ...DE,
      min: "01:30",
      max: "01:10",
    })) {
      expect(enabled(listed)).toEqual([]);
    }
  });
});

describe("setTimeColumn", () => {
  test("sets one part and keeps the others", () => {
    expect(setTimeColumn("09:30", "hour", 14, DE)).toBe("14:30");
    expect(setTimeColumn("09:30", "minute", 45, DE)).toBe("09:45");
    expect(
      setTimeColumn("09:30:10", "second", 20, {
        layout: withSeconds,
        ...ALL_DAY,
      }),
    ).toBe("09:30:20");
  });

  test("an hour keeps the half day in a 12-hour cycle", () => {
    expect(setTimeColumn("15:05", "hour", 0, US)).toBe("12:05");
    expect(setTimeColumn("15:05", "hour", 4, US)).toBe("16:05");
    expect(setTimeColumn("03:05", "hour", 0, US)).toBe("00:05");
  });

  test("a day period keeps the hour shown", () => {
    expect(setTimeColumn("03:05", "dayPeriod", 1, US)).toBe("15:05");
    expect(setTimeColumn("15:05", "dayPeriod", 0, US)).toBe("03:05");
    expect(setTimeColumn("12:00", "dayPeriod", 0, US)).toBe("00:00");
  });

  test("an empty field starts from min, else midnight", () => {
    expect(setTimeColumn(null, "minute", 30, DE)).toBe("00:30");
    expect(
      setTimeColumn(null, "minute", 30, { ...DE, min: "09:00", max: null }),
    ).toBe("09:30");
    expect(setTimeColumn(null, "dayPeriod", 1, US)).toBe("12:00");
  });

  test("brings the time within min and max", () => {
    const limits = { min: "08:30", max: "17:15" } as const;
    expect(setTimeColumn("09:00", "hour", 8, { ...DE, ...limits })).toBe(
      "08:30",
    );
    expect(setTimeColumn("16:45", "hour", 17, { ...DE, ...limits })).toBe(
      "17:15",
    );
  });
});

describe("clampTime", () => {
  test("moves a time outside the limits to the nearer one", () => {
    expect(clampTime("07:00", { min: "08:00", max: "17:00" })).toBe("08:00");
    expect(clampTime("18:00", { min: "08:00", max: "17:00" })).toBe("17:00");
    expect(clampTime("12:00", { min: "08:00", max: "17:00" })).toBe("12:00");
    expect(clampTime("12:00", ALL_DAY)).toBe("12:00");
  });

  test("leaves the time alone when no time is allowed", () => {
    expect(clampTime("12:00", NO_TIME)).toBe("12:00");
  });
});

describe("snapTime", () => {
  test("takes the minutes down to the step and drops what the columns lack", () => {
    expect(snapTime("09:37:12.500", { ...DE, minuteStep: 15 })).toBe("09:30");
    expect(snapTime("09:37:12.500", { layout: withSeconds, ...ALL_DAY })).toBe(
      "09:37:12",
    );
  });

  test("keeps within the limits", () => {
    expect(snapTime("07:10", { ...DE, min: "08:00", max: null })).toBe("08:00");
  });
});

describe("dayTimeLimits", () => {
  const min = "2026-03-14T09:00" as const;
  const max = "2026-03-16T17:30" as const;

  test("limits min's day from its time and max's day to its time", () => {
    expect(dayTimeLimits("2026-03-14", min, max)).toEqual({
      min: "09:00",
      max: null,
    });
    expect(dayTimeLimits("2026-03-16", min, max)).toEqual({
      min: null,
      max: "17:30",
    });
    expect(dayTimeLimits("2026-03-14", min, "2026-03-14T12:00")).toEqual({
      min: "09:00",
      max: "12:00",
    });
  });

  test("allows the whole of a day in between, or with no limits", () => {
    expect(dayTimeLimits("2026-03-15", min, max)).toEqual(ALL_DAY);
    expect(dayTimeLimits("2026-03-15", null, null)).toEqual(ALL_DAY);
  });

  test("allows no time on a day outside the limits", () => {
    expect(dayTimeLimits("2026-03-13", min, max)).toBe(NO_TIME);
    expect(dayTimeLimits("2026-03-17", min, max)).toBe(NO_TIME);
  });
});
