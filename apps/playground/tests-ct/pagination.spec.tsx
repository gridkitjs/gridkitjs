// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type {
  ComponentFixtures,
  MountResult,
} from "@playwright/experimental-ct-react";
import type { ColumnDefinition, PaginationState } from "@gridkitjs/core";
import { ariaRowCount, ariaRowIndexes, consecutive } from "./support/ariaRows";
import { expect, test } from "./support/coverage";
import { mountGrid } from "./support/mountGrid";
import ControlledStateGrid from "./support/ControlledStateGrid";
import CustomPagerGrid from "./support/CustomPagerGrid";
import ImperativeApiGrid from "./support/ImperativeApiGrid";
import RowIdentifiedGrid from "./support/RowIdentifiedGrid";

interface Row {
  id: string;
  region: string;
  amount: number;
}

/** East: r2, r4. West: r1, r3, r5, r6, r7. */
function buildRows(): Row[] {
  return [
    { id: "r1", region: "West", amount: 10 },
    { id: "r2", region: "East", amount: 20 },
    { id: "r3", region: "West", amount: 30 },
    { id: "r4", region: "East", amount: 40 },
    { id: "r5", region: "West", amount: 50 },
    { id: "r6", region: "West", amount: 60 },
    { id: "r7", region: "West", amount: 70 },
  ];
}

const columns: readonly ColumnDefinition<Row>[] = [
  { field: "id", width: 80 },
  { field: "region", width: 100 },
  { field: "amount", width: 100, type: "number" },
];

function groupHeaders(root: MountResult) {
  return root.locator("tr[data-gridkit-group]");
}

function dataRows(root: MountResult) {
  return root.locator("tbody tr:not([data-gridkit-group])");
}

async function rowIds(root: MountResult): Promise<string[]> {
  return dataRows(root)
    .locator('td[data-gridkit-column="id"]')
    .allTextContents();
}

function pagerStatus(root: MountResult) {
  return root.locator(".gridkit-grid-pager-status");
}

interface Status {
  pagination: PaginationState;
  pageCount: number;
  displayRowCount: number;
}

async function readStatus(root: MountResult): Promise<Status> {
  const text = await root.getByTestId("imperative-status").textContent();
  return JSON.parse(text ?? "{}") as Status;
}

test("shows a page's worth of rows and reports the page count", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Plain pagination"
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: 3 }}
    />,
  );

  await expect(dataRows(root)).toHaveCount(3);
  expect(await rowIds(root)).toEqual(["r1", "r2", "r3"]);
});

test("Next/Previous move between pages, disabling at the ends", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Page navigation"
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: 3 }}
    />,
  );

  const previous = root.getByRole("button", { name: "Previous" });
  const next = root.getByRole("button", { name: "Next" });

  await expect(previous).toBeDisabled();
  await expect(pagerStatus(root)).toHaveText("Page 1 of 3");

  await next.click();
  expect(await rowIds(root)).toEqual(["r4", "r5", "r6"]);
  await expect(pagerStatus(root)).toHaveText("Page 2 of 3");
  await expect(previous).toBeEnabled();
  await expect(next).toBeEnabled();

  await next.click();
  expect(await rowIds(root)).toEqual(["r7"]);
  await expect(next).toBeDisabled();

  await previous.click();
  await previous.click();
  expect(await rowIds(root)).toEqual(["r1", "r2", "r3"]);
  await expect(previous).toBeDisabled();
});

test("a page never contains a partial group, even when that shifts the row count per page", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Grouped pagination"
      defaultGroupBy={[{ columnId: "region" }]}
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: 1 }}
    />,
  );

  // East (2 rows) is one page-1 unit; West (5 rows) is the whole of page 2 —
  // never split even though the two groups differ in size.
  await expect(groupHeaders(root)).toHaveCount(1);
  await expect(groupHeaders(root).first()).toContainText("East");
  expect(await rowIds(root)).toEqual(["r2", "r4"]);

  await root.getByRole("button", { name: "Next" }).click();
  await expect(groupHeaders(root)).toHaveCount(1);
  await expect(groupHeaders(root).first()).toContainText("West");
  expect(await rowIds(root)).toEqual(["r1", "r3", "r5", "r6", "r7"]);
});

