// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { Locator, Page } from "@playwright/test";
import type { MountResult } from "@playwright/experimental-ct-react";
import { expect, test } from "./support/coverage";
import FilterMenuGrid from "./support/FilterMenuGrid";
import ManyValuesGrid from "./support/ManyValuesGrid";
import { waitForFocusReveal } from "./support/focusReveal";
import { mountGrid } from "./support/mountGrid";

/** More values than a list draws whole: past a hundred, it draws a window. */
const WINDOWED_SIZE = 150;

/** Opens a column's filter menu from its header's filter button. */
async function openChecklist(
  root: MountResult,
  page: Page,
  columnName: string,
): Promise<Locator> {
  await root
    .getByRole("columnheader", { name: columnName, exact: true })
    .locator(".gridkit-header-filter-toggle")
    .click();
  const menu = page.getByRole("dialog", { name: `${columnName} filter` });
  await expect(menu).toBeVisible();
  return menu;
}

function searchOf(menu: Locator): Locator {
  return menu.getByRole("searchbox", { name: "Search values" });
}

function selectAllOf(menu: Locator): Locator {
  return menu.getByRole("checkbox", { name: "Select all" });
}

function checklistOf(menu: Locator): Locator {
  return menu.getByRole("listbox", { name: "Values" });
}

function optionsOf(menu: Locator): Locator {
  return checklistOf(menu).getByRole("option");
}

function option(menu: Locator, name: string): Locator {
  return checklistOf(menu).getByRole("option", { name, exact: true });
}

/** `ManyValuesGrid`'s label for value `n`, counted from 1. */
function valueLabel(n: number): string {
  return `Value ${String(n).padStart(5, "0")}`;
}

