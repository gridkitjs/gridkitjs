import { describe, expect, test } from "vitest";

import { PdfExportError } from "../errors";
import { placeBand } from "./bands";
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
      titleHeight: 0,
      bandsOf: () => ({}),
      ...input,
    }),
  );
}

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
  test("is less under the title", () => {
    const { tablePages } = layOut(20, { titleHeight: 35 });
    expect(tablePages.map(({ pieces }) => pieces.length)).toEqual([6, 10, 4]);
  });

  test("is more for a table that is scaled down", () => {
    const { tablePages } = layOut(40, { titleHeight: 50, scale: 0.5 });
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

describe("a band", () => {
  const slots = (band: Parameters<typeof placeBand>[0]) =>
    placeBand(band, PLAIN, 300).lines.map(({ text, x }) => [text, x]);

  test("shares its width between its texts", () => {
    expect(slots({ center: "ab" })).toEqual([["ab", 140]]);
    expect(slots({ left: "ab", right: "cd" })).toEqual([
      ["ab", 0],
      ["cd", 280],
    ]);
    expect(slots({ left: "ab", center: "cd", right: "ef" })).toEqual([
      ["ab", 0],
      ["cd", 140],
      ["ef", 280],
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
