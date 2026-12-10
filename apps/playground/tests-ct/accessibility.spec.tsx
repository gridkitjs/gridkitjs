// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import { groupRowId, type ColumnDefinition } from "@gridkitjs/core";
import { commonDatePresets } from "@gridkitjs/forms-core";
import type React from "react";
import type { Page } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { DataGrid, type DataGridProps } from "@gridkitjs/react";
import { OrdersApp } from "../src/app/OrdersApp";
import { FormLibrariesPlayground } from "../src/formLibraries/FormLibrariesPlayground";
import { FormsPlayground } from "../src/forms/FormsPlayground";
import { expectNoAxeViolations, FORMS_SCOPE } from "./support/axe";
import { expect, test } from "./support/coverage";
import { mountGrid } from "./support/mountGrid";
import CellEditGrid from "./support/CellEditGrid";
import ContextMenuGrid from "./support/ContextMenuGrid";
import AmountInputHarness from "./support/forms/AmountInputHarness";
import AutocompleteHarness from "./support/forms/AutocompleteHarness";
import CalendarHarness from "./support/forms/CalendarHarness";
import DateInputHarness from "./support/forms/DateInputHarness";
import DateRangeInputHarness from "./support/forms/DateRangeInputHarness";
import DurationInputHarness from "./support/forms/DurationInputHarness";
import FieldGroupHarness from "./support/forms/FieldGroupHarness";
import FieldHarness from "./support/forms/FieldHarness";
import FileInputHarness from "./support/forms/FileInputHarness";
import FormHarness from "./support/forms/FormHarness";
import GroupHarness from "./support/forms/GroupHarness";
import LayoutHarness from "./support/forms/LayoutHarness";
import LookupActionsHarness from "./support/forms/LookupActionsHarness";
import LookupDropdownHarness from "./support/forms/LookupDropdownHarness";
import LookupGridHarness from "./support/forms/LookupGridHarness";
import LookupHarness from "./support/forms/LookupHarness";
import LookupRecentHarness from "./support/forms/LookupRecentHarness";
import MultiLookupHarness from "./support/forms/MultiLookupHarness";
import MaskedInputHarness from "./support/forms/MaskedInputHarness";
import NumberInputHarness from "./support/forms/NumberInputHarness";
import NumberRangeInputHarness from "./support/forms/NumberRangeInputHarness";
import PeriodInputHarness from "./support/forms/PeriodInputHarness";
import QuantityInputHarness from "./support/forms/QuantityInputHarness";
import SearchInputHarness from "./support/forms/SearchInputHarness";
import MultiSelectHarness from "./support/forms/MultiSelectHarness";
import SelectHarness from "./support/forms/SelectHarness";
import SegmentsHarness from "./support/forms/SegmentsHarness";
import SummaryHarness from "./support/forms/SummaryHarness";
import TagInputHarness from "./support/forms/TagInputHarness";
import TextInputHarness from "./support/forms/TextInputHarness";
import ToggleHarness from "./support/forms/ToggleHarness";
import TransferListHarness from "./support/forms/TransferListHarness";
import TreeSelectHarness from "./support/forms/TreeSelectHarness";
import HeaderTextGrid from "./support/HeaderTextGrid";
import RightToLeft from "./support/RightToLeft";
import ToolbarGrid from "./support/ToolbarGrid";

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

test('aria-selected is absent, not "false", when no selection mode is on — checked on header, row and cell', async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(2)}
      label="No selection"
    />,
  );
  await expect(root.locator("thead th").first()).not.toHaveAttribute(
    "aria-selected",
  );
  await expect(root.locator("tbody tr").first()).not.toHaveAttribute(
    "aria-selected",
  );
  await expect(root.locator("tbody td").first()).not.toHaveAttribute(
    "aria-selected",
  );
});

test("aria-selected is present as true/false once every mode is on, and only the clicked cell/row flip to true", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(2)}
      label="All selection"
      selectable={{ rows: "multiple", columns: "multiple", cells: "single" }}
    />,
  );
  const header = root.locator("thead th").first();
  const row = root.locator("tbody tr").first();
  const cell = row.locator("td").first();
  await expect(header).toHaveAttribute("aria-selected", "false");
  await expect(row).toHaveAttribute("aria-selected", "false");
  await expect(cell).toHaveAttribute("aria-selected", "false");

  await cell.click();
  await expect(header).toHaveAttribute("aria-selected", "false");
  await expect(row).toHaveAttribute("aria-selected", "true");
  await expect(cell).toHaveAttribute("aria-selected", "true");
});

test('aria-multiselectable is absent under "single"', async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(2)}
      label="Single"
      selectable={{ rows: "single" }}
    />,
  );
  await expect(root.getByRole("grid")).not.toHaveAttribute(
    "aria-multiselectable",
  );
});

test('aria-multiselectable is "true" when rows is "multiple"', async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(2)}
      label="Multi rows"
      selectable={{ rows: "multiple" }}
    />,
  );
  await expect(root.getByRole("grid")).toHaveAttribute(
    "aria-multiselectable",
    "true",
  );
});

test('aria-multiselectable is "true" when columns is "multiple", independent of rows', async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(2)}
      label="Multi columns"
      selectable={{ columns: "multiple" }}
    />,
  );
  await expect(root.getByRole("grid")).toHaveAttribute(
    "aria-multiselectable",
    "true",
  );
});

test("aria-keyshortcuts reflects exactly the applicable reorder/resize combination, or is absent for neither", async ({
  mount,
}) => {
  const shortcutColumns: readonly ColumnDefinition<Row>[] = [
    { field: "id", width: 80, resizable: false, reorderable: false },
    { field: "name", width: 120 },
    { field: "id", id: "id2", width: 80, reorderable: true },
  ];
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={shortcutColumns}
      dataSource={buildRows(2)}
      label="Shortcuts"
      resizableColumns
    />,
  );
  const headerLocators = root.locator("thead th");
  await expect(headerLocators.nth(0)).not.toHaveAttribute("aria-keyshortcuts");
  await expect(headerLocators.nth(1)).toHaveAttribute(
    "aria-keyshortcuts",
    "Alt+ArrowLeft Alt+ArrowRight Alt+Enter",
  );
  await expect(headerLocators.nth(2)).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+ArrowLeft Control+ArrowRight Alt+ArrowLeft Alt+ArrowRight Alt+Enter",
  );
});

test("labelledBy takes precedence over label", async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <>
      <h2 id="heading">Heading</h2>
      <DataGrid
        columns={columns}
        dataSource={buildRows(1)}
        label="Ignored"
        labelledBy="heading"
      />
    </>,
  );
  const table = root.getByRole("grid");
  await expect(table).toHaveAttribute("aria-labelledby", "heading");
  await expect(table).not.toHaveAttribute("aria-label");
});

test("neither label nor labelledBy given means neither attribute appears", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid columns={columns} dataSource={buildRows(1)} />,
  );
  const table = root.getByRole("grid");
  await expect(table).not.toHaveAttribute("aria-label");
  await expect(table).not.toHaveAttribute("aria-labelledby");
});

test('role="grid"/"row"/"columnheader"/"gridcell" are present throughout, the header role set explicitly like the body cell\'s', async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid columns={columns} dataSource={buildRows(2)} label="Roles" />,
  );
  await expect(root.getByRole("grid")).toHaveCount(1);
  // The header row plus 2 body rows.
  await expect(root.getByRole("row")).toHaveCount(3);
  await expect(root.getByRole("columnheader")).toHaveCount(2);
  // 2 rows x 2 columns.
  await expect(root.getByRole("gridcell")).toHaveCount(4);
  // Explicit, not left to the `<th scope="col">` implicit mapping — the
  // same reasoning `GridRow.tsx` already applies to `role="gridcell"`.
  await expect(root.locator("thead th").first()).toHaveAttribute(
    "role",
    "columnheader",
  );
});

test("aria-keyshortcuts on body cells advertises Space/Enter when cell selection is enabled", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(2)}
      label="Body shortcuts on"
      selectable={{ cells: "single" }}
    />,
  );
  await expect(root.locator("tbody td").first()).toHaveAttribute(
    "aria-keyshortcuts",
    "Space Enter",
  );
});

test("aria-keyshortcuts is absent from body cells when cell selection is off", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(2)}
      label="Body shortcuts off"
    />,
  );
  await expect(root.locator("tbody td").first()).not.toHaveAttribute(
    "aria-keyshortcuts",
  );
});

test("a plain single-row selection leaves the live region unchanged; a multi-row Shift-click updates it with a count", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={columns}
      dataSource={buildRows(4)}
      label="Announce"
      selectable={{ rows: "multiple" }}
    />,
  );
  const status = root.locator('[role="status"]');
  await expect(status).toHaveText("");

  const rows = root.locator("tbody tr");
  await rows.nth(0).locator("td").first().click();
  await expect(status).toHaveText("");

  await rows
    .nth(2)
    .locator("td")
    .first()
    .click({ modifiers: ["Shift"] });
  await expect(status).toHaveText("3 rows selected");
});

test("an announcement names a column by its header text, not its headerTemplate markup", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <HeaderTextGrid
      dataSource={[
        { id: "a", cost: 2 },
        { id: "b", cost: 1 },
      ]}
      label="Header text"
      sortableColumns
    />,
  );

  const costHeader = root.locator('th[data-gridkit-column="cost"]');
  await expect(costHeader).toContainText("Cost (EUR)");
  await costHeader.locator(".gridkit-header-sort-toggle").click();
  await expect(root.locator('[role="status"]')).toHaveText(
    "Cost sorted ascending",
  );
});