test.describe('paginationUnit="row"', () => {
  function mountRowPaged(mount: ComponentFixtures["mount"]) {
    return mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="Pagination by row"
        defaultGroupBy={[{ columnId: "region" }]}
        paginated
        paginationUnit="row"
        defaultPagination={{ pageIndex: 0, pageSize: 3 }}
      />,
    );
  }

  test("each page holds pageSize data rows, repeating the header of the group it continues", async ({
    mount,
  }) => {
    const root = await mountRowPaged(mount);

    // aria-rowindex: the column header row is 1, then East 2, r2 3, r4 4,
    // West 5, r1 6, r3 7, r5 8, r6 9, r7 10.
    await expect(pagerStatus(root)).toHaveText("Page 1 of 3");
    await expect(groupHeaders(root)).toHaveText([/East/, /West/]);
    expect(await rowIds(root)).toEqual(["r2", "r4", "r1"]);
    expect(await ariaRowIndexes(root)).toEqual(consecutive(1, 6));

    await root.getByRole("button", { name: "Next" }).click();
    await expect(pagerStatus(root)).toHaveText("Page 2 of 3");
    await expect(groupHeaders(root)).toHaveCount(1);
    await expect(groupHeaders(root).first()).toContainText("West");
    expect(await rowIds(root)).toEqual(["r3", "r5", "r6"]);
    expect(await ariaRowIndexes(root)).toEqual([1, 5, 7, 8, 9]);

    await root.getByRole("button", { name: "Next" }).click();
    await expect(groupHeaders(root).first()).toContainText("West");
    expect(await rowIds(root)).toEqual(["r7"]);
    expect(await ariaRowIndexes(root)).toEqual([1, 5, 10]);
  });

  test("collapsing the repeated header collapses the group it continues", async ({
    mount,
  }) => {
    const root = await mountRowPaged(mount);
    await root.getByRole("button", { name: "Next" }).click();

    const west = groupHeaders(root).filter({ hasText: "West" });
    await west.click();

    // A collapsed West is one row, so East's two rows and West fit one page.
    await expect(west).toHaveAttribute("aria-expanded", "false");
    await expect(pagerStatus(root)).toHaveText("Page 1 of 1");
    expect(await rowIds(root)).toEqual(["r2", "r4"]);
  });

  test("collapsing the group from the page it starts on removes its rows from the pages after", async ({
    mount,
  }) => {
    const root = await mountRowPaged(mount);

    const west = groupHeaders(root).filter({ hasText: "West" });
    await west.click();

    await expect(west).toHaveAttribute("aria-expanded", "false");
    await expect(pagerStatus(root)).toHaveText("Page 1 of 1");
    expect(await rowIds(root)).toEqual(["r2", "r4"]);

    await west.click();
    await expect(pagerStatus(root)).toHaveText("Page 1 of 3");
    expect(await rowIds(root)).toEqual(["r2", "r4", "r1"]);
  });

  test("expanding a group collapsed from a later page stays on the page the collapse left shown", async ({
    mount,
  }) => {
    const root = await mountRowPaged(mount);
    await root.getByRole("button", { name: "Next" }).click();
    await root.getByRole("button", { name: "Next" }).click();
    await expect(pagerStatus(root)).toHaveText("Page 3 of 3");

    const west = groupHeaders(root).filter({ hasText: "West" });
    await west.click();
    await expect(pagerStatus(root)).toHaveText("Page 1 of 1");

    await west.click();
    await expect(west).toHaveAttribute("aria-expanded", "true");
    await expect(pagerStatus(root)).toHaveText("Page 1 of 3");
    expect(await rowIds(root)).toEqual(["r2", "r4", "r1"]);
  });
});

