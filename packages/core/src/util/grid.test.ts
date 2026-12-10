import { describe, expect, expectTypeOf, test } from "vitest";

import type { ColumnDefinition, FieldDefinition } from "../types";
import {
  accessDotted,
  alignmentForType,
  buildKeyShortcuts,
  defineColumnsFromRows,
  resolveColumnHeader,
  resolveColumnHeaderText,
  resolveColumnLabel,
  resolveRowId,
} from "./grid";

interface Application {
  Id: number;
  Name: string;
  Owner: { Name: string };
}

interface SampleRow {
  Id: number;
  Tags: readonly string[];
  CreatedAt: Date;
  Application: Application;
}

/**
 * One row, built fresh. A function rather than an index into `sampleRows`,
 * which `noUncheckedIndexedAccess` types as possibly undefined.
 */
function sampleRow(): SampleRow {
  return {
    Id: 1,
    Tags: ["a"],
    CreatedAt: new Date(0),
    Application: { Id: 9, Name: "Portal", Owner: { Name: "Ada" } },
  };
}

const sampleRows: readonly SampleRow[] = [sampleRow()];

function fieldsOf(columns: readonly { field: string }[]): string[] {
  return columns.map((column) => column.field);
}

describe("defineColumnsFromRows", () => {
  test("derives one column per field, in key order", () => {
    const columns = defineColumnsFromRows([{ Id: 1, Name: "a" }]);

    expect(fieldsOf(columns)).toEqual(["Id", "Name"]);
  });

  test("flattens a nested object without emitting the object itself", () => {
    const columns = defineColumnsFromRows(sampleRows);

    expect(fieldsOf(columns)).toEqual([
      "Id",
      "Tags",
      "CreatedAt",
      "Application.Id",
      "Application.Name",
    ]);
  });

  test("skips objects nested more than one level deep", () => {
    const columns = defineColumnsFromRows([
      { Application: { Owner: { Name: "Ada" }, Id: 9 } },
    ]);

    expect(fieldsOf(columns)).toEqual(["Application.Id"]);
  });

  test("contributes nothing for an object with no leaf properties", () => {
    const columns = defineColumnsFromRows([
      { Id: 1, Application: { Owner: { Name: "Ada" } } },
    ]);

    expect(fieldsOf(columns)).toEqual(["Id"]);
  });

  test("treats arrays and dates as single cell values", () => {
    const columns = defineColumnsFromRows([
      { Tags: ["a", "b"], CreatedAt: new Date(0) },
    ]);

    expect(fieldsOf(columns)).toEqual(["Tags", "CreatedAt"]);
  });

  test("treats null as a leaf rather than something to drill into", () => {
    const columns = defineColumnsFromRows([{ Id: 1, Application: null }]);

    expect(fieldsOf(columns)).toEqual(["Id", "Application"]);
  });

  test("unions sparse rows in first-seen order without duplicates", () => {
    const columns = defineColumnsFromRows([
      { Id: 1, Name: "a" },
      { Id: 2, Status: "ok" },
      { Id: 3, Name: "b" },
    ]);

    expect(fieldsOf(columns)).toEqual(["Id", "Name", "Status"]);
  });

  test("returns nothing for empty input or rows that are not objects", () => {
    expect(defineColumnsFromRows([])).toEqual([]);
    expect(defineColumnsFromRows(["a", "b"])).toEqual([]);
  });
});

