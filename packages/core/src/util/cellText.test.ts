import { describe, expect, test } from "vitest";

import { inTimeZone } from "../testing/inTimeZone";
import type { ColumnDefinition, ColumnType } from "../types";
import {
  cellDate,
  formatCellEditText,
  parseCellText,
  sameCellValue,
  type CellTextOptions,
} from "./cellText";
import { formatCellValue } from "./format";

function valueOf(
  text: string,
  type: ColumnType | undefined,
  options: CellTextOptions = { locale: "en-US" },
): unknown {
  const parsed = parseCellText(text, type, options);
  return parsed.kind === "value" ? parsed.value : parsed;
}

const UNREADABLE = { kind: "unreadable" };
const NUMERIC = ["number", "decimal", "currency", "percent"] as const;
const INSTANTS = ["dateTime", "time"] as const;
const ZONES = ["Europe/Skopje", "America/Los_Angeles", "UTC"] as const;

describe("parseCellText", () => {
  test.each([undefined, "string"] as const)(
    "keeps text as typed on a %s column, in any locale",
    (type) => {
      for (const locale of ["en-US", "de-DE"]) {
        expect(valueOf("  West  ", type, { locale })).toBe("  West  ");
        expect(valueOf("1.234,5", type, { locale })).toBe("1.234,5");
        expect(valueOf("", type, { locale })).toBe("");
      }
    },
  );

  test.each(["number", "decimal"] as const)(
    "reads a %s column's text with the locale's separators",
    (type) => {
      expect(valueOf("12", type)).toBe(12);
      expect(valueOf(" -1.5 ", type)).toBe(-1.5);
      expect(valueOf("1,234.5", type)).toBe(1234.5);
      expect(valueOf("1.234,5", type, { locale: "de-DE" })).toBe(1234.5);
      expect(valueOf("1,5", type, { locale: "de-DE" })).toBe(1.5);
      expect(valueOf("1,5", type)).toEqual(UNREADABLE);
      expect(valueOf("1234.5", type, { locale: "de-DE" })).toEqual(UNREADABLE);
    },
  );

  test("reads a number column's text to the column's digits", () => {
    expect(
      valueOf("1.25", "number", {
        locale: "en-US",
        format: { maximumFractionDigits: 1 },
      }),
    ).toBe(1.3);
  });

  test("reads a currency column without a code to two digits", () => {
    expect(valueOf("1,234.567", "currency")).toBe(1234.57);
    expect(valueOf("1.234,567", "currency", { locale: "de-DE" })).toBe(1234.57);
  });

  test("reads a currency column with a code, its symbol optional", () => {
    const format = { currency: "EUR" };
    expect(valueOf("€1,234.50", "currency", { locale: "en-US", format })).toBe(
      1234.5,
    );
    expect(valueOf("1.234,50 €", "currency", { locale: "de-DE", format })).toBe(
      1234.5,
    );
    expect(valueOf("1234,5", "currency", { locale: "de-DE", format })).toBe(
      1234.5,
    );
  });

  test("reads a percent column's number as the fraction", () => {
    expect(valueOf("25", "percent")).toBe(0.25);
    expect(valueOf("25 %", "percent")).toBe(0.25);
    expect(valueOf("12,5 %", "percent", { locale: "de-DE" })).toBe(0.125);
  });

  test.each(NUMERIC)(
    "reads a %s column's empty text as blank and anything else as unreadable",
    (type) => {
      for (const locale of ["en-US", "de-DE"]) {
        expect(valueOf("", type, { locale })).toBeNull();
        expect(valueOf("   ", type, { locale })).toBeNull();
        expect(valueOf("12abc", type, { locale })).toEqual(UNREADABLE);
        expect(valueOf("1e3", type, { locale })).toEqual(UNREADABLE);
        expect(valueOf("Infinity", type, { locale })).toEqual(UNREADABLE);
      }
      expect(valueOf("1,5,5", type, { locale: "de-DE" })).toEqual(UNREADABLE);
    },
  );

  test.each(ZONES)(
    "reads a date column's day in the locale's order as that local day, in %s",
    (zone) => {
      inTimeZone(zone, () => {
        const day = new Date(2026, 2, 1);
        expect(valueOf("3/1/2026", "date")).toEqual(day);
        expect(valueOf("1.3.2026", "date", { locale: "de-DE" })).toEqual(day);
        expect(valueOf("2026-03-01", "date")).toEqual(day);
        expect(valueOf("2026-03-01", "date", { locale: "de-DE" })).toEqual(day);
      });
    },
  );

  test.each(INSTANTS)(
    "reads a %s column's date and time as that local moment",
    (type) => {
      for (const zone of ZONES) {
        inTimeZone(zone, () => {
          const moment = new Date(2026, 2, 1, 10, 30);
          expect(valueOf("3/1/2026, 10:30 AM", type)).toEqual(moment);
          expect(
            valueOf("01.03.2026, 10:30", type, { locale: "de-DE" }),
          ).toEqual(moment);
          expect(valueOf("2026-03-01T10:30", type)).toEqual(moment);
        });
      }
    },
  );

  test.each(INSTANTS)(
    "reads a %s column's date and time in format.timeZone",
    (type) => {
      expect(
        valueOf("01.03.2026, 10:30", type, {
          locale: "de-DE",
          format: { timeZone: "UTC" },
        }),
      ).toEqual(new Date("2026-03-01T10:30:00Z"));
      expect(valueOf("2026-03-01T10:30:00+02:00", type)).toEqual(
        new Date("2026-03-01T08:30:00Z"),
      );
    },
  );

  test.each(["date", ...INSTANTS] as const)(
    "reads a %s column's empty text as blank and text naming no date as unreadable",
    (type) => {
      for (const locale of ["en-US", "de-DE"]) {
        expect(valueOf("", type, { locale })).toBeNull();
        expect(valueOf("2026-02-30", type, { locale })).toEqual(UNREADABLE);
        expect(valueOf("tomorrow", type, { locale })).toEqual(UNREADABLE);
      }
      expect(valueOf("2026-03-01T25:00", type)).toEqual(UNREADABLE);
    },
  );

  test("reads a boolean column's true and false in any locale, and empty as blank", () => {
    for (const locale of ["en-US", "de-DE"]) {
      expect(valueOf("true", "boolean", { locale })).toBe(true);
      expect(valueOf("false", "boolean", { locale })).toBe(false);
      expect(valueOf("", "boolean", { locale })).toBeNull();
      expect(valueOf("yes", "boolean", { locale })).toEqual(UNREADABLE);
    }
  });

  test("reads in the runtime's locale without one", () => {
    const runtime = new Intl.NumberFormat().resolvedOptions().locale;
    for (const text of ["1,234.5", "1.234,5", "3/1/2026", "1.3.2026"]) {
      for (const type of ["number", "date"] as const) {
        expect(parseCellText(text, type)).toEqual(
          parseCellText(text, type, { locale: runtime }),
        );
      }
    }
  });
});