interface GroupedRow {
  id: string;
  name: string;
  region: string;
  amount: number;
}

const groupedRows: GroupedRow[] = [
  { id: "a", name: "Alpha", region: "North", amount: 3 },
  { id: "b", name: "Bravo", region: "South", amount: 5 },
  { id: "c", name: "Charlie", region: "North", amount: 2 },
];

const groupedColumns: readonly ColumnDefinition<GroupedRow>[] = [
  { field: "name", width: 120 },
  { field: "region", width: 120 },
  { field: "amount", width: 100 },
];

/** Called, not mounted as a component: CT mounts only imported components. */
function groupedGrid(groupAggregateDisplay: "inline" | "row" = "row") {
  return (
    <DataGrid
      columns={groupedColumns}
      dataSource={groupedRows}
      label="Grouped"
      defaultGroupBy={[{ columnId: "region" }]}
      aggregates={[{ columnId: "amount", fn: "sum" }]}
      groupAggregateDisplay={groupAggregateDisplay}
      selectable={{ rows: "multiple" }}
    />
  );
}

test("each <table> is presentational and every section, row and cell carries its ARIA role explicitly", async ({
  mount,
}) => {
  const root = await mountGrid(mount, groupedGrid());
  const tables = root.locator("table");
  // Header, body and the grand-total footer.
  await expect(tables).toHaveCount(3);
  for (const table of await tables.all()) {
    await expect(table).toHaveAttribute("role", "presentation");
  }
  await expect(root.getByRole("table")).toHaveCount(0);
  // The body's rowgroup can take focus, from script or a click, so the
  // `<tbody>` inside it is presentational.
  for (const section of await root
    .locator("thead, .gridkit-data-grid-body, tfoot")
    .all()) {
    await expect(section).toHaveAttribute("role", "rowgroup");
  }
  await expect(root.locator("tbody")).toHaveAttribute("role", "presentation");
  await expect(root.getByRole("rowgroup")).toHaveCount(3);
  for (const row of await root.locator("tr:not([aria-hidden='true'])").all()) {
    await expect(row).toHaveAttribute("role", "row");
  }
  for (const cell of await root.locator("th").all()) {
    await expect(cell).toHaveAttribute("role", "columnheader");
  }
  for (const cell of await root
    .locator("tr:not([aria-hidden='true']) td")
    .all()) {
    await expect(cell).toHaveAttribute("role", "gridcell");
  }
});

test("the treegrid owns its rows directly, with a group row's level, expansion and set position on a role=row", async ({
  mount,
}) => {
  const root = await mountGrid(mount, groupedGrid());
  const treegrid = root.getByRole("treegrid", { name: "Grouped" });
  await expect(treegrid).toMatchAriaSnapshot(`
    - treegrid "Grouped":
      - rowgroup:
        - row:
          - columnheader "name"
          - columnheader "region"
          - columnheader "amount"
      - rowgroup:
        - row /North/
        - row:
          - gridcell "Alpha"
  `);
  const group = root.getByRole("row", { name: /^region: North/ });
  await expect(group).toHaveAttribute("aria-level", "1");
  await expect(group).toHaveAttribute("aria-expanded", "true");
  await expect(group).toHaveAttribute("aria-posinset", "1");
  await expect(group).toHaveAttribute("aria-setsize", "2");
  await expect(group.getByRole("gridcell")).toHaveCount(1);
});

/** Each data row's name cell with its `aria-level`, `aria-posinset` and `aria-setsize`, `null` for one it lacks. */
async function dataRowPositions(
  root: MountResult,
): Promise<(string | null)[][]> {
  return root
    .locator("tbody tr[data-gridkit-row-id]")
    .evaluateAll((rows) =>
      rows.map((row) => [
        row.querySelector("td")?.textContent ?? null,
        row.getAttribute("aria-level"),
        row.getAttribute("aria-posinset"),
        row.getAttribute("aria-setsize"),
      ]),
    );
}

interface TeamRow extends GroupedRow {
  team: string;
}

const teamRows: TeamRow[] = [
  { id: "a", name: "Alpha", region: "North", team: "Red", amount: 3 },
  { id: "b", name: "Bravo", region: "South", team: "Red", amount: 5 },
  { id: "c", name: "Charlie", region: "North", team: "Blue", amount: 2 },
  { id: "d", name: "Delta", region: "North", team: "Red", amount: 4 },
  { id: "e", name: "Echo", region: "South", team: "Blue", amount: 1 },
];

const teamColumns: readonly ColumnDefinition<TeamRow>[] = [
  { field: "name", width: 120 },
  { field: "region", width: 120 },
  { field: "team", width: 120 },
];

test("a data row under one grouping column is level 2, placed among its group's rows", async ({
  mount,
}) => {
  const root = await mountGrid(mount, groupedGrid());
  expect(await dataRowPositions(root)).toEqual([
    ["Alpha", "2", "1", "2"],
    ["Charlie", "2", "2", "2"],
    ["Bravo", "2", "1", "1"],
  ]);
});

test("a data row under two grouping columns is level 3, placed within its innermost group beside a collapsed sibling", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={teamColumns}
      dataSource={teamRows}
      label="Two levels"
      defaultGroupBy={[{ columnId: "region" }, { columnId: "team" }]}
      defaultGroupExpansion={{
        mode: "allExpanded",
        except: [groupRowId(["North", "Blue"])],
      }}
    />,
  );
  const collapsed = root.getByRole("row", { name: /^team: Blue/ }).first();
  await expect(collapsed).toHaveAttribute("aria-expanded", "false");
  expect(await dataRowPositions(root)).toEqual([
    ["Alpha", "3", "1", "2"],
    ["Delta", "3", "2", "2"],
    ["Echo", "3", "1", "1"],
    ["Bravo", "3", "1", "1"],
  ]);
});

test("a group split by row pagination gives its rows the same set size on its second page", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={teamColumns}
      dataSource={teamRows}
      label="Split group"
      defaultGroupBy={[{ columnId: "region" }]}
      paginated
      paginationUnit="row"
      defaultPagination={{ pageIndex: 0, pageSize: 2 }}
    />,
  );
  expect(await dataRowPositions(root)).toEqual([
    ["Alpha", "2", "1", "3"],
    ["Charlie", "2", "2", "3"],
  ]);

  await root.getByRole("button", { name: "Next" }).click();
  await expect(root.getByRole("row", { name: /^region: North/ })).toBeVisible();
  await expect(
    root.locator("tbody tr[data-gridkit-row-id]").first(),
  ).toHaveText(/Delta/);
  expect(await dataRowPositions(root)).toEqual([
    ["Delta", "2", "3", "3"],
    ["Bravo", "2", "1", "2"],
  ]);
});

test("a group on a later page keeps its place among every sibling group, not just the page's", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid
      columns={teamColumns}
      dataSource={teamRows}
      label="Paged groups"
      defaultGroupBy={[{ columnId: "region" }]}
      paginated
      defaultPagination={{ pageIndex: 1, pageSize: 1 }}
    />,
  );
  const south = root.getByRole("row", { name: /^region: South/ });
  await expect(south).toHaveAttribute("aria-posinset", "2");
  await expect(south).toHaveAttribute("aria-setsize", "2");
});

test("an ungrouped grid's data rows carry no level, position or set size", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <DataGrid columns={columns} dataSource={buildRows(2)} label="Flat" />,
  );
  expect(await dataRowPositions(root)).toEqual([
    ["row-0", null, null, null],
    ["row-1", null, null, null],
  ]);
});

/** One state of the grid an axe scan covers. */
interface Scan {
  readonly name: string;
  /** Called, not mounted as a component: CT mounts only imported components. */
  readonly grid: () => React.JSX.Element;
  readonly width?: number;
  /** Brings the grid into the state, once mounted: opens a menu, selects a cell. */
  readonly prepare?: (root: MountResult, page: Page) => Promise<void>;
}

const scanColumns: readonly ColumnDefinition<TeamRow>[] = [
  { field: "name", label: "Name", width: 120 },
  { field: "region", label: "Region", width: 120 },
  { field: "amount", label: "Amount", width: 100, type: "number" },
];

/** A grid of `teamRows` with `scanColumns`; `props` override. */
function scanGrid(props: Partial<DataGridProps<TeamRow>> = {}) {
  return (
    <DataGrid
      columns={scanColumns}
      dataSource={teamRows}
      label="Scanned"
      {...props}
    />
  );
}

/** Clicks a header's filter button and waits for its filter menu. */
async function openFilterMenu(root: MountResult, page: Page): Promise<void> {
  await root
    .getByRole("columnheader", { name: "Name", exact: true })
    .locator(".gridkit-header-filter-toggle")
    .click();
  await expect(page.getByRole("dialog", { name: "Name filter" })).toBeVisible();
}

/**
 * Opens `ContextMenuGrid`'s header menu on Name, then its View submenu with
 * `opensKey`, the arrow pointing the way submenus open in the grid's direction.
 */
async function openViewSubmenu(
  root: MountResult,
  page: Page,
  opensKey: "ArrowLeft" | "ArrowRight",
): Promise<void> {
  await root
    .getByRole("columnheader", { name: "Name", exact: true })
    .click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Name column menu" });
  await menu.getByRole("menuitem", { name: "View" }).focus();
  await page.keyboard.press(opensKey);
  await expect(page.getByRole("menu", { name: "View" })).toBeVisible();
}

