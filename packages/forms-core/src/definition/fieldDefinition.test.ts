import { describe, expect, test } from "vitest";

import { formatNumber } from "../number/formatNumber";
import {
  fieldNumberOptions,
  type FieldFormat,
  type FieldType,
} from "./fieldDefinition";

describe("fieldNumberOptions", () => {
  test("a currency without a code has two fixed fraction digits", () => {
    expect(fieldNumberOptions("currency", undefined)).toEqual({
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  });

  test("a currency with a code is that currency", () => {
    expect(fieldNumberOptions("currency", { currency: "EUR" })).toEqual({
      style: "currency",
      currency: "EUR",
    });
  });

  test("a percent is a percent", () => {
    expect(fieldNumberOptions("percent", undefined)).toEqual({
      style: "percent",
    });
  });

  test("the format is laid over the type's own options", () => {
    expect(
      fieldNumberOptions("currency", {
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    ).toEqual({ style: "currency", currency: "USD", maximumFractionDigits: 0 });
    expect(
      fieldNumberOptions("currency", { minimumFractionDigits: 0 }),
    ).toEqual({ minimumFractionDigits: 0, maximumFractionDigits: 2 });
  });

  test.each<FieldType | undefined>([
    "number",
    "decimal",
    "string",
    "date",
    undefined,
  ])("%s takes the format as given", (type) => {
    expect(fieldNumberOptions(type, undefined)).toEqual({});
    expect(
      fieldNumberOptions(type, {
        maximumFractionDigits: 1,
        notation: "compact",
      }),
    ).toEqual({ maximumFractionDigits: 1, notation: "compact" });
  });

  test("useGrouping is off only when false", () => {
    expect(fieldNumberOptions("number", { useGrouping: false })).toEqual({
      useGrouping: false,
    });
    expect(fieldNumberOptions("number", { useGrouping: "min2" })).toEqual({
      useGrouping: true,
    });
    expect(fieldNumberOptions("number", { useGrouping: "false" })).toEqual({
      useGrouping: true,
    });
  });

  describe("gives a field the digits and style a grid cell shows", () => {
    const cases: readonly [FieldType, FieldFormat | undefined, number][] = [
      ["number", undefined, 1234.5],
      ["number", { maximumFractionDigits: 1 }, 1234.56],
      ["decimal", { minimumFractionDigits: 2 }, 1234.5],
      ["currency", undefined, 1234.5],
      ["currency", { currency: "EUR" }, 1234.5],
      ["currency", { currency: "JPY" }, 1234],
      ["currency", { currency: "USD", maximumFractionDigits: 0 }, 1234],
      ["percent", undefined, 0.25],
      ["percent", { maximumFractionDigits: 1 }, 0.125],
    ];

    describe.each(["en-US", "de-DE"])("in %s", (locale) => {
      test.each(cases)("%s %j", (type, format, value) => {
        const options = fieldNumberOptions(type, format);

        expect(formatNumber(value, { ...options, locale }, "full")).toBe(
          new Intl.NumberFormat(locale, options).format(value),
        );
      });
    });
  });
});
