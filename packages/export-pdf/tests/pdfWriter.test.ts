import {
  createGridController,
  defaultMessages,
  type ExportCell,
  exportFile,
  type ExportRow,
  type ExportTable,
  type ExportWriteContext,
  type GridOptions,
  resolveExportWriters,
} from "@gridkitjs/core";
import { afterEach, describe, expect, test, vi } from "vitest";

import { PdfExportError, pdfWriter, type PdfWriterOptions } from "../src/index";
import { NOTO_SANS, NOTO_SANS_BOLD } from "./support/fontFiles";
import {
  checkSyntax,
  type PageRead,
  readPdf,
  renderPdf,
} from "./support/readPdf";

const CONTEXT: ExportWriteContext = {
  locale: "en-GB",
  messages: defaultMessages,
  options: {},
};

/** The size only page numbers have. */
const PAGE_NUMBER_SIZE = 8;

const cellsOf = (texts: readonly string[]): readonly ExportCell[] =>
  texts.map((text) => ({ value: text, text }));

/** A table of text columns named `c0`, `c1` and so on. */
function tableOf(
  rows: readonly (readonly string[])[],
  { columnCount = rows[0]?.length ?? 0, ...own }: TableChoices = {},
): ExportTable {
  return {
    columns: Array.from({ length: columnCount }, (_, index) => ({
      id: `c${String(index)}`,
      header: `c${String(index)}`,
      type: "string",
      alignment: "left",
      width: 100,
    })),
    header: true,
    rows: rows.map((texts, index) => ({
      kind: "data",
      rowId: `r${String(index)}`,
      cells: cellsOf(texts),
    })),
    footer: null,
    ...own,
  };
}

type TableChoices = Partial<ExportTable> & { readonly columnCount?: number };

async function write(
  table: ExportTable,
  options?: PdfWriterOptions,
  context = CONTEXT,
): Promise<Uint8Array> {
  const content = await pdfWriter(options).write(table, context);
  if (typeof content === "string") throw new Error("Expected bytes.");
  return content;
}

const read = async (...input: Parameters<typeof write>) =>
  readPdf(await write(...input));

/** What the pages show, without the spaces a reader puts between two cells. */
const textsOf = (pages: readonly PageRead[]) =>
  pages
    .flatMap(({ texts }) => texts.map(({ text }) => text))
    .filter((text) => text.trim() !== "");

/** What the pages read without their numbers, and without any white space. */
const contentOf = (pages: readonly PageRead[]) =>
  pages
    .flatMap(({ texts }) => texts)
    .filter(({ fontSize }) => fontSize !== PAGE_NUMBER_SIZE)
    .map(({ text }) => text)
    .join("")
    .replace(/\s/g, "");

