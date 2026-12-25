import { describe, expect, test } from "vitest";

import type { PdfPageContext } from "../src/index";
import { read, tableOf, textsOf, write } from "./support/exports";
import { NOTO_SANS } from "./support/fontFiles";
import { JPEG } from "./support/imageFiles";
import {
  checkSyntax,
  type PageRead,
  readPdf,
  renderPdf,
} from "./support/readPdf";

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

  test("can have images beside their texts", async () => {
    const logo = { kind: "image", source: JPEG, alt: "ACME" } as const;
    const bytes = await write(tableOf(ROWS), {
      pageHeader: {
        left: { ...logo, height: 40 },
        right: "Orders",
      },
      pageFooter: ({ page }) =>
        page === 2 ? { right: { ...logo, height: 100, width: 20 } } : undefined,
    });
    const { pages } = await readPdf(bytes);
    const drawn = await renderPdf(bytes);

    expect(pages.length).toBeGreaterThan(2);
    for (const [index, page] of drawn.entries()) {
      const { width = 0, height = 0, texts = [] } = pages[index] ?? {};
      const isRed = (x: number, y: number) => {
        const [red = 0, , blue = 0] = page.colorAt(x, y);
        return red - blue > 150;
      };
      // 40 points high is 80 wide, red in its top left quarter.
      expect(isRed(36 + 20, height - 36 - 10)).toBe(true);
      expect(isRed(36 + 20, height - 36 - 42)).toBe(false);
      const header = texts.find(({ text }) => text === "Orders");
      const table = texts.filter(({ fontSize }) => fontSize !== 8);
      expect(header?.y).toBeGreaterThan(height - 36 - 10);
      expect(Math.max(...table.map(({ y }) => y))).toBeLessThan(
        height - 36 - 40,
      );
      // 20 points wide is 10 high, at the top of the 100 its band has.
      expect(isRed(width - 36 - 15, 36 + 98)).toBe(index === 1);
    }
    const file = Buffer.from(bytes).toString("latin1");
    expect(file.split("/Subtype /Image")).toHaveLength(2);
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("load only the images that are on a page", async () => {
    const loaded: number[] = [];
    const sources = new Map<number, () => Uint8Array>();
    const sourceFor = (pageCount: number) => {
      const known = sources.get(pageCount);
      if (known !== undefined) return known;
      const source = () => {
        loaded.push(pageCount);
        return JPEG;
      };
      sources.set(pageCount, source);
      return source;
    };
    const { pages } = await read(tableOf(ROWS), {
      pageHeader: ({ pageCount }) => ({
        left: {
          ...{ kind: "image", height: 20, alt: "" },
          source: sourceFor(pageCount),
        },
      }),
    });

    expect(sources.size).toBeGreaterThan(1);
    expect(loaded).toEqual([pages.length]);
  });

  test("name themselves when their image cannot be drawn", async () => {
    const source = new Uint8Array(20);
    await expect(
      write(tableOf([["a"]]), {
        pageFooter: { left: { kind: "image", source, height: 20, alt: "" } },
      }),
    ).rejects.toMatchObject({
      code: "image-invalid",
      message: expect.stringContaining(
        "The image in the page footer is of no kind it knows",
      ) as string,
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
