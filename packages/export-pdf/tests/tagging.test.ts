import {
  buildExportTable,
  createGridController,
  defaultMessages,
  type ExportGroupRow,
  type ExportTable,
} from "@gridkitjs/core";
import { describe, expect, test } from "vitest";

import { pdfWriter, type PdfWriterOptions } from "../src/index";
import { cellsOf, tableOf, write } from "./support/exports";
import { NOTO_SANS } from "./support/fontFiles";
import { JPEG } from "./support/imageFiles";
import { checkSyntax, readObjects, readPdf } from "./support/readPdf";
import {
  type ElementRead,
  elementsOf,
  readAloud,
  readStructure,
} from "./support/readStructure";

const typesOf = ({ children }: ElementRead) => children.map(({ type }) => type);

/** What the cells of a row read. */
const cellTexts = (row: ElementRead) => row.children.map(readAloud);

const structureOf = async <Row>(
  table: ExportTable,
  options?: PdfWriterOptions<Row>,
) => readStructure(await write(table, options));

/** The rows of every table there is, each as what its cells read. */
const rowsIn = (element: ElementRead) =>
  elementsOf(element, "TR").map(cellTexts);

const widthOf = (row: ElementRead) =>
  row.children.reduce(
    (sum, { attributes }) => sum + Number(attributes.ColSpan ?? 1),
    0,
  );

const NAMES = ["c0", "c1", "c2"];
const HOME = "https://example.com/";

describe("a grouped grid on several pages", () => {
  const REGIONS = ["North", "South", "West"];

  const groupedTable = () => {
    const controller = createGridController({
      dataSource: Array.from({ length: 90 }, (_, index) => ({
        id: 1000 + index,
        note: index % 5 === 0 ? "" : `Note ${String(index)}`,
        region: REGIONS[index % REGIONS.length],
        amount: index * 10.5,
      })),
      getRowId: ({ id }) => String(id),
      columns: [
        { field: "id", type: "number", format: { useGrouping: false } },
        { field: "note", label: "Note" },
        { field: "region", label: "Region" },
        { field: "amount", label: "Amount", type: "number" },
      ],
      locale: "en-GB",
      defaultGroupBy: [{ columnId: "region" }],
      aggregates: [{ columnId: "amount", fn: "sum" }],
    });
    return buildExportTable({
      view: controller.getView(),
      state: controller.getState(),
      options: controller.getOptions(),
      messages: defaultMessages,
    });
  };

  test("is one table with every cell of it, in order", async () => {
    const table = groupedTable();
    const bytes = await write(table, { title: "Orders" });
    const { root } = await readStructure(bytes);
    expect((await readPdf(bytes)).pages.length).toBeGreaterThan(2);
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });

    expect(root.type).toBe("Document");
    expect(typesOf(root)).toEqual(["H1", "Table"]);
    const [, own] = root.children;
    if (own === undefined) throw new Error("There is no table.");
    expect(typesOf(own)).toEqual(["THead", "TBody", "TFoot"]);

    const textsOf = (cells: readonly { readonly text: string }[]) =>
      cells.map(({ text }) => text);
    expect(rowsIn(own)).toEqual([
      table.columns.map(({ header }) => header),
      ...table.rows.map((row) =>
        row.kind === "group"
          ? [row.label, ...textsOf(row.cells.slice(3))]
          : textsOf(row.cells),
      ),
      textsOf(table.footer?.cells ?? []),
    ]);
  });

  test("ties its headings to their columns and rows", async () => {
    const { root } = await structureOf(groupedTable());
    const headings = elementsOf(root, "TH").map((cell) => [
      readAloud(cell),
      cell.attributes,
    ]);

    expect(headings).toEqual([
      ...["id", "Note", "Region", "Amount"].map((name) => [
        name,
        { O: "Table", Scope: "Column" },
      ]),
      ...REGIONS.map((region) => [
        `Region: ${region}`,
        { O: "Table", Scope: "Row", ColSpan: 3 },
      ]),
    ]);
    expect(new Set(elementsOf(root, "TR").map(widthOf))).toEqual(new Set([4]));
  });

  test("leaves out what is repeated on every page", async () => {
    const { artifacts } = await structureOf(groupedTable());
    const names = ["id", "Note", "Region", "Amount"];
    const { length } = artifacts;

    expect(artifacts).toEqual(
      artifacts.map((_, index) => [
        ...(index === 0 ? [] : names),
        `${String(index + 1)} / ${String(length)}`,
      ]),
    );
  });
});

