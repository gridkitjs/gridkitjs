import { describe, expect, test, vi } from "vitest";

import { inTimeZone } from "../testing/inTimeZone";
import type { ColumnDefinition, ColumnType } from "../types";
import {
  formatAggregateValue,
  formatCellValue,
  formatGroupValue,
} from "./format";

interface SampleRow {
  Name: string;
  Amount: number;
}

/** 15 March 2024, 13:05:09 local time — local, so every assertion holds in any time zone. */
const march15 = new Date(2024, 2, 15, 13, 5, 9);

function column(
  type: ColumnType | undefined,
  extra: Partial<ColumnDefinition<SampleRow>> = {},
): ColumnDefinition<SampleRow> {
  return type === undefined
    ? { field: "Amount", ...extra }
    : { field: "Amount", type, ...extra };
}

describe("formatCellValue", () => {
  test.each<ColumnType | undefined>([
    undefined,
    "string",
    "number",
    "currency",
    "date",
    "boolean",
  ])("renders null and undefined as empty text under type %s", (type) => {
    expect(formatCellValue(null, column(type))).toBe("");
    expect(formatCellValue(undefined, column(type))).toBe("");
  });

  test("passes a string through untouched", () => {
    expect(formatCellValue("West", column("string"))).toBe("West");
    expect(formatCellValue("12.5", column("number"))).toBe("12.5");
  });

  test("prints a number under a non-numeric type as-is", () => {
    expect(formatCellValue(1234.5678, column(undefined))).toBe("1234.5678");
    expect(formatCellValue(1001, column("string"))).toBe("1001");
  });

  test.each<ColumnType>(["number", "decimal", "currency", "percent"])(
    "prints a number under %s as-is with neither format nor locale",
    (type) => {
      expect(formatCellValue(1234.5678, column(type))).toBe("1234.5678");
      expect(formatCellValue(0.25, column(type))).toBe("0.25");
      expect(formatCellValue(10n, column(type))).toBe("10");
    },
  );

  test("turns on Intl formatting for a format alone, with no locale", () => {
    const format = { currency: "USD" };

    expect(formatCellValue(1234.5, column("currency", { format }))).toBe(
      new Intl.NumberFormat(undefined, { style: "currency", ...format }).format(
        1234.5,
      ),
    );
  });

  test("formats number and decimal through Intl.NumberFormat", () => {
    expect(formatCellValue(1234.5, column("number"), "en-US")).toBe("1,234.5");
    expect(formatCellValue(1234.5, column("decimal"), "en-US")).toBe("1,234.5");
    expect(formatCellValue(10n, column("number"), "en-US")).toBe("10");
  });

  test("honours the column's number format", () => {
    expect(
      formatCellValue(
        1234.5,
        column("number", { format: { maximumFractionDigits: 0 } }),
        "en-US",
      ),
    ).toBe("1,235");
  });

  test("formats for a fixed locale", () => {
    expect(formatCellValue(1234.5, column("number"), "de-DE")).toBe("1.234,5");
    expect(formatCellValue(1234.5, column("number"), ["de-DE", "en-US"])).toBe(
      "1.234,5",
    );
  });

  test("shows a currency symbol once format.currency names one", () => {
    expect(
      formatCellValue(
        1234.5,
        column("currency", { format: { currency: "USD" } }),
        "en-US",
      ),
    ).toBe("$1,234.50");
    expect(
      formatCellValue(
        1234.5,
        column("currency", {
          format: { currency: "EUR", maximumFractionDigits: 0 },
        }),
        "en-US",
      ),
    ).toBe("€1,235");
  });

  test("falls back to two fraction digits for a currency with no format.currency", () => {
    expect(formatCellValue(1234.5, column("currency"), "en-US")).toBe(
      "1,234.50",
    );
    expect(formatCellValue(3, column("currency"), "en-US")).toBe("3.00");
  });

  test("reads a percent as a fraction, as Intl does", () => {
    expect(formatCellValue(0.25, column("percent"), "en-US")).toBe("25%");
    expect(
      formatCellValue(
        0.125,
        column("percent", { format: { maximumFractionDigits: 1 } }),
        "en-US",
      ),
    ).toBe("12.5%");
  });

  test("prints only the date of a Date under date", () => {
    expect(formatCellValue(march15, column("date"), "en-US")).toBe("3/15/2024");
    expect(formatCellValue(march15, column("date"), "en-GB")).toBe(
      "15/03/2024",
    );
  });

  test("prints only the time of a Date under time", () => {
    expect(formatCellValue(march15, column("time"), "en-GB")).toBe("13:05:09");
  });

  test("prints date and time of a Date under dateTime, or with no type", () => {
    expect(formatCellValue(march15, column("dateTime"), "en-GB")).toBe(
      "15/03/2024, 13:05:09",
    );
    expect(formatCellValue(march15, column(undefined), "en-GB")).toBe(
      "15/03/2024, 13:05:09",
    );
  });

  test.each<ColumnType | undefined>([undefined, "dateTime", "date", "time"])(
    "prints a Date under %s through toLocaleString with neither format nor locale",
    (type) => {
      expect(formatCellValue(march15, column(type))).toBe(
        march15.toLocaleString(),
      );
    },
  );

  test("matches toLocaleDateString and toLocaleTimeString in the runtime's locale once a locale is given", () => {
    const runtime = new Intl.DateTimeFormat().resolvedOptions().locale;

    expect(formatCellValue(march15, column("date"), runtime)).toBe(
      march15.toLocaleDateString(runtime),
    );
    expect(formatCellValue(march15, column("time"), runtime)).toBe(
      march15.toLocaleTimeString(runtime),
    );
  });

  test("lets a date format replace the type's fields", () => {
    expect(
      formatCellValue(
        march15,
        column("date", { format: { dateStyle: "long" } }),
        "en-US",
      ),
    ).toBe("March 15, 2024");
  });

  test("prints an invalid Date rather than throwing", () => {
    expect(formatCellValue(new Date(Number.NaN), column("date"))).toBe(
      "Invalid Date",
    );
    expect(formatCellValue(new Date(Number.NaN), column("date"), "en-GB")).toBe(
      "Invalid Date",
    );
  });

  test.each(["Europe/Skopje", "America/Los_Angeles", "UTC"])(
    "prints an ISO day under date as that day in %s",
    (zone) => {
      inTimeZone(zone, () => {
        // A formatter keeps the zone it was built in, and formatters are
        // cached by `format` object, so each zone gets a format of its own.
        const day = column("date", {
          format: { year: "numeric", month: "numeric", day: "numeric" },
        });
        expect(formatCellValue("2026-03-01", day, "en-US")).toBe("3/1/2026");
        expect(formatCellValue("2026-03-01", day, "de-DE")).toBe("1.3.2026");
      });
    },
  );

  test("prints an ISO moment under dateTime and time as the Date it names", () => {
    const moment = "2026-03-01T09:30:00Z";
    for (const type of ["dateTime", "time"] as const) {
      expect(formatCellValue(moment, column(type), "en-GB")).toBe(
        formatCellValue(new Date(moment), column(type), "en-GB"),
      );
    }
    expect(
      formatCellValue(
        moment,
        column("dateTime", { format: { timeZone: "UTC", timeStyle: "short" } }),
      ),
    ).toBe(
      new Intl.DateTimeFormat(undefined, {
        timeZone: "UTC",
        timeStyle: "short",
      }).format(new Date(moment)),
    );
  });

  test("formats an ISO date string for a format alone, with no locale", () => {
    expect(
      formatCellValue(
        "2026-03-01",
        column("date", { format: { dateStyle: "long" } }),
      ),
    ).toBe(
      new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(
        new Date(2026, 2, 1),
      ),
    );
  });

  test("prints an ISO date string as it is with neither format nor locale", () => {
    expect(formatCellValue("2026-03-01", column("date"))).toBe("2026-03-01");
    expect(formatCellValue("2026-03-01T09:30:00Z", column("dateTime"))).toBe(
      "2026-03-01T09:30:00Z",
    );
  });

  test("prints a string as it is under a date type when it is no ISO date", () => {
    for (const text of ["soon", "March 1", "2026-02-30", "09:30"]) {
      expect(formatCellValue(text, column("date"), "en-US")).toBe(text);
    }
  });

  test("prints an ISO date string as it is outside a date type", () => {
    expect(formatCellValue("2026-03-01", column("string"), "en-US")).toBe(
      "2026-03-01",
    );
    expect(formatCellValue("2026-03-01", column(undefined), "en-US")).toBe(
      "2026-03-01",
    );
  });

  test("lets valueFormatter claim an ISO date string", () => {
    expect(
      formatCellValue(
        "2026-03-01",
        column("date", {
          valueFormatter: (value) => (typeof value === "string" ? value : ""),
        }),
        "de-DE",
      ),
    ).toBe("2026-03-01");
  });

  test("prints a boolean as true or false", () => {
    expect(formatCellValue(true, column("boolean"))).toBe("true");
    expect(formatCellValue(false, column(undefined))).toBe("false");
  });

  test("prints a boolean in the messages' words when given", () => {
    const messages = { booleanTrue: "ja", booleanFalse: "nein" };
    expect(
      formatCellValue(true, column("boolean"), undefined, undefined, messages),
    ).toBe("ja");
    expect(
      formatCellValue(false, column(undefined), "de-DE", undefined, messages),
    ).toBe("nein");
  });

  test("lets valueFormatter claim a boolean over the messages", () => {
    const yesNo: ColumnDefinition<unknown, unknown> = {
      field: "flag",
      valueFormatter: (value) => (value === true ? "yes" : "no"),
    };
    expect(
      formatCellValue(true, yesNo, undefined, undefined, {
        booleanTrue: "ja",
        booleanFalse: "nein",
      }),
    ).toBe("yes");
  });

  test("writes a plain object or array as JSON", () => {
    expect(formatCellValue({ tag: "x" }, column(undefined))).toBe(
      '{"tag":"x"}',
    );
    expect(formatCellValue([1, 2], column(undefined))).toBe("[1,2]");
  });

  test("names a function rather than printing its source", () => {
    expect(formatCellValue(() => 1, column(undefined))).toBe("(function)");
  });

  test("gives valueFormatter precedence over format and type", () => {
    const formatted = column("currency", {
      format: { currency: "USD" },
      valueFormatter: (value, row) =>
        `${String(value)} for ${row?.Name ?? "nobody"}`,
    });

    expect(
      formatCellValue(5, formatted, "en-US", { Name: "Ada", Amount: 5 }),
    ).toBe("5 for Ada");
    expect(formatCellValue(null, formatted)).toBe("null for nobody");
  });

  describe("with options", () => {
    const levels = column("number", {
      format: { minimumFractionDigits: 2 },
      options: [
        { value: 1, label: "Low" },
        { value: 2, label: "High" },
      ],
    });

    test("prints the label of the option holding the value", () => {
      expect(formatCellValue(2, levels, "en-US")).toBe("High");
      expect(formatCellValue(1, levels)).toBe("Low");
    });

    test("prints a value no option holds as it would without them", () => {
      expect(formatCellValue(3, levels, "en-US")).toBe("3.00");
      expect(formatCellValue("2", levels)).toBe("2");
      expect(formatCellValue(null, levels)).toBe("");
    });

    test("prints a boolean option's label over the messages", () => {
      const answered = column("boolean", {
        options: [
          { value: true, label: "Answered" },
          { value: false, label: "Waiting" },
        ],
      });

      expect(
        formatCellValue(false, answered, undefined, undefined, {
          booleanTrue: "ja",
          booleanFalse: "nein",
        }),
      ).toBe("Waiting");
    });

    test("lets valueFormatter claim a value an option holds", () => {
      const formatted = column("number", {
        options: [{ value: 1, label: "Low" }],
        valueFormatter: (value) => `level ${String(value)}`,
      });

      expect(formatCellValue(1, formatted)).toBe("level 1");
    });
  });

  test("reuses one formatter per type, locale and format", () => {
    const format = { maximumFractionDigits: 1 };
    const first = formatCellValue(1.25, column("number", { format }), "en-US");
    const second = formatCellValue(2.75, column("number", { format }), "de-DE");

    expect([first, second]).toEqual(["1.3", "2,8"]);
    expect(formatCellValue(1.25, column("number", { format }), "en-US")).toBe(
      "1.3",
    );
  });
});