const scans: readonly Scan[] = [
  { name: "a plain grid", grid: () => scanGrid() },
  {
    name: "an empty grid, showing its message",
    grid: () => scanGrid({ dataSource: [] }),
    prepare: async (root) => {
      await expect(root.locator(".gridkit-grid-empty-row")).toBeVisible();
    },
  },
  {
    name: "an empty grouped grid, a treegrid showing its message",
    grid: () =>
      scanGrid({ dataSource: [], defaultGroupBy: [{ columnId: "region" }] }),
    prepare: async (root) => {
      await expect(root.getByRole("treegrid")).toBeVisible();
      await expect(root.locator(".gridkit-grid-empty-row")).toBeVisible();
    },
  },
  {
    name: "a loading grid, busy, its overlay over the rows",
    grid: () => scanGrid({ loading: true }),
    prepare: async (root) => {
      await expect(root.locator(".gridkit-grid-loading-overlay")).toBeVisible();
    },
  },
  {
    name: "a loading grid with no rows",
    grid: () => scanGrid({ dataSource: [], loading: true }),
    prepare: async (root) => {
      await expect(root.locator(".gridkit-grid-loading-overlay")).toBeVisible();
    },
  },
  {
    name: "a server grid on its third page",
    grid: () =>
      scanGrid({
        dataMode: "server",
        rowCount: 50,
        paginated: true,
        defaultPagination: { pageIndex: 2, pageSize: teamRows.length },
      }),
    prepare: async (root) => {
      await expect(root.locator(".gridkit-grid-pager-status")).toHaveText(
        "Page 3 of 10",
      );
    },
  },
  {
    name: "a grid with row, column and cell selection on and a cell selected",
    grid: () =>
      scanGrid({
        selectable: { rows: "multiple", columns: "multiple", cells: "single" },
      }),
    prepare: async (root) => {
      const cell = root.locator("tbody td").first();
      await cell.click();
      await expect(cell).toHaveAttribute("aria-selected", "true");
    },
  },
  {
    name: "sorted and filtered headers",
    grid: () =>
      scanGrid({
        sortableColumns: true,
        filterableColumns: true,
        defaultColumnSort: [{ columnId: "amount", direction: "desc" }],
        defaultFilter: [
          {
            kind: "operator",
            columnId: "region",
            operator: "eq",
            value: "North",
          },
        ],
      }),
    prepare: async (root) => {
      const amount = root.getByRole("columnheader", { name: "Amount" });
      await expect(amount).toHaveAttribute("aria-sort", "descending");
      const region = root.getByRole("columnheader", { name: "Region" });
      await expect(region).toHaveAttribute("aria-description", "Filtered");
    },
  },
  {
    name: "the simple filter menu, open",
    grid: () => scanGrid({ filterableColumns: true }),
    prepare: openFilterMenu,
  },
  {
    name: "the excel filter menu, open",
    grid: () =>
      scanGrid({ filterableColumns: true, filterMenu: { ui: "excel" } }),
    prepare: openFilterMenu,
  },
  {
    name: "a context menu with its submenu open",
    grid: () => <ContextMenuGrid />,
    prepare: (root, page) => openViewSubmenu(root, page, "ArrowRight"),
  },
  {
    name: "a right-to-left grid with a context menu and its submenu open",
    grid: () => (
      <RightToLeft>
        <ContextMenuGrid />
      </RightToLeft>
    ),
    prepare: (root, page) => openViewSubmenu(root, page, "ArrowLeft"),
  },
  {
    name: "the column chooser, open",
    grid: () => scanGrid({ toolbar: { items: ["column.choose"] } }),
    prepare: async (root, page) => {
      await root.getByRole("button", { name: "Choose columns" }).click();
      await expect(page.getByRole("dialog", { name: "Columns" })).toBeVisible();
    },
  },
  {
    name: "the toolbar with its overflow menu open",
    grid: () => <ToolbarGrid />,
    // Narrow enough that some of the toolbar's entries move into More.
    width: 520,
    prepare: async (root, page) => {
      await root.getByRole("button", { name: "More" }).click();
      await expect(page.getByRole("menu", { name: "More" })).toBeVisible();
    },
  },
  {
    name: "the toolbar's search box holding a search, with its clear button",
    grid: () => (
      <ToolbarGrid defaultFilter={[{ kind: "text", query: "%a%" }]} />
    ),
    width: 900,
    prepare: async (root) => {
      await expect(
        root.getByRole("button", { name: "Clear", exact: true }),
      ).toBeVisible();
    },
  },
  {
    name: "the compact pager",
    grid: () =>
      scanGrid({
        paginated: true,
        defaultPagination: { pageIndex: 1, pageSize: 2 },
      }),
  },
  {
    name: "the pager with its page-size select",
    grid: () =>
      scanGrid({
        paginated: true,
        pager: { sizeOptions: [2, 5] },
        defaultPagination: { pageIndex: 0, pageSize: 2 },
      }),
  },
  {
    name: "the pager's page-size list, open",
    grid: () =>
      scanGrid({
        paginated: true,
        pager: { sizeOptions: [2, 5] },
        defaultPagination: { pageIndex: 0, pageSize: 2 },
      }),
    prepare: async (root, page) => {
      await root.getByRole("combobox", { name: "Rows per page" }).click();
      await expect(page.getByRole("option", { name: "5" })).toBeVisible();
    },
  },
  {
    name: "the numbered pager",
    grid: () =>
      scanGrid({
        paginated: true,
        pager: { variant: "numbered" },
        defaultPagination: { pageIndex: 1, pageSize: 2 },
      }),
    prepare: async (root) => {
      await expect(root.locator(".gridkit-grid-pager-page")).toHaveCount(3);
    },
  },
  {
    name: "the group-by bar with chips",
    grid: () =>
      scanGrid({
        groupableColumns: true,
        defaultGroupBy: [{ columnId: "region" }, { columnId: "amount" }],
      }),
    prepare: async (root) => {
      await expect(root.locator(".gridkit-group-by-chip")).toHaveCount(2);
    },
  },
  {
    name: "a grouped grid with inline subtotals",
    grid: () => groupedGrid("inline"),
  },
  {
    name: "a grouped grid with row subtotals",
    grid: () => groupedGrid("row"),
  },
  {
    name: "a grid with columns pinned to both edges, scrolled sideways",
    grid: () =>
      scanGrid({
        height: 200,
        resizeMode: "fixed",
        defaultColumnPinning: { amount: "start", name: "end" },
      }),
    // Narrower than the columns, so the unpinned one scrolls under the others.
    width: 260,
    prepare: async (root) => {
      const area = root.locator(".gridkit-data-grid-tables");
      await area.evaluate((element) => {
        element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
      });
      await expect(area).not.toHaveJSProperty("scrollLeft", 0);
      // Pinning moves columns in the DOM; their indexes follow.
      for (const row of [
        root.locator(".gridkit-grid-header"),
        root.locator(".gridkit-grid-row").first(),
      ]) {
        expect(
          await row
            .locator("[aria-colindex]")
            .evaluateAll((cells) =>
              cells.map((cell) => cell.getAttribute("aria-colindex")),
            ),
        ).toEqual(["1", "2", "3"]);
      }
    },
  },
  { name: "a grid with no rows", grid: () => scanGrid({ dataSource: [] }) },
  {
    name: "a grid with a cell editor open",
    grid: () => (
      <CellEditGrid editCell={{ rowId: "b", columnId: "name" }} label="Edit" />
    ),
    width: 900,
    prepare: async (root) => {
      await root.getByTestId("start-edit").click();
      await expect(root.getByRole("textbox", { name: "Name" })).toBeFocused();
    },
  },
  {
    name: "a grid with a cell editor refusing its value",
    grid: () => (
      <CellEditGrid editCell={{ rowId: "b", columnId: "name" }} label="Edit" />
    ),
    width: 900,
    prepare: async (root, page) => {
      await root.getByTestId("start-edit").click();
      await page.keyboard.press("Delete");
      await root.getByTestId("commit-edit").click();
      await expect(root.locator(".gridkit-cell-editor-error")).toHaveText(
        "Enter a name",
      );
    },
  },
  {
    name: "a grid with a date cell editor's calendar open",
    grid: () => (
      <CellEditGrid editCell={{ rowId: "b", columnId: "due" }} label="Edit" />
    ),
    width: 900,
    prepare: async (root, page) => {
      await root.getByTestId("start-edit").click();
      await expect(
        root
          .getByRole("group", { name: "Due" })
          .getByRole("spinbutton")
          .first(),
      ).toBeFocused();
      await page.keyboard.press("Alt+ArrowDown");
      await expect(
        page.getByRole("dialog", { name: "Choose date" }),
      ).toBeVisible();
    },
  },
  {
    name: "a grid with a select cell editor's list open",
    grid: () => (
      <CellEditGrid editCell={{ rowId: "b", columnId: "level" }} label="Edit" />
    ),
    width: 900,
    prepare: async (root, page) => {
      await root.getByTestId("start-edit").click();
      await expect(root.getByRole("combobox", { name: "Level" })).toBeFocused();
      await page.keyboard.press("Alt+ArrowDown");
      await expect(page.getByRole("listbox")).toBeVisible();
    },
  },
  {
    name: "a grid loading more rows by infinite scroll",
    grid: () =>
      scanGrid({
        infiniteScroll: {
          hasMore: true,
          isLoadingMore: true,
          onLoadMore: () => undefined,
        },
      }),
    prepare: async (root) => {
      await expect(root.locator(".gridkit-grid-loading-row")).toBeVisible();
    },
  },
];

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, grid, width, prepare } of scans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      const root = await mountGrid(
        mount,
        // Data rows take their text colour and background from the page, so
        // the wrapper sets both from the palette the way a page would.
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {grid()}
        </div>,
        width === undefined ? undefined : { width },
      );
      await prepare?.(root, page);
      await expectNoAxeViolations(page);
    });
  }
}

