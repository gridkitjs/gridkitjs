import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import { placeBand } from "./bands";
import { layOutHeading } from "./heading";
import { layoutPages, type PageBands, type PagesInput } from "./pages";
import { finish, PLAIN } from "./testing";

/** Rows of 10 points, ten of which fit a page without bands. */
function layOut(rowCount: number, input: Partial<PagesInput> = {}) {
  return finish(
    layoutPages({
      flow: {
        rows: Array.from({ length: rowCount }, () => ({
          kind: "data",
          height: 10,
        })),
        stacksOf: () => [{ count: 1, lineHeight: 10 }],
        padding: { x: 0, y: 0 },
      },
      scale: 1,
      sliceCount: 1,
      height: 100,
      headingFor: () => [],
      bandsOf: () => ({}),
      ...input,
    }),
  );
}

/** Parts of a heading of so many points. */
const headingOf = (...heights: readonly number[]) => ({
  headingFor: () => heights.map((height) => ({ lines: [], height })),
});

/** A footer of the page's number, in a part of the page so wide. */
function numbered(width: number) {
  return (page: number, pageCount: number): PageBands => ({
    footer: placeBand(
      { right: `${String(page)} / ${String(pageCount)}` },
      PLAIN,
      width,
    ),
  });
}

const footersOf = (bands: readonly PageBands[]) =>
  bands.map(({ footer }) => footer?.lines.map(({ text }) => text).join(" "));

describe("the number of pages", () => {
  // The footer and its gap take 18 points, which leaves 8 rows to a page.
  test.each([9, 10, 99, 100])("is right with %i of them", (count) => {
    for (const rowCount of [count * 8 - 7, count * 8]) {
      const { tablePages, bands } = layOut(rowCount, {
        bandsOf: numbered(200),
      });
      expect(tablePages).toHaveLength(count);
      expect(footersOf(bands)).toEqual(
        Array.from(
          { length: count },
          (_, index) => `${String(index + 1)} / ${String(count)}`,
        ),
      );
    }
  });

  test.each([
    [72, 9],
    // "10 / 10" takes two lines, whose room takes a row from each page.
    [73, 11],
    [80, 12],
  ])("is right for %i rows when it makes footers higher", (rows, count) => {
    const { tablePages, bands } = layOut(rows, { bandsOf: numbered(50) });
    expect(tablePages).toHaveLength(count);
    expect(footersOf(bands).at(-1)).toBe(`${String(count)} / ${String(count)}`);
    const placed = tablePages.flatMap(({ pieces }) =>
      pieces.map(({ row }) => row),
    );
    expect(placed).toEqual(Array.from({ length: rows }, (_, row) => row));
  });

  test("counts the pages across", () => {
    const { tablePages, bands } = layOut(16, {
      sliceCount: 3,
      bandsOf: numbered(200),
    });
    expect(tablePages).toHaveLength(2);
    expect(footersOf(bands)).toEqual(
      [1, 2, 3, 4, 5, 6].map((page) => `${String(page)} / 6`),
    );
  });
});

describe("the room for the table", () => {
  test("is less under the heading", () => {
    const { tablePages, firstTableTop } = layOut(20, headingOf(25));
    expect(tablePages.map(({ pieces }) => pieces.length)).toEqual([6, 10, 4]);
    expect(firstTableTop).toBe(35);
  });

  test("starts on a page after a heading that has no room under it", () => {
    for (const heights of [[85], [100, 85]]) {
      const pages = layOut(20, { ...headingOf(...heights), sliceCount: 2 });
      expect(pages.headingPages.map(({ height }) => height)).toEqual(heights);
      expect(pages.heading.lines).toEqual([]);
      expect(pages.firstTableTop).toBe(0);
      expect(pages.tablePages.map(({ pieces }) => pieces.length)).toEqual([
        10, 10,
      ]);
      expect(pages.bands).toHaveLength(heights.length + 4);
    }
  });

  test("is under the last part of a heading higher than a page", () => {
    const pages = layOut(20, headingOf(100, 25));
    expect(pages.headingPages).toHaveLength(1);
    expect(pages.heading.height).toBe(25);
    expect(pages.tablePages.map(({ pieces }) => pieces.length)).toEqual([
      6, 10, 4,
    ]);
    expect(pages.bands).toHaveLength(4);
  });

  test("is more for a table that is scaled down", () => {
    const { tablePages } = layOut(40, { ...headingOf(40), scale: 0.5 });
    expect(tablePages.map(({ pieces }) => pieces.length)).toEqual([10, 20, 10]);
  });

  test("is what the highest band of any page leaves", () => {
    const { tablePages, bodyTop } = layOut(20, {
      bandsOf: (page) => ({
        header: placeBand({ left: page === 2 ? "a\nb" : "a" }, PLAIN, 100),
      }),
    });
    expect(bodyTop).toBe(28);
    expect(tablePages.map(({ pieces }) => pieces.length)).toEqual([7, 7, 6]);
  });

  test("starts at the margin without a header", () => {
    expect(layOut(1).bodyTop).toBe(0);
    const empty = { header: placeBand({ left: "" }, PLAIN, 100) };
    expect(layOut(1, { bandsOf: () => empty }).bodyTop).toBe(0);
  });

  test("has to be there", () => {
    const high = placeBand({ left: "a\nb\nc\nd\ne\nf" }, PLAIN, 100);
    const bandsOf = () => ({ header: high, footer: high });
    expect(() => layOut(1, { bandsOf })).toThrow(PdfExportError);
    expect(() => layOut(1, { bandsOf })).toThrow(/leave no room/);
  });

  test("runs out in the end for bands that grow with the pages", () => {
    const bandsOf = (_: number, pageCount: number) => ({
      footer: placeBand({ left: "a\n".repeat(pageCount) }, PLAIN, 100),
    });
    expect(() => layOut(50, { bandsOf })).toThrow(PdfExportError);
  });
});

