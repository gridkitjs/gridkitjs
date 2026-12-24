import {
  createGridController,
  defaultMessages,
  exportFile,
  type ExportTable,
  resolveExportWriters,
} from "@gridkitjs/core";
import { describe, expect, expectTypeOf, test } from "vitest";

import {
  type PdfCellContext,
  type PdfCellStyle,
  pdfWriter,
  type PdfWriterOptions,
} from "../src/index";
import { cellsOf, read, tableOf, write } from "./support/exports";
import { NOTO_SANS } from "./support/fontFiles";
import { checkSyntax, readPdf, renderPdf } from "./support/readPdf";

const TOP = 841.89 - 36;
/** How high a row of one line is: 9 points at 1.3, and the padding. */
const ROW = 9 * 1.3 + 6;

/** The colour at the left edge of a row, `row` counted from the names. */
async function rowColors(
  table: ExportTable,
  options: PdfWriterOptions,
  rows: readonly number[],
) {
  const [page] = await renderPdf(await write(table, options));
  return rows.map((row) => page?.colorAt(38, TOP - (row + 0.5) * ROW));
}

const GROUPED: ExportTable = tableOf([], {
  columnCount: 2,
  rows: [
    {
      kind: "group",
      level: 1,
      groupId: "west",
      label: "West",
      count: 1,
      cells: cellsOf(["", "30"]),
    },
    {
      kind: "data",
      rowId: "17",
      cells: cellsOf(["Ann", "30"]),
      row: { overdue: true },
    },
    { kind: "groupSummary", level: 1, cells: cellsOf(["", "30"]) },
  ],
  footer: { kind: "total", cells: cellsOf(["", "99"]) },
});

