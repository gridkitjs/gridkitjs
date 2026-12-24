import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import { type PdfStyles, readStyles } from "./styles";

describe("the space around a cell's text", () => {
  test.each([
    [undefined, { x: 5, y: 3 }],
    ["1in", { x: 72, y: 72 }],
    [0, { x: 0, y: 0 }],
    [{ y: 8 }, { x: 5, y: 8 }],
  ] as const)("%o is %o", (cellPadding, padding) => {
    expect(readStyles({ cellPadding }).padding).toEqual(padding);
  });
});

describe("a style that cannot be used", () => {
  const refusals: [problem: string, styles: PdfStyles, message: string][] = [
    [
      "a color by name",
      { header: { background: "gray" as "#ccc" } },
      'styles.header.background is "gray", which is not a color',
    ],
    [
      "text without a size",
      { title: { fontSize: 0 } },
      "styles.title.fontSize is 0, and has to be a number above 0.",
    ],
    [
      "an unknown alignment",
      { total: { align: "end" as "right" } },
      'styles.total.align is "end", and has to be "left" or "center" or "right".',
    ],
    [
      "a misspelt field",
      { cell: { colour: "#000" } as object },
      "styles.cell.colour is not something a style has. It has color, background,",
    ],
    ["a stripe", { stripe: "#12" }, 'styles.stripe is "#12",'],
    [
      "unknown borders",
      { borders: "columns" as "all" },
      'styles.borders is "columns",',
    ],
    ["a border color", { borderColor: "#x" }, 'styles.borderColor is "#x",'],
    [
      "negative padding",
      { cellPadding: { x: -1 } },
      "styles.cellPadding.x is -1, which is not a length.",
    ],
    ["lines on each other", { lineHeight: 0 }, "styles.lineHeight is 0,"],
  ];

  test.each(refusals)("%s is refused by name", (_, styles, message) => {
    expect(() => readStyles(styles)).toThrow(PdfExportError);
    expect(() => readStyles(styles)).toThrow(`pdfWriter: ${message}`);
  });
});
