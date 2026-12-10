// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Locator } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import type {
  CellEditState,
  CellSelectionState,
  ColumnDefinition,
  ColumnPinningEvent,
  ColumnResizeEvent,
  ColumnSortEvent,
  ColumnSortState,
  ColumnVisibilityEvent,
  ContextMenuOpenChangeEvent,
  GridCommandEvent,
  GridFocus,
  PaginationState,
} from "@gridkitjs/core";
import { expect, test } from "./support/coverage";
import { mountGrid, updateGrid } from "./support/mountGrid";
import CellEditGrid, { type CellEditGridProps } from "./support/CellEditGrid";
import ImperativeApiGrid from "./support/ImperativeApiGrid";
import { scrollArea } from "./support/scrollport";
import { isUncovered } from "./support/uncovered";

/** DataGrid's space between a menu or panel and what it opens below. */
const ANCHOR_GAP = 4;

interface Row {
  id: string;
  name: string;
}

function buildRows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `row-${String(index)}`,
    name: `Row ${String(index)}`,
  }));
}

const columns: readonly ColumnDefinition<Row>[] = [
  { field: "id", width: 80 },
  { field: "name", width: 160 },
];

interface Status {
  hasElement: boolean;
  hasTable: boolean;
  rowCount: number;
  rowIds: string[];
  pageRowIds: string[];
  columnIds: string[];
  dataColumnIds: string[];
  columnVisibility: Record<string, boolean>;
  columnPinning: Record<string, string>;
  columnSizing: Record<string, number>;
  columnOrder: readonly string[];
  columnSort: ColumnSortState;
  rowSelection: readonly string[];
  columnSelection: readonly string[];
  cellSelection: CellSelectionState;
  focusedCell: GridFocus;
  focusedCellUnchanged: boolean;
  pagination: PaginationState;
  columnWidths: [string, number][];
}

async function readStatus(root: MountResult): Promise<Status> {
  const text = await root.getByTestId("imperative-status").textContent();
  return JSON.parse(text ?? "{}") as Status;
}

test("element and table are populated once mounted", async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="Api"
    />,
  );
  await root.getByRole("button", { name: "report" }).click();
  const status = await readStatus(root);
  expect(status.hasElement).toBe(true);
  expect(status.hasTable).toBe(true);
});

test("getRows/getColumns reflect the grid as currently sorted", async ({
  mount,
}) => {
  const rows = [
    { id: "row-b", name: "Bravo" },
    { id: "row-a", name: "Alpha" },
    { id: "row-c", name: "Charlie" },
  ];
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={rows}
      label="Api"
      defaultColumnSort={[{ columnId: "name", direction: "asc" }]}
    />,
  );
  await root.getByRole("button", { name: "report" }).click();
  const status = await readStatus(root);
  expect(status.rowCount).toBe(3);
  expect(status.rowIds).toEqual(["row-a", "row-b", "row-c"]);
  expect(status.columnIds).toEqual(["id", "name"]);
});

test("getPageRows returns only the current page's rows", async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(7)}
      label="Api"
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: 3 }}
    />,
  );
  await root.getByRole("button", { name: "next-page" }).click();
  await root.getByRole("button", { name: "report" }).click();
  const status = await readStatus(root);
  expect(status.pageRowIds).toEqual(["row-3", "row-4", "row-5"]);
  expect(status.rowCount).toBe(7);
});

test("focusCell moves the grid's DOM tab stop", async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="Api"
      focusTarget={{ area: "body", rowIndex: 1, columnIndex: 1 }}
    />,
  );
  await root.getByRole("button", { name: "focus-cell" }).click();
  await root.getByRole("button", { name: "report" }).click();
  const status = await readStatus(root);
  expect(status.focusedCell).toEqual({
    area: "body",
    rowIndex: 1,
    columnIndex: 1,
  });
  const secondRowSecondCell = root
    .locator("tbody tr")
    .nth(1)
    .locator("td")
    .nth(1);
  await expect(secondRowSecondCell).toHaveAttribute("tabindex", "0");
});

test("focusCell moves the tab stop to a header cell", async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="Api"
      focusTarget={{ area: "header", columnIndex: 1 }}
    />,
  );
  await root.getByRole("button", { name: "focus-cell" }).click();
  await root.getByRole("button", { name: "report" }).click();
  const status = await readStatus(root);
  expect(status.focusedCell).toEqual({ area: "header", columnIndex: 1 });
  await expect(root.locator("thead th").nth(1)).toHaveAttribute(
    "tabindex",
    "0",
  );
});

test("focusCell holds a cell past the last row and column inside the grid", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="Api"
      focusTarget={{ area: "body", rowIndex: 10, columnIndex: 5 }}
    />,
  );
  await root.getByRole("button", { name: "focus-cell" }).click();
  await root.getByRole("button", { name: "report" }).click();
  const status = await readStatus(root);
  expect(status.focusedCell).toEqual({
    area: "body",
    rowIndex: 2,
    columnIndex: 1,
  });
});

test("getFocusedCell returns the same object until the focus moves", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="Api"
      focusTarget={{ area: "body", rowIndex: 1, columnIndex: 0 }}
    />,
  );
  const report = root.getByRole("button", { name: "report" });
  await report.click();
  await report.click();
  expect((await readStatus(root)).focusedCellUnchanged).toBe(true);
  await root.getByRole("button", { name: "focus-cell" }).click();
  await report.click();
  expect((await readStatus(root)).focusedCellUnchanged).toBe(false);
  await report.click();
  expect((await readStatus(root)).focusedCellUnchanged).toBe(true);
});