describe("ColumnDefinition", () => {
  test("is a FieldDefinition, with the shared fields as it declares them", () => {
    expectTypeOf<ColumnDefinition<SampleRow>>().toExtend<
      FieldDefinition<SampleRow>
    >();
    expectTypeOf<ColumnDefinition<SampleRow, string | object>>().toExtend<
      FieldDefinition<SampleRow>
    >();
    expectTypeOf<
      Pick<ColumnDefinition<SampleRow>, keyof FieldDefinition<SampleRow>>
    >().toEqualTypeOf<FieldDefinition<SampleRow>>();
  });

  test("takes a shared definition spread with the grid's own settings", () => {
    const id = {
      field: "Id",
      label: "Identifier",
      type: "number",
    } satisfies FieldDefinition<SampleRow>;
    const column: ColumnDefinition<SampleRow> = { ...id, width: 80 };

    expect(column).toEqual({
      field: "Id",
      label: "Identifier",
      type: "number",
      width: 80,
    });
  });

  test("widens to a richer node type, as @gridkitjs/react relies on", () => {
    // Stands in for ReactNode so this package stays framework-agnostic.
    const widened: readonly ColumnDefinition<SampleRow, string | object>[] =
      defineColumnsFromRows(sampleRows);

    expect(widened).toHaveLength(5);
  });

  test("accepts a headerTemplate as either content or a lazy function", () => {
    const columns: readonly ColumnDefinition<SampleRow>[] = [
      { field: "Id", headerTemplate: "Identifier" },
      { field: "Application.Name", headerTemplate: () => "App name" },
    ];
    const [, lazy] = columns;

    expect(typeof lazy?.headerTemplate).toBe("function");
  });

  test("calls cellTemplate with the value, its row and the row index", () => {
    const row = sampleRow();
    const column: ColumnDefinition<SampleRow> = {
      field: "Application.Name",
      cellTemplate: ({ value, row: given, rowIndex }) =>
        `${String(rowIndex)}:${String(value)}:${String(given.Id)}`,
    };

    expect(
      column.cellTemplate?.({
        value: accessDotted(row, column.field),
        row,
        rowIndex: 0,
        datasetIndex: 0,
        rowId: "1",
        selected: false,
      }),
    ).toBe("0:Portal:1");
  });

  test("hands a cellTemplate its row's id and whether it is selected", () => {
    const column: ColumnDefinition<SampleRow> = {
      field: "Id",
      cellTemplate: ({ rowId, selected }) => `${rowId}:${String(selected)}`,
    };

    expect(
      column.cellTemplate?.({
        value: 1,
        row: sampleRow(),
        rowIndex: 0,
        datasetIndex: 0,
        rowId: "app-1",
        selected: true,
      }),
    ).toBe("app-1:true");
  });

  test("widens cellTemplate with the node type, as a header does", () => {
    const marker = { node: true };
    const column: ColumnDefinition<SampleRow, string | object> = {
      field: "Id",
      cellTemplate: () => marker,
    };

    expect(
      column.cellTemplate?.({
        value: 1,
        row: sampleRow(),
        rowIndex: 0,
        datasetIndex: 0,
        rowId: "0",
        selected: false,
      }),
    ).toBe(marker);
  });

  test("accepts an optional wrap config, unread by core itself", () => {
    const column: ColumnDefinition<SampleRow> = {
      field: "Id",
      wrap: { header: true, cells: true },
    };

    expect(column.wrap).toEqual({ header: true, cells: true });
  });

  test("accepts optional cellClassName and headerClassName, unused by core itself", () => {
    const column: ColumnDefinition<SampleRow> = {
      field: "Id",
      cellClassName: "italic",
      headerClassName: "italic",
    };

    expect(column.cellClassName).toBe("italic");
    expect(column.headerClassName).toBe("italic");
  });
});

describe("alignmentForType", () => {
  test("aligns every numeric type right", () => {
    expect(alignmentForType("number")).toBe("right");
    expect(alignmentForType("decimal")).toBe("right");
    expect(alignmentForType("currency")).toBe("right");
    expect(alignmentForType("percent")).toBe("right");
  });

  test("aligns everything else left", () => {
    expect(alignmentForType("string")).toBe("left");
    expect(alignmentForType("boolean")).toBe("left");
    expect(alignmentForType("date")).toBe("left");
    expect(alignmentForType("time")).toBe("left");
    expect(alignmentForType("dateTime")).toBe("left");
  });

  test("aligns a number derived from data right, as an inferred column does", () => {
    const [id, name] = defineColumnsFromRows([{ Id: 1, Name: "a" }]);

    expect(id?.alignment).toBe("right");
    expect(name?.alignment).toBe("left");
  });
});

describe("resolveColumnHeader", () => {
  test("takes the headerTemplate as given", () => {
    expect(
      resolveColumnHeader<SampleRow, string>({
        field: "Id",
        headerTemplate: "#",
      }),
    ).toBe("#");
  });

  test("calls a lazy headerTemplate", () => {
    expect(
      resolveColumnHeader<SampleRow, string>({
        field: "Id",
        headerTemplate: () => "Identifier",
      }),
    ).toBe("Identifier");
  });

  test("reads a label off the field path when no headerTemplate is set", () => {
    expect(resolveColumnHeader<SampleRow, string>({ field: "Id" })).toBe("Id");
    expect(
      resolveColumnHeader<SampleRow, string>({ field: "Application.Id" }),
    ).toBe("Application Id");
  });

  test("shows label when no headerTemplate is set", () => {
    expect(
      resolveColumnHeader<SampleRow, string>({
        field: "Id",
        label: "Identifier",
      }),
    ).toBe("Identifier");
  });

  test("lets a headerTemplate win over label", () => {
    expect(
      resolveColumnHeader<SampleRow, string>({
        field: "Id",
        label: "Identifier",
        headerTemplate: "#",
      }),
    ).toBe("#");
  });

  test("keeps an empty headerTemplate rather than falling back to the field", () => {
    expect(
      resolveColumnHeader<SampleRow, string>({
        field: "Id",
        headerTemplate: "",
      }),
    ).toBe("");
  });
});

