import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import type { ColumnNeeds } from "./columnNeeds";
import {
  type ColumnSpec,
  type ColumnWidth,
  fitColumns,
  type FitToWidth,
  type TableFit,
} from "./columnWidths";

/** The page is 500 points wide, and a cell's padding is 5 on each side. */
const PAGE = 500;
const PADDING = 5;

interface Column {
  readonly width: ColumnWidth;
  readonly line?: number;
  readonly word?: number;
  readonly minWidth?: number;
  readonly keepsLines?: boolean;
  readonly repeats?: boolean;
}

const grid = (points: number): ColumnWidth => ({ kind: "grid", points });
const fixed = (points: number): ColumnWidth => ({ kind: "fixed", points });
const share = (part: number): ColumnWidth => ({ kind: "share", share: part });
const AUTO: ColumnWidth = { kind: "auto" };
const FILL: ColumnWidth = { kind: "fill" };

function fit(
  columns: readonly Column[],
  fitToWidth: FitToWidth = "auto",
  fontSize = 10,
): TableFit {
  const specs = columns.map(
    ({ width, minWidth = 0, keepsLines = false, repeats }): ColumnSpec => ({
      width,
      minWidth,
      keepsLines,
      repeats,
    }),
  );
  const needs = columns.map(({ line = 0, word = line }): ColumnNeeds => {
    return { line, word, character: fontSize };
  });
  return fitColumns(
    specs,
    { columns: needs, smallestFont: fontSize },
    { width: PAGE, padding: PADDING, fitToWidth },
  );
}

function widthsOf({ slices }: TableFit): readonly (readonly number[])[] {
  return slices.map(({ columns }) =>
    columns.map(({ width }) => Math.round(width * 100) / 100),
  );
}

function indexesOf({ slices }: TableFit): readonly (readonly number[])[] {
  return slices.map(({ columns }) => columns.map(({ index }) => index));
}

function repeat(count: number, column: Column): readonly Column[] {
  return Array.from({ length: count }, () => column);
}

describe("columns that fit a page", () => {
  test.each<[string, readonly Column[], readonly number[]]>([
    ["grow with the grid's", [grid(100), grid(150)].map(of), [200, 300]],
    ["leave the rest to a fill", [grid(100), FILL].map(of), [100, 400]],
    ["share the rest", [FILL, fixed(100), FILL].map(of), [200, 100, 200]],
    ["keep a given width", [fixed(100), grid(50)].map(of), [100, 400]],
    ["take a part of the page", [share(0.2), grid(50)].map(of), [100, 400]],
    ["end where they end", [fixed(100), share(0.3)].map(of), [100, 150]],
    ["fit their widest line", [{ width: AUTO, line: 90, word: 20 }], [100]],
    [
      "are no narrower than a word",
      [{ width: grid(20), line: 300, word: 60 }, of(fixed(430))],
      [70, 430],
    ],
    [
      "do not make room for a very long word",
      [
        { width: FILL, line: 400 },
        { width: AUTO, line: 384 },
      ].map((column) => ({ ...column, word: 300 })),
      [106, 394],
    ],
    [
      "keep their lines whole when told to",
      [{ width: grid(20), line: 190, word: 10, keepsLines: true }, of(FILL)],
      [200, 300],
    ],
    [
      "are no narrower than the app says",
      [{ width: share(0.1), minWidth: 80 }, of(FILL)],
      [80, 420],
    ],
    ["may fill it by shares", repeat(3, of(share(1 / 3))), thirds()],
    ["may be none", [], []],
  ])("%s", (_, columns, expected) => {
    const result = fit(columns);
    expect(widthsOf(result)).toEqual([expected]);
    expect(result.scale).toBe(1);
  });

  test("stand next to each other", () => {
    const [slice] = fit([of(fixed(100)), of(fixed(150)), of(FILL)]).slices;
    expect(slice?.columns.map(({ x }) => x)).toEqual([0, 100, 250]);
    expect(slice?.width).toBe(PAGE);
  });
});