test("selectAllRows and clearSelection drive both state and rendered classes", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="Api"
      selectable={{ rows: "multiple" }}
    />,
  );
  const rows = root.locator("tbody tr");

  await root.getByRole("button", { name: "select-all-rows" }).click();
  await root.getByRole("button", { name: "report" }).click();
  let status = await readStatus(root);
  expect(status.rowSelection).toHaveLength(3);
  for (let i = 0; i < 3; i += 1) {
    await expect(rows.nth(i)).toHaveAttribute("aria-selected", "true");
  }

  await root.getByRole("button", { name: "clear-selection" }).click();
  await root.getByRole("button", { name: "report" }).click();
  status = await readStatus(root);
  expect(status.rowSelection).toHaveLength(0);
  for (let i = 0; i < 3; i += 1) {
    await expect(rows.nth(i)).toHaveAttribute("aria-selected", "false");
  }
});

test("scrollToRow scrolls the row into view within its scrollable ancestor", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(40)}
      label="Api"
      scrollRowId="row-39"
    />,
  );
  const scrollContainer = root.getByTestId("scroll-container");
  await expect(scrollContainer).toHaveJSProperty("scrollTop", 0);

  await root.getByRole("button", { name: "scroll-to-row" }).click();
  await expect
    .poll(async () => scrollContainer.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
});

test("scrollToColumn scrolls the column into view horizontally", async ({
  mount,
}) => {
  const wideColumns: readonly ColumnDefinition<Row>[] = [
    { field: "id", width: 300 },
    { field: "name", width: 300, id: "far-column" },
  ];
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={wideColumns}
      dataSource={buildRows(3)}
      label="Api"
      resizeMode="fixed"
      scrollColumnId="far-column"
    />,
    { width: 200 },
  );
  const tables = root.locator(".gridkit-data-grid-tables");
  await expect(tables).toHaveJSProperty("scrollLeft", 0);

  await root.getByRole("button", { name: "scroll-to-column" }).click();
  await expect
    .poll(async () => tables.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
});

/** Two 120px columns pinned to the start, one to the end, and six between. */
const pinnedColumns: readonly ColumnDefinition<Row>[] = [
  { field: "id", width: 120, pinned: "start" },
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `c${String(index + 1)}`,
    field: "name" as const,
    width: 120,
    ...(index === 0 ? { pinned: "start" as const } : {}),
  })),
  { id: "last", field: "name", width: 120, pinned: "end" },
];

test.describe("scrollToColumn with pinned columns", () => {
  async function mountScrolledTo(
    mount: Parameters<typeof mountGrid>[0],
    columnId: string,
    fraction: number,
  ) {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={pinnedColumns}
        dataSource={buildRows(3)}
        label="Pinned"
        resizeMode="fixed"
        scrollColumnId={columnId}
      />,
      { width: 520 },
    );
    const tables = root.locator(".gridkit-data-grid-tables");
    await tables.evaluate((element, share) => {
      element.scrollLeft = (element.scrollWidth - element.clientWidth) * share;
    }, fraction);
    return { root, tables };
  }

  for (const [columnId, from] of [
    ["c2", 1],
    ["c7", 0],
  ] as const) {
    test(`lands ${columnId}, past a pinned edge, clear of the pinned columns`, async ({
      mount,
    }) => {
      const { root } = await mountScrolledTo(mount, columnId, from);
      const header = root.locator(
        `.gridkit-header-cell[data-gridkit-column="${columnId}"]`,
      );
      expect(await isUncovered(header)).toBe(false);

      await root.getByRole("button", { name: "scroll-to-column" }).click();
      await expect.poll(() => isUncovered(header)).toBe(true);
    });
  }

  test("leaves the scroll position alone for a pinned column", async ({
    mount,
  }) => {
    const { root, tables } = await mountScrolledTo(mount, "c1", 0.5);
    const scrolled = await tables.evaluate((element) => element.scrollLeft);
    expect(scrolled).toBeGreaterThan(0);

    await root.getByRole("button", { name: "scroll-to-column" }).click();
    expect(await tables.evaluate((element) => element.scrollLeft)).toBe(
      scrolled,
    );
    expect(
      await isUncovered(
        root.locator('.gridkit-header-cell[data-gridkit-column="c1"]'),
      ),
    ).toBe(true);
  });
});

interface WideRow {
  id: string;
  name: string;
  region: string;
  notes: string;
}

const wideColumns: readonly ColumnDefinition<WideRow>[] = [
  { field: "id", width: 80 },
  { field: "name", width: 120 },
  { field: "region", width: 100 },
  { field: "notes", width: 120, hidden: true },
];

const wideRows: WideRow[] = [
  { id: "row-a", name: "Alpha", region: "West", notes: "first" },
  { id: "row-b", name: "Bravo", region: "East", notes: "second" },
];

function headerIds(root: MountResult) {
  return root
    .locator("thead th")
    .evaluateAll((cells) =>
      cells.map((cell) => cell.getAttribute("data-gridkit-column")),
    );
}