describe("formatCellEditText", () => {
  test("shows a blank value as empty text on every column", () => {
    for (const value of [null, undefined, ""]) {
      expect(formatCellEditText(value, undefined)).toBe("");
      expect(formatCellEditText(value, "number")).toBe("");
      expect(formatCellEditText(value, "date")).toBe("");
    }
  });

  test("shows text and booleans as String does, in any locale", () => {
    for (const locale of ["en-US", "de-DE"]) {
      expect(formatCellEditText("West", "string", { locale })).toBe("West");
      expect(formatCellEditText(12.5, undefined, { locale })).toBe("12.5");
      expect(formatCellEditText(true, "boolean", { locale })).toBe("true");
    }
  });

  test("shows a number in the locale without grouping", () => {
    expect(formatCellEditText(1234.5, "number", { locale: "en-US" })).toBe(
      "1234.5",
    );
    expect(formatCellEditText(1234.5, "decimal", { locale: "de-DE" })).toBe(
      "1234,5",
    );
  });

  test("shows a currency with its digits and no symbol", () => {
    expect(formatCellEditText(1234.5, "currency", { locale: "de-DE" })).toBe(
      "1234,50",
    );
    expect(
      formatCellEditText(1234.5, "currency", {
        locale: "en-US",
        format: { currency: "EUR" },
      }),
    ).toBe("1234.50");
  });

  test("shows a percent as the number shown", () => {
    expect(formatCellEditText(0.25, "percent", { locale: "en-US" })).toBe("25");
    expect(formatCellEditText(0.125, "percent", { locale: "de-DE" })).toBe(
      "12,5",
    );
  });

  test("shows a value of another kind on a number column as String does", () => {
    expect(formatCellEditText("n/a", "number")).toBe("n/a");
    expect(formatCellEditText(Number.NaN, "number")).toBe("NaN");
  });

  test.each(ZONES)("shows a date as its day in the locale, in %s", (zone) => {
    inTimeZone(zone, () => {
      const moment = new Date(2026, 2, 1, 10, 30);
      expect(formatCellEditText(moment, "date", { locale: "de-DE" })).toBe(
        "01.03.2026",
      );
      expect(formatCellEditText(moment, "date", { locale: "en-US" })).toBe(
        "03/01/2026",
      );
      expect(
        formatCellEditText("2026-03-01", "date", { locale: "en-US" }),
      ).toBe("03/01/2026");
    });
  });

  test.each(INSTANTS)(
    "shows a %s as its date and time in the locale",
    (type) => {
      const moment = new Date(2026, 2, 1, 10, 30);
      expect(formatCellEditText(moment, type, { locale: "de-DE" })).toBe(
        "01.03.2026, 10:30",
      );
      expect(formatCellEditText(moment, type, { locale: "en-US" })).toMatch(
        /^03\/01\/2026, 10:30\sAM$/u,
      );
    },
  );

  test("shows a date-time in format.timeZone", () => {
    expect(
      formatCellEditText(new Date("2026-03-01T10:30:00Z"), "dateTime", {
        locale: "de-DE",
        format: { timeZone: "UTC" },
      }),
    ).toBe("01.03.2026, 10:30");
  });

  test("shows a value naming no date on a date column as it is", () => {
    expect(formatCellEditText("soon", "date")).toBe("soon");
  });
});

