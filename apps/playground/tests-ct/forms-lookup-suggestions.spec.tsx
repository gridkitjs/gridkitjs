// Coverage is only collected when tests import `test`/`expect` from
// ./support/coverage rather than directly from the CT package — see that
// file for why.
import type { MountResult } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/coverage";
import LookupHarness from "./support/forms/LookupHarness";
import { loggedEvents } from "./support/forms/loggedEvents";
import { typeInto } from "./support/forms/typeInto";

function control(root: MountResult): Locator {
  return root.getByRole("combobox", { name: "Customer" });
}

function listbox(page: Page): Locator {
  return page.getByRole("listbox", { name: "Customer" });
}

/** The suggestion whose code is `code`. */
function row(page: Page, code: string): Locator {
  return page.getByRole("option", { name: new RegExp(`^${code}\\b`) });
}

function status(page: Page): Locator {
  return page.locator(".gridkit-forms-choice-status");
}

function hiddenValue(root: MountResult): Locator {
  return root.locator('input[type="hidden"][name="customer"]');
}

function requests(root: MountResult): Locator {
  return root.getByTestId("requests").getByRole("listitem");
}

function announcement(root: MountResult): Locator {
  return root.locator('[role="status"][aria-live]');
}

test.describe("Lookup, suggestions", () => {
  test("typing suggests the records that match, under the code and description headers", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-002");

    await expect(listbox(page)).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(10);
    await expect(row(page, "C-0021")).toContainText("Acme Foods Ltd");
    await expect(
      page.locator(".gridkit-forms-option-column-header"),
    ).toHaveText(["Code", "Description"]);
    await expect(page.locator(".gridkit-forms-lookup-popup")).toBeVisible();
    await expect(control(root)).toHaveAttribute("aria-expanded", "true");
  });

  test("the typed code's own record is highlighted, and Enter takes it as typed", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-0021");

    await expect(row(page, "C-0021")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(listbox(page)).toBeHidden();
    await expect(hiddenValue(root)).toHaveValue("21");
    await expect(announcement(root)).toContainText("C-0021");
    const change = (await loggedEvents(root)).find(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({ source: "typing", match: "exact" });
  });

  test("a suggestion chosen with the keys is taken, and the list closes", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-003");
    await expect(row(page, "C-0030")).toBeVisible();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(row(page, "C-0031")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");

    await expect(listbox(page)).toBeHidden();
    await expect(control(root)).toHaveValue("C-0031");
    await expect(control(root)).toBeFocused();
    await expect(hiddenValue(root)).toHaveValue("31");
    const change = (await loggedEvents(root)).findLast(
      (event) => event.name === "onChange",
    );
    expect(change).toMatchObject({ value: 31, source: "picker", match: null });
  });

  test("a suggestion clicked is taken", async ({ mount, page }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "Pine");
    await row(page, "C-0016").click();

    await expect(listbox(page)).toBeHidden();
    await expect(control(root)).toHaveValue("C-0016");
    await expect(hiddenValue(root)).toHaveValue("16");
  });

  test("Tab takes a suggestion only when the keys moved to it", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-001");
    await expect(row(page, "C-0010")).toBeVisible();
    await page.keyboard.press("Tab");

    await expect(root.getByLabel("After")).toBeFocused();
    await expect(control(root)).toHaveValue("C-001");
    await expect(hiddenValue(root)).toHaveValue("");

    await control(root).focus();
    await page.keyboard.press("ArrowDown");
    await expect(listbox(page)).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Tab");
    await expect(root.getByLabel("After")).toBeFocused();
    await expect(hiddenValue(root)).not.toHaveValue("");
  });

  test("a click or focus opens nothing; ArrowDown and Alt+ArrowDown open the list", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness />);
    await control(root).click();
    await expect(listbox(page)).toBeHidden();

    await page.keyboard.press("ArrowDown");
    await expect(listbox(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(listbox(page)).toBeHidden();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(listbox(page)).toBeVisible();
    await expect(row(page, "C-0001")).toBeVisible();
  });

  test("closing the list keeps the typed text", async ({ mount, page }) => {
    const root = await mount(<LookupHarness />);
    await typeInto(control(root), "C-00");
    await expect(listbox(page)).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(listbox(page)).toBeHidden();
    await expect(control(root)).toHaveValue("C-00");
  });

  test("a disabled record is passed over and cannot be chosen", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness disabledId={11} />);
    await typeInto(control(root), "C-001");
    await expect(row(page, "C-0010")).toBeVisible();
    await expect(row(page, "C-0010")).not.toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowDown");
    await expect(row(page, "C-0010")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect(row(page, "C-0012")).toHaveAttribute("aria-selected", "true");

    await row(page, "C-0011").click({ force: true });
    await expect(listbox(page)).toBeVisible();
    await expect(hiddenValue(root)).toHaveValue("");
  });

  test("a source's suggestions show that they load, then the records", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupHarness source={{ delay: 200, debounce: 50 }} />,
    );
    await typeInto(control(root), "Ohrid");

    await expect(status(page)).toHaveText("Loading…");
    await expect(row(page, "C-0015")).toBeVisible();
    await expect(requests(root)).toContainText([
      'search "Ohrid" 0',
      'answer "Ohrid" 0',
    ]);
  });

  test("a failed request says so and offers to try again", async ({
    mount,
    page,
  }) => {
    const root = await mount(<LookupHarness source={{ delay: 50 }} />);
    await root.getByRole("button", { name: "Fail next request" }).click();
    await typeInto(control(root), "C-04");

    await expect(status(page)).toHaveText("Couldn't load the options.");
    const retry = page.getByRole("option", { name: "Try again" });
    await retry.click();
    await expect(row(page, "C-0400")).toBeVisible();
    await expect(retry).toHaveCount(0);
    await expect(control(root)).toHaveValue("C-04");
  });

  test("the list loads the next page as it nears its end", async ({
    mount,
    page,
  }) => {
    const root = await mount(
      <LookupHarness source={{ delay: 50, pageSize: 20 }} />,
    );
    await typeInto(control(root), "C-0");
    await expect(row(page, "C-0001")).toBeVisible();

    await listbox(page).evaluate((list) => {
      list.scrollTop = list.scrollHeight;
    });
    await expect(requests(root)).toContainText(['answer "C-0" 20']);
    await expect(row(page, "C-0021")).toBeAttached();
  });
});