describe("resolveColumnLabel", () => {
  test("gives what resolveColumnHeader gives", () => {
    const columns: ColumnDefinition<SampleRow>[] = [
      { field: "Application.Id" },
      { field: "Id", label: "Identifier" },
      { field: "Id", label: "Identifier", headerTemplate: () => "#" },
    ];
    for (const column of columns) {
      expect(resolveColumnLabel(column)).toBe(resolveColumnHeader(column));
    }
  });
});

describe("resolveColumnHeaderText", () => {
  test("prefers label, even beside a headerTemplate", () => {
    expect(
      resolveColumnHeaderText<SampleRow>({
        field: "Id",
        label: "Identifier",
        headerTemplate: () => ({ markup: true }),
      }),
    ).toBe("Identifier");
  });

  test("takes a headerTemplate label when it is text", () => {
    expect(
      resolveColumnHeaderText<SampleRow>({ field: "Id", headerTemplate: "#" }),
    ).toBe("#");
  });

  test("falls back to the field path when the label is not text", () => {
    expect(
      resolveColumnHeaderText<SampleRow>({
        field: "Application.Id",
        headerTemplate: { markup: true },
      }),
    ).toBe("Application Id");
    expect(
      resolveColumnHeaderText<SampleRow>({ field: "Application.Id" }),
    ).toBe("Application Id");
  });
});

describe("resolveRowId", () => {
  test("takes the id getRowId gives", () => {
    expect(resolveRowId(sampleRow(), 3, (row) => String(row.Id))).toBe("1");
  });

  test("hands getRowId the position alongside the row", () => {
    expect(
      resolveRowId(
        sampleRow(),
        3,
        (row, index) => `${String(index)}-${String(row.Id)}`,
      ),
    ).toBe("3-1");
  });

  test("falls back to the position when no getRowId is given", () => {
    expect(resolveRowId(sampleRow(), 3)).toBe("3");
    expect(resolveRowId(sampleRow(), 3, undefined)).toBe("3");
  });

  /** An id is a string wherever it comes from, so state keys stay comparable. */
  test("gives a string for the fallback as much as for a getRowId", () => {
    expect(typeof resolveRowId(sampleRow(), 0)).toBe("string");
  });
});

describe("accessDotted", () => {
  test("accesses a value at a dotted path", () => {
    const obj = { foo: { bar: { baz: "qux" } } };

    expect(accessDotted(obj, "foo.bar.baz")).toBe("qux");
  });
});

describe("buildKeyShortcuts", () => {
  test("names every capability the column has", () => {
    expect(
      buildKeyShortcuts({
        reorderable: true,
        resizable: true,
        sortable: true,
        groupable: true,
      }),
    ).toBe(
      "Control+ArrowLeft Control+ArrowRight Alt+ArrowLeft Alt+ArrowRight Alt+Enter Alt+ArrowUp Alt+ArrowDown",
    );
  });

  test("omits a capability the column does not have", () => {
    expect(
      buildKeyShortcuts({
        reorderable: false,
        resizable: true,
        sortable: false,
        groupable: false,
      }),
    ).toBe("Alt+ArrowLeft Alt+ArrowRight Alt+Enter");
  });

  test("names Shift+F10 for a header that opens the context menu", () => {
    expect(
      buildKeyShortcuts({
        reorderable: false,
        resizable: false,
        sortable: true,
        groupable: false,
        contextMenu: true,
      }),
    ).toBe("Alt+ArrowUp Shift+F10");
  });

  test("names Alt+Shift+ArrowDown for a column with a filter menu", () => {
    expect(
      buildKeyShortcuts({
        reorderable: false,
        resizable: false,
        sortable: true,
        groupable: true,
        filterable: true,
        contextMenu: true,
      }),
    ).toBe("Alt+ArrowUp Alt+ArrowDown Alt+Shift+ArrowDown Shift+F10");
  });

  test("is empty for a column with none of the four", () => {
    expect(
      buildKeyShortcuts({
        reorderable: false,
        resizable: false,
        sortable: false,
        groupable: false,
      }),
    ).toBe("");
  });
});