describe("reading back what the grid writes", () => {
  const values: readonly [ColumnType | undefined, unknown][] = [
    [undefined, "West"],
    ["string", "West"],
    ["number", 1234.5],
    ["decimal", -0.75],
    ["currency", 1234.5],
    ["percent", 0.25],
    ["boolean", false],
    ["date", new Date(2026, 2, 1)],
    ["dateTime", new Date(2026, 2, 1, 10, 30)],
    ["time", new Date(2026, 2, 1, 10, 30)],
  ];

  describe.each(["en-US", "de-DE"])("in %s", (locale) => {
    test.each(values)(
      "a %s value through formatCellEditText",
      (type, value) => {
        expect(
          valueOf(formatCellEditText(value, type, { locale }), type, {
            locale,
          }),
        ).toEqual(value);
      },
    );

    // A time column's cell shows the time alone, which names no day to read.
    test.each(values.filter(([type]) => type !== "time"))(
      "a %s value through formatCellValue",
      (type, value) => {
        const column: ColumnDefinition<unknown, unknown> = {
          field: "value",
          type,
        };
        expect(
          valueOf(formatCellValue(value, column, locale), type, { locale }),
        ).toEqual(value);
      },
    );

    test("a currency with a code through formatCellValue", () => {
      const format = { currency: "EUR" };
      const column: ColumnDefinition<unknown, unknown> = {
        field: "value",
        type: "currency",
        format,
      };
      expect(
        valueOf(formatCellValue(1234.5, column, locale), "currency", {
          locale,
          format,
        }),
      ).toBe(1234.5);
    });
  });
});

describe("cellDate", () => {
  test("reads a yyyy-mm-dd string as the local day", () => {
    expect(cellDate("2024-03-01")).toEqual(new Date(2024, 2, 1));
  });

  test("reads a Date and any other date string as Date does", () => {
    const date = new Date(2024, 2, 1, 9);
    expect(cellDate(date)).toBe(date);
    expect(cellDate("2024-03-01T09:00:00Z")).toEqual(
      new Date("2024-03-01T09:00:00Z"),
    );
  });

  test("reads anything else as no date", () => {
    expect(cellDate("soon")).toBeUndefined();
    expect(cellDate(12)).toBeUndefined();
    expect(cellDate(new Date(Number.NaN))).toBeUndefined();
  });
});

describe("sameCellValue", () => {
  test("treats every blank as the same value", () => {
    expect(sameCellValue(null, "", undefined)).toBe(true);
    expect(sameCellValue(undefined, null, "number")).toBe(true);
  });

  test("compares dates by instant on a date column", () => {
    expect(
      sameCellValue(new Date(2024, 2, 1), new Date(2024, 2, 1), "date"),
    ).toBe(true);
    expect(sameCellValue("2024-03-01", new Date(2024, 2, 1), "date")).toBe(
      true,
    );
    expect(
      sameCellValue(new Date(2024, 2, 1), new Date(2024, 2, 2), "date"),
    ).toBe(false);
  });

  test("compares anything else by Object.is", () => {
    expect(sameCellValue(1, 1, "number")).toBe(true);
    expect(sameCellValue(Number.NaN, Number.NaN, "number")).toBe(true);
    expect(sameCellValue(1, "1", "number")).toBe(false);
    expect(sameCellValue("West", "west", undefined)).toBe(false);
    expect(sameCellValue(null, 0, "number")).toBe(false);
    // A date is not compared by instant off a date column.
    expect(
      sameCellValue(new Date(2024, 2, 1), new Date(2024, 2, 1), undefined),
    ).toBe(false);
  });
});