test("changing the page size recomputes the page count and clamps the current page", async ({
  mount,
  page,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Page size change"
      paginated
      defaultPagination={{ pageIndex: 2, pageSize: 3 }}
      pager={{ sizeOptions: [3, 7] }}
    />,
  );

  // Page 3 of 3 (7 rows / 3 per page) to start.
  await expect(pagerStatus(root)).toHaveText("Page 3 of 3");

  // The select is named by its label, which follows it.
  const pageSize = root.getByRole("combobox", { name: "Rows per page" });
  await expect(pageSize).toHaveText("3");
  await pageSize.click();
  await page.getByRole("option", { name: "7", exact: true }).click();
  await expect(pageSize).toHaveText("7");

  // A page size covering every row leaves one page, and the stale
  // pageIndex (2) is clamped back to the only page there is (0).
  await expect(pagerStatus(root)).toHaveText("Page 1 of 1");
  expect(await rowIds(root)).toEqual([
    "r1",
    "r2",
    "r3",
    "r4",
    "r5",
    "r6",
    "r7",
  ]);
});

test("the page-size select opens from the keyboard, and its keys pick a size", async ({
  mount,
  page,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Page size keys"
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: 3 }}
      pager={{ sizeOptions: [3, 7] }}
    />,
  );
  const pageSize = root.getByRole("combobox", { name: "Rows per page" });
  await expect(root.locator(".gridkit-grid-pager-page-size")).toHaveJSProperty(
    "tagName",
    "DIV",
  );

  await pageSize.focus();
  await page.keyboard.press("ArrowDown");
  await expect(pageSize).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(pageSize).toHaveAttribute("aria-expanded", "false");
  await expect(pageSize).toHaveText("7");
  await expect(pagerStatus(root)).toHaveText("Page 1 of 1");
  await expect(pageSize).toBeFocused();
});

test("sorting resets to the first page", async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows()}
      label="Reset on sort"
      paginated
      sortableColumns
      defaultPagination={{ pageIndex: 0, pageSize: 3 }}
    />,
  );

  await root.getByRole("button", { name: "next-page" }).click();
  await root.getByRole("button", { name: "report" }).click();
  let status = await readStatus(root);
  expect(status.pagination.pageIndex).toBe(1);

  await root
    .locator("thead th")
    .filter({ hasText: "amount" })
    .locator(".gridkit-header-sort-toggle")
    .click();
  await root.getByRole("button", { name: "report" }).click();
  status = await readStatus(root);
  expect(status.pagination.pageIndex).toBe(0);
});

test("adding a group-by level resets to the first page", async ({ mount }) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows()}
      label="Reset on group"
      paginated
      groupableColumns
      defaultPagination={{ pageIndex: 0, pageSize: 3 }}
    />,
  );

  await root.getByRole("button", { name: "next-page" }).click();
  await root.getByRole("button", { name: "report" }).click();
  let status = await readStatus(root);
  expect(status.pagination.pageIndex).toBe(1);

  const regionHeader = root.locator("thead th").filter({ hasText: "region" });
  await regionHeader.focus();
  await regionHeader.press("Alt+ArrowDown");
  await root.getByRole("button", { name: "report" }).click();
  status = await readStatus(root);
  expect(status.pagination.pageIndex).toBe(0);
});

test("getPagination/getPageCount report the active page and total through the imperative API", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ImperativeApiGrid
      columns={columns}
      dataSource={buildRows()}
      label="Imperative pagination"
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: 3 }}
    />,
  );

  await root.getByRole("button", { name: "report" }).click();
  let status = await readStatus(root);
  expect(status.pagination).toEqual({ pageIndex: 0, pageSize: 3 });
  expect(status.pageCount).toBe(3);

  await root.getByRole("button", { name: "next-page" }).click();
  await root.getByRole("button", { name: "report" }).click();
  status = await readStatus(root);
  expect(status.pagination.pageIndex).toBe(1);
});

test("a grid with paginated off renders every row on one implicit page", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Unpaginated"
    />,
  );

  await expect(dataRows(root)).toHaveCount(7);
  await expect(root.locator(".gridkit-grid-pager")).toHaveCount(0);
});

