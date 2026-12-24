import { describe, expect, test } from "vitest";

import type { PdfColumnOptions } from "../src/index";
import { CONTEXT, read, tableOf, textsOf, write } from "./support/exports";
import { NOTO_SANS } from "./support/fontFiles";
import { renderPdf } from "./support/readPdf";

const LONG = "Deliver before noon and ring twice at the gate, then wait";

/** Where each column's name starts. */
async function startsOf(columns: Record<string, PdfColumnOptions>) {
  const { pages } = await read(tableOf([["a", "b", "c"]]), { columns });
  return ["c0", "c1", "c2"].map((name) =>
    Math.round(pages[0]?.texts.find(({ text }) => text === name)?.x ?? 0),
  );
}

describe("columns", () => {
  test("have the widths the app asks for", async () => {
    expect(
      await startsOf({
        c0: { width: 80 },
        c1: { width: "fill" },
        c2: { width: "1in" },
      }),
    ).toEqual([41, 121, 492]);
    expect(await startsOf({ c0: { width: "50%" } })).toEqual([41, 303, 433]);
  });

  test("have room for a character, however narrow they are to be", async () => {
    const table = tableOf([["ab", "cd"]], { header: false });
    const { pages } = await read(table, {
      columns: { c0: { width: 1 }, c1: { width: 1 } },
    });
    const cells = pages[0]?.texts.filter(({ text }) => /^[a-d]$/.test(text));

    expect(cells?.map(({ text }) => text).toSorted()).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
    for (const { text, x, width } of cells ?? []) {
      const start = "ab".includes(text) ? 36 : 55;
      expect(x).toBeGreaterThan(start);
      expect(x + width).toBeLessThan(start + 19);
    }
  });

  test("end a text past its lines in a mark, and only a row's", async () => {
    for (const fonts of [undefined, { regular: NOTO_SANS }]) {
      const table = tableOf([[LONG], ["short"]]);
      const names = table.columns.map((column) => ({
        ...column,
        header: LONG,
      }));
      const { pages } = await read(
        { ...table, columns: names },
        { fonts, columns: { c0: { width: 90, maxLines: 2 } } },
      );
      const texts = textsOf(pages).slice(0, -1);

      const lines = texts.filter((text) => text !== "short");
      expect(lines.filter((text) => text.endsWith("…"))).toEqual([
        lines.at(-1),
      ]);
      const cut = lines.slice(-2).join(" ").slice(0, -1);
      expect(LONG.startsWith(cut)).toBe(true);
      expect(lines.slice(0, -2).join(" ")).toBe(LONG);
      expect(texts).toContain("short");
    }
  });

  test("have styles between those of every cell and of a row", async () => {
    const [page] = await renderPdf(
      await write(tableOf([["a", "b"]]), {
        styles: { cell: { background: "#f00" }, stripe: "#0f0" },
        columns: { c1: { style: { background: "#00f" } } },
      }),
    );
    const [names, row] = [10, 28].map((down) => 841.89 - 36 - down);

    expect(page?.colorAt(38, row ?? 0)).toEqual([255, 0, 0]);
    expect(page?.colorAt(550, row ?? 0)).toEqual([0, 0, 255]);
    expect(page?.colorAt(550, names ?? 0)).toEqual([238, 241, 245]);
  });

  test("repeat on every page of a table that is split", async () => {
    const wide = tableOf([
      Array.from({ length: 12 }, (_, index) => `v${String(index)}`),
    ]);
    const columns = Object.fromEntries(
      wide.columns.map(({ id }) => [id, { width: 100 }]),
    );
    const { pages } = await read(wide, {
      page: { size: "A3", orientation: "portrait", fitToWidth: false },
      columns: { ...columns, c3: { width: 40, repeat: true } },
    });

    expect(pages.length).toBeGreaterThan(1);
    const texts = pages.map((page) => textsOf([page]));
    expect(texts.every((own) => own.includes("v3"))).toBe(true);
    expect(texts.filter((own) => own.includes("v0"))).toHaveLength(1);
  });

  test("have to be columns of the grid", async () => {
    const table = tableOf([["a"]]);
    const options = { columns: { amonut: { width: 80 } } } as const;
    const context = { ...CONTEXT, columnIds: ["c0", "hidden"] };

    await expect(write(table, options, context)).rejects.toMatchObject({
      code: "invalid-option",
      message: expect.stringContaining('"amonut"') as string,
    });
    const hidden = { columns: { hidden: { width: 80 } } } as const;
    await expect(write(table, hidden, context)).resolves.toBeDefined();
  });
});
