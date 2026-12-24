import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import {
  type PdfColor,
  readChoice,
  readColor,
  readDate,
  readPositive,
} from "./optionValues";

describe("a color", () => {
  test("has three or six digits, in either case", () => {
    expect(readColor("#ffffff", "")).toEqual([1, 1, 1]);
    expect(readColor("#F00", "")).toEqual([1, 0, 0]);
    expect(readColor("#336699", "")).toEqual([0.2, 0.4, 0.6]);
    expect(readColor("#369", "")).toEqual([0.2, 0.4, 0.6]);
  });

  test.each(["red", "#12", "#1234", "#12345678", "#ggg", "ffffff", " #fff"])(
    "%s is refused",
    (color) => {
      const read = () => readColor(color as PdfColor, "styles.stripe");

      expect(read).toThrow(PdfExportError);
      expect(read).toThrow(
        `pdfWriter: styles.stripe is "${color}", which is not a color it knows.`,
      );
    },
  );
});

test("a number has to be above 0 and have an end", () => {
  expect(readPositive(0.5, "")).toBe(0.5);
  for (const number of [0, -1, NaN, Infinity]) {
    expect(() => readPositive(number, "styles.lineHeight")).toThrow(
      `styles.lineHeight is ${String(number)}, and has to be a number above 0.`,
    );
  }
});

test("a date has to be one", () => {
  expect(() => readDate(new Date("soon"), "timestamp")).toThrow(
    "timestamp is Invalid Date, which is not a date.",
  );
});

test("a choice has to be one of those there are", () => {
  const read = readChoice("rows", "all");

  expect(read("all", "")).toBe("all");
  expect(() => read("columns" as "all", "styles.borders")).toThrow(
    'styles.borders is "columns", and has to be "rows" or "all".',
  );
});