test.describe("column visibility", () => {
  test("hideColumns drops a column and showColumns returns it to its place, one event each", async ({
    mount,
  }) => {
    const events: ColumnVisibilityEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Visibility"
        visibilityColumnIds={["name"]}
        onColumnVisibilityChange={(event) => {
          events.push(event);
        }}
      />,
    );
    const grid = root.getByRole("grid");

    expect(await headerIds(root)).toEqual(["id", "name", "region"]);
    await expect(grid).toHaveAttribute("aria-colcount", "3");

    await root.getByRole("button", { name: "hide-columns" }).click();
    await expect(root.locator("thead th")).toHaveCount(2);
    await expect(grid).toHaveAttribute("aria-colcount", "2");
    await expect(root.locator("colgroup").first().locator("col")).toHaveCount(
      2,
    );
    await expect.poll(() => events.length).toBe(1);
    expect(events[0]).toEqual({
      columnIds: ["name"],
      visibility: { name: false },
    });

    await root.getByRole("button", { name: "show-columns" }).click();
    await expect(root.locator("thead th")).toHaveCount(3);
    expect(await headerIds(root)).toEqual(["id", "name", "region"]);
    await expect.poll(() => events.length).toBe(2);
    expect(events[1]?.visibility).toEqual({ name: true });

    // Showing what is already shown changes nothing and reports nothing.
    await root.getByRole("button", { name: "show-columns" }).click();
    await root.getByRole("button", { name: "report" }).click();
    expect(events).toHaveLength(2);
  });

  test("hiding or showing one column announces it", async ({ mount }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Visibility announcements"
        visibilityColumnIds={["name"]}
      />,
    );
    const status = root.locator('[role="status"]');

    await root.getByRole("button", { name: "hide-columns" }).click();
    await expect(status).toHaveText("name, column hidden");

    await root.getByRole("button", { name: "show-columns" }).click();
    await expect(status).toHaveText("name, column shown");
  });

  test("a column hidden by its definition stays a data column and can be shown", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Hidden by definition"
        visibilityColumnIds={["notes"]}
      />,
    );

    await root.getByRole("button", { name: "report" }).click();
    let status = await readStatus(root);
    expect(status.columnIds).toEqual(["id", "name", "region"]);
    expect(status.dataColumnIds).toEqual(["id", "name", "region", "notes"]);
    expect(status.columnVisibility).toEqual({});

    await root.getByRole("button", { name: "show-columns" }).click();
    await root.getByRole("button", { name: "report" }).click();
    status = await readStatus(root);
    expect(status.columnIds).toEqual(["id", "name", "region", "notes"]);
    expect(status.columnVisibility).toEqual({ notes: true });
  });

  test("defaultColumnVisibility starts a column hidden, and a sort on it still applies", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Default visibility"
        defaultColumnVisibility={{ region: false }}
        defaultColumnSort={[{ columnId: "region", direction: "asc" }]}
      />,
    );

    expect(await headerIds(root)).toEqual(["id", "name"]);
    await root.getByRole("button", { name: "report" }).click();
    expect((await readStatus(root)).rowIds).toEqual(["row-b", "row-a"]);
  });
  test("a controlled columnVisibility is shown as given, and hideColumns only asks", async ({
    mount,
  }) => {
    const events: ColumnVisibilityEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Controlled visibility"
        columnVisibility={{ notes: true, region: false }}
        visibilityColumnIds={["name"]}
        onColumnVisibilityChange={(event) => {
          events.push(event);
        }}
      />,
    );

    expect(await headerIds(root)).toEqual(["id", "name", "notes"]);

    await root.getByRole("button", { name: "hide-columns" }).click();
    await expect.poll(() => events.length).toBe(1);
    expect(events[0]?.visibility).toEqual({
      notes: true,
      region: false,
      name: false,
    });
    expect(await headerIds(root)).toEqual(["id", "name", "notes"]);
  });
});

test.describe("column pinning", () => {
  test("pinColumn moves a column to its edge and unpinning returns it to its place, one event each", async ({
    mount,
  }) => {
    const events: ColumnPinningEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Pinning"
        pinColumnId="region"
        onColumnPinningChange={(event) => {
          events.push(event);
        }}
      />,
    );
    const pinButton = root.getByRole("button", { name: "pin-column" });

    await pinButton.click();
    await expect.poll(() => headerIds(root)).toEqual(["region", "id", "name"]);
    await expect(root.locator("thead th").first()).toHaveClass(
      /is-pinned-start/,
    );
    await expect.poll(() => events.length).toBe(1);
    expect(events[0]).toEqual({
      columnIds: ["region"],
      pinning: { region: "start" },
    });
    await root.getByRole("button", { name: "report" }).click();
    let status = await readStatus(root);
    expect(status.columnPinning).toEqual({ region: "start" });
    expect(status.columnOrder).toEqual([]);

    // Pinning a column where it already is changes nothing and reports nothing.
    await pinButton.click();
    await root.getByRole("button", { name: "report" }).click();
    expect(events).toHaveLength(1);

    await updateGrid(
      root,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Pinning"
        pinColumnId="region"
        pinTo="none"
        onColumnPinningChange={(event) => {
          events.push(event);
        }}
      />,
    );
    await pinButton.click();
    await expect.poll(() => headerIds(root)).toEqual(["id", "name", "region"]);
    await expect(root.locator(".is-pinned-start")).toHaveCount(0);
    await expect.poll(() => events.length).toBe(2);
    await root.getByRole("button", { name: "report" }).click();
    status = await readStatus(root);
    expect(status.columnPinning).toEqual({ region: "none" });
  });

  test("pinning or unpinning one column announces it", async ({ mount }) => {
    const props = {
      columns: wideColumns,
      dataSource: wideRows,
      label: "Pinning announcements",
      pinColumnId: "name",
    };
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid {...props} pinTo="end" />,
    );
    const status = root.locator('[role="status"]');

    await root.getByRole("button", { name: "pin-column" }).click();
    await expect(status).toHaveText("name, pinned to end");

    await updateGrid(root, <ImperativeApiGrid {...props} pinTo="none" />);
    await root.getByRole("button", { name: "pin-column" }).click();
    await expect(status).toHaveText("name, unpinned");
  });

  test("setColumnPinning replaces the state in one event and announces nothing for several columns", async ({
    mount,
  }) => {
    const events: ColumnPinningEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Set pinning"
        pinningToSet={{ id: "end", region: "start" }}
        onColumnPinningChange={(event) => {
          events.push(event);
        }}
      />,
    );

    await root.getByRole("button", { name: "set-column-pinning" }).click();
    await expect.poll(() => headerIds(root)).toEqual(["region", "name", "id"]);
    await expect.poll(() => events.length).toBe(1);
    expect(events[0]).toEqual({
      columnIds: ["id", "region"],
      pinning: { id: "end", region: "start" },
    });
    await expect(root.locator('[role="status"]')).toHaveText("");

    // An equal state reports nothing.
    await root.getByRole("button", { name: "set-column-pinning" }).click();
    await root.getByRole("button", { name: "report" }).click();
    expect(events).toHaveLength(1);
  });

  test("defaultColumnPinning and a definition's pinned start the columns at their edges", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns.map((column) =>
          column.field === "id" ? { ...column, pinned: "end" } : column,
        )}
        dataSource={wideRows}
        label="Default pinning"
        defaultColumnPinning={{ region: "start" }}
      />,
    );

    expect(await headerIds(root)).toEqual(["region", "name", "id"]);
    await root.getByRole("button", { name: "report" }).click();
    expect((await readStatus(root)).columnPinning).toEqual({ region: "start" });
  });

  test("a controlled columnPinning is drawn as given, and pinColumn only asks", async ({
    mount,
  }) => {
    const events: ColumnPinningEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={wideColumns}
        dataSource={wideRows}
        label="Controlled pinning"
        columnPinning={{ name: "start" }}
        pinColumnId="region"
        onColumnPinningChange={(event) => {
          events.push(event);
        }}
      />,
    );

    expect(await headerIds(root)).toEqual(["name", "id", "region"]);
    await root.getByRole("button", { name: "pin-column" }).click();
    await expect.poll(() => events.length).toBe(1);
    expect(events[0]?.pinning).toEqual({ name: "start", region: "start" });
    expect(await headerIds(root)).toEqual(["name", "id", "region"]);
  });
});