describe("cellStyle", () => {
  test("is asked once for each cell, in order", async () => {
    const asked: unknown[][] = [];
    await write<{ readonly overdue: boolean }>(GROUPED, {
      cellStyle: ({ column, cell, rowKind, row, rowId, rowIndex, level }) => {
        const { id } = column;
        asked.push([rowKind, id, cell.text, row, rowId, rowIndex, level]);
        return undefined;
      },
    });

    const row = { overdue: true };
    expect(asked).toEqual([
      ["group", "c0", "West", undefined, undefined, 0, 1],
      ["group", "c0", "", undefined, undefined, 0, 1],
      ["group", "c1", "30", undefined, undefined, 0, 1],
      ["data", "c0", "Ann", row, "17", 1, 0],
      ["data", "c1", "30", row, "17", 1, 0],
      ["groupSummary", "c0", "", undefined, undefined, 2, 1],
      ["groupSummary", "c1", "30", undefined, undefined, 2, 1],
      ["total", "c0", "", undefined, undefined, 3, 0],
      ["total", "c1", "99", undefined, undefined, 3, 0],
    ]);
  });

  test("goes over every other style", async () => {
    const options: PdfWriterOptions = {
      styles: { stripe: "#0f0", data: { background: "#00f" } },
      cellStyle: ({ rowId }) =>
        rowId === "r1" ? { background: "#f00" } : undefined,
    };
    const table = tableOf([["a"], ["b"], ["c"], ["d"]]);

    expect(await rowColors(table, options, [1, 2, 3])).toEqual([
      [0, 0, 255],
      [255, 0, 0],
      [0, 0, 255],
    ]);
  });

  test("changes how text is drawn, with any face", async () => {
    const bytes = await write(tableOf([["Нарачки", "Скопје"]]), {
      fonts: { regular: NOTO_SANS },
      cellStyle: ({ column }) =>
        column.id === "c1"
          ? { italic: true, bold: true, fontSize: 18, align: "right" }
          : undefined,
    });
    const [page] = (await readPdf(bytes)).pages;
    const text = page?.texts.find((found) => found.text === "Скопје");

    expect(text?.fontSize).toBe(18);
    expect((text?.x ?? 0) + (text?.width ?? 0)).toBeCloseTo(595.28 - 36 - 5, 0);
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("styles the label of a group", async () => {
    const { pages } = await read(GROUPED, {
      cellStyle: ({ rowKind, cell }) =>
        rowKind === "group" && cell.text === "West" ? { fontSize: 13 } : {},
    });
    const sizeOf = (name: string) =>
      pages[0]?.texts.find(({ text }) => text === name)?.fontSize;

    expect(sizeOf("West")).toBe(13);
    expect(sizeOf("Ann")).toBe(9);
  });

  test("names itself, the field and the cell when it is wrong", async () => {
    const wrong = (style: object) =>
      write(GROUPED, { cellStyle: () => style, styles: {} });

    await expect(wrong({ color: "red" })).rejects.toThrow(
      'pdfWriter: the color cellStyle returned for column "c0", row "West" is "red", which is not a color',
    );
    await expect(wrong({ backgroundColor: "#fff" })).rejects.toThrow(
      'the backgroundColor cellStyle returned for column "c0", row "West" is not something a style has.',
    );
  });

  test("rejects the export with what it throws", async () => {
    const error = new Error("No such order.");
    const cellStyle = () => {
      throw error;
    };

    await expect(write(GROUPED, { cellStyle })).rejects.toBe(error);
  });

  test("gets the app's own rows, to be read only", () => {
    interface Order {
      readonly overdue: boolean;
    }
    pdfWriter<Order>({
      cellStyle: (context) => {
        expectTypeOf(context).toEqualTypeOf<PdfCellContext<Order>>();
        expectTypeOf(context.row).toEqualTypeOf<Order | undefined>();
        return undefined;
      },
    });
    const change = (context: PdfCellContext<Order>) => {
      // @ts-expect-error -- what a function gets is read, never written
      context.rowIndex = 1;
      // @ts-expect-error -- a cell's text as well
      context.cell.text = "";
    };
    expect(change).toBeDefined();
    // @ts-expect-error -- a color is written with its digits
    const style: PdfCellStyle = { color: "red" };
    expect(style).toBeDefined();
  });
});

describe("styles", () => {
  test("stripe every second row of data", async () => {
    const rows = await rowColors(
      { ...tableOf([["a"], ["b"], ["c"], ["d"]]) },
      { styles: { stripe: "#0f0" } },
      [1, 2, 3, 4],
    );

    expect(rows).toEqual([
      [255, 255, 255],
      [0, 255, 0],
      [255, 255, 255],
      [0, 255, 0],
    ]);
  });

  test("draw no line, a line under each row, or one around each cell", async () => {
    const redAt = async (borders: "none" | "rows" | "all") => {
      const [page] = await renderPdf(
        await write(tableOf([["a", "b"]]), {
          styles: {
            borders,
            borderColor: "#f00",
            header: { background: "#fff" },
          },
          page: { size: { width: 236, height: 200 } },
        }),
      );
      // Where a line is drawn, a pixel has some red in it.
      const isRed = (x: number, y: number) =>
        [-1, 0, 1].some((off) =>
          [
            [x + off, y],
            [x, y + off],
          ].some(([left = 0, bottom = 0]) => {
            const [red = 0, green = 0] = page?.colorAt(left, bottom) ?? [];
            return red - green > 40;
          }),
        );
      const middle = 164 - ROW / 2;
      return {
        top: isRed(60, 164),
        under: isRed(60, 164 - ROW),
        between: isRed(118, middle),
        side: isRed(36, middle),
      };
    };

    const none = { top: false, under: false, between: false, side: false };
    expect(await redAt("none")).toEqual(none);
    expect(await redAt("rows")).toEqual({ ...none, under: true });
    expect(await redAt("all")).toEqual({
      top: true,
      under: true,
      between: true,
      side: true,
    });
  });

  test("refuse padding that leaves no room for text", async () => {
    await expect(
      write(tableOf([["a"]]), { styles: { cellPadding: "10cm" } }),
    ).rejects.toThrow("styles.cellPadding leaves no room for any text.");
  });

  test("refuse text higher than a page", async () => {
    await expect(
      write(tableOf([["a"]]), { styles: { data: { fontSize: 700 } } }),
    ).rejects.toThrow("Make fontSize or styles.cellPadding smaller");
  });
});

test("an export leaves the grid and its rows as they were", async () => {
  const orders = [
    { id: 1, amount: -5 },
    { id: 2, amount: 7 },
  ];
  const controller = createGridController({
    dataSource: orders,
    getRowId: ({ id }) => String(id),
    columns: [{ field: "id" }, { field: "amount", type: "number" }],
  });
  const view = controller.getView();
  const state = controller.getState();
  const before = structuredClone({ orders, state });
  let changes = 0;
  controller.subscribe(() => (changes += 1));

  const rows: unknown[] = [];
  const writer = pdfWriter<(typeof orders)[number]>({
    cellStyle: ({ row }) => {
      rows.push(row);
      return row !== undefined && row.amount < 0
        ? { color: "#b00020" }
        : undefined;
    },
  });
  const options = controller.getOptions();
  await exportFile(
    { view, state, options, messages: defaultMessages },
    writer,
    {},
    resolveExportWriters([writer]),
  );

  expect(new Set(rows)).toEqual(new Set(orders));
  expect(rows[0]).toBe(orders[0]);
  expect(changes).toBe(0);
  expect(controller.getView()).toBe(view);
  expect(controller.getState()).toBe(state);
  expect({ orders, state }).toEqual(before);
});