describe("formatAggregateValue", () => {
  const currency = column("currency", { format: { currency: "USD" } });

  test("reads a number through toLocaleString with neither format nor locale", () => {
    const plainCurrency = column("currency");

    expect(
      formatAggregateValue(
        1234.5,
        { columnId: "Amount", fn: "sum" },
        plainCurrency,
      ),
    ).toBe((1234.5).toLocaleString());
    expect(
      formatAggregateValue(1234, { columnId: "Amount", fn: "count" }, currency),
    ).toBe((1234).toLocaleString());
    expect(
      formatAggregateValue(
        1234.5,
        { columnId: "Amount", fn: "avg" },
        column(undefined),
      ),
    ).toBe((1234.5).toLocaleString());
  });

  test("prints a bigint or a Date result as before with neither format nor locale", () => {
    expect(
      formatAggregateValue(
        12n,
        { columnId: "Amount", fn: "max" },
        column("number"),
      ),
    ).toBe("12");
    expect(
      formatAggregateValue(
        march15,
        { columnId: "Amount", fn: "max" },
        column("date"),
      ),
    ).toBe(march15.toLocaleString());
  });

  test("formats a sum like one of the column's own values", () => {
    expect(
      formatAggregateValue(
        1234.5,
        { columnId: "Amount", fn: "sum" },
        currency,
        "en-US",
      ),
    ).toBe("$1,234.50");
  });

  test("formats a count as a plain number whatever the column's type", () => {
    expect(
      formatAggregateValue(
        1234,
        { columnId: "Amount", fn: "count" },
        currency,
        "en-US",
      ),
    ).toBe("1,234");
    expect(
      formatAggregateValue(
        3,
        { columnId: "Amount", fn: "countDistinct" },
        column("date"),
        "en-US",
      ),
    ).toBe("3");
  });

  test("formats a number reduced from an untyped column as a number", () => {
    expect(
      formatAggregateValue(
        1234.5,
        { columnId: "Amount", fn: "sum" },
        column(undefined),
        "en-US",
      ),
    ).toBe("1,234.5");
  });

  test("lets the column's valueFormatter claim a non-count result", () => {
    const formatted = column(undefined, {
      valueFormatter: (value) => `~${String(value)}`,
    });

    expect(
      formatAggregateValue(7, { columnId: "Amount", fn: "max" }, formatted),
    ).toBe("~7");
    expect(
      formatAggregateValue(7, { columnId: "Amount", fn: "count" }, formatted),
    ).toBe("7");
  });

  test("formats a Date result by the column's type", () => {
    expect(
      formatAggregateValue(
        march15,
        { columnId: "Amount", fn: "max" },
        column("date"),
        "en-GB",
      ),
    ).toBe("15/03/2024");
  });

  test("reads a min or max as an option's label, and a sum or average as a number", () => {
    const levels = column("number", {
      options: [
        { value: 1, label: "Low" },
        { value: 3, label: "High" },
      ],
    });

    expect(
      formatAggregateValue(3, { columnId: "Amount", fn: "max" }, levels),
    ).toBe("High");
    expect(
      formatAggregateValue(3, { columnId: "Amount", fn: "sum" }, levels),
    ).toBe("3");
    expect(
      formatAggregateValue(1, { columnId: "Amount", fn: "avg" }, levels),
    ).toBe("1");
  });

  test("reads a boolean min or max in the messages given, as its cells do", () => {
    const active = column("boolean");
    const messages = { booleanTrue: "Yes", booleanFalse: "No" };

    expect(
      formatAggregateValue(
        true,
        { columnId: "Amount", fn: "max" },
        active,
        "en-US",
        messages,
      ),
    ).toBe("Yes");
    expect(
      formatAggregateValue(
        false,
        { columnId: "Amount", fn: "min" },
        active,
        undefined,
        messages,
      ),
    ).toBe("No");
    expect(
      formatAggregateValue(true, { columnId: "Amount", fn: "max" }, active),
    ).toBe("true");
  });

  test("formats by value alone for a column the grid does not have", () => {
    expect(
      formatAggregateValue(
        1234,
        { columnId: "Missing", fn: "sum" },
        undefined,
        "en-US",
      ),
    ).toBe("1,234");
  });
});