test("restoreState puts back a layout saved through serializeGridState and JSON", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(6)}
      label="Restore"
      paginated
      sortableColumns
      resizableColumns
      resizeMode="fixed"
      selectable={{ rows: "multiple" }}
      defaultPagination={{ pageIndex: 0, pageSize: 2 }}
      visibilityColumnIds={["name"]}
      selectRowIds={["row-5"]}
      sortToSet={[{ columnId: "id", direction: "desc" }]}
    />,
  );

  await root.getByRole("button", { name: "set-column-sort" }).click();
  await root.getByRole("button", { name: "next-page" }).click();
  await root.getByRole("button", { name: "select-rows" }).click();
  await root.getByRole("button", { name: "hide-columns" }).click();
  await root.getByRole("button", { name: "save-state" }).click();

  await root.getByRole("button", { name: "show-columns" }).click();
  await root.getByRole("button", { name: "clear-selection" }).click();
  await root
    .locator("thead th")
    .first()
    .locator(".gridkit-header-sort-toggle")
    .click();
  await expect(root.locator("thead th")).toHaveCount(2);

  await root.getByRole("button", { name: "restore-state" }).click();
  await expect(root.locator("thead th")).toHaveCount(1);
  await root.getByRole("button", { name: "report" }).click();
  const status = await readStatus(root);
  expect(status.columnSort).toEqual([{ columnId: "id", direction: "desc" }]);
  expect(status.pagination).toEqual({ pageIndex: 1, pageSize: 2 });
  expect(status.pageRowIds).toEqual(["row-3", "row-2"]);
  expect(status.rowSelection).toEqual(["row-5"]);
  expect(status.columnVisibility).toEqual({ name: false });
});

test("setColumnSort through the ref sorts the grid and reports once", async ({
  mount,
}) => {
  const events: ColumnSortEvent[] = [];
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="setColumnSort"
      sortToSet={[{ columnId: "id", direction: "desc" }]}
      onColumnSortChange={(event) => {
        events.push(event);
      }}
    />,
  );

  await root.getByRole("button", { name: "set-column-sort" }).click();
  await root.getByRole("button", { name: "set-column-sort" }).click();
  await root.getByRole("button", { name: "report" }).click();

  expect((await readStatus(root)).rowIds).toEqual(["row-2", "row-1", "row-0"]);
  expect(events).toEqual([
    { columnId: "id", sort: [{ columnId: "id", direction: "desc" }] },
  ]);
});

test("autoFitColumn sizes a column to its content and reports it as a resize", async ({
  mount,
}) => {
  const events: ColumnResizeEvent[] = [];
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={[
        { field: "id", width: 300 },
        { field: "name", width: 120 },
      ]}
      dataSource={buildRows(3)}
      label="autoFitColumn"
      resizeMode="fixed"
      autoFitColumnId="id"
      onColumnSizingChange={(event) => {
        events.push(event);
      }}
    />,
  );

  await root.getByRole("button", { name: "auto-fit-column" }).click();
  await root.getByRole("button", { name: "report" }).click();
  const width = new Map((await readStatus(root)).columnWidths).get("id");

  expect(width).toBeLessThan(300);
  expect(width).toBeGreaterThan(0);
  await expect.poll(() => events.length).toBe(1);
  expect(events[0]).toMatchObject({ columnId: "id", phase: "end" });
});

test("autoFitColumns sizes the columns given, or every column shown", async ({
  mount,
}) => {
  const wide: readonly ColumnDefinition<Row>[] = [
    { field: "id", width: 300 },
    { field: "name", width: 300 },
  ];
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={wide}
      dataSource={buildRows(3)}
      label="autoFitColumns"
      resizeMode="fixed"
      autoFitColumnIds={["name"]}
    />,
  );
  const widths = async () => {
    await root.getByRole("button", { name: "report" }).click();
    return new Map((await readStatus(root)).columnWidths);
  };

  await root.getByRole("button", { name: "fit-columns" }).click();
  let sized = await widths();
  expect(sized.get("name")).toBeLessThan(300);
  expect(sized.get("id")).toBe(300);

  await updateGrid(
    root,
    <ImperativeApiGrid
      columns={wide}
      dataSource={buildRows(3)}
      label="autoFitColumns"
      resizeMode="fixed"
    />,
  );
  await root.getByRole("button", { name: "fit-columns" }).click();
  sized = await widths();
  expect(sized.get("id")).toBeLessThan(300);
});