describe("a table that is split across pages", () => {
  const group: ExportGroupRow = {
    kind: "group",
    level: 0,
    groupId: "west",
    label: "West",
    count: 2,
    cells: cellsOf(["", "", "", "", "", "sum", "", ""]),
  };
  const rows = ["a", "b"].map((row) =>
    Array.from({ length: 8 }, (_, column) => row + String(column)),
  );
  const table = tableOf(rows);
  const options: PdfWriterOptions = {
    page: { size: { width: 300, height: 300 }, fitToWidth: false },
    columns: Object.fromEntries(
      table.columns.map(({ id }) => [id, { width: 70 }]),
    ),
  };

  test("has each cell once, in the row it belongs to", async () => {
    const bytes = await write(table, options);
    const { root, artifacts } = await readStructure(bytes);

    expect(artifacts.length).toBe(4);
    expect(rowsIn(root)).toEqual([
      table.columns.map(({ header }) => header),
      ...rows,
    ]);
    // The first column is on every page across.
    expect(artifacts.map((texts) => texts.slice(0, -1))).toEqual([
      [],
      ...[1, 2, 3].map(() => ["c0", "a0", "b0"]),
    ]);
  });

  test("has as many columns in the header of a group", async () => {
    const { root } = await structureOf(
      { ...table, rows: [group, ...table.rows] },
      options,
    );
    const [, header] = elementsOf(root, "TR");

    expect(header && widthOf(header)).toBe(8);
    expect(header && cellTexts(header).filter((text) => text !== "")).toEqual([
      "West",
      "sum",
    ]);
  });

  test("links what it repeats to the same place", async () => {
    const { root } = await structureOf(table, {
      ...options,
      cellContent: ({ column }) =>
        column.id === "c0" ? { kind: "link", href: HOME } : undefined,
    });

    expect(
      elementsOf(root, "Link").map((link) => [readAloud(link), link.links]),
    ).toEqual(["a0", "b0"].map((text) => [text, Array(4).fill(HOME)]));
  });
});

describe("a row that goes on over pages", () => {
  const words = Array.from({ length: 80 }, (_, index) => `w${String(index)}`);
  const table = tableOf([
    ["before", "x"],
    [words.join("\n"), "short"],
    ["after", "y"],
  ]);
  const page = { size: { width: 300, height: 300 } };

  test("is one row, whose cells read from page to page", async () => {
    const { root } = await structureOf(table, { page });
    const [, , long] = elementsOf(root, "TR");

    expect(elementsOf(root, "TR")).toHaveLength(4);
    expect(long?.children[0]?.texts.length).toBeGreaterThan(2);
    expect(long && cellTexts(long)).toEqual([words.join(" "), "short"]);
  });

  test("has one link for all of a cell", async () => {
    const { root } = await structureOf(table, {
      page,
      cellContent: ({ rowIndex, column }) =>
        rowIndex === 1 && column.id === "c0"
          ? { kind: "link", href: HOME }
          : undefined,
    });
    const [link, ...others] = elementsOf(root, "Link");

    expect(others).toEqual([]);
    expect(link?.texts.length).toBeGreaterThan(2);
    expect(link?.links).toEqual(link?.texts.map(() => HOME));
  });
});

describe("what is above and around the table", () => {
  test("is a heading, and lines of text under it", async () => {
    const { root } = await structureOf(tableOf([["a"]]), {
      title: "Orders ".repeat(30).trim(),
      subtitle: "All of them",
      timestamp: new Date("2026-03-04T05:06:00Z"),
    });

    expect(typesOf(root)).toEqual(["H1", "P", "P", "Table"]);
    const [title, subtitle, timestamp] = root.children.map(readAloud);
    expect(title).toBe("Orders ".repeat(30).trim());
    expect(subtitle).toBe("All of them");
    expect(timestamp).toContain("2026");
  });

  test("is one heading when it takes pages of its own", async () => {
    const title = "A title of several words. ".repeat(300).trim();
    const { root } = await structureOf(tableOf([["a"]]), { title });
    const [heading] = root.children;

    expect(typesOf(root)).toEqual(["H1", "Table"]);
    expect(heading && readAloud(heading)).toBe(title);
  });

  test("is left out in the header and the footer of a page", async () => {
    const { root, artifacts } = await structureOf(tableOf([["a"]]), {
      pageHeader: {
        left: "ACME",
        right: { kind: "image", source: JPEG, height: 10, alt: "Logo" },
      },
    });

    expect(artifacts).toEqual([["ACME", "1 / 1"]]);
    expect(elementsOf(root, "Figure")).toEqual([]);
  });
});