describe("formatGroupValue", () => {
  const messages = {
    booleanTrue: "Yes",
    booleanFalse: "No",
    blankGroupValue: "(none)",
  };

  test.each([null, undefined])(
    "names a group of %s values blankGroupValue",
    (value) => {
      expect(
        formatGroupValue(value, column("string"), undefined, messages),
      ).toBe("(none)");
    },
  );

  test("reads an empty string as the cells do, not as blank", () => {
    expect(formatGroupValue("", column("string"), undefined, messages)).toBe(
      "",
    );
  });

  test("formats a value as the grouped column's cells do", () => {
    expect(
      formatGroupValue(
        1234.5,
        column("currency", { format: { currency: "EUR" } }),
        "de-DE",
        messages,
      ),
    ).toBe(
      formatCellValue(
        1234.5,
        column("currency", { format: { currency: "EUR" } }),
        "de-DE",
      ),
    );
    expect(formatGroupValue(true, column("boolean"), undefined, messages)).toBe(
      "Yes",
    );
    expect(
      formatGroupValue("2026-03-01", column("date"), "de-DE", messages),
    ).toBe("1.3.2026");
  });

  test("names a group by its option's label, and a blank group blankGroupValue", () => {
    const status = column("string", {
      options: [
        { value: "open", label: "Open" },
        { value: "paid", label: "Paid" },
      ],
    });

    expect(formatGroupValue("paid", status, undefined, messages)).toBe("Paid");
    expect(formatGroupValue(null, status, undefined, messages)).toBe("(none)");
  });

  test("hands the column's valueFormatter no row", () => {
    const valueFormatter = vi.fn((value: unknown) => `#${String(value)}`);

    expect(
      formatGroupValue(
        7,
        column("number", { valueFormatter }),
        undefined,
        messages,
      ),
    ).toBe("#7");
    expect(valueFormatter).toHaveBeenCalledWith(7, undefined);
  });
});
