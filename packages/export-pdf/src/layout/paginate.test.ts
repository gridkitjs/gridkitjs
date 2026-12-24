import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import { type FlowRow, paginate, type TablePage } from "./paginate";
import type { LineStack } from "./rowLayout";
import type { RowKind } from "./tableRows";
import { finish } from "./testing";

const LINE = 10;

/** A row of lines 10 points high, by the number of them in each cell. */
interface Row extends FlowRow {
  readonly stacks: readonly LineStack[];
}

function row(kind: RowKind, ...counts: readonly number[]): Row {
  const lines = counts.length === 0 ? [1] : counts;
  return {
    kind,
    height: Math.max(...lines) * LINE,
    stacks: lines.map((count) => ({ count, lineHeight: LINE })),
  };
}

const HEADER = row("header");
const DATA = row("data");
const GROUP = row("group");
const SUMMARY = row("groupSummary");
const TOTAL = row("total");

/** Pages have room for so many lines, the first for `first`. */
function pagesOf(
  rows: readonly Row[],
  lines: number,
  first = lines,
): readonly TablePage[] {
  return finish(
    paginate(
      {
        rows,
        stacksOf: (index) => rows[index]?.stacks ?? [],
        padding: { x: 0, y: 0 },
      },
      { first: first * LINE, others: lines * LINE },
    ),
  );
}

/** Each page's rows, with the lines of the first cell of a row that is cut. */
function outline(pages: readonly TablePage[]): readonly string[] {
  return pages.map(({ pieces }) =>
    pieces
      .map(({ row: index, ranges, isRepeated }) => {
        const [range] = ranges ?? [];
        const lines =
          range === undefined
            ? ""
            : `:${String(range.from)}-${String(range.to)}`;
        return `${String(index)}${lines}${isRepeated ? "r" : ""}`;
      })
      .join(" "),
  );
}

const times = (count: number, item: Row) =>
  Array.from({ length: count }, () => item);

describe("rows", () => {
  test("fill pages in order, one under the other", () => {
    const pages = pagesOf(times(7, DATA), 3);
    expect(outline(pages)).toEqual(["0 1 2", "3 4 5", "6"]);
    expect(pages[1]?.pieces.map(({ top }) => top)).toEqual([0, 10, 20]);
  });

  test("move to the next page whole", () => {
    const rows = [DATA, row("data", 3), DATA];
    expect(outline(pagesOf(rows, 3))).toEqual(["0", "1", "2"]);
  });

  test("leave room for what the first page starts with", () => {
    expect(outline(pagesOf(times(5, DATA), 3, 1))).toEqual(["0", "1 2 3", "4"]);
    expect(outline(pagesOf(times(3, DATA), 3, 0))).toEqual(["", "0 1 2"]);
  });

  test("may be none", () => {
    expect(outline(pagesOf([], 3))).toEqual([""]);
  });
});

describe("the names of the columns", () => {
  test("are on every page", () => {
    const pages = pagesOf([HEADER, ...times(5, DATA)], 3);
    expect(outline(pages)).toEqual(["0 1 2", "0r 3 4", "0r 5"]);
    expect(pages[1]?.pieces.map(({ top }) => top)).toEqual([0, 10, 20]);
  });

  test("are not on a first page that has no room for a row", () => {
    const rows = [HEADER, ...times(3, DATA)];
    expect(outline(pagesOf(rows, 3, 1))).toEqual(["", "0 1 2", "0r 3"]);
  });

  test("are there without any rows", () => {
    expect(outline(pagesOf([HEADER], 3))).toEqual(["0"]);
    expect(outline(pagesOf([HEADER], 3, 0))).toEqual(["", "0"]);
  });

  test("are there once if they take over a third of a page", () => {
    const rows = [row("header", 2), ...times(5, DATA)];
    expect(outline(pagesOf(rows, 6))).toEqual(["0 1 2 3 4", "0r 5"]);
    expect(outline(pagesOf(rows, 5))).toEqual(["0 1 2 3", "4 5"]);
  });

  test("are cut when they are higher than a page", () => {
    const rows = [row("header", 7), DATA];
    expect(outline(pagesOf(rows, 4))).toEqual(["0:0-4", "0:4-7 1"]);
  });
});

describe("rows that belong together", () => {
  test("a group's header is not left at the foot of a page", () => {
    const rows = [DATA, DATA, GROUP, DATA];
    expect(outline(pagesOf(rows, 3))).toEqual(["0 1", "2 3"]);
  });

  test("nor are the headers of the groups around it", () => {
    const rows = [DATA, GROUP, GROUP, DATA, DATA];
    expect(outline(pagesOf(rows, 3))).toEqual(["0", "1 2 3", "4"]);
  });

  test("a summary is with the last row of its group", () => {
    const rows = [DATA, DATA, DATA, SUMMARY, GROUP, DATA];
    expect(outline(pagesOf(rows, 3))).toEqual(["0 1", "2 3", "4 5"]);
  });

  test("so are the summaries around it and the total", () => {
    const rows = [...times(4, DATA), SUMMARY, SUMMARY, TOTAL];
    expect(outline(pagesOf(rows, 5))).toEqual(["0 1 2", "3 4 5 6"]);
  });

  test("a total stands alone when there is nothing else", () => {
    expect(outline(pagesOf([HEADER, TOTAL], 5))).toEqual(["0 1"]);
  });
});