describe("links and images", () => {
  test("a link is in its cell, and says where it leads from", async () => {
    const bytes = await write(tableOf([["Order 17", "b"]]), {
      cellContent: ({ column }) =>
        column.id === "c0" ? { kind: "link", href: HOME } : undefined,
    });
    const { root } = await readStructure(bytes);
    const [cell, other] = elementsOf(root, "TD");

    expect(cell && typesOf(cell)).toEqual(["Link"]);
    expect(cell?.children[0]).toMatchObject({
      texts: ["Order 17"],
      links: [HOME],
    });
    expect(other).toMatchObject({ texts: ["b"], children: [] });
    const { trailer, objectOf } = await readObjects(bytes);
    const at = (value: unknown, ...keys: readonly (string | number)[]) =>
      keys.reduce<unknown>((found, key) => {
        const next = (found as Record<string | number, unknown>)[key];
        return typeof next === "string" && next.endsWith(" R")
          ? objectOf(next)
          : next;
      }, value);
    const page = at(trailer, "/Root", "/Pages", "/Kids", 0);
    expect(at(page, "/Annots", 0, "/Contents")).toBe("u:Order 17");
    expect(at(page, "/Tabs")).toBe("/S");
  });

  test("an image is a figure with its text and its place", async () => {
    const { root } = await structureOf(tableOf([["a"], ["b"]]), {
      cellContent: ({ rowIndex }) => ({
        kind: "image",
        source: JPEG,
        height: 20,
        alt: rowIndex === 0 ? "Црвен ѕид" : "",
      }),
    });
    const [first, second] = elementsOf(root, "TD");
    const [figure] = elementsOf(root, "Figure");

    expect(first && typesOf(first)).toEqual(["Figure"]);
    expect(figure?.alt).toBe("Црвен ѕид");
    expect(figure?.attributes.O).toBe("Layout");
    const [left = 0, bottom = 0, right = 0, top = 0] = figure?.attributes
      .BBox as readonly number[];
    expect(top - bottom).toBeCloseTo(20, 1);
    expect(right).toBeGreaterThan(left);
    expect(second?.children).toEqual([]);
  });

  test("an image needs a text, if only an empty one", async () => {
    const image = { kind: "image", source: JPEG, height: 20 } as const;
    const alt = undefined as unknown as string;

    await expect(
      write(tableOf([["a"]]), { cellContent: () => ({ ...image, alt }) }),
    ).rejects.toMatchObject({
      code: "invalid-option",
      message:
        'pdfWriter: the alt of the image in column "c0", row "r0" is undefined, and has to be a text, "" for none.',
    });
  });
});

describe("a table of many cells", () => {
  const tableWith = (rowCount: number) =>
    tableOf(
      Array.from({ length: rowCount }, (_, row) =>
        Array.from({ length: 20 }, (_cell, column) =>
          column === 0 ? String(row) : "",
        ),
      ),
    );
  const tablesOf = async (rowCount: number) => {
    const { root } = await structureOf(tableWith(rowCount));
    return elementsOf(root, "Table");
  };

  test("is one up to 20,000", async () => {
    expect(await tablesOf(990)).toHaveLength(1);
  }, 30_000);

  test("goes on in another after that, with its column names", async () => {
    const tables = await tablesOf(1100);

    expect(tables.map(typesOf)).toEqual([
      ["THead", "TBody"],
      ["THead", "TBody"],
    ]);
    const [first, second] = tables.map(rowsIn);
    expect(first?.length).toBeGreaterThanOrEqual(1000);
    expect(second?.[0]).toEqual(first?.[0]);
    expect(
      [...(first?.slice(1) ?? []), ...(second?.slice(1) ?? [])].map(([id]) =>
        String(id),
      ),
    ).toEqual(Array.from({ length: 1100 }, (_, row) => String(row)));
  }, 30_000);
});

describe("tables of unusual shapes", () => {
  test("without rows has its column names", async () => {
    const { root } = await structureOf(tableOf([], { columnCount: 3 }));

    expect(rowsIn(root)).toEqual([NAMES]);
  });

  test("without column names has its rows", async () => {
    const { root } = await structureOf(tableOf([["a"]], { header: false }));

    expect(rowsIn(root)).toEqual([["a"]]);
  });

  test("without columns is no table", async () => {
    const { root } = await structureOf(tableOf([]), { title: "Nothing" });

    expect(typesOf(root)).toEqual(["H1"]);
  });
});

describe("tagged: false", () => {
  test("leaves the structure out and nothing else", async () => {
    const table = tableOf(NAMES.map((name) => [name, "b"]));
    const options = {
      fonts: { regular: NOTO_SANS },
      metadata: { creationDate: new Date(0) },
      cellContent: () => ({ kind: "link", href: HOME }) as const,
    };
    const tagged = await write(table, options);
    const plain = await write(table, { ...options, tagged: false });

    expect(plain.length).toBeLessThan(tagged.length);
    expect(await checkSyntax(plain)).toMatchObject({ exitCode: 0 });
    expect(await readPdf(plain)).toMatchObject({
      pages: (await readPdf(tagged)).pages,
    });
    const { trailer, objectOf } = await readObjects(plain);
    const catalog = objectOf(String(trailer["/Root"]));
    expect(catalog).not.toHaveProperty("/StructTreeRoot");
    expect(catalog).not.toHaveProperty("/MarkInfo");
  });

  test("is the only other value", () => {
    expect(() => pdfWriter({ tagged: "no" as unknown as boolean })).toThrow(
      'pdfWriter: tagged is "no", and has to be true or false.',
    );
  });
});