function pageButton(root: MountResult, page: number) {
  return root.getByRole("button", {
    name: `Page ${String(page)}`,
    exact: true,
  });
}

/** `count` West rows, `r1`..`r<count>`. */
function buildManyRows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `r${String(index + 1)}`,
    region: "West",
    amount: (index + 1) * 10,
  }));
}

function ellipses(root: MountResult) {
  return root.locator(".gridkit-grid-pager-ellipsis");
}

test.describe("numbered pager variant", () => {
  test("renders page-number buttons instead of the status display", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="Numbered pager"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
        pager={{ variant: "numbered" }}
      />,
    );

    await expect(pageButton(root, 1)).toBeVisible();
    await expect(pagerStatus(root)).toHaveCount(0);
  });

  test("clicking a page button navigates to that page", async ({ mount }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="Numbered navigation"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
        pager={{ variant: "numbered" }}
      />,
    );

    await pageButton(root, 2).click();
    expect(await rowIds(root)).toEqual(["r2"]);

    await pageButton(root, 3).click();
    expect(await rowIds(root)).toEqual(["r3"]);
  });

  test('the active page\'s button carries aria-current="page"', async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="Numbered active page"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
        pager={{ variant: "numbered" }}
      />,
    );

    await expect(pageButton(root, 1)).toHaveAttribute("aria-current", "page");
    await expect(pageButton(root, 2)).not.toHaveAttribute("aria-current");

    await pageButton(root, 2).click();
    await expect(pageButton(root, 2)).toHaveAttribute("aria-current", "page");
    await expect(pageButton(root, 1)).not.toHaveAttribute("aria-current");
  });

  test("collapses the gap into an ellipsis once pageCount is large enough to need it", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildManyRows(10)}
        label="Numbered ellipsis"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
        pager={{ variant: "numbered" }}
      />,
    );

    // 10 pages; from page 1 the boundary+sibling window is
    // [1, 2, 3, 4, 5, …, 10] — one ellipsis, on the right only.
    await expect(ellipses(root)).toHaveCount(1);
    await expect(pageButton(root, 10)).toBeVisible();
  });

  test("shows every page, with no ellipsis, while they all fit in the window", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="Numbered no ellipsis"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
        pager={{ variant: "numbered" }}
      />,
    );

    // 7 pages fit the default 7-slot window outright.
    await expect(ellipses(root)).toHaveCount(0);
    await expect(pageButton(root, 7)).toBeVisible();
  });

  test("Previous/Next still work identically in numbered mode", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="Numbered prev/next"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
        pager={{ variant: "numbered" }}
      />,
    );

    const previous = root.getByRole("button", { name: "Previous" });
    const next = root.getByRole("button", { name: "Next" });

    await expect(previous).toBeDisabled();
    await next.click();
    expect(await rowIds(root)).toEqual(["r2"]);
    await expect(pageButton(root, 2)).toHaveAttribute("aria-current", "page");

    await previous.click();
    expect(await rowIds(root)).toEqual(["r1"]);
    await expect(pageButton(root, 1)).toHaveAttribute("aria-current", "page");
  });
});

function pagerButton(root: MountResult, name: string) {
  return root
    .locator(".gridkit-grid-pager")
    .getByRole("button", { name, exact: true });
}

/** The page-number and ellipsis slots between the arrows, in order. */
function windowSlots(root: MountResult) {
  return root.locator(
    ".gridkit-grid-pager-bar > .gridkit-grid-pager-page, .gridkit-grid-pager-bar > .gridkit-grid-pager-ellipsis",
  );
}

async function leftEdge(locator: ReturnType<MountResult["locator"]>) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box?.x ?? Number.NaN;
}

