// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Locator, Page } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { expect, test } from "./support/coverage";
import { mountGrid } from "./support/mountGrid";
import SharedFieldsGrid from "./support/SharedFieldsGrid";

function header(root: MountResult, name: string): Locator {
  return root.getByRole("columnheader", { name, exact: true });
}

function customers(root: MountResult): Promise<string[]> {
  return root.locator("tbody tr td:nth-child(1)").allTextContents();
}

/** A column's filter menu, which renders into `document.body`, outside `root`. */
async function openFilterMenu(
  root: MountResult,
  page: Page,
  columnName: string,
): Promise<Locator> {
  await header(root, columnName)
    .locator(".gridkit-header-filter-toggle")
    .click();
  const filterMenu = page.getByRole("dialog", { name: `${columnName} filter` });
  await expect(filterMenu).toBeVisible();
  return filterMenu;
}

for (const [columns, name] of [
  ["spread", "spread from a shared definition"],
  ["handWritten", "written out by hand"],
] as const) {
  test(`a column ${name} formats, sorts and filters by its definition`, async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <SharedFieldsGrid columns={columns} filterMenu={{ ui: "excel" }} />,
    );

    await expect(root.locator("tbody tr").first().locator("td")).toHaveText([
      "Anna",
      "€1,234.50",
      "On its way",
    ]);

    const status = header(root, "Status");
    await status.locator(".gridkit-header-sort-toggle").click();
    await expect(status).toHaveAttribute("aria-sort", "ascending");
    expect(await customers(root)).toEqual(["Ben", "Dev", "Cleo", "Anna"]);
    await status.locator(".gridkit-header-sort-toggle").click();
    await expect(status).toHaveAttribute("aria-sort", "descending");
    expect(await customers(root)).toEqual(["Anna", "Cleo", "Ben", "Dev"]);

    const filterMenu = await openFilterMenu(root, page, "Status");
    const checklist = filterMenu.getByRole("listbox", { name: "Values" });
    await expect(checklist.getByRole("option")).toHaveText([
      "Awaiting payment",
      "Paid",
      "On its way",
    ]);
    await filterMenu
      .getByRole("button", { name: "Text filters", exact: true })
      .click();
    const conditions = page.getByRole("menu", { name: "Text filters" });
    await expect(conditions.getByRole("menuitem")).toHaveText([
      "Equals",
      "Does not equal",
      "Is blank",
      "Is not blank",
    ]);
    await page.keyboard.press("Escape");
    await expect(conditions).toHaveCount(0);

    await checklist
      .getByRole("option", { name: "Awaiting payment", exact: true })
      .click();
    await filterMenu.getByRole("button", { name: "OK", exact: true }).click();
    await expect(filterMenu).toHaveCount(0);
    expect(await customers(root)).toEqual(["Anna", "Cleo"]);
  });
}