describe("a heading", () => {
  const TEXTS = [
    {
      kind: "title",
      text: "aaa bbb ccc",
      style: { ...PLAIN, fontSize: 20 },
    },
    { kind: "subtitle", text: "one\ntwo", style: PLAIN },
  ] as const;
  const linesOf = (pageHeight: number) =>
    layOutHeading(TEXTS, 60, pageHeight).map(({ lines, height }) => ({
      height,
      lines: lines.map(({ line: { text, baseline } }) => [text, baseline]),
    }));

  test("has its texts under each other", () => {
    expect(linesOf(100)).toEqual([
      {
        height: 80,
        lines: [
          ["aaa", 15],
          ["bbb", 35],
          ["ccc", 55],
          ["one", 67.5],
          ["two", 77.5],
        ],
      },
    ]);
  });

  test("goes on from page to page without losing a line", () => {
    expect(linesOf(45)).toEqual([
      {
        height: 40,
        lines: [
          ["aaa", 15],
          ["bbb", 35],
        ],
      },
      {
        height: 40,
        lines: [
          ["ccc", 15],
          ["one", 27.5],
          ["two", 37.5],
        ],
      },
    ]);
  });

  test("is empty without texts", () => {
    expect(layOutHeading([], 60, 100)).toEqual([{ lines: [], height: 0 }]);
  });

  test("is refused when a page is lower than one of its lines", () => {
    expect(() => linesOf(15)).toThrow(/a line of text is higher than/);
  });
});

describe("a band", () => {
  const slots = (band: Parameters<typeof placeBand>[0]) =>
    placeBand(band, PLAIN, 300).lines.map(({ text, x }) => [text, x]);

  test("shares its width between its texts", () => {
    expect(slots({ center: "ab" })).toEqual([["ab", 140]]);
    expect(slots({ left: "ab", right: "cd" })).toEqual([
      ["ab", 0],
      ["cd", 280],
    ]);
    expect(slots({ left: "ab", center: "cd" })).toEqual([
      ["ab", 0],
      ["cd", 140],
    ]);
    expect(slots({ left: "ab", center: "cd", right: "ef" })).toEqual([
      ["ab", 0],
      ["cd", 140],
      ["ef", 280],
    ]);
  });

  test("gives an image a part of its own, and is as high as it", () => {
    const logo = { image: 2, width: undefined, height: 30, alt: "" };
    const { height, lines, images } = placeBand(
      { left: "ab", right: logo },
      PLAIN,
      300,
    );
    expect(height).toBe(30);
    expect(lines).toHaveLength(1);
    expect(images).toEqual([
      {
        image: 2,
        area: { x: 150, top: 0, width: 150, height: 30 },
        alignment: "right",
        verticalAlignment: "top",
      },
    ]);
  });

  test("wraps a text in its own part", () => {
    const { height, lines } = placeBand(
      { left: "one two three four", right: "1 / 9" },
      PLAIN,
      200,
    );
    expect(height).toBe(20);
    expect(lines.map(({ text }) => text)).toEqual([
      "one two",
      "three four",
      "1 / 9",
    ]);
  });
});