test.describe("pager bar", () => {
  test("First/Last jump to either end, disabling at the end they lead to", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="First and last"
        paginated
        defaultPagination={{ pageIndex: 1, pageSize: 3 }}
      />,
    );

    const first = pagerButton(root, "First");
    const last = pagerButton(root, "Last");

    await last.click();
    await expect(pagerStatus(root)).toHaveText("Page 3 of 3");
    await expect(last).toBeDisabled();
    await expect(pagerButton(root, "Next")).toBeDisabled();
    await expect(first).toBeEnabled();

    await first.click();
    await expect(pagerStatus(root)).toHaveText("Page 1 of 3");
    await expect(first).toBeDisabled();
    await expect(pagerButton(root, "Previous")).toBeDisabled();
  });

  test("the arrows are reachable by Tab and operable by keyboard", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildRows()}
        label="Pager keyboard"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 3 }}
      />,
    );

    await pagerButton(root, "Next").focus();
    await root.page().keyboard.press("Enter");
    await expect(pagerStatus(root)).toHaveText("Page 2 of 3");
    await root.page().keyboard.press("Tab");
    await expect(pagerButton(root, "Last")).toBeFocused();
    await root.page().keyboard.press("Space");
    await expect(pagerStatus(root)).toHaveText("Page 3 of 3");
  });

  for (const variant of ["compact", "numbered"] as const) {
    test(`${variant}: an arrow that pages to the end it leads to keeps focus, and pressing it again stays put`, async ({
      mount,
    }) => {
      const root = await mountGrid(
        mount,
        <RowIdentifiedGrid
          columns={columns}
          dataSource={buildRows()}
          label="Pager focus at the ends"
          paginated
          defaultPagination={{ pageIndex: 0, pageSize: 3 }}
          pager={{ variant }}
        />,
      );
      const keyboard = root.page().keyboard;
      const onPage = (page: number) =>
        variant === "compact"
          ? expect(pagerStatus(root)).toHaveText(`Page ${String(page)} of 3`)
          : expect(
              root.locator('.gridkit-grid-pager-page[aria-current="page"]'),
            ).toHaveText(String(page));

      const next = pagerButton(root, "Next");
      await next.focus();
      await keyboard.press("Enter");
      await onPage(2);
      await keyboard.press("Enter");
      await onPage(3);
      await expect(next).toHaveAttribute("aria-disabled", "true");
      await expect(next).toBeFocused();
      await keyboard.press("Enter");
      await onPage(3);
      await expect(next).toBeFocused();

      const previous = pagerButton(root, "Previous");
      await previous.focus();
      await keyboard.press("Enter");
      await onPage(2);
      await keyboard.press("Space");
      await onPage(1);
      await expect(previous).toHaveAttribute("aria-disabled", "true");
      await expect(previous).toBeFocused();
      await keyboard.press("Enter");
      await onPage(1);

      const last = pagerButton(root, "Last");
      await last.focus();
      await keyboard.press("Enter");
      await onPage(3);
      await expect(last).toHaveAttribute("aria-disabled", "true");
      await expect(last).toBeFocused();

      const first = pagerButton(root, "First");
      await first.focus();
      await keyboard.press("Enter");
      await onPage(1);
      await expect(first).toHaveAttribute("aria-disabled", "true");
      await expect(first).toBeFocused();

      // Still in the tab order while it leads nowhere.
      await keyboard.press("Tab");
      await expect(previous).toBeFocused();
      await keyboard.press("Shift+Tab");
      await expect(first).toBeFocused();
    });
  }

  test("numbered: the next button holds its place and the window keeps its slot count from the first page to the last", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildManyRows(30)}
        label="Stable numbered pager"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
        pager={{ variant: "numbered", sizeOptions: [1, 5] }}
      />,
    );

    const next = pagerButton(root, "Next");
    const last = pagerButton(root, "Last");
    await expect(windowSlots(root)).toHaveCount(7);
    const nextX = await leftEdge(next);
    const lastX = await leftEdge(last);

    // A middle page: an ellipsis either side.
    await pageButton(root, 5).click();
    await expect(pageButton(root, 5)).toHaveAttribute("aria-current", "page");
    await expect(root.locator(".gridkit-grid-pager-ellipsis")).toHaveCount(2);
    await expect(windowSlots(root)).toHaveCount(7);
    expect(await leftEdge(next)).toBe(nextX);
    expect(await leftEdge(last)).toBe(lastX);

    // The last page: two-digit numbers where page 1 showed one-digit ones.
    await last.click();
    await expect(pageButton(root, 30)).toHaveAttribute("aria-current", "page");
    await expect(windowSlots(root)).toHaveCount(7);
    expect(await leftEdge(next)).toBe(nextX);
    expect(await leftEdge(last)).toBe(lastX);
  });

  test("numbered: every page-number slot is the same width, whatever its digits", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildManyRows(120)}
        label="Equal slots"
        paginated
        defaultPagination={{ pageIndex: 59, pageSize: 1 }}
        pager={{ variant: "numbered" }}
      />,
    );

    // [1, …, 59, 60, 61, …, 120]: one, two and three digits side by side.
    // Rounded to a hundredth of a pixel: Firefox reports a box's width as the
    // difference of its two edges in floating point, so slots of the same
    // computed width can differ in the fifth decimal place.
    const widths = await windowSlots(root).evaluateAll((slots) =>
      slots.map(
        (slot) => Math.round(slot.getBoundingClientRect().width * 100) / 100,
      ),
    );
    expect(widths).toHaveLength(7);
    expect(new Set(widths).size).toBe(1);
  });

  test("compact: the next button holds its place as the status gains a digit", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <RowIdentifiedGrid
        columns={columns}
        dataSource={buildManyRows(12)}
        label="Stable compact pager"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 1 }}
      />,
    );

    const next = pagerButton(root, "Next");
    await expect(pagerStatus(root)).toHaveText("Page 1 of 12");
    const nextX = await leftEdge(next);

    await pagerButton(root, "Last").click();
    await expect(pagerStatus(root)).toHaveText("Page 12 of 12");
    expect(await leftEdge(next)).toBe(nextX);
  });
});

