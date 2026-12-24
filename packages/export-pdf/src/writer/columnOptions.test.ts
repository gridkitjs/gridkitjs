import type { ColumnType, ExportColumn } from "@gridkitjs/core";
import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import {
  checkColumnIds,
  columnSpec,
  type PdfColumnOptions,
  readColumns,
} from "./columnOptions";

const columnOf = (type: ColumnType): ExportColumn => ({
  id: "a",
  header: "A",
  type,
  alignment: "left",
  width: 100,
});

const specOf = (options: PdfColumnOptions, type: ColumnType = "string") =>
  columnSpec(columnOf(type), readColumns({ a: options }).get("a"));

describe("a column's width", () => {
  test("is the grid's, in points, without options", () => {
    expect(columnSpec(columnOf("string"), undefined)).toEqual({
      width: { kind: "grid", points: 75 },
      minWidth: 0,
      keepsLines: false,
      repeats: undefined,
    });
  });

  test.each([
    [80, { kind: "fixed", points: 80 }],
    ["1in", { kind: "fixed", points: 72 }],
    ["20%", { kind: "share", share: 0.2 }],
    ["100%", { kind: "share", share: 1 }],
    ["auto", { kind: "auto" }],
    ["fill", { kind: "fill" }],
  ] as const)("of %s is %o", (width, read) => {
    expect(specOf({ width }).width).toEqual(read);
  });

  test("is enough for a line of a number or a date, unless it wraps", () => {
    expect(specOf({}, "string").keepsLines).toBe(false);
    expect(specOf({}, "currency").keepsLines).toBe(true);
    expect(specOf({}, "date").keepsLines).toBe(true);
    expect(specOf({ wrap: true }, "number").keepsLines).toBe(false);
    expect(specOf({ wrap: false }, "string").keepsLines).toBe(true);
  });

  test("goes with the least of it and whether it repeats", () => {
    expect(specOf({ minWidth: "1in", repeat: false })).toMatchObject({
      minWidth: 72,
      repeats: false,
    });
  });
});

describe("a column option that cannot be used", () => {
  const refusals: [problem: string, options: object, message: string][] = [
    ["no width", { width: 0 }, "width is 0, which is not a width."],
    ["an unknown width", { width: "wide" }, 'width is "wide", which is not'],
    ["a share of nothing", { width: "0%" }, 'width is "0%", which is not'],
    ["more than a page", { width: "120%" }, 'width is "120%", which is not'],
    ["a negative least", { minWidth: -1 }, "minWidth is -1, which is not"],
    ["no lines", { maxLines: 0 }, "maxLines is 0, and has to be a whole"],
    ["half a line", { maxLines: 1.5 }, "maxLines is 1.5, and has to be"],
    [
      "a style",
      { style: { color: "red" } },
      'style.color is "red", which is not a color',
    ],
  ];

  test.each(refusals)("%s is refused by name", (_, options, message) => {
    const read = () => readColumns({ amount: options });

    expect(read).toThrow(PdfExportError);
    expect(read).toThrow(`pdfWriter: columns["amount"].${message}`);
  });
});

describe("the ids of the columns", () => {
  const settings = readColumns({ amonut: {} });

  test("have to be the grid's", () => {
    expect(() => {
      checkColumnIds(settings, ["id", "amount"]);
    }).toThrow(
      'pdfWriter: columns has "amonut", which the grid has no column for. Its columns are "id", "amount".',
    );
    expect(() => {
      checkColumnIds(settings, ["id", "amonut"]);
    }).not.toThrow();
  });

  test("are not checked when it cannot be told", () => {
    expect(() => {
      checkColumnIds(settings, undefined);
    }).not.toThrow();
  });
});