const warnings = () => vi.spyOn(console, "warn").mockReturnValue(undefined);

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("a grouped grid with totals and no options", () => {
  interface Order {
    readonly id: number;
    readonly customer: string;
    readonly region: string;
    readonly amount: number;
  }

  const REGIONS = ["North", "South", "West"];
  const orders = Array.from({ length: 90 }, (_, index): Order => ({
    id: 1000 + index,
    customer: `Café ${String(index)}`,
    region: REGIONS[index % REGIONS.length] ?? "",
    amount: index * 10.5,
  }));

  async function exportOrders(options: GridOptions<Order> = {}) {
    const controller = createGridController<Order>({
      dataSource: orders,
      getRowId: ({ id }) => String(id),
      columns: [
        { field: "id", type: "number", format: { useGrouping: false } },
        { field: "customer", label: "Customer" },
        { field: "region", label: "Region" },
        {
          field: "amount",
          label: "Amount",
          type: "currency",
          format: { currency: "EUR" },
        },
      ],
      locale: "en-GB",
      defaultGroupBy: [{ columnId: "region" }],
      aggregates: [{ columnId: "amount", fn: "sum" }],
      ...options,
    });
    const writer = pdfWriter();
    const file = await exportFile(
      {
        view: controller.getView(),
        state: controller.getState(),
        options: controller.getOptions(),
        messages: defaultMessages,
      },
      "pdf",
      { fileName: "orders" },
      resolveExportWriters([writer]),
    );
    if (file === null || typeof file.content === "string") {
      throw new Error("Expected the file's bytes.");
    }
    return { ...file, content: file.content };
  }

  test("has its headers, rows, group labels and totals", async () => {
    const { fileName, mimeType, content } = await exportOrders();
    expect(fileName).toBe("orders.pdf");
    expect(mimeType).toBe("application/pdf");
    expect(await checkSyntax(content)).toMatchObject({ exitCode: 0 });

    const { pages, information } = await readPdf(content);
    const texts = textsOf(pages);
    expect(information).toMatchObject({ Title: "orders", Language: "en-GB" });
    for (const { customer } of orders) {
      expect(texts.filter((text) => text === customer)).toHaveLength(1);
    }
    expect(texts.filter((text) => text.startsWith("Region: "))).toEqual(
      REGIONS.map((region) => `Region: ${region}`),
    );
    const sumOf = (rows: readonly Order[]) =>
      new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "EUR",
      }).format(rows.reduce((sum, { amount }) => sum + amount, 0));
    for (const region of REGIONS) {
      const sum = sumOf(orders.filter((order) => order.region === region));
      expect(texts).toContain(sum);
    }
    expect(texts).toContain(sumOf(orders));
  });

  test("has its column names and its number on every page", async () => {
    const { pages } = await readPdf((await exportOrders()).content);

    expect(pages.length).toBeGreaterThan(1);
    pages.forEach(({ texts, width }, index) => {
      expect(texts.map(({ text }) => text)).toContain("Customer");
      const number = texts.at(-1);
      expect(number?.text).toBe(
        `${String(index + 1)} / ${String(pages.length)}`,
      );
      expect((number?.x ?? 0) + (number?.width ?? 0)).toBeCloseTo(
        width - 36,
        0,
      );
    });
  });

  test("has a summary row where the grid shows one", async () => {
    const { content } = await exportOrders({ groupAggregateDisplay: "row" });
    const texts = textsOf((await readPdf(content)).pages);

    // The sum of the first group stands right above the next one.
    expect(texts[texts.indexOf("Region: South") - 1]).toBe("€13,702.50");
  });

  test("fills the row of names from side to side", async () => {
    const [page] = await renderPdf((await exportOrders()).content);
    const y = 841.89 - 36 - 2;
    const colors = Array.from({ length: 520 }, (_, index) =>
      page?.colorAt(38 + index, y),
    );

    expect(new Set(colors.map(String))).toEqual(new Set(["238,241,245"]));
    expect(page?.colorAt(30, y)).toEqual([255, 255, 255]);
  });
});

