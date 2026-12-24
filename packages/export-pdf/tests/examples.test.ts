import {
  createGridController,
  defaultMessages,
  exportFile,
  type ExportWriter,
  resolveExportWriters,
} from "@gridkitjs/core";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { pdfWriter } from "../src/index";
import { textsOf } from "./support/exports";
import { NOTO_SANS, NOTO_SANS_BOLD } from "./support/fontFiles";
import { checkSyntax, readPdf, renderPdf } from "./support/readPdf";

/** The options an app is most likely to start from, each as it would write it. */

interface Order {
  readonly id: number;
  readonly customer: string;
  readonly amount: number;
  readonly notes: string;
  /** Not exported. */
  readonly overdue: boolean;
  readonly url: string;
}

const orders = Array.from({ length: 120 }, (_, index): Order => ({
  id: index + 1,
  customer: `Customer ${String(index + 1)}`,
  amount: index === 1 ? -20 : 100 + index,
  notes: "Leave it at the front desk, please, and ring the bell twice. ".repeat(
    index === 0 ? 30 : 1,
  ),
  overdue: index === 2,
  url: `https://example.com/orders/${String(index + 1)}`,
}));

const MANY = Array.from({ length: 20 }, (_, index) => ({
  field: "customer" as const,
  id: `extra${String(index)}`,
  width: 120,
}));

const gridOf = (columns: "few" | "many" = "few") =>
  createGridController<Order>({
    dataSource: orders,
    getRowId: ({ id }) => String(id),
    columns: [
      { field: "id", type: "number" },
      { field: "customer" },
      { field: "amount", type: "number" },
      { field: "notes" },
      ...(columns === "many" ? MANY : []),
    ],
    locale: "en-GB",
  });

async function exportWith(
  writer: ExportWriter,
  controller = gridOf(),
  options: { fileName?: string; signal?: AbortSignal } = {},
) {
  const file = await exportFile(
    {
      view: controller.getView(),
      state: controller.getState(),
      options: controller.getOptions(),
      messages: defaultMessages,
    },
    writer,
    options,
    resolveExportWriters([writer]),
  );
  if (file === null || typeof file.content === "string") {
    throw new Error("Expected the file's bytes.");
  }
  const bytes = file.content;
  expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  const { pages } = await readPdf(bytes);
  return { fileName: file.fileName, bytes, pages, texts: textsOf(pages) };
}

const FONT_FILES = new Map([
  ["/fonts/NotoSans-Regular.ttf", NOTO_SANS],
  ["/fonts/NotoSans-Bold.ttf", NOTO_SANS_BOLD],
]);

beforeEach(() => {
  vi.stubGlobal("fetch", (address: string) => {
    const bytes = FONT_FILES.get(address);
    return Promise.resolve(
      bytes === undefined
        ? new Response(null, { status: 404 })
        : new Response(new Uint8Array(bytes)),
    );
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("no options", async () => {
  const { texts } = await exportWith(pdfWriter());

  for (const { customer } of orders) expect(texts).toContain(customer);
});

test("a font for text the built-in ones cannot draw", async () => {
  const { texts } = await exportWith(
    pdfWriter({
      fonts: {
        regular: "/fonts/NotoSans-Regular.ttf",
        bold: "/fonts/NotoSans-Bold.ttf",
      },
      title: "Нарачки",
    }),
  );

  expect(texts[0]).toBe("Нарачки");
});

test("styles and links from a field the grid does not export", async () => {
  const { bytes, pages } = await exportWith(
    pdfWriter<Order>({
      cellStyle: ({ column, cell, row }) => {
        if (row?.overdue) return { background: "#fdecea" };
        return column.id === "amount" && Number(cell.value) < 0
          ? { color: "#b00020" }
          : undefined;
      },
      cellContent: ({ column, row }) =>
        column.id === "id" && row ? { kind: "link", href: row.url } : undefined,
    }),
  );

  const links = pages.flatMap((page) => page.links);
  expect(links.map(({ address }) => address)).toEqual(
    orders.map(({ url }) => url),
  );
  const index = pages.findIndex((page) =>
    page.texts.some(({ text }) => text === "Customer 3"),
  );
  const overdue = pages[index]?.texts.find(({ text }) => text === "Customer 3");
  const drawn = (await renderPdf(bytes))[index];
  expect(drawn?.colorAt((overdue?.x ?? 0) - 2, (overdue?.y ?? 0) + 2)).toEqual([
    0xfd, 0xec, 0xea,
  ]);
});

test("a wide table, split across pages with its first column on each", async () => {
  const { pages } = await exportWith(
    pdfWriter({
      page: {
        size: "A3",
        orientation: "landscape",
        margin: "15mm",
        fitToWidth: false,
      },
      columns: {
        id: { width: 40, repeat: true },
        notes: { width: "fill", maxLines: 4 },
      },
      pageHeader: ({ page, title }) =>
        page === 1 ? undefined : { left: title },
      pageFooter: ({ page, pageCount }) => ({
        center: `${String(page)} / ${String(pageCount)}`,
      }),
    }),
    gridOf("many"),
    { fileName: "orders" },
  );

  expect(pages.length).toBeGreaterThan(2);
  for (const [index, page] of pages.entries()) {
    const texts = page.texts.map(({ text }) => text);
    expect(texts).toContain("id");
    expect(texts).toContain(`${String(index + 1)} / ${String(pages.length)}`);
  }
  expect(textsOf(pages).some((text) => text.endsWith("…"))).toBe(true);
});

test("on a server, with a time limit", async () => {
  const readFile = (path: string) => {
    expect(path).toBe("fonts/NotoSans-Regular.ttf");
    return Promise.resolve(NOTO_SANS);
  };
  const writer = pdfWriter<Order>({
    fonts: { regular: () => readFile("fonts/NotoSans-Regular.ttf") },
  });
  const { fileName, texts } = await exportWith(writer, gridOf(), {
    fileName: "orders",
    signal: AbortSignal.timeout(30_000),
  });

  expect(fileName).toBe("orders.pdf");
  expect(texts).toContain("Customer 120");
});
