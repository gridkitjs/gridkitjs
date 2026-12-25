import { describe, expect, test } from "vitest";

import type { TableFit } from "./columnWidths";
import {
  type CellBox,
  createRowLayout,
  type LineRange,
  type PlacedCell,
} from "./rowLayout";
import type { TableCell, TableRow } from "./tableRows";
import { PLAIN } from "./testing";
import { type CellStyle, placeLines, type TextMeasurer } from "./text";

const PADDING = { x: 5, y: 3 };
const RULES = { padding: PADDING, maxLines: [] };

/** Pages across, each a list of `[index, width]`, repeats after the first. */
function fitOf(...slices: readonly (readonly [number, number][])[]): TableFit {
  const seen = new Set<number>();
  return {
    scale: 1,
    slices: slices.map((columns) => {
      let x = 0;
      const placed = columns.map(([index, width]) => {
        const column = { index, x, width, isRepeated: seen.has(index) };
        seen.add(index);
        x += width;
        return column;
      });
      return { columns: placed, width: x };
    }),
  };
}

function cell(text: string, style: Partial<CellStyle> = {}): TableCell {
  return { text, style: { ...PLAIN, ...style } };
}

function data(...cells: readonly TableCell[]): TableRow {
  return { kind: "data", cells };
}

function group(level: number, label: string, ...cells: readonly string[]) {
  return {
    kind: "group",
    cells: cells.map((text) => cell(text)),
    label: {
      level,
      cells: cells.map((text) =>
        cell(text === "" ? label : `${label}  ${text}`),
      ),
    },
  } as const satisfies TableRow;
}

const textsOf = (cells: readonly PlacedCell[]) =>
  cells.map(({ lines }) => lines.map(({ text }) => text));

describe("a row's height", () => {
  // Room for 5 and 10 characters.
  const layout = createRowLayout(
    fitOf([
      [0, 60],
      [1, 110],
    ]),
    RULES,
  );

  test("is that of its highest cell", () => {
    const heightOf = (...texts: readonly string[]) =>
      layout.heightOf(data(...texts.map((text) => cell(text))));

    expect(heightOf("one", "two")).toBe(16);
    expect(heightOf("one", "one two three")).toBe(26);
    expect(heightOf("abcdefghijklm", "one\ntwo")).toBe(36);
  });

  test("goes by each cell's own line height", () => {
    const row = data(cell("a b c"), cell("d", { fontSize: 20, lineHeight: 2 }));
    expect(layout.heightOf(row)).toBe(46);
  });

  test("is that of an empty line without any text", () => {
    expect(layout.heightOf(data(cell(""), cell("")))).toBe(16);
  });

  test("is the same on every page across", () => {
    const split = createRowLayout(fitOf([[0, 60]], [[0, 110]]), RULES);
    const row = data(cell("one two"));
    const height = split.heightOf(row);
    expect(height).toBe(26);
    const placed = (slice: number) =>
      textsOf(split.place(row, { slice, top: 0, height }));
    expect(placed(0)).toEqual([["one", "two"]]);
    expect(placed(1)).toEqual([["one two"]]);
  });
});

describe("a cell's lines", () => {
  const layout = createRowLayout(
    fitOf([
      [0, 60],
      [1, 60],
      [2, 60],
    ]),
    RULES,
  );

  test("are aligned and stand under each other", () => {
    const row = data(
      cell("ab\nabc"),
      cell("ab\nabc", { alignment: "center" }),
      cell("ab\nabc", { alignment: "right" }),
    );
    const height = layout.heightOf(row);
    const placed = layout.place(row, { slice: 0, top: 100, height });
    expect(placed.map(({ lines }) => lines.map(({ x }) => x))).toEqual([
      [5, 5],
      [80, 75],
      [155, 145],
    ]);
    for (const { lines } of placed) {
      expect(lines.map(({ baseline }) => baseline)).toEqual([110.5, 120.5]);
    }
  });

  test("are at the top, in the middle or at the bottom of a row", () => {
    const row = data(
      cell("a\nb\nc"),
      cell("x", { verticalAlignment: "middle" }),
      cell("y", { verticalAlignment: "bottom" }),
    );
    const height = layout.heightOf(row);
    const baselinesIn = (ranges?: readonly LineRange[]) =>
      layout
        .place(row, { slice: 0, top: 0, height, ranges })
        .map(({ lines }) => lines[0]?.baseline);

    expect(baselinesIn()).toEqual([10.5, 20.5, 30.5]);
    // A row that is cut is read from the top of each page.
    const first = { from: 0, to: 1 };
    expect(baselinesIn([first, first, first])).toEqual([10.5, 10.5, 10.5]);
  });

  test("have the face's height in the middle of theirs", () => {
    const style = { ...PLAIN, ascent: 1, descent: -0.5, lineHeight: 2.5 };
    const [line] = placeLines([{ text: "a", endsWord: false }], style, "left", {
      x: 0,
      top: 0,
      width: 50,
    });
    // 5 above a face that reaches 10 above the baseline, and 5 below it.
    expect(line?.baseline).toBe(15);
  });

  test("are only those in range on a page", () => {
    const row = data(cell("a\nb\nc\nd"), cell("one"), cell("x\ny"));
    const placed = layout.place(row, {
      slice: 0,
      top: 0,
      height: 26,
      ranges: [
        { from: 1, to: 3 },
        { from: 1, to: 1 },
        { from: 1, to: 2 },
      ],
    });
    expect(textsOf(placed)).toEqual([["b", "c"], [], ["y"]]);
    expect(placed[0]?.lines[0]?.baseline).toBe(10.5);
    expect(layout.stacksOf(row)).toEqual([
      { count: 4, lineHeight: 10 },
      { count: 1, lineHeight: 10 },
      { count: 2, lineHeight: 10 },
    ]);
  });
});