describe("the title", () => {
  const ROWS = Array.from({ length: 80 }, (_, index) => [String(index)]);

  test("stands above the table on the first page alone", async () => {
    const { pages, information } = await read(tableOf(ROWS), {
      title: "Orders",
    });

    const [first, ...others] = pages;
    expect(first?.texts[0]).toMatchObject({ text: "Orders", fontSize: 14 });
    expect(first?.texts[1]?.text).toBe("c0");
    expect(first?.texts[0]?.y).toBeGreaterThan(first?.texts[1]?.y ?? Infinity);
    expect(textsOf(others)).not.toContain("Orders");
    expect(information).toMatchObject({ Title: "Orders" });
  });

  test("can be made from the export", async () => {
    const title = ({ locale }: ExportWriteContext) =>
      `Orders ${String(locale)}`;
    const { pages } = await read(tableOf(ROWS), { title });

    expect(textsOf(pages)[0]).toBe("Orders en-GB");
  });

  test("wraps when it is wide", async () => {
    const title = "A title of several words. ".repeat(12);
    const { pages } = await read(tableOf(ROWS), { title });

    expect(pages[0]?.texts.filter((t) => t.fontSize === 14).length).toBe(4);
    expect(contentOf(pages)).toContain(title.replace(/\s/g, ""));
  });

  test("goes on over the pages when it is higher than one", async () => {
    const title = "A title of several words. ".repeat(300);
    const bytes = await write(tableOf(ROWS), { title });
    const { pages } = await readPdf(bytes);

    expect(contentOf(pages)).toContain(
      `${title}c0${ROWS.slice(0, 5).join("")}`.replace(/\s/g, ""),
    );
    for (const { texts, height } of pages) {
      expect(texts.at(-1)?.text).toMatch(/^\d+ \/ \d+$/);
      for (const { y } of texts) {
        expect(y).toBeGreaterThan(36);
        expect(y).toBeLessThan(height - 36);
      }
    }
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("is the document's, or else the file's name is", async () => {
    const titleWith = async (options: ExportWriteContext["options"]) => {
      const context = { ...CONTEXT, options };
      const file = await read(tableOf(ROWS), undefined, context);
      return file.information.Title;
    };

    expect(await titleWith({ fileName: "orders" })).toBe("orders");
    expect(await titleWith({ fileName: () => "orders" })).toBe("Export");
    expect(await titleWith({})).toBe("Export");
  });
});

describe("text beyond the built-in fonts", () => {
  const TABLE = tableOf([
    ["Љубица Ќурчиева", "Ѓевгелија"],
    ["Željko Đurđević", "Čakovec"],
  ]);

  test("is drawn with the fonts the app supplies", async () => {
    const regular = vi.fn(() => Promise.resolve(NOTO_SANS));
    const writer = pdfWriter({
      title: "Нарачки",
      fonts: { regular, bold: NOTO_SANS_BOLD },
    });

    const context = { ...CONTEXT, locale: ["mk", "en"] };
    for (let exports = 0; exports < 2; exports += 1) {
      const bytes = await writer.write(TABLE, context);
      if (typeof bytes === "string") throw new Error("Expected bytes.");
      const { pages, information } = await readPdf(bytes);
      expect(textsOf(pages)).toEqual([
        "Нарачки",
        "c0",
        "c1",
        ...TABLE.rows.flatMap(({ cells }) => cells.map(({ text }) => text)),
        "1 / 1",
      ]);
      expect(information).toMatchObject({ Title: "Нарачки", Language: "mk" });
      expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
    }
    expect(regular).toHaveBeenCalledTimes(1);
  });

  test("needs no bold file", async () => {
    const { pages } = await read(TABLE, { fonts: { regular: NOTO_SANS } });

    expect(textsOf(pages)).toContain("Ѓевгелија");
  });

  test("is refused without a font, naming the first cell", async () => {
    const error: unknown = await write(TABLE).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PdfExportError);
    expect(error).toMatchObject({ code: "font-required" });
    expect(String(error)).toContain('"Љ", "у", "б" and');
    expect(String(error)).toContain('column "c0", row "r0"');
    expect(String(error)).toContain("the app must supply a TrueType");
  });

  test("is refused in the title too", async () => {
    await expect(write(tableOf([["a"]]), { title: "Нарачки" })).rejects.toThrow(
      "first in the title",
    );
  });
});

describe("text that cannot be drawn", () => {
  const PARTY = tableOf([["a 🎉 party"], ["another 🎉"]]);
  const ARABIC = tableOf([["مرحبا"]]);

  test("is warned about once in an export", async () => {
    const warn = warnings();
    const bytes = await write(PARTY);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/^GridKit: .*"🎉", first in column "c0", row "r0"/),
    );
    expect(textsOf((await readPdf(bytes)).pages)).toContain("a ? party");
  });

  test("is refused if the app says so", async () => {
    const warn = warnings();

    await expect(
      write(PARTY, { missingGlyphs: "error" }),
    ).rejects.toMatchObject({ code: "missing-glyph" });
    expect(warn).not.toHaveBeenCalled();
  });

  test("in another script is refused, or replaced if the app says so", async () => {
    await expect(write(ARABIC)).rejects.toMatchObject({
      code: "unsupported-text",
    });

    const warn = warnings();
    await write(ARABIC, { unsupportedText: "replace" });
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("tables of unusual shapes", () => {
  test("without rows has its column names", async () => {
    const { pages } = await read(tableOf([], { columnCount: 2 }));

    expect(textsOf(pages)).toEqual(["c0", "c1", "1 / 1"]);
  });

  test("without columns has a page with the title", async () => {
    const bytes = await write(tableOf([[], []]), { title: "Nothing" });

    expect(textsOf((await readPdf(bytes)).pages)).toEqual(["Nothing", "1 / 1"]);
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("without column names has its rows alone", async () => {
    const { pages } = await read(tableOf([["a"], ["b"]], { header: false }));

    expect(textsOf(pages)).toEqual(["a", "b", "1 / 1"]);
  });

  test("of one column fills the page", async () => {
    const [page] = await renderPdf(await write(tableOf([["a"]])));

    expect(page?.colorAt(557, 841.89 - 38)).toEqual([238, 241, 245]);
  });

  test("with a row of a kind it does not know prints its cells", async () => {
    const unknown = {
      kind: "note",
      cells: cellsOf(["from a later version"]),
    } as unknown as ExportRow;
    const table = tableOf([["a"]]);
    const { pages } = await read({ ...table, rows: [...table.rows, unknown] });

    expect(textsOf(pages)).toContain("from a later version");
  });

  test.each([
    ["on pages across", false],
    ["made smaller", true],
    ["by default", "auto"],
  ] as const)("of 60 columns has every cell, %s", async (_, fitToWidth) => {
    const rows = Array.from({ length: 40 }, (_unused, row) =>
      Array.from(
        { length: 60 },
        (_cell, column) => `${String(row)}x${String(column)}`,
      ),
    );
    const bytes = await write(tableOf(rows), {
      page: { fitToWidth, size: "A3" },
    });
    const { pages } = await readPdf(bytes);

    // The first column is on every page across, and no other is anywhere twice.
    const found = textsOf(pages).filter((text) => /^\d+x[1-9]\d*$/.test(text));
    expect(found).toHaveLength(40 * 59);
    expect(new Set(found)).toEqual(
      new Set(rows.flatMap((texts) => texts.slice(1))),
    );
    for (const { texts, width } of pages) {
      expect(texts.some(({ text }) => /^\d+x0$/.test(text))).toBe(true);
      for (const { x, width: own } of texts) {
        expect(x).toBeGreaterThanOrEqual(36);
        expect(x + own).toBeLessThanOrEqual(width - 36 + 0.1);
      }
    }
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("with a cell of 10,000 characters goes on over the pages", async () => {
    const words = Array.from({ length: 2000 }, (_, index) =>
      String(index).padStart(4, "0"),
    );
    const long = words.join(" ");
    expect(long.length).toBeGreaterThan(9998);
    const table = tableOf([["before", long, "after"]], { header: false });
    const { pages } = await read(table, { page: { size: "A5" } });

    expect(pages.length).toBeGreaterThan(1);
    const digits = contentOf(pages).replace(/\D/g, "");
    expect(digits).toBe(words.join(""));
    expect(contentOf(pages)).toContain("before");
    expect(contentOf(pages)).toContain("after");
  });

  test("with long unbroken words cuts them and loses none", async () => {
    const word = "Wm0123456789".repeat(100);
    const table = tableOf([[word, "short", word]], { header: false });
    const { pages } = await read(table);

    expect(contentOf(pages)).toBe(`${word}short${word}`);
    for (const { x, width } of pages.flatMap(({ texts }) => texts)) {
      expect(x + width).toBeLessThanOrEqual(595.28 - 36);
    }
  });
});

describe("the page", () => {
  const TABLE = tableOf([["a"]]);

  test("has the size and margins of the options", async () => {
    const { pages } = await read(TABLE, {
      page: {
        size: "Letter",
        orientation: "landscape",
        margin: { left: "1in" },
      },
    });

    expect(pages[0]).toMatchObject({ width: 792, height: 612 });
    expect(pages[0]?.texts[0]?.x).toBeCloseTo(72 + 5, 1);
  });

  test("lies on its side for more than six columns", async () => {
    const wide = await read(tableOf([Array.from("abcdefg")]));

    expect(wide.pages[0]).toMatchObject({ width: 841.89, height: 595.28 });
  });
});

describe("options that cannot be used", () => {
  test("throw when the writer is made", () => {
    expect(() => pdfWriter({ page: { margin: -1 } })).toThrow(PdfExportError);
    expect(() =>
      pdfWriter({ fonts: {} as { readonly regular: string } }),
    ).toThrow("pdfWriter: fonts has no regular font");
  });

  test("reject the export when it takes the table to tell", async () => {
    const page = { margin: 300 };

    await expect(write(tableOf([["a"]]), { page })).rejects.toMatchObject({
      code: "invalid-option",
    });
  });

  test("reject a page with room for its number alone", async () => {
    const page = { size: { width: 200, height: 90 } };

    await expect(write(tableOf([["a"]]), { page })).rejects.toThrow(
      "leave no room for the table",
    );
  });
});

describe("an export", () => {
  const ROWS = Array.from({ length: 4000 }, (_, index) => [
    `row ${String(index)}`,
    "text",
    "more text",
  ]);

  test("gives the same bytes at the same time", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-04") });
    const table = tableOf(ROWS.slice(0, 100));
    const options = { fonts: { regular: NOTO_SANS } };

    expect(await write(table, options)).toEqual(await write(table, options));
  });

  test("lets other work run in between", async () => {
    let turns = 0;
    const timer = setInterval(() => (turns += 1), 1);
    try {
      await write(tableOf(ROWS));
    } finally {
      clearInterval(timer);
    }

    expect(turns).toBeGreaterThan(3);
  });
});