const fieldScans: readonly {
  readonly name: string;
  readonly field: () => React.JSX.Element;
}[] = [
  {
    name: "an empty date input, a group of spinbuttons with no value",
    field: () => <DateInputHarness />,
  },
  {
    name: "a date input showing an error, with a clear button",
    field: () => (
      <DateInputHarness
        clearable
        defaultValue="2026-03-14"
        message="The office is closed that day"
      />
    ),
  },
  {
    name: "a 12-hour time input with its day period",
    field: () => <DateInputHarness input="time" defaultValue="15:05" />,
  },
  {
    name: "a right-to-left ar-EG date-time input",
    field: () => (
      <DateInputHarness
        input="dateTime"
        locale="ar-EG"
        dir="rtl"
        defaultValue="2026-03-14T15:05"
      />
    ),
  },
  {
    name: "an instant input in display mode",
    field: () => (
      <DateInputHarness
        input="instant"
        mode="display"
        defaultValue="2026-03-14T14:05:00.000Z"
      />
    ),
  },
  {
    name: "an empty quarter input, its prefix a literal",
    field: () => <PeriodInputHarness granularity="quarter" />,
  },
  {
    name: "a fiscal month input showing an error",
    field: () => (
      <PeriodInputHarness
        granularity="fiscalMonth"
        fiscalYearStart={4}
        defaultValue="FY2026-P04"
        message="That period is closed"
      />
    ),
  },
  {
    name: "a right-to-left ar-EG month input",
    field: () => (
      <PeriodInputHarness locale="ar-EG" dir="rtl" defaultValue="2026-11" />
    ),
  },
  {
    name: "an empty duration input, a spinbutton with no value",
    field: () => <DurationInputHarness />,
  },
  {
    name: "a duration input showing an error, with a clear button",
    field: () => (
      <DurationInputHarness
        clearable
        defaultValue={90}
        max={600}
        message="Over the day's hours"
      />
    ),
  },
  {
    name: "a duration input in display mode",
    field: () => <DurationInputHarness mode="display" defaultValue={90} />,
  },
  {
    name: "an empty number input, a spinbutton with no value",
    field: () => <NumberInputHarness locale="en-US" />,
  },
  {
    name: "a number input with a currency and stacked stepper buttons at a limit",
    field: () => (
      <NumberInputHarness
        locale="de-DE"
        currency="EUR"
        stepper="end"
        max={10}
        defaultValue={10}
      />
    ),
  },
  {
    name: "an invalid number input with split stepper buttons",
    field: () => (
      <NumberInputHarness
        locale="en-US"
        stepper="split"
        message="Above the credit limit"
        defaultValue={5}
      />
    ),
  },
  {
    name: "a number input without stepping, its unit a description",
    field: () => (
      <NumberInputHarness locale="en-US" unit="kilogram" stepping="none" />
    ),
  },
  {
    name: "a read-only percent input with stepper buttons",
    field: () => (
      <NumberInputHarness
        label="Rate"
        percent="fraction"
        locale="tr-TR"
        stepper="end"
        readOnly
        defaultValue={0.125}
      />
    ),
  },
  {
    name: "a number input in display mode",
    field: () => (
      <NumberInputHarness
        locale="de-DE"
        currency="EUR"
        mode="display"
        defaultValue={-1234.5}
      />
    ),
  },
  {
    name: "an empty number range input, two spinbuttons in a group",
    field: () => <NumberRangeInputHarness locale="en-US" />,
  },
  {
    name: "a number range input with a currency, its span shown",
    field: () => (
      <NumberRangeInputHarness
        locale="de-DE"
        currency="EUR"
        showSpan
        defaultValue={{ start: 10, end: 25 }}
      />
    ),
  },
  {
    name: "an invalid, read-only number range input",
    field: () => (
      <NumberRangeInputHarness
        locale="en-US"
        readOnly
        message="Outside the price list"
        defaultValue={{ start: 10, end: null }}
      />
    ),
  },
  {
    name: "an empty date range input, two groups of spinbuttons in one",
    field: () => <DateRangeInputHarness />,
  },
  {
    name: "a date range input showing an error, its span shown and a clear button",
    field: () => (
      <DateRangeInputHarness
        clearable
        showSpan
        message="The hotel is full those nights"
        defaultValue={{ start: "2026-03-02", end: "2026-03-07" }}
      />
    ),
  },
  {
    name: "a right-to-left ar-EG date range input",
    field: () => (
      <DateRangeInputHarness
        locale="ar-EG"
        dir="rtl"
        defaultValue={{ start: "2026-03-02", end: "2026-03-07" }}
      />
    ),
  },
  {
    name: "a date-time range input with its span",
    field: () => (
      <DateRangeInputHarness
        input="dateTime"
        showSpan
        defaultValue={{ start: "2026-03-14T09:00", end: "2026-03-14T17:00" }}
      />
    ),
  },
  {
    name: "an instant range input in display mode",
    field: () => (
      <DateRangeInputHarness
        input="instant"
        mode="display"
        defaultValue={{
          start: "2026-03-14T08:00:00.000Z",
          end: "2026-03-14T16:00:00.000Z",
        }}
      />
    ),
  },
  {
    name: "an overnight time range input, its next day and span shown",
    field: () => (
      <DateRangeInputHarness
        input="time"
        overnight
        showSpan
        clearable
        defaultValue={{ start: "22:00", end: "06:00", overnight: true }}
      />
    ),
  },
  {
    name: "a date range input holding a rule, its name as a chip",
    field: () => (
      <DateRangeInputHarness
        showSpan
        presets={commonDatePresets}
        defaultValue={{
          kind: "relative",
          rule: { kind: "last", unit: "day", count: 7 },
        }}
      />
    ),
  },
  {
    name: "a number range input in display mode",
    field: () => (
      <NumberRangeInputHarness
        locale="en-US"
        mode="display"
        defaultValue={{ start: 10, end: 20 }}
      />
    ),
  },
  {
    name: "an empty masked input, its template the placeholder",
    field: () => <MaskedInputHarness label="Phone" />,
  },
  {
    name: "an invalid, monospace IBAN in a masked input",
    field: () => (
      <MaskedInputHarness
        label="IBAN"
        preset="iban"
        monospace
        message="Not an account we know"
        defaultValue="DE89370400440532013000"
      />
    ),
  },
  {
    name: "a read-only masked input with a floating label",
    field: () => (
      <MaskedInputHarness
        label="ZIP code"
        preset="postalCodeUS"
        labelPosition="floating"
        readOnly
        defaultValue="12345-6789"
      />
    ),
  },
  {
    name: "a masked input in display mode",
    field: () => (
      <MaskedInputHarness mode="display" defaultValue="5551234567" />
    ),
  },
  ...(["error", "warning", "info", "success"] as const).map((severity) => ({
    name: `a field with ${severity === "info" ? "an" : "a"} ${severity} message`,
    field: () => (
      <FieldHarness
        description="Your work address"
        message={{ text: `A ${severity} message`, severity }}
        required
      />
    ),
  })),
  {
    name: "a field with a floating label, at rest",
    field: () => <FieldHarness labelPosition="floating" />,
  },
  {
    name: "a field with a help button",
    field: () => <FieldHarness help="Where we send receipts" required />,
  },
  {
    name: "a field with a floating label and a help button",
    field: () => (
      <FieldHarness labelPosition="floating" help="Where we send receipts" />
    ),
  },
  {
    name: "a field with a floating label above the input, at rest",
    field: () => (
      <FieldHarness
        labelPosition="floating"
        className="gridkit-forms-floating-above"
      />
    ),
  },
  {
    name: "a field with a floating label above the input, raised",
    field: () => (
      <FieldHarness
        labelPosition="floating"
        className="gridkit-forms-floating-above"
        defaultValue="ada@example.com"
      />
    ),
  },
  {
    name: "a field in display mode",
    field: () => (
      <FieldHarness label="Name" mode="display" defaultValue="Ada Lovelace" />
    ),
  },
  {
    name: "a text input with a prefix, a suffix, a counter and a clear button",
    field: () => (
      <TextInputHarness
        prefix="€"
        suffix="net"
        maxLength={20}
        clearable
        defaultValue="Ada"
        placeholder="Ada Lovelace"
      />
    ),
  },
  {
    name: "an invalid text input",
    field: () => (
      <TextInputHarness
        fieldMessage="Enter a value"
        required
        placeholder="Ada Lovelace"
      />
    ),
  },
  {
    name: "a disabled text input",
    field: () => <TextInputHarness disabled defaultValue="Ada" />,
  },
  {
    name: "a password input with its reveal button",
    field: () => <TextInputHarness type="password" defaultValue="secret" />,
  },
  {
    name: "a multiline text input with a floating label",
    field: () => <TextInputHarness multiline labelPosition="floating" />,
  },
  {
    name: "a text input in display mode",
    field: () => <TextInputHarness mode="display" defaultValue="Ada" />,
  },
  {
    name: "a search input",
    field: () => <SearchInputHarness defaultValue="Ada" />,
  },
  {
    name: "an invalid search input",
    field: () => <SearchInputHarness message="Enter a search" />,
  },
  {
    name: "a disabled search input",
    field: () => <SearchInputHarness disabled defaultValue="Ada" />,
  },
  {
    name: "a search input in display mode",
    field: () => <SearchInputHarness mode="display" defaultValue="Ada" />,
  },
  {
    name: "an unchecked checkbox in a field",
    field: () => (
      <ToggleHarness fieldLabel="Newsletter" label="Send me the newsletter" />
    ),
  },
  {
    name: "a checked checkbox",
    field: () => (
      <ToggleHarness fieldLabel="Terms" label="I agree" defaultValue />
    ),
  },
  {
    name: "a mixed checkbox",
    field: () => (
      <ToggleHarness
        fieldLabel="Columns"
        label="All columns"
        defaultValue={null}
      />
    ),
  },
  {
    name: "an invalid checkbox",
    field: () => (
      <ToggleHarness
        fieldLabel="Terms"
        label="I agree"
        fieldMessage="Check this box to continue"
        required
      />
    ),
  },
  {
    name: "a disabled, checked checkbox",
    field: () => (
      <ToggleHarness fieldLabel="Terms" label="I agree" disabled defaultValue />
    ),
  },
  {
    name: "a read-only checkbox",
    field: () => (
      <ToggleHarness fieldLabel="Terms" label="I agree" readOnly defaultValue />
    ),
  },
  {
    name: "a checkbox in display mode",
    field: () => (
      <ToggleHarness
        fieldLabel="Terms"
        label="I agree"
        mode="display"
        defaultValue
      />
    ),
  },
  {
    name: "a switch, off and on",
    field: () => (
      <ToggleHarness
        variant="switch"
        fieldLabel="Alerts"
        label="Email alerts"
        showStateLabel
      />
    ),
  },
  {
    name: "a switch that is on",
    field: () => (
      <ToggleHarness
        variant="switch"
        fieldLabel="Alerts"
        label="Email alerts"
        defaultValue
      />
    ),
  },
  {
    name: "an invalid switch",
    field: () => (
      <ToggleHarness
        variant="switch"
        fieldLabel="Alerts"
        label="Email alerts"
        fieldMessage={{ text: "Alerts are off", severity: "warning" }}
      />
    ),
  },
  {
    name: "a disabled switch",
    field: () => (
      <ToggleHarness
        variant="switch"
        fieldLabel="Alerts"
        label="Email alerts"
        disabled
        defaultValue
      />
    ),
  },
  {
    name: "a switch in display mode",
    field: () => (
      <ToggleHarness
        variant="switch"
        fieldLabel="Alerts"
        label="Email alerts"
        mode="display"
      />
    ),
  },
  {
    name: "an empty amount input, a spinbutton and a currency picker in a group",
    field: () => (
      <AmountInputHarness
        locale="en-US"
        currencies={["EUR", "USD", "JPY"]}
        defaultCurrency="EUR"
        stepper="end"
      />
    ),
  },
  {
    name: "an amount input with a fixed currency, its sign a description",
    field: () => (
      <AmountInputHarness
        locale="de-DE"
        currency="KWD"
        stepping="none"
        defaultValue={{ amount: 1.5, currency: "KWD" }}
      />
    ),
  },
  {
    name: "a read-only amount input",
    field: () => (
      <AmountInputHarness
        locale="en-US"
        currencies={["EUR", "USD"]}
        readOnly
        defaultValue={{ amount: 10, currency: "USD" }}
      />
    ),
  },
  {
    name: "an amount input in display mode",
    field: () => (
      <AmountInputHarness
        locale="ja-JP"
        currencies={["JPY"]}
        mode="display"
        defaultValue={{ amount: 1200, currency: "JPY" }}
      />
    ),
  },
  {
    name: "a disabled quantity input with its own unit",
    field: () => (
      <QuantityInputHarness
        locale="en-US"
        disabled
        defaultValue={{ quantity: 3, unit: "pallet" }}
      />
    ),
  },
  {
    name: "a compact quantity input with split steppers",
    field: () => (
      <QuantityInputHarness
        locale="en-US"
        stepper="split"
        density="compact"
        defaultUnit="pcs"
      />
    ),
  },
];

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, field } of fieldScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {field()}
        </div>,
      );
      await expect(root.locator(".gridkit-forms-field")).toBeVisible();
      await expectNoAxeViolations(page, FORMS_SCOPE);
    });
  }
}

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  test(`an axe scan of a field's open help finds no violations under .${palette}`, async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <div
        className={palette}
        style={{
          color: "var(--gridkit-fg)",
          backgroundColor: "var(--gridkit-surface)",
        }}
      >
        <FieldHarness help="Where we send receipts" />
      </div>,
    );
    await root.getByRole("button", { name: "More information" }).click();
    await expect(page.locator(".gridkit-forms-field-help")).toHaveText(
      "Where we send receipts",
    );
    await expectNoAxeViolations(page, [
      ...FORMS_SCOPE,
      ".gridkit-forms-field-help",
    ]);
  });
}

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  test(`an axe scan of bare segments finds no violations under .${palette}`, async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <div className={palette}>
        <SegmentsHarness defaultValue="2026-03-14" />
      </div>,
    );
    await expect(root.getByRole("spinbutton").first()).toHaveAttribute(
      "aria-valuenow",
      "3",
    );
    await expectNoAxeViolations(page, ["[role=group][aria-label=Date]"]);
  });
}