/** Tabs from the search box, past "Select all", into the list. */
async function tabIntoList(page: Page, menu: Locator): Promise<void> {
  await expect(searchOf(menu)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(selectAllOf(menu)).toBeFocused();
  await page.keyboard.press("Tab");
  await waitForFocusReveal(page);
}

test.describe("the filter checklist", () => {
  test("is a forms list box of options checked by aria-checked, its count and label in grid classes", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <FilterMenuGrid filterMenu={{ ui: "excel", showCounts: true }} />,
    );
    const menu = await openChecklist(root, page, "Active");
    const list = checklistOf(menu);

    await expect(list).toHaveAttribute("aria-multiselectable", "true");
    await expect(
      menu.locator(".gridkit-filter-menu-checklist.gridkit-forms-list-box"),
    ).toHaveCount(1);
    await expect(
      menu.locator(".gridkit-filter-menu-search.gridkit-forms-search-input"),
    ).toHaveCount(1);
    await expect(
      menu.locator(".gridkit-filter-menu-select-all.gridkit-forms-checkbox"),
    ).toHaveCount(1);
    const first = option(menu, "false 1");
    await expect(first).toHaveClass(/gridkit-forms-option/);
    await expect(first).toHaveAttribute("data-gridkit-forms-row", "0");
    await expect(first).toHaveAttribute("aria-checked", "true");
    await expect(first.locator(".gridkit-filter-menu-option-label")).toHaveText(
      "false",
    );
    await expect(list.locator(".gridkit-filter-menu-option-count")).toHaveText([
      "1",
      "2",
    ]);
  });

  test("the list is one tab stop; arrows, Home, End and PageDown move, Space checks and unchecks", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(mount, <ManyValuesGrid size={40} />);
    const menu = await openChecklist(root, page, "Value");

    await tabIntoList(page, menu);
    await expect(option(menu, valueLabel(1))).toBeFocused();
    await expect(checklistOf(menu).locator('[tabindex="0"]')).toHaveCount(1);
    await page.keyboard.press("ArrowDown");
    await expect(option(menu, valueLabel(2))).toBeFocused();
    await page.keyboard.press("End");
    await expect(option(menu, valueLabel(40))).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(option(menu, valueLabel(39))).toBeFocused();
    await page.keyboard.press("Home");
    await expect(option(menu, valueLabel(1))).toBeFocused();
    await page.keyboard.press("PageDown");
    await expect(option(menu, valueLabel(1))).not.toBeFocused();

    await page.keyboard.press("Home");
    await page.keyboard.press(" ");
    await expect(option(menu, valueLabel(1))).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await expect(selectAllOf(menu)).toBeChecked({ indeterminate: true });
    await page.keyboard.press(" ");
    await expect(option(menu, valueLabel(1))).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(selectAllOf(menu)).toBeChecked();

    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(option(menu, valueLabel(1))).toBeFocused();
  });

  test("typing a value's first letters moves to it", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <FilterMenuGrid filterMenu={{ ui: "excel" }} />,
    );
    const menu = await openChecklist(root, page, "Name");

    await tabIntoList(page, menu);
    await page.keyboard.type("ch");
    await expect(option(menu, "Charlie")).toBeFocused();
    await expect(option(menu, "Charlie")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  test("past a hundred values only a window is drawn, and End and scrolling reach the last", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ManyValuesGrid size={WINDOWED_SIZE} />,
    );
    const menu = await openChecklist(root, page, "Value");
    const first = option(menu, valueLabel(1));
    const last = option(menu, valueLabel(WINDOWED_SIZE));

    await expect(first).toHaveAttribute("aria-setsize", String(WINDOWED_SIZE));
    await expect(first).toHaveAttribute("aria-posinset", "1");
    expect(await optionsOf(menu).count()).toBeLessThan(WINDOWED_SIZE);
    await expect(last).toHaveCount(0);

    await tabIntoList(page, menu);
    await page.keyboard.press("End");
    await expect(last).toBeFocused();
    await expect(last).toHaveAttribute("aria-posinset", String(WINDOWED_SIZE));
    await expect(last).toBeInViewport();
    await page.keyboard.press(" ");
    await expect(last).toHaveAttribute("aria-checked", "false");

    await page.keyboard.press("Home");
    await expect(first).toBeFocused();
    await checklistOf(menu).evaluate((list) => {
      list.scrollTop = list.scrollHeight;
    });
    await expect(last).toBeVisible();
    await expect(last).toHaveAttribute("aria-checked", "false");
  });

  test("a search narrows the list, and Select all acts on the values it shows", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <ManyValuesGrid size={WINDOWED_SIZE} />,
    );
    const menu = await openChecklist(root, page, "Value");

    await searchOf(menu).fill("Value 0001");
    await expect(optionsOf(menu)).toHaveCount(10);
    await expect(optionsOf(menu).first()).toHaveText(valueLabel(10));
    await selectAllOf(menu).click();
    await expect(selectAllOf(menu)).not.toBeChecked();
    await expect(option(menu, valueLabel(10))).toHaveAttribute(
      "aria-checked",
      "false",
    );

    await menu.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(searchOf(menu)).toHaveValue("");
    await expect(selectAllOf(menu)).toBeChecked({ indeterminate: true });
    await expect(option(menu, valueLabel(1))).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await searchOf(menu).fill("nothing like it");
    await expect(optionsOf(menu)).toHaveCount(0);
    await expect(selectAllOf(menu)).toBeDisabled();
  });

  test("the blanks come last, toggled like any value", async ({
    mount,
    page,
  }) => {
    const root = await mountGrid(
      mount,
      <FilterMenuGrid filterMenu={{ ui: "excel" }} />,
    );
    const menu = await openChecklist(root, page, "Joined");

    await tabIntoList(page, menu);
    await page.keyboard.press("End");
    const blanks = option(menu, "(Blanks)");
    await expect(blanks).toBeFocused();
    await page.keyboard.press(" ");
    await expect(blanks).toHaveAttribute("aria-checked", "false");
    await page.keyboard.press("Enter");

    await expect(menu).toHaveCount(0);
    await expect(root.getByTestId("filter")).toContainText('"operator":"in"');
    await expect(root.getByTestId("filter")).not.toContainText("isEmpty");
  });
});