test.describe("context menu", () => {
  test("openContextMenu opens a header's menu below it, and closeContextMenu closes it", async ({
    mount,
    page,
  }) => {
    const events: ContextMenuOpenChangeEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Open a menu"
        sortableColumns
        contextMenu
        contextMenuTarget={{ area: "header", columnId: "name" }}
        onContextMenuOpenChange={(event) => {
          events.push(event);
        }}
      />,
    );
    const target = { area: "header", columnId: "name" };

    await root.getByRole("button", { name: "open-context-menu" }).click();

    const menu = page.getByRole("menu", { name: "name column menu" });
    await expect(
      menu.getByRole("menuitemcheckbox", { name: "Sort ascending" }),
    ).toBeFocused();
    await expect(root.getByTestId("imperative-result")).toHaveText("true");
    await expect(page.locator(".gridkit-overlay")).toHaveAttribute(
      "data-gridkit-placement",
      "bottom-start",
    );
    await expect.poll(() => events).toEqual([{ open: true, target }]);

    // Dispatched rather than clicked: a pointer down outside the menu would
    // close it before the button's own click did.
    await root
      .getByRole("button", { name: "close-context-menu" })
      .dispatchEvent("click");

    await expect(menu).toHaveCount(0);
    await expect(
      root.getByRole("columnheader", { name: "name", exact: true }),
    ).toBeFocused();
    await expect
      .poll(() => events)
      .toEqual([
        { open: true, target },
        { open: false, target },
      ]);
  });

  test("opening a panel through the ref closes the context menu, reporting it", async ({
    mount,
    page,
  }) => {
    const events: ContextMenuOpenChangeEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="One overlay"
        contextMenu
        contextMenuTarget={{ area: "header", columnId: "name" }}
        onContextMenuOpenChange={(event) => {
          events.push(event);
        }}
      />,
    );
    const target = { area: "header", columnId: "name" };
    await root.getByRole("button", { name: "open-context-menu" }).click();
    const menu = page.getByRole("menu", { name: "name column menu" });
    await expect(menu).toBeVisible();

    await root
      .getByRole("button", { name: "open-column-chooser" })
      .dispatchEvent("click");

    const chooser = page.getByRole("dialog", { name: "Columns" });
    await expect(
      chooser.getByRole("searchbox", { name: "Search columns" }),
    ).toBeFocused();
    await expect(menu).toHaveCount(0);
    await expect
      .poll(() => events)
      .toEqual([
        { open: true, target },
        { open: false, target },
      ]);
  });

  test("openContextMenu closes an open panel", async ({ mount, page }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="One overlay"
        filterableColumns
        filterMenuColumnId="name"
        contextMenu
        contextMenuTarget={{ area: "header", columnId: "id" }}
      />,
    );
    await root.getByRole("button", { name: "open-filter-menu" }).click();
    const filterMenu = page.getByRole("dialog", { name: "name filter" });
    await expect(filterMenu).toBeVisible();

    await root
      .getByRole("button", { name: "open-context-menu" })
      .dispatchEvent("click");

    const menu = page.getByRole("menu", { name: "id column menu" });
    await expect(
      menu.locator("[data-gridkit-menu-item]").first(),
    ).toBeFocused();
    await expect(filterMenu).toHaveCount(0);
  });

  test("openContextMenu on a row opens beside the point given, selecting the row", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Open a row menu"
        selectable={{ rows: "multiple" }}
        contextMenu
        contextMenuTarget={{ area: "cell", rowId: "row-1", columnId: "name" }}
        contextMenuPoint={{ x: 400, y: 300 }}
      />,
    );

    await root.getByRole("button", { name: "open-context-menu" }).click();

    const menu = page.getByRole("menu", { name: "Row menu" });
    await expect(
      menu.getByRole("menuitem", { name: "Copy cell" }),
    ).toBeFocused();
    const box = await page.locator(".gridkit-overlay").boundingBox();
    expect(box?.x).toBeCloseTo(400, 0);
    expect(box?.y).toBeCloseTo(300, 0);
    await page.keyboard.press("Escape");
    await root.getByRole("button", { name: "report" }).click();
    const status = await readStatus(root);
    expect(status.rowSelection).toEqual(["row-1"]);
    expect(status.focusedCell).toEqual({
      area: "body",
      rowIndex: 1,
      columnIndex: 1,
    });
  });

  test("openContextMenu on a group row opens its menu below it", async ({
    mount,
    page,
  }) => {
    const grid = (groupId?: string) => (
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Open a group menu"
        defaultGroupBy={[{ columnId: "name" }]}
        contextMenu
        {...(groupId === undefined
          ? {}
          : {
              contextMenuTarget: { area: "group", groupId, columnId: "name" },
            })}
      />
    );
    const root = await mountGrid(mount, grid());
    const groupRow = root.locator("tr[data-gridkit-group]").nth(1);
    const groupCell = groupRow.locator("td");
    // Read off the row rather than built: a group's id is the grid's own.
    await updateGrid(
      root,
      grid((await groupRow.getAttribute("data-gridkit-group")) ?? ""),
    );

    await root.getByRole("button", { name: "open-context-menu" }).click();

    await expect(
      page
        .getByRole("menu", { name: "Group menu" })
        .getByRole("menuitem", { name: "Stop grouping by name" }),
    ).toBeVisible();
    const cellBox = await groupCell.boundingBox();
    const menuBox = await page.locator(".gridkit-overlay").boundingBox();
    expect(menuBox?.y).toBeCloseTo(
      (cellBox?.y ?? 0) + (cellBox?.height ?? 0) + ANCHOR_GAP,
      0,
    );
    await page.keyboard.press("Escape");
    await expect(groupCell).toBeFocused();
  });

  test("openContextMenu on a cell scrolled out of view opens at the edge of the grid's view", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(30)}
        label="Open a menu out of view"
        height={120}
        selectable={{ rows: "multiple" }}
        contextMenu
        contextMenuTarget={{ area: "cell", rowId: "row-25", columnId: "name" }}
      />,
    );

    await root.getByRole("button", { name: "open-context-menu" }).click();

    await expect(
      page
        .getByRole("menu", { name: "Row menu" })
        .locator("[data-gridkit-menu-item]")
        .first(),
    ).toBeFocused();
    // The scroll area the rows are seen through: with no footer, its bottom
    // edge is the rows' too.
    const [body, cell, menu] = await Promise.all([
      root.locator(".gridkit-data-grid-tables").boundingBox(),
      root
        .locator('tbody tr[data-gridkit-row-index="25"] td')
        .nth(1)
        .boundingBox(),
      page.locator(".gridkit-overlay").boundingBox(),
    ]);
    // Below the body's bottom edge, not below the cell far under it.
    expect(cell?.y).toBeGreaterThan((body?.y ?? 0) + (body?.height ?? 0));
    expect(menu?.y).toBeCloseTo((body?.y ?? 0) + (body?.height ?? 0), 0);
    expect(menu?.x).toBeCloseTo(cell?.x ?? 0, 0);
  });

  test("openContextMenu on a cell under the pinned columns opens at their edge", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={pinnedColumns}
        dataSource={buildRows(3)}
        label="Open a menu under pinned columns"
        resizeMode="fixed"
        selectable={{ rows: "multiple" }}
        contextMenu
        contextMenuTarget={{ area: "cell", rowId: "row-1", columnId: "c2" }}
      />,
      { width: 520 },
    );
    const tables = root.locator(".gridkit-data-grid-tables");
    // c2 sits wholly under c1, the second pinned column.
    await tables.evaluate((element) => {
      element.scrollLeft = 120;
    });

    await root.getByRole("button", { name: "open-context-menu" }).click();

    await expect(
      page
        .getByRole("menu", { name: "Row menu" })
        .locator("[data-gridkit-menu-item]")
        .first(),
    ).toBeFocused();
    const [pinnedEdge, cell, menu] = await Promise.all([
      root
        .locator(
          'tbody tr[data-gridkit-row-index="1"] td[data-gridkit-column="c1"]',
        )
        .boundingBox(),
      root
        .locator(
          'tbody tr[data-gridkit-row-index="1"] td[data-gridkit-column="c2"]',
        )
        .boundingBox(),
      page.locator(".gridkit-overlay").boundingBox(),
    ]);
    if (pinnedEdge === null || cell === null || menu === null) {
      throw new Error("not drawn");
    }
    expect(cell.x).toBeCloseTo(pinnedEdge.x, 0);
    expect(menu.x).toBeCloseTo(pinnedEdge.x + pinnedEdge.width, 0);
    expect(menu.y).toBeCloseTo(cell.y + cell.height, 0);
  });

  test("openContextMenu opens nothing for a row not on screen, or without contextMenu", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="No menu"
        selectable={{ rows: "multiple" }}
        contextMenu
        contextMenuTarget={{ area: "cell", rowId: "row-9", columnId: "name" }}
      />,
    );
    const result = root.getByTestId("imperative-result");

    await root.getByRole("button", { name: "open-context-menu" }).click();
    await expect(result).toHaveText("false");

    await updateGrid(
      root,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="No menu"
        selectable={{ rows: "multiple" }}
        contextMenuTarget={{ area: "cell", rowId: "row-1", columnId: "name" }}
      />,
    );
    await root.getByRole("button", { name: "report" }).click();
    await root.getByRole("button", { name: "open-context-menu" }).click();
    await expect(result).toHaveText("false");
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("openContextMenu called from an effect keeps focus in the menu", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="From an effect"
        selectable={{ rows: "multiple" }}
        contextMenu
        contextMenuTarget={{ area: "cell", rowId: "row-2", columnId: "id" }}
      />,
    );

    await root.getByRole("button", { name: "open-in-effect" }).click();

    const first = page
      .getByRole("menu", { name: "Row menu" })
      .getByRole("menuitem", { name: "Copy cell" });
    await expect(first).toBeFocused();
    // A move of the grid's focus still waiting to be drawn would take it
    // back to the cell a frame or two later.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve();
            });
          });
        }),
    );
    await expect(first).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(
      root.locator("tbody tr").nth(2).locator("td").first(),
    ).toBeFocused();
  });
});

