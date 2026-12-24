import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import { type PdfPageOptions, readPageOptions } from "./pageOptions";

const sizeOf = (options?: PdfPageOptions, columnCount = 1) => {
  const { width, height } = readPageOptions(options).pageFor(columnCount);
  return [width, height];
};

const marginOf = (margin: PdfPageOptions["margin"]) =>
  readPageOptions({ margin }).pageFor(1).margin;

describe("the page", () => {
  test("is A4 with margins of half an inch", () => {
    const { pageFor, fitToWidth } = readPageOptions();

    expect(pageFor(1)).toEqual({
      width: 595.28,
      height: 841.89,
      margin: { top: 36, right: 36, bottom: 36, left: 36 },
    });
    expect(fitToWidth).toBe("auto");
  });

  test("is turned on its side for more than six columns", () => {
    expect(sizeOf({}, 6)).toEqual([595.28, 841.89]);
    expect(sizeOf({}, 7)).toEqual([841.89, 595.28]);
    expect(sizeOf({ orientation: "portrait" }, 7)).toEqual([595.28, 841.89]);
    expect(sizeOf({ orientation: "landscape" })).toEqual([841.89, 595.28]);
  });

  test("of a size of its own stays as given unless it is turned", () => {
    const size = { width: 300, height: "10cm" } as const;

    expect(sizeOf({ size }, 20)).toEqual([300, 720 / 2.54]);
    expect(sizeOf({ size, orientation: "portrait" })).toEqual([
      720 / 2.54,
      300,
    ]);
  });
});

describe("lengths", () => {
  test.each([
    [12, 12],
    [0, 0],
    ["36pt", 36],
    ["0.5in", 36],
    ["2.54cm", 72],
    ["25.4mm", 72],
  ] as const)("%s is %d points", (length, points) => {
    expect(marginOf(length).top).toBeCloseTo(points);
  });

  test("of the margins left out are the default", () => {
    expect(marginOf({ top: 0, left: "1in" })).toEqual({
      top: 0,
      right: 36,
      bottom: 36,
      left: 72,
    });
  });
});

describe("an option that cannot be used", () => {
  const refusals: [
    problem: string,
    options: PdfPageOptions,
    message: string,
  ][] = [
    ["a negative margin", { margin: -1 }, "page.margin is -1,"],
    [
      "a side's margin",
      { margin: { left: "-2mm" } },
      'page.margin.left is "-2mm",',
    ],
    ["no number", { margin: NaN }, "page.margin is NaN,"],
    [
      "an unknown unit",
      { margin: "2em" as unknown as number },
      'page.margin is "2em",',
    ],
    [
      "an unknown size",
      { size: "B5" as "A5" },
      'page.size is "B5", which is not a size it knows. Use "A3", "A4", "A5", "Letter", "Legal"',
    ],
    [
      "an unknown orientation",
      { orientation: "upright" as "portrait" },
      'page.orientation is "upright", and has to be "portrait" or "landscape".',
    ],
    [
      "an unknown way to fit",
      { fitToWidth: "yes" as "auto" },
      'page.fitToWidth is "yes", and has to be true or false or "auto".',
    ],
    [
      "an endless page",
      { size: { width: 100, height: 20000 } },
      "page.size.height is 20000pt, and a PDF page is at most 14400pt long.",
    ],
    [
      "margins as wide as the page",
      { margin: 300, orientation: "portrait" },
      "page.margin leaves no room on the page: 300pt + 300pt of 595pt.",
    ],
    [
      "margins as high as the page",
      { size: { width: 500, height: 72 } },
      "page.margin leaves no room on the page: 36pt + 36pt of 72pt.",
    ],
  ];

  test.each(refusals)("%s is refused at once", (_, options, message) => {
    expect(() => readPageOptions(options)).toThrow(PdfExportError);
    expect(() => readPageOptions(options)).toThrow(`pdfWriter: ${message}`);
  });

  test("margins too wide for one way up wait for the table", () => {
    const { pageFor } = readPageOptions({ margin: { left: 300, right: 300 } });

    expect(pageFor(7).width).toBe(841.89);
    expect(() => pageFor(6)).toThrow("300pt + 300pt of 595pt");
  });
});