test.describe("custom pager template", () => {
  test("pager.template replaces the built-in pager's markup", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <CustomPagerGrid
        columns={columns}
        dataSource={buildRows()}
        label="Custom pager"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 3 }}
      />,
    );

    await expect(root.locator(".gridkit-grid-pager")).toHaveCount(0);
    await expect(root.getByTestId("custom-pager")).toBeVisible();
  });

  test("actions inside the template drive the grid's own pagination state", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <CustomPagerGrid
        columns={columns}
        dataSource={buildRows()}
        label="Custom pager navigation"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 3 }}
      />,
    );

    expect(await rowIds(root)).toEqual(["r1", "r2", "r3"]);

    await root.getByTestId("custom-next").click();
    expect(await rowIds(root)).toEqual(["r4", "r5", "r6"]);

    await root.getByTestId("custom-goto-3").click();
    expect(await rowIds(root)).toEqual(["r7"]);

    await root.getByTestId("custom-prev").click();
    await root.getByTestId("custom-prev").click();
    expect(await rowIds(root)).toEqual(["r1", "r2", "r3"]);
  });

  test("pager={{ template: () => null }} suppresses the pager while keeping row-windowing on", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <CustomPagerGrid
        columns={columns}
        dataSource={buildRows()}
        label="Suppressed pager"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 3 }}
        pagerTemplate="suppressed"
      />,
    );

    await expect(root.locator(".gridkit-grid-pager")).toHaveCount(0);
    await expect(root.getByTestId("custom-pager")).toHaveCount(0);
    await expect(dataRows(root)).toHaveCount(3);
  });

  test("the template's context is current after navigating from within the template, without remounting", async ({
    mount,
  }) => {
    const root = await mountGrid(
      mount,
      <CustomPagerGrid
        columns={columns}
        dataSource={buildRows()}
        label="Custom pager live context"
        paginated
        defaultPagination={{ pageIndex: 0, pageSize: 3 }}
      />,
    );

    await expect(root.getByTestId("custom-status")).toHaveText("1 / 3");
    await root.getByTestId("custom-next").click();
    await expect(root.getByTestId("custom-status")).toHaveText("2 / 3");
  });
});