test.describe("runCommand", () => {
  test("runs a command on its target, says so, and reports it as the API's", async ({
    mount,
  }) => {
    const events: GridCommandEvent[] = [];
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Run a command"
        sortableColumns
        commandId="sort.descending"
        commandTarget={{ area: "header", columnId: "name" }}
        onCommand={(event) => {
          events.push(event);
        }}
      />,
    );

    await root.getByRole("button", { name: "run-command" }).click();

    await expect(root.getByTestId("imperative-result")).toHaveText("true");
    await root.getByRole("button", { name: "report" }).click();
    expect((await readStatus(root)).columnSort).toEqual([
      { columnId: "name", direction: "desc" },
    ]);
    await expect
      .poll(() => events)
      .toEqual([
        {
          commandId: "sort.descending",
          target: { area: "header", columnId: "name" },
          source: "api",
        },
      ]);
  });

  test("runs nothing that is disabled, or unknown, and reports nothing", async ({
    mount,
    page,
  }) => {
    const events: GridCommandEvent[] = [];
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Run nothing"
        selectable={{ rows: "multiple" }}
        commandId="selection.clear"
        onCommand={(event) => {
          events.push(event);
        }}
      />,
    );
    const result = root.getByTestId("imperative-result");

    // Nothing is selected, so there is nothing to clear.
    await root.getByRole("button", { name: "run-command" }).click();
    await expect(result).toHaveText("false");

    await updateGrid(
      root,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Run nothing"
        commandId="orders.missing"
        onCommand={(event) => {
          events.push(event);
        }}
      />,
    );
    await root.getByRole("button", { name: "report" }).click();
    await root.getByRole("button", { name: "run-command" }).click();
    await expect(result).toHaveText("false");
    await expect
      .poll(() => errors)
      .toContain("DataGrid: there is no command `orders.missing` to run.");
    expect(events).toEqual([]);
  });

  test("runs a command for the whole grid when given no target", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Run on the grid"
        sortableColumns
        defaultColumnSort={[{ columnId: "id", direction: "desc" }]}
        commandId="sort.clearAll"
      />,
    );

    await root.getByRole("button", { name: "run-command" }).click();

    await expect(root.getByTestId("imperative-result")).toHaveText("true");
    await root.getByRole("button", { name: "report" }).click();
    expect((await readStatus(root)).columnSort).toEqual([]);
  });
});