describe("columns that want more than a page", () => {
  test("give up the same share of what they can", () => {
    const result = fit([
      { width: grid(400), word: 90 },
      { width: grid(300), word: 40 },
      of(fixed(100)),
    ]);
    // Floors of 100, 50 and 100, with 250 for the 300 and 250 above them.
    expect(widthsOf(result)).toEqual([[236.36, 163.64, 100]]);
  });

  test("are scaled down while their text can be read", () => {
    const result = fit(repeat(8, { width: grid(50), word: 90 }));
    expect(result.scale).toBeCloseTo(500 / 800);
    expect(widthsOf(result)).toEqual([repeat(8, of(FILL)).map(() => 100)]);
  });

  test("are split when it could not be", () => {
    const columns = repeat(9, { width: grid(50), word: 90 });
    const result = fit(columns);
    expect(result.scale).toBe(1);
    expect(indexesOf(result)).toEqual([
      [0, 1, 2, 3, 4],
      [0, 5, 6, 7, 8],
    ]);
    // As they would be scaled for text of 12 points, and not for 10.
    expect(fit(columns, "auto", 12).slices).toHaveLength(1);
    expect(fit(repeat(8, columns[0] ?? of(FILL)), false).slices).toHaveLength(
      2,
    );
  });

  test("are scaled further when told to", () => {
    const result = fit(repeat(10, { width: grid(50), word: 90 }), true);
    expect(result.scale).toBeCloseTo(0.5);
    expect(result.slices).toHaveLength(1);
  });

  test("cut words rather than be scaled out of sight", () => {
    const wide = repeat(20, { width: grid(50), word: 90 });
    const result = fit([...wide, { width: FILL, word: 5 }], true);
    expect(result.scale).toBeCloseTo(0.4);
    // The narrow one keeps its width: it has no word to cut.
    const [widths = []] = widthsOf(result);
    expect(widths.at(-1)).toBe(15);
    expect(widths[0]).toBeCloseTo((500 / 0.4 - 15) / 20, 1);
  });

  test("fail when there is no room for a character in each", () => {
    // At 4 points, a character and its padding take 8.
    const column = { width: grid(50), word: 90 };
    expect(() => fit(repeat(62, column), true)).not.toThrow();
    expect(() => fit(repeat(63, column), true)).toThrow(PdfExportError);
    expect(() => fit(repeat(63, column), true)).toThrow(
      /63 columns do not fit/,
    );
  });
});

describe("a table split across pages", () => {
  const wide: Column = { width: grid(100), word: 90 };
  const indexes = (columns: readonly Column[]) =>
    indexesOf(fit(columns, false));

  test("fills each page", () => {
    const result = fit(repeat(7, wide), false);
    expect(indexesOf(result)).toEqual([
      [0, 1, 2, 3, 4],
      [0, 5, 6],
    ]);
    for (const { width } of result.slices) expect(width).toBeCloseTo(PAGE);
  });

  test("marks the columns that an earlier page has", () => {
    const { slices } = fit(repeat(7, wide), false);
    expect(
      slices.map(({ columns }) => columns.map((column) => column.isRepeated)),
    ).toEqual([
      [false, false, false, false, false],
      [true, false, false],
    ]);
  });

  test("starts each page with the columns the app repeats", () => {
    const columns = repeat(8, wide).map((column, index) =>
      index === 2 || index === 5 ? { ...column, repeats: true } : column,
    );
    expect(indexes(columns)).toEqual([
      [2, 5, 0, 1, 3],
      [2, 5, 4, 6, 7],
    ]);
  });

  test("repeats none if the first column is not to be", () => {
    const [first, ...others] = repeat(7, wide);
    expect(indexes([{ ...wide, ...first, repeats: false }, ...others])).toEqual(
      [
        [0, 1, 2, 3, 4],
        [5, 6],
      ],
    );
  });

  test("repeats one column if several take over half a page", () => {
    const columns = repeat(6, wide).map((column, index) => ({
      ...column,
      repeats: index < 3,
    }));
    expect(indexes(columns)).toEqual([
      [0, 1, 2, 3, 4],
      [0, 5],
    ]);
  });

  test("leaves the repeated column out where there is no room for it", () => {
    const columns = [
      of(fixed(300)),
      of(fixed(400)),
      of(fixed(90)),
      of(fixed(150)),
    ];
    expect(indexes(columns)).toEqual([[0], [1, 2], [0, 3]]);
  });

  test("has every column once, however wide each is", () => {
    for (let count = 6; count <= 60; count += 1) {
      const columns = Array.from({ length: count }, (_, index): Column => {
        const width = 40 + ((index * 37 + count * 11) % 500);
        return {
          width: index % 3 === 0 ? fixed(width) : grid(width),
          word: 50,
        };
      });
      const { slices } = fit(columns, false);
      const own = slices.flatMap((slice) =>
        slice.columns.filter((column) => !column.isRepeated),
      );
      expect(own.map(({ index }) => index)).toEqual(columns.map((_, i) => i));
      for (const { columns: onPage, width } of slices) {
        expect(width).toBeLessThanOrEqual(PAGE + 1e-6);
        const grows = onPage.some(({ index }) => index % 3 !== 0);
        if (grows) expect(width).toBeCloseTo(PAGE);
      }
    }
  });
});

function of(width: ColumnWidth): Column {
  return { width };
}

function thirds(): readonly number[] {
  return [166.67, 166.67, 166.67];
}