const CALENDAR_SCOPE = [
  ".gridkit-forms-calendar",
  ".gridkit-forms-range-calendar",
];

const calendarScans: readonly {
  readonly name: string;
  readonly calendar: () => React.JSX.Element;
  /** What to do before the scan: open the month view, start a range. */
  readonly prepare?: (root: MountResult, page: Page) => Promise<void>;
}[] = [
  {
    name: "a calendar with a chosen day, week numbers and a disabled day",
    calendar: () => (
      <CalendarHarness
        defaultValue="2026-03-14"
        weekNumbers
        disabledDays={[20]}
        min="2026-03-03"
      />
    ),
  },
  {
    name: "a calendar's month and year view",
    calendar: () => <CalendarHarness defaultValue="2026-03-14" />,
    prepare: async (root) => {
      await root.locator(".gridkit-forms-calendar-title").click();
      await expect(
        root.locator(".gridkit-forms-calendar-months"),
      ).toBeVisible();
    },
  },
  {
    name: "a right-to-left ar-EG calendar",
    calendar: () => (
      <CalendarHarness defaultValue="2026-03-14" locale="ar-EG" dir="rtl" />
    ),
  },
  {
    name: "a range calendar with a range in progress",
    calendar: () => <CalendarHarness range defaultValue={null} />,
    prepare: async (root, page) => {
      await root.locator('[data-gridkit-forms-date="2026-03-10"]').click();
      await root
        .locator('[data-gridkit-forms-date="2026-03-16"]:not(.is-outside)')
        .hover();
      await expect(
        root.locator(".gridkit-forms-calendar-day.is-preview").first(),
      ).toBeVisible();
      await page.mouse.move(0, 0);
    },
  },
  {
    name: "a range calendar holding a range",
    calendar: () => (
      <CalendarHarness
        range
        defaultValue={{ start: "2026-03-10", end: "2026-04-05" }}
      />
    ),
  },
];

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, calendar, prepare } of calendarScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      await page.clock.install({ time: new Date("2026-03-25T10:00:00Z") });
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {calendar()}
        </div>,
      );
      await expect(
        root.getByRole("group", { name: /./ }).first(),
      ).toBeVisible();
      await prepare?.(root, page);
      await expectNoAxeViolations(page, CALENDAR_SCOPE);
    });
  }
}

const structureScans: readonly {
  readonly name: string;
  readonly form: () => React.JSX.Element;
}[] = [
  {
    name: "a form with a fieldset and an open and a collapsed section",
    form: () => <FormHarness collapsedCity />,
  },
  {
    name: "a form with a message summary of every severity",
    form: () => (
      <SummaryHarness
        severities={["error", "warning", "info", "success"]}
        messages={{
          name: "Enter your full name",
          email: { text: "A personal address", severity: "warning" },
          phone: [
            { text: "Checked against the directory", severity: "info" },
            { text: "Matches the register", severity: "success" },
          ],
        }}
      />
    ),
  },
  {
    name: "a field group",
    form: () => <FieldGroupHarness />,
  },
  {
    name: "a three-column layout with start labels",
    form: () => (
      <LayoutHarness width="70rem" columns={3} labelPosition="start" />
    ),
  },
];

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, form } of structureScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {form()}
        </div>,
      );
      await expect(root.locator(".gridkit-forms-field").first()).toBeVisible();
      await expectNoAxeViolations(page, FORMS_SCOPE);
    });
  }
}

/** A segmented input's field, and the picker popup it portals into `document.body`. */
const DATE_PICKER_SCOPE = [...FORMS_SCOPE, ".gridkit-forms-picker-popup"];