describe("a row higher than a page", () => {
  test("goes on from page to page", () => {
    const rows = [DATA, row("data", 9), DATA];
    expect(outline(pagesOf(rows, 4))).toEqual(["0 1:0-3", "1:3-7", "1:7-9 2"]);
  });

  test("starts on the next page without room for three lines", () => {
    const rows = [DATA, DATA, row("data", 9)];
    expect(outline(pagesOf(rows, 4))).toEqual([
      "0 1",
      "2:0-4",
      "2:4-8",
      "2:8-9",
    ]);
  });

  test("has the names of the columns above each part", () => {
    const rows = [HEADER, row("data", 7)];
    expect(outline(pagesOf(rows, 5))).toEqual(["0 1:0-4", "0r 1:4-7"]);
  });

  test("goes on in each cell from the line it had reached", () => {
    const high: Row = {
      kind: "data",
      height: 120,
      stacks: [
        { count: 12, lineHeight: 10 },
        { count: 5, lineHeight: 20 },
        { count: 1, lineHeight: 10 },
      ],
    };
    const pages = pagesOf([high], 5);
    expect(pages.map(({ pieces }) => pieces[0]?.ranges)).toEqual([
      [
        { from: 0, to: 5 },
        { from: 0, to: 2 },
        { from: 0, to: 1 },
      ],
      [
        { from: 5, to: 10 },
        { from: 2, to: 4 },
        { from: 1, to: 1 },
      ],
      [
        { from: 10, to: 12 },
        { from: 4, to: 5 },
        { from: 1, to: 1 },
      ],
    ]);
    expect(pages.map(({ pieces }) => pieces[0]?.height)).toEqual([50, 50, 20]);
  });

  test("has padding around each part", () => {
    const high: Row = { ...row("data", 9), height: 96 };
    const pages = finish(
      paginate(
        {
          rows: [high],
          stacksOf: () => high.stacks,
          padding: { x: 5, y: 3 },
        },
        { first: 50, others: 50 },
      ),
    );
    expect(outline(pages)).toEqual(["0:0-4", "0:4-8", "0:8-9"]);
    expect(pages.map(({ pieces }) => pieces[0]?.height)).toEqual([46, 46, 16]);
  });

  test("starts under its group's header", () => {
    const rows = [DATA, GROUP, row("data", 9)];
    expect(outline(pagesOf(rows, 5))).toEqual(["0 1 2:0-3", "2:3-8", "2:8-9"]);
    // With no room for that, the header goes with it.
    expect(outline(pagesOf([DATA, ...rows], 5))).toEqual([
      "0 1",
      "2 3:0-4",
      "3:4-9",
    ]);
  });

  test("is cut for a header it would only fit a page without", () => {
    const rows = [GROUP, row("data", 5)];
    expect(outline(pagesOf(rows, 5))).toEqual(["0 1:0-4", "1:4-5"]);
  });

  test("leaves a line to stand above its summary", () => {
    const rows = [row("data", 10), SUMMARY, TOTAL];
    expect(outline(pagesOf(rows, 5))).toEqual(["0:0-5", "0:5-9", "0:9-10 1 2"]);
    expect(outline(pagesOf([row("data", 5), SUMMARY], 5))).toEqual([
      "0:0-4",
      "0:4-5 1",
    ]);
  });

  test("is refused if a page is lower than one of its lines", () => {
    const rows = [row("data", 2)];
    expect(() => pagesOf(rows, 0.5)).toThrow(PdfExportError);
    expect(() => pagesOf(rows, 0.5)).toThrow(/a line of text is higher than/);
  });
});

describe("an image", () => {
  /** A row with an image, and lines of text beside it. */
  const withImage = (lines: number, count = 1): Row => ({
    ...{ kind: "data", height: Math.max(lines, count) * LINE },
    stacks: [
      { count: 1, lineHeight: lines * LINE, isImage: true },
      { count, lineHeight: LINE },
    ],
  });

  test("higher than a page is as high as one", () => {
    const pages = pagesOf([HEADER, DATA, withImage(90), DATA], 5);
    expect(outline(pages)).toEqual(["0 1", "0r 2", "0r 3"]);
    expect(pages[1]?.pieces.map(({ height }) => height)).toEqual([10, 40]);
  });

  test("stands with its group's header and its summary if it can", () => {
    const rows = [DATA, GROUP, withImage(3), SUMMARY];
    expect(outline(pagesOf(rows, 5))).toEqual(["0", "1 2 3"]);
    const high = [GROUP, withImage(90), SUMMARY];
    expect(outline(pagesOf(high, 5))).toEqual(["0", "1", "2"]);
  });

  test("is whole on one page of a row that is cut", () => {
    const rows = [times(3, DATA), withImage(4, 8)].flat();
    const pages = pagesOf(rows, 5);
    expect(outline(pages)).toEqual(["0 1 2", "3:0-1", "3:1-1"]);
    expect(pages[1]?.pieces[0]?.ranges?.[1]).toEqual({ from: 0, to: 5 });
    expect(pages[2]?.pieces[0]?.height).toBe(30);
  });
});

test("offers a pause every few rows", () => {
  const work = paginate(
    {
      rows: times(100, DATA),
      stacksOf: () => DATA.stacks,
      padding: { x: 0, y: 0 },
    },
    { first: 50, others: 50 },
  );
  let pauses = 0;
  while (work.next().done !== true) pauses += 1;
  expect(pauses).toBe(12);
});