test("a row on many pages is wrapped once for all of them", () => {
  let wrapped = 0;
  const measurer: TextMeasurer = {
    ...PLAIN.measurer,
    wrap: (text, width) => {
      wrapped += 1;
      return PLAIN.measurer.wrap(text, width);
    },
  };
  const layout = createRowLayout(fitOf([[0, 60]]), RULES);
  const names = data(cell("name"));
  const long = data(cell("a\n".repeat(100), { measurer }));

  layout.stacksOf(long);
  for (let from = 0; from < 100; from += 10) {
    const ranges = [{ from, to: from + 10 }];
    layout.place(names, { slice: 0, top: 0, height: 16 });
    layout.place(long, { slice: 0, top: 16, height: 106, ranges });
  }

  expect(wrapped).toBe(1);
});

describe("a limit to a column's lines", () => {
  const layout = createRowLayout(
    fitOf([
      [0, 60],
      [1, 60],
    ]),
    { padding: PADDING, maxLines: [2, undefined] },
  );
  const linesOf = (row: TableRow) => {
    const height = layout.heightOf(row);
    return textsOf(layout.place(row, { slice: 0, top: 0, height }));
  };

  test("ends the last of them with a mark", () => {
    const long = data(cell("aaaaa bbbbb c"), cell("one"));
    expect(linesOf(long)).toEqual([["aaaaa", "bbbb…"], ["one"]]);
    expect(layout.heightOf(long)).toBe(26);
  });

  test("leaves text alone that keeps to it", () => {
    expect(linesOf(data(cell("aaaaa bbbbb"), cell("a b\nc\nd")))).toEqual([
      ["aaaaa", "bbbbb"],
      ["a b", "c", "d"],
    ]);
  });

  test("is for rows of data alone", () => {
    const cells = [cell("aaaaa bbbbb c"), cell("one")];
    for (const kind of ["header", "groupSummary", "total"] as const) {
      expect(linesOf({ kind, cells })[0]).toEqual(["aaaaa", "bbbbb", "c"]);
    }
    expect(linesOf(group(0, "aaaaa bbbbb c", "", "1"))[0]).toHaveLength(3);
  });
});

describe("a group's label", () => {
  const shape = ({ slice, column, span, text, isRepeated }: CellBox) => [
    slice,
    column,
    span,
    text,
    isRepeated,
  ];

  test("reaches up to the first aggregate", () => {
    const { cellsOf } = createRowLayout(
      fitOf([
        [0, 60],
        [1, 60],
        [2, 60],
        [3, 60],
      ]),
      RULES,
    );
    const cells = cellsOf(group(0, "West", "", "", "30", ""));
    expect(cells.map(shape)).toEqual([
      [0, 0, 2, "West", false],
      [0, 2, 1, "30", false],
      [0, 3, 1, "", false],
    ]);
    expect(cells[0]).toMatchObject({ x: 0, width: 120, alignment: "left" });
    expect(cellsOf(group(0, "West", "5", "", "", "")).map(shape)).toEqual([
      [0, 0, 4, "West  5", false],
    ]);
  });

  test("moves in for each level, but keeps half its room", () => {
    const { cellsOf } = createRowLayout(fitOf([[0, 110]]), RULES);
    const indents = [0, 1, 4, 5].map(
      (level) => cellsOf(group(level, "West", ""))[0]?.indent,
    );
    expect(indents).toEqual([0, 12, 48, 50]);
  });

  test("is again on the pages that start with a repeated column", () => {
    const { cellsOf } = createRowLayout(
      fitOf(
        [
          [1, 60],
          [0, 60],
        ],
        [
          [1, 60],
          [2, 60],
          [3, 60],
        ],
        [[4, 60]],
      ),
      RULES,
    );
    const cells = cellsOf(group(0, "West", "", "7", "", "30", "40"));
    expect(cells.map(shape)).toEqual([
      [0, 1, 2, "West  7", false],
      [1, 1, 2, "West  7", true],
      [1, 3, 1, "30", false],
      [2, 4, 1, "40", false],
    ]);
  });
});