test("openColumnChooser opens the chooser at the grid's top-end corner, giving focus back on Escape", async ({
  mount,
  page,
}) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows(3)}
      label="Choose columns"
    />,
  );
  const opener = root.getByRole("button", { name: "open-column-chooser" });

  // From the keyboard: WebKit, as Safari does, leaves a clicked button
  // without focus, so focus would have nothing to go back to.
  await opener.press("Enter");

  const chooser = page.getByRole("dialog", { name: "Columns" });
  await expect(
    chooser.getByRole("searchbox", { name: "Search columns" }),
  ).toBeFocused();
  await expect(page.locator(".gridkit-overlay")).toHaveAttribute(
    "data-gridkit-placement",
    "bottom-end",
  );
  const [panel, grid] = await Promise.all([
    chooser.boundingBox(),
    root.locator(".gridkit-data-grid-viewport").boundingBox(),
  ]);
  if (panel === null || grid === null) throw new Error("not visible");
  expect(panel.x + panel.width).toBeCloseTo(grid.x + grid.width, 0);
  expect(panel.y).toBeCloseTo(grid.y, 0);

  await chooser.getByRole("option", { name: "id", exact: true }).click();
  await expect(
    root.getByRole("columnheader", { name: "id", exact: true }),
  ).toHaveCount(0);

  await page.keyboard.press("Escape");

  await expect(chooser).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test.describe("filter menu", () => {
  test("openFilterMenu opens a column's filter menu below its header and says so; closeFilterMenu closes it", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Open a filter menu"
        filterableColumns
        filterMenuColumnId="name"
      />,
    );
    const header = root.getByRole("columnheader", {
      name: "name",
      exact: true,
    });

    await root.getByRole("button", { name: "open-filter-menu" }).click();

    const filterMenu = page.getByRole("dialog", { name: "name filter" });
    await expect(filterMenu).toBeVisible();
    await expect(root.getByTestId("imperative-result")).toHaveText("true");
    await expect(page.locator(".gridkit-overlay")).toHaveAttribute(
      "data-gridkit-placement",
      "bottom-start",
    );
    const [cell, panel] = await Promise.all([
      header.boundingBox(),
      filterMenu.boundingBox(),
    ]);
    if (cell === null || panel === null) throw new Error("not visible");
    expect(panel.y).toBeCloseTo(cell.y + cell.height + ANCHOR_GAP, 0);

    // Dispatched rather than clicked: a pointer down outside the menu would
    // close it before the button's own click did.
    await root
      .getByRole("button", { name: "close-filter-menu" })
      .dispatchEvent("click");

    await expect(filterMenu).toHaveCount(0);
    await expect(header).toBeFocused();
  });

  test("openFilterMenu opens nothing for a column without a filter menu, or one hidden", async ({
    mount,
    page,
  }) => {
    const props = {
      columns,
      dataSource: buildRows(3),
      label: "No filter menu",
      filterMenuColumnId: "name",
    };
    const root = await mountGrid(mount, <ImperativeApiGrid {...props} />);
    const result = root.getByTestId("imperative-result");

    await root.getByRole("button", { name: "open-filter-menu" }).click();
    await expect(result).toHaveText("false");

    await updateGrid(
      root,
      <ImperativeApiGrid
        {...props}
        filterableColumns
        columnVisibility={{ name: false }}
      />,
    );
    await root.getByRole("button", { name: "open-filter-menu" }).click();
    await expect(result).toHaveText("false");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("closeFilterMenu right after openFilterMenu, in one go, closes it", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Open and close"
        filterableColumns
        filterMenuColumnId="name"
      />,
    );

    await root.getByRole("button", { name: "filter-menu-in-and-out" }).click();
    // A later event, dispatched so no pointer down outside closes the menu
    // itself: by the time its status is drawn, the menu would be too.
    await root.getByRole("button", { name: "report" }).dispatchEvent("click");
    await expect(root.getByTestId("imperative-status")).not.toBeEmpty();

    expect(await page.getByRole("dialog").count()).toBe(0);
  });

  test("closeFilterMenu leaves the column chooser open", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ImperativeApiGrid
        columns={columns}
        dataSource={buildRows(3)}
        label="Keep the chooser"
        filterableColumns
      />,
    );

    await root.getByRole("button", { name: "open-column-chooser" }).click();
    const chooser = page.getByRole("dialog", { name: "Columns" });
    await expect(chooser).toBeVisible();

    await root
      .getByRole("button", { name: "close-filter-menu" })
      .dispatchEvent("click");

    await expect(chooser).toBeVisible();
  });
});