const datePickerScans: readonly {
  readonly name: string;
  readonly field: () => React.JSX.Element;
  /** What to do once the popup is open: open its month view. */
  readonly prepare?: (page: Page) => Promise<void>;
}[] = [
  {
    name: "a date input's open calendar popup",
    field: () => (
      <DateInputHarness defaultValue="2026-03-14" disabledDays={[20]} />
    ),
  },
  {
    name: "a date input's calendar popup in its month and year view",
    field: () => <DateInputHarness defaultValue="2026-03-14" />,
    prepare: async (page) => {
      await page.locator(".gridkit-forms-calendar-title").click();
      await expect(
        page.locator(".gridkit-forms-calendar-months"),
      ).toBeVisible();
    },
  },
  {
    name: "a right-to-left ar-EG date input's open calendar popup",
    field: () => (
      <DateInputHarness defaultValue="2026-03-14" locale="ar-EG" dir="rtl" />
    ),
  },
  {
    name: "a time input's open time columns, with times out of range",
    field: () => (
      <DateInputHarness
        input="time"
        defaultValue="15:05"
        min="09:00"
        max="17:00"
        minuteStep={5}
      />
    ),
  },
  {
    name: "a right-to-left ar-EG time input's open time columns",
    field: () => (
      <DateInputHarness
        input="time"
        defaultValue="15:05"
        locale="ar-EG"
        dir="rtl"
      />
    ),
  },
  {
    name: "a date-time input's open calendar and time columns",
    field: () => (
      <DateInputHarness
        input="dateTime"
        defaultValue="2026-03-14T15:05"
        min="2026-03-14T09:00"
        precision="second"
      />
    ),
  },
  {
    name: "a date range input's open range calendar, with a disabled day",
    field: () => (
      <DateRangeInputHarness
        defaultValue={{ start: "2026-03-09", end: "2026-03-14" }}
        disabledDays={[20]}
      />
    ),
  },
  {
    name: "a date range input's range calendar with a range half picked",
    field: () => <DateRangeInputHarness />,
    prepare: async (page) => {
      await page.locator('[data-gridkit-forms-date="2026-03-10"]').click();
      await page.locator('[data-gridkit-forms-date="2026-03-13"]').hover();
      await expect(
        page.locator(".gridkit-forms-range-calendar.is-picking"),
      ).toBeVisible();
    },
  },
  {
    name: "a right-to-left ar-EG date-time range input's open range calendar",
    field: () => (
      <DateRangeInputHarness
        input="dateTime"
        locale="ar-EG"
        dir="rtl"
        defaultValue={{ start: "2026-03-09T00:00", end: "2026-03-14T00:00" }}
      />
    ),
  },
  {
    name: "a date range input's open presets beside its range calendar",
    field: () => (
      <DateRangeInputHarness
        presets={commonDatePresets}
        defaultValue={{
          kind: "relative",
          rule: { kind: "last", unit: "day", count: 7 },
        }}
      />
    ),
  },
  {
    name: "a time range input's open presets",
    field: () => (
      <DateRangeInputHarness
        input="time"
        overnight
        presets={[
          {
            id: "day",
            label: "Day shift",
            value: { start: "06:00", end: "14:00", overnight: false },
          },
          {
            id: "night",
            label: "Night shift",
            value: { start: "22:00", end: "06:00", overnight: true },
          },
        ]}
        defaultValue={{ start: "22:00", end: "06:00", overnight: true }}
      />
    ),
  },
  {
    name: "a period input's open month picker, with months out of range",
    field: () => <PeriodInputHarness defaultValue="2026-03" min="2026-02" />,
  },
  {
    name: "a period input's open fiscal month picker",
    field: () => (
      <PeriodInputHarness
        granularity="fiscalMonth"
        fiscalYearStart={4}
        defaultValue="FY2026-P04"
      />
    ),
  },
  {
    name: "a right-to-left ar-EG period input's open quarter picker",
    field: () => (
      <PeriodInputHarness granularity="quarter" locale="ar-EG" dir="rtl" />
    ),
  },
];

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, field, prepare } of datePickerScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      await page.clock.install({ time: new Date("2026-03-25T10:00:00Z") });
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {field()}
        </div>,
      );
      await root.locator(".gridkit-forms-picker-button").click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await prepare?.(page);
      await expectNoAxeViolations(page, DATE_PICKER_SCOPE);
    });
  }
}

const selectScans: readonly {
  readonly name: string;
  readonly field: () => React.JSX.Element;
  /** What to do once the control has focus, to open the list as the scan needs. */
  readonly open: (page: Page) => Promise<void>;
  /** The field's label. Default "Country". */
  readonly label?: string;
  /** Scanned with no list in view: closed, or holding no rows yet. */
  readonly noList?: boolean;
}[] = [
  {
    name: "a select's open list with groups, a chosen and a disabled option",
    field: () => <SelectHarness grouped disabledGermany defaultValue="fr" />,
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
    },
  },
  {
    name: "a select's open list of options in columns",
    field: () => <SelectHarness columns defaultValue="jp" />,
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
    },
  },
  {
    name: "a searchable select's list filtered by a search, with matches marked",
    field: () => <SelectHarness searchable grouped />,
    open: async (page) => {
      await page.keyboard.type("an");
    },
  },
  {
    name: "a multiple select's open list with select all, chips and a search",
    label: "Countries",
    field: () => (
      <MultiSelectHarness searchable selectAll defaultValue={["fr", "jp"]} />
    ),
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
    },
  },
  {
    name: "a multiple select's chips kept to one line with a count of the rest",
    label: "Countries",
    noList: true,
    field: () => (
      <MultiSelectHarness
        width={260}
        defaultValue={["at", "br", "ca", "fr", "de", "jp"]}
      />
    ),
    open: async (page) => {
      await page.keyboard.press("Tab");
    },
  },
  {
    name: "a select's list while its source loads",
    noList: true,
    field: () => <SelectHarness source={{ delay: 60000 }} />,
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
      await expect(page.getByText("Loading…")).toBeVisible();
    },
  },
  {
    name: "a select's list after its source failed, offering to try again",
    field: () => <SelectHarness source={{ delay: 50 }} />,
    open: async (page) => {
      await page.getByRole("button", { name: "Fail next request" }).click();
      await page.keyboard.press("ArrowDown");
      await expect(
        page.getByRole("option", { name: "Try again" }),
      ).toBeVisible();
    },
  },
  {
    name: "a select holding a value its source no longer has",
    noList: true,
    field: () => (
      <SelectHarness
        defaultValue="zz"
        source={{ resolve: true, delay: 50 }}
        showMessages="always"
      />
    ),
    open: async (page) => {
      await expect(page.getByText("“zz” is no longer available")).toBeVisible();
    },
  },
  {
    name: "a right-to-left select's open list in columns",
    field: () => <SelectHarness columns dir="rtl" />,
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
    },
  },
  {
    name: "an autocomplete's open list with an inline completion",
    label: "City",
    field: () => <AutocompleteHarness inlineComplete disabledLyon />,
    open: async (page) => {
      await page.keyboard.type("L");
    },
  },
  {
    name: "a lookup holding a record, with its descriptions",
    label: "Customer",
    noList: true,
    field: () => <LookupHarness defaultValue={3} clearable descriptions />,
    open: async () => {
      // Scanned closed, as it shows.
    },
  },
  {
    name: "a lookup's open suggestions under their headers",
    label: "Customer",
    field: () => <LookupHarness disabledId={11} descriptions />,
    open: async (page) => {
      await page.keyboard.type("C-001");
      await page.keyboard.press("ArrowDown");
    },
  },
  {
    name: "a lookup holding a code no record has",
    label: "Customer",
    noList: true,
    field: () => <LookupHarness descriptions showMessages="always" />,
    open: async (page) => {
      await page.keyboard.type("C-9999");
      await page.keyboard.press("Enter");
      await expect(
        page.getByText("No record has the code “C-9999”"),
      ).toBeVisible();
    },
  },
  {
    name: "a lookup's record still loading",
    label: "Customer",
    noList: true,
    field: () => (
      <LookupHarness
        source={{ delay: 2000 }}
        defaultValue={42}
        knownValue={false}
        descriptions
      />
    ),
    open: async (page) => {
      await expect(page.getByText("Loading…")).toBeVisible();
    },
  },
  {
    name: "a lookup with its descriptions drawn as fields",
    label: "Customer",
    noList: true,
    field: () => (
      <LookupHarness
        defaultValue={3}
        clearable
        descriptions
        descriptionAppearance="field"
      />
    ),
    open: async () => {
      // Scanned closed, as it shows.
    },
  },
  {
    name: "a lookup with its descriptions drawn as fields under a floating label",
    label: "Customer",
    noList: true,
    field: () => (
      <LookupHarness
        defaultValue={3}
        descriptions
        descriptionAppearance="field"
        labelPosition="floating"
      />
    ),
    open: async () => {
      // Scanned closed, as it shows.
    },
  },
  {
    name: "a lookup's recent values above its suggestions",
    label: "Customer",
    field: () => <LookupRecentHarness recentKey="customer" />,
    open: async (page) => {
      await page.keyboard.type("C-0003");
      await page.keyboard.press("Enter");
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Backspace");
      await page.keyboard.press("ArrowDown");
      await expect(page.getByRole("group", { name: "Recent" })).toBeVisible();
    },
  },
  {
    name: "a lookup's Create row after a failed create",
    label: "Customer",
    field: () => <LookupActionsHarness create="fail" />,
    open: async (page) => {
      await page.keyboard.type("Z-1");
      await page.getByRole("option", { name: "Create “Z-1”" }).click();
      await expect(page.getByText("Couldn't create “Z-1”")).toBeVisible();
    },
  },
  {
    name: "a lookup with its open-record link",
    label: "Customer",
    noList: true,
    field: () => <LookupActionsHarness openRecord="href" value={3} />,
    open: async (page) => {
      await expect(
        page.getByRole("link", { name: "Open C-0003" }),
      ).toBeVisible();
    },
  },
  {
    name: "a lookup with several records as chips and a code no record has",
    label: "Recipients",
    noList: true,
    field: () => (
      <MultiLookupHarness defaultValue={[3, 12]} showMessages="always" />
    ),
    open: async (page) => {
      await page.keyboard.type("C-9999");
      await page.keyboard.press("Enter");
      await expect(
        page.getByText("No record has the code “C-9999”"),
      ).toBeVisible();
    },
  },
  {
    name: "a tag input's suggestions beside a valid and an invalid tag",
    label: "To",
    field: () => (
      <TagInputHarness
        emails
        suggestions
        defaultValue={["ana@example.com", "not-an-address"]}
      />
    ),
    open: async (page) => {
      await page.keyboard.type("b");
    },
  },
  {
    name: "an amount input's open currency list",
    label: "Price Currency",
    field: () => (
      <AmountInputHarness
        locale="en-US"
        currencies={["EUR", "USD", "JPY", "KWD"]}
        defaultValue={{ amount: 12.5, currency: "USD" }}
      />
    ),
    open: async (page) => {
      await page.keyboard.press("Alt+ArrowDown");
    },
  },
  {
    name: "a right-to-left quantity input's open unit list",
    label: "Stock Unit",
    field: () => (
      <QuantityInputHarness
        locale="ar-EG"
        dir="rtl"
        defaultValue={{ quantity: 4, unit: "kg" }}
      />
    ),
    open: async (page) => {
      await page.keyboard.press("Alt+ArrowDown");
    },
  },
];

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, field, open, label = "Country", noList } of selectScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {field()}
        </div>,
      );
      await root.getByRole("combobox", { name: label }).focus();
      await open(page);
      if (noList !== true) {
        await expect(page.getByRole("listbox", { name: label })).toBeVisible();
      }
      await expectNoAxeViolations(page, DATE_PICKER_SCOPE);
    });
  }
}

