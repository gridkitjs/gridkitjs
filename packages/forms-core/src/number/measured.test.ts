import { describe, expect, test } from "vitest";

import { numberFractionDigits } from "./options";
import {
  currencyNames,
  readMeasured,
  roundNumberValue,
  unitNames,
} from "./measured";

const currencyDigits = (code: string) =>
  numberFractionDigits({ style: "currency", currency: code }).maximum;

describe("roundNumberValue", () => {
  test("keeps the value's type", () => {
    expect(roundNumberValue(12.345, 2)).toBe(12.35);
    expect(roundNumberValue("12.345", 2)).toBe("12.35");
    expect(roundNumberValue("1234567890123456789.994", 2)).toBe(
      "1234567890123456789.99",
    );
  });

  test("rounds by the mode, and leaves the value with null digits", () => {
    expect(roundNumberValue(2.345, 2, "halfEven")).toBe(2.34);
    expect(roundNumberValue(2.5, 0, "trunc")).toBe(2);
    expect(roundNumberValue(2.345, null)).toBe(2.345);
  });

  test("a number already within the digits is returned as it is", () => {
    expect(Object.is(roundNumberValue(-0, 2), -0)).toBe(true);
    expect(roundNumberValue(0.1, 2)).toBe(0.1);
  });
});

describe("readMeasured", () => {
  const options = { fractionDigits: currencyDigits, missingCode: "Choose" };

  test("an empty number is null, whatever the code", () => {
    expect(readMeasured(null, "EUR", options)).toEqual({
      kind: "value",
      value: null,
    });
    expect(readMeasured(null, null, options)).toEqual({
      kind: "value",
      value: null,
    });
  });

  test("a number with no code cannot be read", () => {
    expect(readMeasured(5, null, options)).toEqual({
      kind: "unreadable",
      message: "Choose",
    });
  });

  test("rounds the number to the code's digits: EUR 2, JPY 0, KWD 3", () => {
    expect(readMeasured(1234.567, "EUR", options)).toEqual({
      kind: "value",
      value: { number: 1234.57, code: "EUR" },
    });
    expect(readMeasured(1234.5, "JPY", options)).toEqual({
      kind: "value",
      value: { number: 1235, code: "JPY" },
    });
    expect(readMeasured("1.2345", "KWD", options)).toEqual({
      kind: "value",
      value: { number: "1.235", code: "KWD" },
    });
  });

  test("takes the rounding mode", () => {
    expect(
      readMeasured(1234.5, "JPY", { ...options, roundingMode: "halfEven" }),
    ).toEqual({ kind: "value", value: { number: 1234, code: "JPY" } });
  });
});

describe("currencyNames", () => {
  test("reads the sign and the name from Intl", () => {
    const euro = currencyNames("EUR", "en-US");
    expect(euro.symbol).toBe("€");
    expect(euro.name).toBe(
      new Intl.DisplayNames("en-US", { type: "currency" }).of("EUR"),
    );
  });

  test("a code Intl cannot read gives itself", () => {
    expect(currencyNames("not a code", "en-US")).toEqual({
      symbol: "not a code",
      name: "not a code",
    });
  });
});

describe("unitNames", () => {
  test("reads the short sign and the long name from Intl", () => {
    expect(unitNames("kilogram", "en-US")).toEqual({
      short: "kg",
      long: "kilogram",
    });
  });

  test("a unit Intl does not know gives itself", () => {
    expect(unitNames("pallet", "en-US")).toEqual({
      short: "pallet",
      long: "pallet",
    });
  });
});
