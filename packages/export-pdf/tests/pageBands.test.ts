import { describe, expect, test } from "vitest";

import type { PdfPageContext } from "../src/index";
import { read, tableOf, textsOf, write } from "./support/exports";
import { NOTO_SANS } from "./support/fontFiles";
import { checkSyntax, type PageRead, readPdf } from "./support/readPdf";

const ROWS = Array.from({ length: 130 }, (_, index) => [`r${String(index)}`]);
const DATE = new Date("2026-03-04T05:06:00Z");

const smallTexts = ({ texts }: PageRead) =>
  texts.filter(({ fontSize }) => fontSize === 8).map(({ text }) => text);

describe("a page's header and footer", () => {
  test("are on every page, in their places", async () => {
    const bytes = await write(tableOf(ROWS), {
      pageHeader: { left: "Orders", center: "Draft", right: "ACME" },
      pageFooter: "Confidential",
    });
    const { pages } = await readPdf(bytes);

    expect(pages.length).toBeGreaterThan(2);
    for (const { texts, width, height } of pages) {
      const find = (wanted: string) => {
        const found = texts.find(({ text }) => text === wanted);
        if (found === undefined) throw new Error(`No "${wanted}".`);
        return found;
      };
      const [left, center, right] = ["Orders", "Draft", "ACME"].map(find);
      const footer = find("Confidential");
      expect(left?.x).toBeCloseTo(36, 1);
      expect((center?.x ?? 0) + (center?.width ?? 0) / 2).toBeCloseTo(
        width / 2,
        1,
      );
      expect((right?.x ?? 0) + (right?.width ?? 0)).toBeCloseTo(width - 36, 1);
      expect(footer.x).toBeCloseTo(36, 1);

      const others = texts.filter(({ fontSize }) => fontSize !== 8);
      const ys = others.map(({ y }) => y);
      expect(left?.y).toBeGreaterThan(Math.max(...ys));
      expect(left?.y).toBeLessThan(height - 36);
      expect(footer.y).toBeLessThan(Math.min(...ys));
      expect(footer.y).toBeGreaterThan(36);
    }
    expect(textsOf(pages).filter((text) => /^r\d+$/.test(text))).toEqual(
      ROWS.flat(),
    );
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("can be different on each page", async () => {
    const { pages } = await read(tableOf(ROWS), {
      title: "Orders",
      pageHeader: ({ page, title }) =>
        page === 1 ? undefined : { left: title },
      pageFooter: ({ page, pageCount }) => ({
        center: `${String(page)} of ${String(pageCount)}`,
      }),
    });

    expect(pages.map(smallTexts)).toEqual(
      pages.map((_, index) => [
        ...(index === 0 ? [] : ["Orders"]),
        `${String(index + 1)} of ${String(pages.length)}`,
      ]),
    );
  });

  test("name a table that is split across pages on each of them", async () => {
    const wide = tableOf(
      Array.from({ length: 60 }, (_, row) =>
        Array.from(
          { length: 24 },
          (_cell, column) => `${String(row)}x${String(column)}`,
        ),
      ),
    );
    const bytes = await write(wide, {
      title: "Orders",
      page: {
        size: "A3",
        orientation: "landscape",
        margin: "15mm",
        fitToWidth: false,
      },
      columns: {
        ...Object.fromEntries(
          wide.columns.map(({ id }) => [id, { width: 90 }] as const),
        ),
        c0: { width: 40, repeat: true },
        c1: { width: "fill", maxLines: 4 },
      },
      pageHeader: ({ page, title }) =>
        page === 1 ? undefined : { left: title },
      pageFooter: ({ page, pageCount }) => ({
        center: `${String(page)} / ${String(pageCount)}`,
      }),
    });
    const { pages } = await readPdf(bytes);

    expect(pages.length).toBeGreaterThan(3);
    expect(pages.map(smallTexts)).toEqual(
      pages.map((_, index) => [
        ...(index === 0 ? [] : ["Orders"]),
        `${String(index + 1)} / ${String(pages.length)}`,
      ]),
    );
    for (const page of pages) expect(textsOf([page])).toContain("c0");
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("are made from what there is to know about the page", async () => {
    const asked: PdfPageContext[] = [];
    await write(tableOf([["a"]]), {
      title: "Orders",
      metadata: { creationDate: DATE },
      pageHeader: (context) => {
        asked.push(context);
        return undefined;
      },
    });

    expect(asked.at(-1)).toEqual({
      page: 1,
      pageCount: 1,
      title: "Orders",
      date: DATE,
      locale: "en-GB",
    });
  });

  test("can be left out", async () => {
    const { pages } = await read(tableOf(ROWS), { pageFooter: false });

    expect(pages.flatMap(smallTexts)).toEqual([]);
  });

  test("are drawn with the app's font, and refused without one", async () => {
    const pageHeader = "Нарачки";
    const fonts = { regular: NOTO_SANS };
    const { pages } = await read(tableOf([["a"]]), { pageHeader, fonts });

    expect(textsOf(pages)).toContain(pageHeader);
    await expect(write(tableOf([["a"]]), { pageHeader })).rejects.toThrow(
      "first in the page header",
    );
  });

  test("are refused by name when the table has no room left", async () => {
    const pageHeader = "One line after another. ".repeat(500);

    await expect(write(tableOf([["a"]]), { pageHeader })).rejects.toThrow(
      "pdfWriter: pageHeader and pageFooter leave no room for the table.",
    );
  });
});