const LOOKUP_DIALOG_SCOPE = [
  ...FORMS_SCOPE,
  ".gridkit-forms-lookup-dialog",
  ".gridkit-overlay",
];

const lookupDialogScans: readonly {
  readonly name: string;
  readonly field: () => React.JSX.Element;
}[] = [
  {
    name: "a lookup's open picker dialog over rows in the page, a row selected",
    field: () => <LookupGridHarness value={[3]} searchFields />,
  },
  {
    name: "a lookup's open picker dialog with its New button",
    field: () => <LookupActionsHarness picker create="now" />,
  },
  {
    name: "a lookup's open picker dialog over a server, with several chosen and the grid's toolbar",
    field: () => (
      <LookupGridHarness server multiple value={[2, 4]} customGrid />
    ),
  },
];

// The palette goes on the page's root, as an app's dark mode sets it: the
// grid in the dialog takes the grid's palette from there, since the dialog
// pins only the forms' own colours to a scheme set on an ancestor.
for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, field } of lookupDialogScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      await page.evaluate((name) => {
        document.documentElement.classList.add(name);
      }, palette);
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {field()}
        </div>,
      );
      await root.getByRole("combobox", { name: "Customer" }).focus();
      await page.keyboard.press("F4");
      const dialog = page.getByRole("dialog", { name: "Choose Customer" });
      await expect(dialog).toHaveClass(
        new RegExp(palette.replace("gridkit-", "is-")),
      );
      await expect(
        dialog.getByRole("gridcell", { name: "C-0002", exact: true }),
      ).toBeVisible();
      await expectNoAxeViolations(page, LOOKUP_DIALOG_SCOPE);
    });
  }
}

const treeSelectScans: readonly {
  readonly name: string;
  readonly field: () => React.JSX.Element;
  /** What to do once the control has focus, to bring the tree to the state scanned. */
  readonly open: (page: Page) => Promise<void>;
}[] = [
  {
    name: "a tree select's open tree with its chosen node revealed and a disabled branch",
    field: () => (
      <TreeSelectHarness defaultValue="br" defaultExpanded={["ops"]} />
    ),
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
    },
  },
  {
    name: "a multiple tree select's open tree with ticked, mixed and unticked nodes beside its chips",
    field: () => (
      <TreeSelectHarness
        multiple
        defaultExpanded="all"
        defaultValue={["emea", "uk", "de"]}
      />
    ),
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
    },
  },
  {
    name: "a searchable tree select's tree filtered three levels down, with matches marked",
    field: () => <TreeSelectHarness searchable />,
    open: async (page) => {
      await page.keyboard.type("team");
      await expect(
        page.getByRole("treeitem", { name: "Brazil team" }),
      ).toBeVisible();
    },
  },
  {
    name: "a tree select's node whose children are loading",
    field: () => <TreeSelectHarness sourceDelay={50} childrenDelay={60000} />,
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
      await expect(page.getByRole("treeitem", { name: "Sales" })).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await expect(
        page.locator(".gridkit-forms-tree-item.is-pending"),
      ).toBeVisible();
    },
  },
  {
    name: "a tree select's node whose children failed to load, offering to try again",
    field: () => <TreeSelectHarness sourceDelay={50} />,
    open: async (page) => {
      await page.getByRole("button", { name: "Fail next request" }).click();
      await page.getByRole("combobox", { name: "Department" }).focus();
      await page.keyboard.press("ArrowDown");
      await expect(page.getByRole("treeitem", { name: "Sales" })).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await expect(
        page.getByRole("treeitem", { name: "Try again" }),
      ).toBeVisible();
    },
  },
  {
    name: "a right-to-left multiple tree select's open tree",
    field: () => <TreeSelectHarness multiple dir="rtl" defaultExpanded="all" />,
    open: async (page) => {
      await page.keyboard.press("ArrowDown");
    },
  },
];

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, field, open } of treeSelectScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {field()}
        </div>,
      );
      await root.getByRole("combobox", { name: "Department" }).focus();
      await open(page);
      await expect(
        page.getByRole("tree", { name: "Department" }),
      ).toBeVisible();
      await expectNoAxeViolations(page, DATE_PICKER_SCOPE);
    });
  }
}

const groupScans: readonly {
  readonly name: string;
  readonly field: () => React.JSX.Element;
}[] = [
  {
    name: "a plain choice group with an error",
    field: () => (
      <GroupHarness
        component="choice-group"
        defaultValue="banana"
        message={{ severity: "error", text: "Not in season" }}
      />
    ),
  },
  {
    name: "a choice group of cards",
    field: () => (
      <GroupHarness
        component="choice-group"
        options="described"
        appearance="card"
        defaultValue="apple"
      />
    ),
  },
  {
    name: "a choice group of checkbox buttons",
    field: () => (
      <GroupHarness
        component="choice-group"
        multiple
        appearance="button"
        orientation="horizontal"
        defaultValue={["apple"]}
      />
    ),
  },
  {
    name: "a list box",
    field: () => <GroupHarness component="list-box" defaultValue="banana" />,
  },
  {
    name: "a searchable list box with several values",
    field: () => (
      <GroupHarness
        component="list-box"
        multiple
        searchable
        selectAll
        options="many"
        defaultValue={["o2"]}
      />
    ),
  },
  {
    name: "a required toggle group",
    field: () => (
      <GroupHarness component="toggle-group" required defaultValue="apple" />
    ),
  },
  {
    name: "a segmented toggle group with an icon-only button",
    field: () => (
      <GroupHarness
        component="toggle-group"
        multiple
        appearance="segmented"
        iconOnly
        defaultValue={["apple"]}
      />
    ),
  },
  {
    name: "a searchable, orderable transfer list with an error",
    field: () => (
      <TransferListHarness
        searchable
        orderable
        maxCount={3}
        defaultValue={["banana", "date"]}
        message={{ severity: "error", text: "Choose one more" }}
      />
    ),
  },
  {
    name: "a stacked, read-only transfer list",
    field: () => (
      <TransferListHarness width="20rem" readOnly defaultValue={["apple"]} />
    ),
  },
];

for (const { view, form } of [
  { view: "choices", form: "Project request" },
  { view: "dates", form: "Site visit" },
]) {
  test(`an axe scan of the forms page's ${view} view finds no violations, light, dark and right to left`, async ({
    mount,
    page,
  }) => {
    // The page's body takes these from forms.html's stylesheet, which the
    // component tests do not load.
    const root = await mount(
      <div
        style={{
          color: "var(--gridkit-fg)",
          backgroundColor: "var(--gridkit-surface)",
        }}
      >
        <FormsPlayground />
      </div>,
    );
    const controls = root.getByLabel("Page controls");
    await controls.getByLabel("View").selectOption(view);
    await expect(root.getByRole("form", { name: form })).toBeVisible();
    for (const scheme of ["light", "dark"]) {
      await controls.getByLabel("Colour scheme").selectOption(scheme);
      await expect(page.locator("html")).toContainClass(`gridkit-${scheme}`);
      // The controls' colours ease into the new scheme; axe would read them
      // halfway.
      await page.waitForFunction(() => document.getAnimations().length === 0);
      await expectNoAxeViolations(page, FORMS_SCOPE);
    }
    await controls.getByLabel("Right to left").check();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expectNoAxeViolations(page, FORMS_SCOPE);
  });
}

