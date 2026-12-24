import type { ExportCell, ExportRow, ExportTable } from "@gridkitjs/core";
import { describe, expect, test } from "vitest";

import { measureColumns } from "./columnNeeds";
import {
  readTable,
  type RowKind,
  type TableReader,
  type TableRow,
} from "./tableRows";
import { finish, PLAIN, readerOf } from "./testing";

function cells(...texts: readonly string[]): readonly ExportCell[] {
  return texts.map((text) => ({ value: text, text }));
}

function tableOf(
  names: readonly string[],
  rows: readonly ExportRow[],
  rest: Partial<ExportTable> = {},
): ExportTable {
  return {
    columns: names.map((name) => ({
      id: name.toLowerCase(),
      header: name,
      type: "string",
      alignment: "left",
      width: 100,
    })),
    header: true,
    rows,
    footer: null,
    ...rest,
  };
}

function read(
  table: ExportTable,
  prepare = (text: string) => text,
  reader: Partial<TableReader> = {},
): readonly TableRow[] {
  return finish(
    readTable(table, { ...readerOf(table.columns), prepare, ...reader }),
  );
}

const WEST: ExportRow = {
  kind: "group",
  level: 1,
  groupId: "west",
  label: "Region: West",
  count: 2,
  cells: cells("", "30"),
};

describe("readTable", () => {
  test("has the names, the rows and the total in order", () => {
    const table = tableOf(
      ["Name", "Amount"],
      [
        WEST,
        { kind: "data", rowId: "1", cells: cells("Ann", "10") },
        { kind: "groupSummary", level: 1, cells: cells("", "30") },
      ],
      { footer: { kind: "total", cells: cells("", "99") } },
    );
    const rows = read(table);
    expect(
      rows.map((row) => [row.kind, ...row.cells.map(({ text }) => text)]),
    ).toEqual([
      ["header", "Name", "Amount"],
      ["group", "", "30"],
      ["data", "Ann", "10"],
      ["groupSummary", "", "30"],
      ["total", "", "99"],
    ]);
    expect(rows[1]?.label?.level).toBe(1);
  });

  test("puts a group's label before the aggregate in its cell", () => {
    const [, group] = read(tableOf(["Name", "Amount"], [WEST]));
    expect(group?.label?.cells.map(({ text }) => text)).toEqual([
      "Region: West",
      "Region: West  30",
    ]);
  });

  test("makes a link of a label whose aggregate is one", () => {
    const table = tableOf(["Name", "Amount"], [WEST]);
    const linksWith = (link?: string) => {
      const [, group] = read(table, undefined, {
        rowCells: () => [
          { text: "", style: PLAIN },
          { text: "30", style: PLAIN, link: "https://a.test/" },
        ],
        label: ({ label }) => ({ text: label, style: PLAIN, link }),
      });
      return group?.label?.cells.map((cell) => cell.link);
    };

    expect(linksWith()).toEqual([undefined, "https://a.test/"]);
    const own = "https://b.test/";
    expect(linksWith(own)).toEqual([own, own]);
  });

  test("reads a kind of row it does not know as a row of data", () => {
    const later = {
      ...{ kind: "subtotal", cells: cells("Half-way", "15") },
    } as unknown as ExportRow;
    const [, row] = read(tableOf(["Name", "Amount"], [later]));
    expect(row?.kind).toBe("data");
    expect(row?.cells.map(({ text }) => text)).toEqual(["Half-way", "15"]);
  });

  test("leaves the names out when the table has none", () => {
    expect(read(tableOf(["Name"], [], { header: false }))).toEqual([]);
  });

  test("has no rows without columns", () => {
    const row: ExportRow = { kind: "data", rowId: "1", cells: [] };
    expect(read(tableOf([], [row]))).toEqual([]);
  });

  test("says which row the cells, and which cell each text is for", () => {
    const asked: [RowKind, number][] = [];
    const places: string[] = [];
    const table = tableOf(
      ["Name", "Amount"],
      [WEST, { kind: "data", rowId: "17", cells: cells("Ann", "10") }],
      { footer: { kind: "total", cells: cells("", "99") } },
    );
    const reader = readerOf(table.columns);
    finish(
      readTable(table, {
        ...reader,
        rowCells: (kind, row, index) => {
          asked.push([kind, index]);
          return reader.rowCells(kind, row, index);
        },
        prepare: (text, _, { columnId, row }) => {
          places.push(`${columnId}/${row}`);
          return text;
        },
      }),
    );
    expect(asked).toEqual([
      ["header", 0],
      ["group", 0],
      ["data", 1],
      ["total", 2],
    ]);
    expect(new Set(places)).toEqual(
      new Set(
        ["header", "Region: West", "17", "total"].flatMap((row) => [
          `name/${row}`,
          `amount/${row}`,
        ]),
      ),
    );
  });

  test("keeps what a text was made into", () => {
    const [header] = read(tableOf(["Name"], []), (text) => text.toUpperCase());
    expect(header?.cells[0]?.text).toBe("NAME");
  });
});

describe("measureColumns", () => {
  const needs = (
    table: ExportTable,
    keepsLines = table.columns.map(() => false),
  ) => finish(measureColumns(read(table), keepsLines));

  test("takes the widest of names, cells and aggregates", () => {
    const table = tableOf(
      ["Name", "Id", "Sum"],
      [{ kind: "data", rowId: "1", cells: cells("Ann Smith", "1001", "5") }],
      { footer: { kind: "total", cells: cells("", "", "123 456") } },
    );
    const { columns, smallestFont } = needs(table);
    expect(columns.map(({ line, word }) => [line, word])).toEqual([
      [90, 50],
      [40, 40],
      [70, 30],
    ]);
    expect(smallestFont).toBe(10);
  });

  test("makes room for a label's words where it has one column", () => {
    const [beside] = needs(tableOf(["A", "B"], [WEST])).columns;
    // "Region:" and the indent of one level.
    expect(beside).toMatchObject({ line: 10, word: 82 });

    const alone: ExportRow = { ...WEST, cells: cells("", "") };
    const [across] = needs(tableOf(["A", "B"], [alone])).columns;
    expect(across).toMatchObject({ line: 10, word: 10 });
  });

  test("takes an image for a word as wide as it is asked to be", () => {
    const row: ExportRow = { kind: "data", rowId: "1", cells: cells("", "") };
    const image = { image: 0, width: undefined, height: 40, alt: "" };
    const rows = read(tableOf(["A", "B"], [row]), undefined, {
      rowCells: () => [
        { text: "", style: PLAIN, image },
        { text: "", style: PLAIN, image: { ...image, width: 70 } },
      ],
    });
    const { columns } = finish(measureColumns(rows, [false, true]));
    expect(columns).toEqual([
      { line: 40, word: 40, character: 10 },
      { line: 70, word: 70, character: 10 },
    ]);
  });

  test("has no font size in a table without text", () => {
    const { columns, smallestFont } = needs(tableOf([""], []));
    expect(columns).toEqual([{ line: 0, word: 0, character: 0 }]);
    expect(smallestFont).toBe(Infinity);
  });
});