test("aria-rowindex reports each row's absolute dataset position, not its page-relative one", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Absolute aria-rowindex"
      paginated
      defaultPagination={{ pageIndex: 1, pageSize: 3 }}
    />,
  );

  // Page 2 (0-based index 1) holds rows r4, r5, r6 — dataset positions 3, 4,
  // 5 (0-based) — so aria-rowindex (position + 2, header counted as row 1)
  // is 5, 6, 7, not the page-relative 2, 3, 4 a naive implementation would
  // report.
  const rows = dataRows(root);
  await expect(rows.nth(0)).toHaveAttribute("aria-rowindex", "5");
  await expect(rows.nth(1)).toHaveAttribute("aria-rowindex", "6");
  await expect(rows.nth(2)).toHaveAttribute("aria-rowindex", "7");

  // aria-rowcount stays the full dataset count regardless of the page shown.
  await expect(root.getByRole("grid")).toHaveAttribute("aria-rowcount", "8");
});

test("a grouped page carries on the aria-rowindex sequence where the page before it ended", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <RowIdentifiedGrid
      columns={columns}
      dataSource={buildRows()}
      label="Grouped aria-rowindex"
      defaultGroupBy={[{ columnId: "region" }]}
      defaultColumnSort={[{ columnId: "amount", direction: "desc" }]}
      aggregates={[{ columnId: "amount", fn: "sum" }]}
      groupAggregateDisplay="row"
      paginated
      defaultPagination={{ pageIndex: 0, pageSize: 1 }}
    />,
  );

  // The header, East (group row, 2 rows, summary), West (group row, 5 rows,
  // summary) and the footer.
  const rowCount = 1 + 4 + 7 + 1;
  expect(await ariaRowCount(root)).toBe(rowCount);

  // Page 1: the header, East's 4 rows at 2 to 5, and the footer.
  expect(await ariaRowIndexes(root)).toEqual([...consecutive(1, 5), rowCount]);

  // Page 2: the header, West's 7 rows at 6 to 12, and the footer.
  await root.getByRole("button", { name: "Next" }).click();
  await expect(groupHeaders(root).first()).toContainText("West");
  expect(await ariaRowIndexes(root)).toEqual([
    1,
    ...consecutive(6, 7),
    rowCount,
  ]);
  expect(await ariaRowCount(root)).toBe(rowCount);
});

test("a controlled pagination ignores Next until the parent applies the page it asked for", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ControlledStateGrid
      columns={columns}
      dataSource={buildRows()}
      label="Controlled pagination"
      paginated
      controlled={{ pagination: { pageIndex: 0, pageSize: 3 } }}
    />,
  );

  await root.getByRole("button", { name: "Next" }).click();
  await expect(root.getByTestId("controlled-status")).toContainText(
    '"pageIndex":1',
  );
  await expect(pagerStatus(root)).toHaveText("Page 1 of 3");
  expect(await rowIds(root)).toEqual(["r1", "r2", "r3"]);

  await root.getByRole("button", { name: "apply-requests" }).click();
  await expect(pagerStatus(root)).toHaveText("Page 2 of 3");
  expect(await rowIds(root)).toEqual(["r4", "r5", "r6"]);
});

test("a controlled pagination is left where it is by a sort change, which only an uncontrolled one resets", async ({
  mount,
}) => {
  const root = await mountGrid(
    mount,
    <ControlledStateGrid
      columns={columns}
      dataSource={buildRows()}
      label="Controlled pagination, sorted"
      paginated
      sortableColumns
      controlled={{ pagination: { pageIndex: 1, pageSize: 3 } }}
    />,
  );

  await root
    .locator("thead th")
    .filter({ hasText: "amount" })
    .locator(".gridkit-header-sort-toggle")
    .click();

  await expect(root.locator("thead th").nth(2)).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  await expect(pagerStatus(root)).toHaveText("Page 2 of 3");
});