test("an axe scan of the form libraries page's order forms showing their errors and a warning finds no violations, light and dark", async ({
  mount,
  page,
}) => {
  // The page's body takes these from form-libraries.html's stylesheet,
  // which the component tests do not load.
  const root = await mount(
    <div
      style={{
        color: "var(--gridkit-fg)",
        backgroundColor: "var(--gridkit-surface)",
      }}
    >
      <FormLibrariesPlayground />
    </div>,
  );
  for (const library of ["react-hook-form", "TanStack Form"]) {
    const form = root.getByRole("form", { name: `Order with ${library}` });
    await form
      .getByRole("spinbutton", { name: "Quantity", exact: true })
      .pressSequentially("10");
    await form
      .getByRole("spinbutton", { name: "Price Amount", exact: true })
      .pressSequentially("150");
    await form.getByRole("button", { name: "Save" }).focus();
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByText("Enter a customer").first()).toBeVisible();
    await expect(form.getByText("Enter an account").first()).toBeVisible();
    await expect(
      form.locator(".gridkit-forms-message.is-warning").first(),
    ).toBeVisible();
  }
  const controls = root.getByLabel("Page controls");
  for (const scheme of ["light", "dark"]) {
    await controls.getByLabel("Colour scheme").selectOption(scheme);
    await expect(page.locator("html")).toContainClass(`gridkit-${scheme}`);
    // The controls' colours ease into the new scheme; axe would read them
    // halfway.
    await page.waitForFunction(() => document.getAnimations().length === 0);
    await expectNoAxeViolations(page, FORMS_SCOPE);
  }
});

test("an axe scan of the orders page with an order's form showing an error and a warning finds no violations, light and dark", async ({
  mount,
  page,
}) => {
  // The page's body takes these from app.html's stylesheet, which the
  // component tests do not load.
  const root = await mount(
    <div
      style={{
        color: "var(--gridkit-fg)",
        backgroundColor: "var(--gridkit-surface)",
      }}
    >
      <OrdersApp />
    </div>,
  );
  const search = root.getByRole("searchbox", { name: "Search" });
  await search.pressSequentially("SO-1200");
  await search.press("Enter");
  await root
    .getByRole("grid", { name: "Orders" })
    .locator("tbody tr")
    .filter({ hasText: "SO-1200" })
    .getByRole("gridcell")
    .first()
    .click();
  const form = root.getByRole("form", { name: "Order SO-1200" });
  await form.getByRole("button", { name: "Edit" }).click();
  const quantity = form.getByRole("spinbutton", {
    name: "Quantity",
    exact: true,
  });
  await quantity.press("ControlOrMeta+a");
  await quantity.pressSequentially("999");
  const discount = form.getByRole("spinbutton", {
    name: "Discount",
    exact: true,
  });
  await discount.click();
  await discount.press("ControlOrMeta+a");
  await discount.pressSequentially("90");
  await form.getByRole("button", { name: "Save" }).focus();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(
    form.getByText("A discount is between 0 % and 50 %").first(),
  ).toBeVisible();
  await expect(
    form.locator(".gridkit-forms-message.is-warning").first(),
  ).toBeVisible();
  for (const scheme of ["Light", "Dark"]) {
    await root.getByRole("radio", { name: scheme, exact: true }).click();
    await expect(page.locator("html")).toContainClass(
      `gridkit-${scheme.toLowerCase()}`,
    );
    // The controls' colours ease into the new scheme; axe would read them
    // halfway.
    await page.waitForFunction(() => document.getAnimations().length === 0);
    await expectNoAxeViolations(page, ["header", "main"]);
  }
});

test("an axe scan of the form libraries page's recipes showing their errors finds no violations, light and dark", async ({
  mount,
  page,
}) => {
  const root = await mount(
    <div
      style={{
        color: "var(--gridkit-fg)",
        backgroundColor: "var(--gridkit-surface)",
      }}
    >
      <FormLibrariesPlayground />
    </div>,
  );
  const lines = root.getByRole("form", { name: "Order lines" });
  await lines.getByRole("button", { name: "Add a line" }).click();
  await lines.getByRole("button", { name: "Save" }).click();
  await expect(lines.getByText("Choose a product").first()).toBeVisible();
  const order = root.getByRole("form", { name: "Order sent to a server" });
  await order
    .getByRole("textbox", { name: "Customer", exact: true })
    .pressSequentially("Acme");
  await order
    .getByRole("spinbutton", { name: "Quantity", exact: true })
    .pressSequentially("20");
  await order.getByRole("button", { name: "Save" }).focus();
  await order.getByRole("button", { name: "Save" }).click();
  await expect(order.getByText("Only 12 left in stock").first()).toBeVisible();
  const controls = root.getByLabel("Page controls");
  for (const scheme of ["light", "dark"]) {
    await controls.getByLabel("Colour scheme").selectOption(scheme);
    await expect(page.locator("html")).toContainClass(`gridkit-${scheme}`);
    // The controls' colours ease into the new scheme; axe would read them
    // halfway.
    await page.waitForFunction(() => document.getAnimations().length === 0);
    await expectNoAxeViolations(page, FORMS_SCOPE);
  }
});

/** Files the file input scans choose, as the file dialog would. */
function chosenFiles(...sizes: number[]) {
  return sizes.map((size, index) => ({
    name: `file-${String(index + 1)}.png`,
    mimeType: "image/png",
    buffer: Buffer.alloc(size, 1),
  }));
}

for (const palette of ["gridkit-light", "gridkit-dark"]) {
  test.describe(`a file input under .${palette}`, () => {
    /** Called, not mounted as a component: CT mounts only imported components. */
    const themed = (field: React.ReactNode) => (
      <div
        className={palette}
        style={{
          color: "var(--gridkit-fg)",
          backgroundColor: "var(--gridkit-surface)",
        }}
      >
        {field}
      </div>
    );

    test("an axe scan of an empty one finds no violations", async ({
      mount,
      page,
    }) => {
      const root = await mount(
        themed(
          <FileInputHarness multiple accept="image/*, .pdf" maxSize={2e6} />,
        ),
      );
      await expect(root.locator(".gridkit-forms-file-input")).toBeVisible();
      await expectNoAxeViolations(page, FORMS_SCOPE);
    });

    test("an axe scan of one holding uploads, under way and failed, finds no violations", async ({
      mount,
      page,
    }) => {
      const root = await mount(
        themed(<FileInputHarness multiple existing uploads />),
      );
      await root
        .locator(".gridkit-forms-file-input-control")
        .setInputFiles(chosenFiles(1200, 2400));
      await expect(root.getByRole("progressbar")).toHaveCount(2);
      await expectNoAxeViolations(page, FORMS_SCOPE);
      await root.getByRole("button", { name: "Fail uploads" }).click();
      await expect(root.getByRole("button", { name: "Try again" })).toHaveCount(
        2,
      );
      await expectNoAxeViolations(page, FORMS_SCOPE);
    });

    test("an axe scan of one that turned a file down finds no violations", async ({
      mount,
      page,
    }) => {
      const root = await mount(
        themed(<FileInputHarness multiple maxSize={1000} />),
      );
      await root
        .locator(".gridkit-forms-file-input-control")
        .setInputFiles(chosenFiles(4000));
      await expect(root.locator(".gridkit-forms-message")).toContainText(
        "file-1.png",
      );
      await expectNoAxeViolations(page, FORMS_SCOPE);
    });
  });

  for (const { name, field } of groupScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {field()}
        </div>,
      );
      await expect(root.locator(".gridkit-forms-field")).toBeVisible();
      await expectNoAxeViolations(page, FORMS_SCOPE);
    });
  }
}

const lookupDropdownScans: readonly {
  readonly name: string;
  readonly field: () => React.JSX.Element;
  /** Focus moves into the grid before the scan. */
  readonly intoGrid: boolean;
}[] = [
  {
    name: "a lookup's dropdown grid open under its field",
    field: () => <LookupDropdownHarness />,
    intoGrid: false,
  },
  {
    name: "a lookup's dropdown grid over a server, focus on a row, the value's row selected",
    field: () => <LookupDropdownHarness records="server" defaultValue={2} />,
    intoGrid: true,
  },
];

// The palette goes on the page's root, as for the picker dialog: the grid
// in the dropdown takes the grid's palette from there.
for (const palette of ["gridkit-light", "gridkit-dark"]) {
  for (const { name, field, intoGrid } of lookupDropdownScans) {
    test(`an axe scan of ${name} finds no violations under .${palette}`, async ({
      mount,
      page,
    }) => {
      await page.evaluate((name) => {
        document.documentElement.classList.add(name);
      }, palette);
      const root = await mount(
        <div
          className={palette}
          style={{
            color: "var(--gridkit-fg)",
            backgroundColor: "var(--gridkit-surface)",
          }}
        >
          {field()}
        </div>,
      );
      await root.getByRole("combobox", { name: "Customer" }).focus();
      await page.keyboard.press("ArrowDown");
      const grid = page
        .locator(".gridkit-forms-lookup-dropdown")
        .getByRole("grid", { name: "Customer" });
      await expect(
        grid.getByRole("gridcell", { name: "C-0002", exact: true }),
      ).toBeVisible();
      if (intoGrid) {
        await page.keyboard.press("ArrowDown");
        await expect(
          grid.getByRole("gridcell", { name: "C-0001", exact: true }),
        ).toBeFocused();
      }
      await expectNoAxeViolations(page, [
        ...DATE_PICKER_SCOPE,
        ".gridkit-overlay",
      ]);
    });
  }
}