test.describe("cell editing", () => {
  function mountEditing(
    mount: Parameters<typeof mountGrid>[0],
    editCell: CellEditGridProps["editCell"],
    props: Omit<CellEditGridProps, "editCell"> = {},
  ): Promise<MountResult> {
    return mountGrid(
      mount,
      <CellEditGrid editCell={editCell} label="Edit from the ref" {...props} />,
      { width: 1300 },
    );
  }

  function editedCell(
    root: MountResult,
    rowId: string,
    columnId: string,
  ): Locator {
    return root.locator(
      `tbody tr[data-gridkit-row-id="${rowId}"] td[data-gridkit-column="${columnId}"]`,
    );
  }

  /** What each `api-*` button's call returned, with `getCellEdit()` after it. */
  async function apiCallsOf(root: MountResult): Promise<
    {
      call: string;
      result: boolean | null;
      edit: CellEditState;
    }[]
  > {
    return JSON.parse(
      (await root.getByTestId("api-calls").textContent()) ?? "[]",
    ) as { call: string; result: boolean | null; edit: CellEditState }[];
  }

  async function commitsOf(root: MountResult): Promise<unknown[]> {
    return JSON.parse(
      (await root.getByTestId("commits").textContent()) ?? "[]",
    ) as unknown[];
  }

  test("startCellEdit opens the editor with focus in it, and commitCellEdit commits it back to the cell", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    const target = editedCell(root, "b", "name");

    await root.getByTestId("api-start-edit").click();
    const field = target.getByRole("textbox", { name: "Name" });
    await expect(field).toBeFocused();
    await page.keyboard.type("Beta");
    await root.getByTestId("api-commit-edit").click();

    await expect(target).toHaveText("Beta");
    await expect(target).toBeFocused();
    expect(await apiCallsOf(root)).toEqual([
      {
        call: "start",
        result: true,
        edit: {
          kind: "editing",
          rowId: "b",
          columnId: "name",
          draft: { kind: "current" },
        },
      },
      { call: "commit", result: true, edit: { kind: "idle" } },
    ]);
    expect(await commitsOf(root)).toEqual([
      { rowId: "b", columnId: "name", value: "Beta", previousValue: "Bravo" },
    ]);
  });

  test("commitCellEdit says false for a refused value, keeping the editor open, and cancelCellEdit closes it unreported", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });
    const target = editedCell(root, "b", "name");

    await root.getByTestId("api-start-edit").click();
    await expect(target.getByRole("textbox", { name: "Name" })).toBeFocused();
    await page.keyboard.press("Backspace");
    await root.getByTestId("api-commit-edit").click();
    await expect(target.locator(".gridkit-cell-editor-error")).toHaveText(
      "Enter a name",
    );
    await root.getByTestId("api-cancel-edit").click();
    await root.getByTestId("api-commit-edit").click();

    await expect(target).toHaveText("Bravo");
    await expect(target).toBeFocused();
    const calls = await apiCallsOf(root);
    expect(
      calls.map(({ call, result, edit }) => [call, result, edit.kind]),
    ).toEqual([
      ["start", true, "editing"],
      ["commit", false, "invalid"],
      ["cancel", null, "idle"],
      ["commit", false, "idle"],
    ]);
    expect(calls[1]?.edit).toMatchObject({ message: "Enter a name" });
    expect(await commitsOf(root)).toEqual([]);
  });

  test("subscribe's listeners hear every change to the edit, each character typed included", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "name" });

    await root.getByTestId("api-start-edit").click();
    await expect(
      editedCell(root, "b", "name").getByRole("textbox", { name: "Name" }),
    ).toBeFocused();
    await page.keyboard.type("Be");
    await root.getByTestId("api-commit-edit").click();

    await expect(root.getByTestId("heard-edits")).toHaveText(
      JSON.stringify(["current", "B", "Be", "idle"]),
    );
  });

  test("startCellEdit opens nothing, saying false, on a cell that is not editable", async ({
    mount,
  }) => {
    const root = await mountEditing(mount, { rowId: "b", columnId: "id" });

    await root.getByTestId("api-start-edit").click();

    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    expect(await apiCallsOf(root)).toEqual([
      { call: "start", result: false, edit: { kind: "idle" } },
    ]);
  });

  test("startCellEdit opens nothing, saying false, on a row on another page, and stays on the page shown", async ({
    mount,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "c", columnId: "name" },
      { paginated: true, defaultPagination: { pageIndex: 0, pageSize: 2 } },
    );

    await root.getByTestId("api-start-edit").click();

    await expect(root.locator(".gridkit-cell-editor")).toHaveCount(0);
    await expect(root.locator("tbody tr[data-gridkit-row-id]")).toHaveCount(2);
    expect(await apiCallsOf(root)).toEqual([
      { call: "start", result: false, edit: { kind: "idle" } },
    ]);
  });

  test("startCellEdit on a row a virtualized grid has not drawn draws it, focuses its editor and scrolls it into view", async ({
    mount,
    page,
  }) => {
    const root = await mountEditing(
      mount,
      { rowId: "r150", columnId: "name" },
      { extraRows: 200, virtualized: true, height: 240 },
    );
    const target = editedCell(root, "r150", "name");
    await expect(target).toHaveCount(0);

    await root.getByTestId("api-start-edit").click();

    const field = target.getByRole("textbox", { name: "Name" });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("Row 150");
    await expect(target).toBeInViewport();
    const [area, cell] = await Promise.all([
      scrollArea(root).boundingBox(),
      target.boundingBox(),
    ]);
    expect(cell?.y).toBeGreaterThanOrEqual(area?.y ?? 0);
    expect((cell?.y ?? 0) + (cell?.height ?? 0)).toBeLessThanOrEqual(
      (area?.y ?? 0) + (area?.height ?? 0) + 1,
    );

    await page.keyboard.type("Edited");
    await page.keyboard.press("Enter");
    await expect(target).toHaveText("Edited");
    await expect(target).toBeFocused();
  });
});
